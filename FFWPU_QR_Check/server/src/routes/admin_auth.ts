// 관리자 로그인 3종과 계정 인수인계
// - 이메일·비밀번호 / 패스키(Face ID·지문) / Google 로그인
// - 교회마다 쓸 방식을 고릅니다(소유자만). 최소 한 가지는 켜 둡니다.
// - 새 계정·로그인 초기화는 일회용 코드로 처음 들어와 로그인 방법을 직접 등록합니다.
//   (비밀번호를 말이나 문자로 전달하지 않기 위함)

import {
  generateAuthenticationOptions,
  generateRegistrationOptions,
  verifyAuthenticationResponse,
  verifyRegistrationResponse,
  type AuthenticationResponseJSON,
  type RegistrationResponseJSON,
} from "@simplewebauthn/server";
import {
  ADMIN_SESSION_MINUTES_DEFAULT,
  create_admin_session,
  create_visitor_device_binding,
  ensure_admin_visitor,
  link_admin_pass,
  serialize_visitor,
  no_email_for,
  shown_email,
  visitor_name,
  effective_session_minutes,
  format_session_minutes,
  is_valid_session_minutes,
  require_admin,
  require_org,
  write_audit,
} from "../db";
import { verify_google_id_token } from "../google";
import { kakao_client_id, verify_kakao_code } from "../kakao";
import { handle_admin_avatar } from "../profile_icons";
import {
  assert_rate_limit,
  count_rate_request,
  clean_text,
  clear_rate_limit,
  create_short_code,
  get_client_key,
  is_recently_verified,
  read_bearer_token,
  hash_password,
  read_json_body,
  record_rate_failure,
  sha256_hex,
  verify_password,
  assert_human,
} from "../security";
import {
  ApiError,
  LOGIN_METHODS,
  type AdminRole,
  type AdminUserRow,
  type Env,
  type LoginMethod,
  type OrgRow,
  type VisitorRow,
} from "../types";

const AUTH_RATE_POLICY = { max_attempts: 10, window_ms: 600_000, lock_ms: 600_000 };
const PASSKEY_OPTIONS_RATE_POLICY = { max_attempts: 30, window_ms: 600_000, lock_ms: 600_000 };
const CHALLENGE_MINUTES = 5;
const INVITE_HOURS = 72;
const PASSWORD_MIN = 10;
const PASSWORD_MAX = 128;
const ROLES: ReadonlyArray<AdminRole> = ["owner", "manager", "scanner"];
const RP_NAME = "QR 출석 관리자";

// ---------------------------------------------------------------------
// 공통 도우미
// ---------------------------------------------------------------------

export function parse_login_methods(org: OrgRow): LoginMethod[] {
  try {
    const parsed = JSON.parse(org.login_methods_json ?? "") as unknown;
    if (Array.isArray(parsed)) {
      const list = LOGIN_METHODS.filter((m) => parsed.includes(m));
      if (list.length) return list;
    }
  } catch {
    // 기본값으로 처리합니다.
  }
  return [...LOGIN_METHODS];
}

function google_ready(env: Env, methods: LoginMethod[]): boolean {
  return methods.includes("google") && Boolean(env.GOOGLE_CLIENT_ID);
}

function kakao_ready(env: Env, methods: LoginMethod[]): boolean {
  return methods.includes("kakao") && Boolean(kakao_client_id(env));
}

/** 켜져 있고 서버 설정까지 끝난 방식만 화면에 알려 줍니다. */
function shown_methods(env: Env, methods: LoginMethod[]) {
  return {
    methods: methods.filter((m) => (m !== "google" || google_ready(env, methods)) && (m !== "kakao" || kakao_ready(env, methods))),
    google_client_id: google_ready(env, methods) ? env.GOOGLE_CLIENT_ID : null,
    kakao_client_id: kakao_ready(env, methods) ? kakao_client_id(env) : null,
  };
}

/** 웹 클라이언트 ID와 네이티브 앱 클라이언트 ID 모두 ID 토큰의 받는 쪽(aud)으로 인정합니다. */
function google_audiences(env: Env): string[] {
  const native_ids = (env.GOOGLE_NATIVE_CLIENT_IDS ?? "").split(",").map((id) => id.trim());
  return [env.GOOGLE_CLIENT_ID ?? "", ...native_ids].filter(Boolean);
}

function assert_method(methods: LoginMethod[], method: LoginMethod): void {
  if (!methods.includes(method)) {
    throw new ApiError(403, "LOGIN_METHOD_DISABLED", "이 교회에서는 이 로그인 방식을 쓰지 않습니다.");
  }
}

/** 패스키의 RP ID와 출처는 요청을 보낸 화면 주소(Origin)에서 정합니다. 허용 출처 검사는 index.ts에서 끝났습니다. */
function webauthn_origin(request: Request): { origin: string; rp_id: string } {
  const origin = request.headers.get("Origin");
  if (!origin) throw new ApiError(400, "ORIGIN_REQUIRED", "브라우저에서 다시 시도해 주세요.");
  return { origin, rp_id: new URL(origin).hostname };
}

function bytes_to_base64url(bytes: Uint8Array): string {
  let binary = "";
  bytes.forEach((b) => (binary += String.fromCharCode(b)));
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function base64url_to_bytes(text: string): Uint8Array<ArrayBuffer> {
  const normalized = text.replace(/-/g, "+").replace(/_/g, "/");
  const binary = atob(normalized + "=".repeat((4 - (normalized.length % 4)) % 4));
  const out = new Uint8Array(new ArrayBuffer(binary.length));
  for (let i = 0; i < binary.length; i += 1) out[i] = binary.charCodeAt(i);
  return out;
}

function clean_password(value: unknown): string {
  const password = typeof value === "string" ? value : "";
  if (password.length < PASSWORD_MIN || password.length > PASSWORD_MAX) {
    throw new ApiError(400, "WEAK_PASSWORD", `비밀번호는 ${PASSWORD_MIN}자 이상 ${PASSWORD_MAX}자 이하로 정해 주세요.`);
  }
  return password;
}

function clean_session_minutes(value: unknown): number {
  const minutes = typeof value === "string" ? Number(value) : value;
  if (!is_valid_session_minutes(minutes)) {
    throw new ApiError(400, "INVALID_SESSION_MINUTES", "자동 로그아웃 시간은 30분부터 5시간까지 30분 단위로 골라 주세요.");
  }
  return minutes;
}

function clean_role(value: unknown): AdminRole {
  if (typeof value === "string" && (ROLES as readonly string[]).includes(value)) return value as AdminRole;
  throw new ApiError(400, "INVALID_ROLE", "역할은 소유자·매니저·스캐너 중에서 골라 주세요.");
}

async function find_user(db: D1Database, admin_id: string): Promise<AdminUserRow> {
  const user = await db.prepare("SELECT * FROM admin_users WHERE id = ?").bind(admin_id).first<AdminUserRow>();
  if (!user) throw new ApiError(404, "ACCOUNT_NOT_FOUND", "관리자 계정을 찾을 수 없습니다.");
  return user;
}

async function passkey_count(db: D1Database, admin_id: string): Promise<number> {
  const row = await db.prepare("SELECT COUNT(*) AS cnt FROM admin_passkeys WHERE admin_id = ?").bind(admin_id).first<{ cnt: number }>();
  return row?.cnt ?? 0;
}

/** 이 계정이 지금 켜진 로그인 방식 중 하나로 들어올 수 있는지 */
async function usable_methods(db: D1Database, user: AdminUserRow, methods: LoginMethod[], env: Env): Promise<LoginMethod[]> {
  const out: LoginMethod[] = [];
  if (methods.includes("password") && user.password_hash) out.push("password");
  if (methods.includes("passkey") && (await passkey_count(db, user.id)) > 0) out.push("passkey");
  if (google_ready(env, methods) && user.google_sub) out.push("google");
  if (kakao_ready(env, methods) && user.kakao_id) out.push("kakao");
  return out;
}

/**
 * 되돌릴 수 없거나 권한을 바꾸는 일 앞에서 부릅니다. 로그인하거나 다시 확인한 지 5분이 지났으면 REAUTH_REQUIRED 를 냅니다.
 * 확인할 방법이 하나도 없는 계정(일회용 코드로 막 들어온 경우)은 스스로 잠기지 않게 지나갑니다.
 */
export async function assert_recent_admin(request: Request, env: Env): Promise<void> {
  const session = await env.DB.prepare("SELECT admin_id, COALESCE(verified_at, created_at) AS verified_at FROM admin_sessions WHERE token_hash = ?")
    .bind(await sha256_hex(read_bearer_token(request) ?? ""))
    .first<{ admin_id: string; verified_at: string }>();
  if (!session) throw new ApiError(401, "UNAUTHORIZED", "관리자 로그인이 필요합니다.");
  if (is_recently_verified(session.verified_at)) return;
  const user = await find_user(env.DB, session.admin_id);
  const ways = await usable_methods(env.DB, user, parse_login_methods(await require_org(env.DB)), env);
  if (ways.length) throw new ApiError(403, "REAUTH_REQUIRED", "중요한 작업이라 본인 확인이 한 번 더 필요합니다.");
}

/** 본인 재확인: 이 계정에 등록된 방법으로만 확인하고, 새로 로그인시키지 않고 지금 로그인에 확인한 때를 적습니다. */
async function handle_reauth(request: Request, env: Env, path: string): Promise<Response | null> {
  if (path !== "/api/auth/reauth" && path !== "/api/auth/reauth/passkey") return null;
  const admin = await require_admin(request, env, ["owner", "manager", "scanner"]);
  const user = await find_user(env.DB, admin.admin_id);
  const ways = await usable_methods(env.DB, user, parse_login_methods(await require_org(env.DB)), env);

  if (request.method === "GET" && path === "/api/auth/reauth") {
    return Response.json({ ways, google_client_id: env.GOOGLE_CLIENT_ID ?? null, kakao_client_id: kakao_client_id(env) });
  }
  if (request.method !== "POST") return null;

  if (path === "/api/auth/reauth/passkey") {
    if (!ways.includes("passkey")) assert_method([], "passkey");
    await count_rate_request(env.DB, `passkey_options:${user.id}`, PASSKEY_OPTIONS_RATE_POLICY);
    const own = await env.DB.prepare("SELECT id FROM admin_passkeys WHERE admin_id = ?").bind(user.id).all<{ id: string }>();
    const options = await generateAuthenticationOptions({
      rpID: webauthn_origin(request).rp_id,
      userVerification: "required",
      allowCredentials: own.results.map((p) => ({ id: p.id })),
    });
    await save_challenge(env.DB, options.challenge, "login", user.id);
    return Response.json({ options });
  }

  const rate_key = `reauth:${user.id}`;
  await assert_rate_limit(env.DB, rate_key, AUTH_RATE_POLICY);
  const body = await read_json_body(request);
  const way = ways.find((item) => item === body.way);
  if (!way) throw new ApiError(400, "INVALID_WAY", "이 계정에 등록된 확인 방법이 아닙니다.");
  let is_me = false;
  try {
    if (way === "password") is_me = await verify_password(String(body.password ?? ""), user.password_salt, user.password_hash);
    if (way === "google") is_me = (await verify_google_id_token(String(body.credential ?? ""), google_audiences(env))).sub === user.google_sub;
    if (way === "kakao") is_me = (await verify_kakao_code(env, clean_text(body.code, 1024), clean_text(body.redirect_uri, 300))) === user.kakao_id;
    if (way === "passkey") is_me = await verify_own_passkey(request, env, user.id, body.response as AuthenticationResponseJSON | undefined);
  } catch (error) {
    await record_rate_failure(env.DB, rate_key, AUTH_RATE_POLICY);
    throw error;
  }
  if (!is_me) {
    await record_rate_failure(env.DB, rate_key, AUTH_RATE_POLICY);
    throw new ApiError(403, "REAUTH_FAILED", way === "password" ? "비밀번호가 맞지 않습니다." : "지금 로그인한 계정과 다른 계정입니다.");
  }
  await clear_rate_limit(env.DB, rate_key);
  await env.DB.prepare("UPDATE admin_sessions SET verified_at = ? WHERE token_hash = ?")
    .bind(new Date().toISOString(), await sha256_hex(read_bearer_token(request) ?? ""))
    .run();
  return Response.json({ ok: true });
}

async function verify_own_passkey(request: Request, env: Env, admin_id: string, response: AuthenticationResponseJSON | undefined): Promise<boolean> {
  if (!response || typeof response.id !== "string") return false;
  const passkey = await env.DB.prepare("SELECT * FROM admin_passkeys WHERE id = ? AND admin_id = ?")
    .bind(clean_text(response.id, 512), admin_id)
    .first<{ id: string; public_key: string; counter: number; transports_json: string }>();
  if (!passkey) return false;
  const { origin, rp_id } = webauthn_origin(request);
  const result = await verifyAuthenticationResponse({
    response,
    expectedChallenge: (challenge) => take_challenge(env.DB, challenge, "login", admin_id),
    expectedOrigin: origin,
    expectedRPID: rp_id,
    requireUserVerification: true,
    credential: {
      id: passkey.id,
      publicKey: base64url_to_bytes(passkey.public_key),
      counter: passkey.counter,
      transports: JSON.parse(passkey.transports_json || "[]") as string[],
    },
  }).catch(() => null);
  if (!result?.verified) return false;
  await env.DB.prepare("UPDATE admin_passkeys SET counter = ?, last_used_at = ? WHERE id = ?")
    .bind(result.authenticationInfo.newCounter, new Date().toISOString(), passkey.id)
    .run();
  return true;
}

async function session_response(db: D1Database, user: AdminUserRow, extra: Record<string, unknown> = {}): Promise<Response> {
  const { token, expires_at } = await create_admin_session(db, user);
  // 관리자는 식구로도 등록합니다. 여기서 문제가 생겨도 로그인은 막지 않습니다(다음 로그인 때 다시 합니다).
  await ensure_admin_visitor(db, user.id).catch((error) => console.error("ensure_admin_visitor", error));
  return Response.json({
    token,
    expires_at,
    admin: {
      id: user.id,
      org_id: user.org_id,
      email: shown_email(user.email),
      display_name: user.display_name,
      role: user.role,
      must_change_password: Boolean(user.must_change_password),
      session_minutes: effective_session_minutes(user.session_minutes),
    },
    ...extra,
  });
}

const is_email = (value: string): boolean => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);

/** 이메일 없이 지정된 관리자가 로그인에 쓸 이메일을 처음 정합니다. */
async function save_first_email(db: D1Database, admin_id: string, email: string): Promise<void> {
  if (!is_email(email)) throw new ApiError(400, "INVALID_EMAIL", "비밀번호로 로그인할 때 쓸 이메일을 입력해 주세요.");
  const taken = await db.prepare("SELECT id FROM admin_users WHERE email = ? AND id <> ?").bind(email, admin_id).first();
  if (taken) throw new ApiError(409, "EMAIL_TAKEN", "다른 관리자가 쓰고 있는 이메일입니다.");
  await db.prepare("UPDATE admin_users SET email = ?, updated_at = ? WHERE id = ?").bind(email, new Date().toISOString(), admin_id).run();
}

async function issue_invite(db: D1Database, user: AdminUserRow, created_by: string | null): Promise<{ code: string; expires_at: string }> {
  const code = create_short_code(10);
  const expires_at = new Date(Date.now() + INVITE_HOURS * 3600_000).toISOString();
  await db.batch([
    db.prepare("DELETE FROM admin_invites WHERE admin_id = ?").bind(user.id),
    db
      .prepare("INSERT INTO admin_invites (code_hash, admin_id, org_id, created_by, expires_at) VALUES (?, ?, ?, ?, ?)")
      .bind(await sha256_hex(code), user.id, user.org_id, created_by, expires_at),
  ]);
  return { code, expires_at };
}

async function take_challenge(db: D1Database, challenge: string, purpose: "register" | "login", admin_id: string | null): Promise<boolean> {
  const row = await db
    .prepare("SELECT challenge, admin_id, expires_at FROM webauthn_challenges WHERE challenge = ? AND purpose = ?")
    .bind(challenge, purpose)
    .first<{ challenge: string; admin_id: string | null; expires_at: string }>();
  if (!row) return false;
  await db.prepare("DELETE FROM webauthn_challenges WHERE challenge = ?").bind(challenge).run();
  if (new Date(row.expires_at).getTime() <= Date.now()) return false;
  return admin_id === null || row.admin_id === admin_id;
}

async function save_challenge(db: D1Database, challenge: string, purpose: "register" | "login", admin_id: string | null): Promise<void> {
  const expires_at = new Date(Date.now() + CHALLENGE_MINUTES * 60_000).toISOString();
  await db
    .prepare("INSERT INTO webauthn_challenges (challenge, purpose, admin_id, expires_at) VALUES (?, ?, ?, ?)")
    .bind(challenge, purpose, admin_id, expires_at)
    .run();
}

function serialize_account(row: AdminUserRow & { passkeys: number }) {
  return {
    id: row.id,
    visitor_id: row.visitor_id ?? null,
    email: shown_email(row.email),
    display_name: row.display_name,
    role: row.role,
    has_password: Boolean(row.password_hash),
    passkey_count: row.passkeys,
    google_linked: Boolean(row.google_sub),
    kakao_linked: Boolean(row.kakao_id),
    disabled: Boolean(row.disabled_at),
    must_change_password: Boolean(row.must_change_password),
    session_minutes: effective_session_minutes(row.session_minutes),
    created_at: row.created_at,
  };
}

async function active_owner_count(db: D1Database, org_id: string): Promise<number> {
  const row = await db
    .prepare("SELECT COUNT(*) AS cnt FROM admin_users WHERE org_id = ? AND role = 'owner' AND disabled_at IS NULL")
    .bind(org_id)
    .first<{ cnt: number }>();
  return row?.cnt ?? 0;
}

// ---------------------------------------------------------------------
// 공개 경로 (로그인 전)
// ---------------------------------------------------------------------

export async function handle_login_routes(request: Request, env: Env, path: string): Promise<Response | null> {
  const reauth = await handle_reauth(request, env, path);
  if (reauth) return reauth;

  if (request.method === "GET" && path === "/api/auth/methods") {
    const org = await require_org(env.DB);
    const methods = parse_login_methods(org);
    return Response.json({
      ...shown_methods(env, methods),
      google_configured: Boolean(env.GOOGLE_CLIENT_ID),
      idle_minutes: ADMIN_SESSION_MINUTES_DEFAULT,
    });
  }

  if (request.method === "POST" && path === "/api/auth/login") {
    const org = await require_org(env.DB);
    assert_method(parse_login_methods(org), "password");
    const client_key = await get_client_key(request, env);
    const body = await read_json_body(request);
    const email = clean_text(body.email, 254).toLowerCase();
    const password = typeof body.password === "string" ? body.password : "";
    const rate_key = `login:${client_key}:${email}`;
    await assert_rate_limit(env.DB, rate_key, AUTH_RATE_POLICY);
    // 비밀번호 대입 봇·AI 자동화 막기: 비밀번호를 맞춰 보기 전에 사람 확인부터 합니다.
    await assert_human(request, env, body.turnstile_token, "admin_login");

    const user = await env.DB.prepare("SELECT * FROM admin_users WHERE email = ? AND disabled_at IS NULL LIMIT 1")
      .bind(email)
      .first<AdminUserRow>();
    const valid = user && user.password_hash ? await verify_password(password, user.password_salt, user.password_hash) : false;
    if (!user || !valid) {
      await record_rate_failure(env.DB, rate_key, AUTH_RATE_POLICY);
      throw new ApiError(401, "INVALID_CREDENTIALS", "이메일 또는 비밀번호가 맞지 않습니다.");
    }
    await clear_rate_limit(env.DB, rate_key);
    return session_response(env.DB, user);
  }

  if (request.method === "POST" && path === "/api/auth/passkey/options") {
    const org = await require_org(env.DB);
    assert_method(parse_login_methods(org), "passkey");
    const client_key = await get_client_key(request, env);
    // 준비 요청도 횟수를 셉니다(봇이 챌린지를 대량으로 만들어 DB를 채우지 못하게).
    await count_rate_request(env.DB, `passkey_options:${client_key}`, PASSKEY_OPTIONS_RATE_POLICY);
    await assert_rate_limit(env.DB, `passkey:${client_key}`, AUTH_RATE_POLICY);
    const { rp_id } = webauthn_origin(request);
    // allowCredentials를 비워 두면 기기에 저장된 패스키 목록에서 고릅니다(이메일 입력 없이 로그인).
    const options = await generateAuthenticationOptions({ rpID: rp_id, userVerification: "required" });
    await save_challenge(env.DB, options.challenge, "login", null);
    return Response.json({ options });
  }

  if (request.method === "POST" && path === "/api/auth/passkey/verify") {
    const org = await require_org(env.DB);
    assert_method(parse_login_methods(org), "passkey");
    const client_key = await get_client_key(request, env);
    const rate_key = `passkey:${client_key}`;
    await assert_rate_limit(env.DB, rate_key, AUTH_RATE_POLICY);
    const body = await read_json_body(request);
    const response = body.response as AuthenticationResponseJSON | undefined;
    if (!response || typeof response.id !== "string") throw new ApiError(400, "INVALID_PASSKEY", "패스키 응답이 올바르지 않습니다.");

    const passkey = await env.DB.prepare("SELECT * FROM admin_passkeys WHERE id = ?")
      .bind(clean_text(response.id, 512))
      .first<{ id: string; admin_id: string; public_key: string; counter: number; transports_json: string }>();
    const fail = async (): Promise<never> => {
      await record_rate_failure(env.DB, rate_key, AUTH_RATE_POLICY);
      throw new ApiError(401, "PASSKEY_NOT_ACCEPTED", "등록된 패스키가 아니거나 확인하지 못했습니다.");
    };
    if (!passkey) return fail();
    const user = await find_user(env.DB, passkey.admin_id);
    if (user.disabled_at) return fail();

    const { origin, rp_id } = webauthn_origin(request);
    let verification;
    try {
      verification = await verifyAuthenticationResponse({
        response,
        expectedChallenge: (challenge) => take_challenge(env.DB, challenge, "login", null),
        expectedOrigin: origin,
        expectedRPID: rp_id,
        requireUserVerification: true,
        credential: {
          id: passkey.id,
          publicKey: base64url_to_bytes(passkey.public_key),
          counter: passkey.counter,
          transports: JSON.parse(passkey.transports_json || "[]") as string[],
        },
      });
    } catch {
      return fail();
    }
    if (!verification.verified) return fail();

    await clear_rate_limit(env.DB, rate_key);
    await env.DB.prepare("UPDATE admin_passkeys SET counter = ?, last_used_at = ? WHERE id = ?")
      .bind(verification.authenticationInfo.newCounter, new Date().toISOString(), passkey.id)
      .run();
    return session_response(env.DB, user);
  }

  // 카카오: 본인이 먼저 로그인해 연결해 둔 계정만 들어옵니다. 이메일로 자동 연결하지 않습니다.
  if (request.method === "POST" && path === "/api/auth/kakao") {
    const org = await require_org(env.DB);
    if (!kakao_ready(env, parse_login_methods(org))) assert_method([], "kakao");
    const rate_key = `kakao:${await get_client_key(request, env)}`;
    await assert_rate_limit(env.DB, rate_key, AUTH_RATE_POLICY);
    const body = await read_json_body(request);
    const kakao_id = await verify_kakao_code(env, clean_text(body.code, 1024), clean_text(body.redirect_uri, 300)).catch(async (err) => {
      await record_rate_failure(env.DB, rate_key, AUTH_RATE_POLICY);
      throw err;
    });
    const user = await env.DB.prepare("SELECT * FROM admin_users WHERE kakao_id = ? LIMIT 1").bind(kakao_id).first<AdminUserRow>();
    if (!user || user.disabled_at) {
      await record_rate_failure(env.DB, rate_key, AUTH_RATE_POLICY);
      throw new ApiError(403, "KAKAO_NOT_LINKED", "이 카카오 계정은 관리자 계정에 연결되어 있지 않습니다. 다른 방법으로 로그인한 뒤 「내 정보·보안」에서 연결해 주세요.");
    }
    await clear_rate_limit(env.DB, rate_key);
    return session_response(env.DB, user);
  }

  if (request.method === "POST" && path === "/api/auth/google") {
    const org = await require_org(env.DB);
    const methods = parse_login_methods(org);
    if (!google_ready(env, methods)) assert_method([], "google");
    const client_key = await get_client_key(request, env);
    const rate_key = `google:${client_key}`;
    await assert_rate_limit(env.DB, rate_key, AUTH_RATE_POLICY);
    const body = await read_json_body(request);
    const identity = await verify_google_id_token(String(body.credential ?? ""), google_audiences(env)).catch(async (err) => {
      await record_rate_failure(env.DB, rate_key, AUTH_RATE_POLICY);
      throw err;
    });

    let user = await env.DB.prepare("SELECT * FROM admin_users WHERE google_sub = ? LIMIT 1").bind(identity.sub).first<AdminUserRow>();
    if (!user && identity.email && identity.email_verified) {
      // 처음 Google로 들어오면, 소유자가 등록해 둔 같은 이메일 계정에 연결합니다.
      user = await env.DB.prepare("SELECT * FROM admin_users WHERE email = ? AND google_sub IS NULL LIMIT 1")
        .bind(identity.email)
        .first<AdminUserRow>();
      if (user) {
        await env.DB.prepare("UPDATE admin_users SET google_sub = ?, updated_at = ? WHERE id = ?")
          .bind(identity.sub, new Date().toISOString(), user.id)
          .run();
        await write_audit(env.DB, user.org_id, user.id, user.display_name, "admin.google_link", user.display_name, user.id);
      }
    }
    if (!user || user.disabled_at) {
      await record_rate_failure(env.DB, rate_key, AUTH_RATE_POLICY);
      throw new ApiError(403, "GOOGLE_NOT_REGISTERED", "이 Google 계정은 관리자로 등록되어 있지 않습니다. 교회장님께 등록을 요청해 주세요.");
    }
    await clear_rate_limit(env.DB, rate_key);
    return session_response(env.DB, user);
  }

  if (request.method === "POST" && path === "/api/auth/invite") {
    const client_key = await get_client_key(request, env);
    const rate_key = `invite:${client_key}`;
    await assert_rate_limit(env.DB, rate_key, AUTH_RATE_POLICY);
    const body = await read_json_body(request);
    await assert_human(request, env, body.turnstile_token, "admin_invite");
    const email = clean_text(body.email, 254).toLowerCase();
    if (!is_email(email)) throw new ApiError(400, "INVALID_EMAIL", "올바른 이메일 주소를 입력해 주세요.");
    const code = clean_text(body.code, 16).toUpperCase().replace(/[^A-Z0-9]/g, "");
    const row = await env.DB.prepare(
      `SELECT i.code_hash, i.expires_at, i.used_at, u.id AS admin_id, u.email
       FROM admin_invites i JOIN admin_users u ON u.id = i.admin_id
       WHERE i.code_hash = ? AND u.disabled_at IS NULL`,
    )
      .bind(await sha256_hex(code))
      .first<{ code_hash: string; expires_at: string; used_at: string | null; admin_id: string; email: string }>();
    // 이메일이 정해진 계정은 이메일도 맞아야 하고, 아직 없는 계정(명단에서 지정한 분)은 지금 적은 이메일을 로그인용으로 씁니다.
    if (!row || (shown_email(row.email) && row.email !== email) || row.used_at || new Date(row.expires_at).getTime() <= Date.now()) {
      await record_rate_failure(env.DB, rate_key, AUTH_RATE_POLICY);
      throw new ApiError(400, "INVITE_INVALID", "이메일이나 일회용 코드가 맞지 않거나 기한이 지났습니다.");
    }
    await clear_rate_limit(env.DB, rate_key);
    if (!shown_email(row.email)) await save_first_email(env.DB, row.admin_id, email);
    await env.DB.prepare("UPDATE admin_invites SET used_at = ? WHERE code_hash = ?").bind(new Date().toISOString(), row.code_hash).run();
    const user = await find_user(env.DB, row.admin_id);
    await write_audit(env.DB, user.org_id, user.id, user.display_name, "admin.invite_used", user.display_name, user.id);
    return session_response(env.DB, user, { setup_required: true });
  }

  return null;
}

// ---------------------------------------------------------------------
// 로그인한 뒤: 내 정보·보안 / 관리자 계정 / 로그인 방식 설정
// ---------------------------------------------------------------------

export async function handle_account_routes(request: Request, env: Env, path: string): Promise<Response | null> {
  if (path.startsWith("/api/admin/me/")) return handle_me(request, env, path);
  if (path === "/api/admin/login-methods" || path.startsWith("/api/admin/accounts")) return handle_owner(request, env, path);
  return null;
}

async function handle_me(request: Request, env: Env, path: string): Promise<Response | null> {
  const admin = await require_admin(request, env, ["owner", "manager", "scanner"]);
  const org = await require_org(env.DB);
  const methods = parse_login_methods(org);
  const user = await find_user(env.DB, admin.admin_id);

  // 로그인 방법을 더하거나 지우는 일은 본인 재확인 뒤에만. 비밀번호 바꾸기는 지금 비밀번호를 따로 묻습니다.
  const changes_login = /^\/api\/admin\/me\/(passkeys\/.+|google|kakao)$/.test(path) || (path === "/api/admin/me/password" && !user.password_hash);
  if (request.method !== "GET" && changes_login) await assert_recent_admin(request, env);

  if (request.method === "GET" && path === "/api/admin/me/security") {
    const passkeys = await env.DB.prepare(
      "SELECT id, label, created_at, last_used_at FROM admin_passkeys WHERE admin_id = ? ORDER BY created_at ASC",
    )
      .bind(user.id)
      .all<{ id: string; label: string; created_at: string; last_used_at: string | null }>();
    return Response.json({
      admin: { id: user.id, email: shown_email(user.email), display_name: user.display_name, role: user.role },
      ...shown_methods(env, methods),
      has_password: Boolean(user.password_hash),
      must_change_password: Boolean(user.must_change_password),
      google_linked: Boolean(user.google_sub),
      kakao_linked: Boolean(user.kakao_id),
      session_minutes: effective_session_minutes(user.session_minutes),
      passkeys: passkeys.results.map((p) => ({ ...p, id_hint: p.id.slice(-6) })),
    });
  }

  /* 내 식구 패스: 관리자로 로그인한 화면에서 식구님 앱을 열면 이 기기에 내 패스를 연결합니다.
     pass_secret이 있으면(이미 패스가 있는 기기) 그 패스가 내 것일 때 계정에 잇기만 합니다. */
  if (request.method === "POST" && path === "/api/admin/me/pass") {
    const body = await read_json_body(request);
    const pass_secret = clean_text(body.pass_secret, 128);
    if (pass_secret) return Response.json({ status: (await link_admin_pass(env.DB, user.id, pass_secret)) ? "linked" : "none" });
    const result = await ensure_admin_visitor(env.DB, user.id);
    if (result.status !== "ok") return Response.json({ status: result.status });
    const device = (body.device && typeof body.device === "object" ? body.device : {}) as Record<string, unknown>;
    const { device_secret } = await create_visitor_device_binding(env.DB, org, result.visitor_id, device);
    const visitor = await env.DB.prepare("SELECT * FROM visitors WHERE id = ?").bind(result.visitor_id).first<VisitorRow>();
    await write_audit(env.DB, org.id, user.id, user.display_name, "pass.admin_use", user.display_name, result.visitor_id, "관리자 로그인으로 패스 연결");
    return Response.json({ status: "found", device_secret, visitor: visitor ? serialize_visitor(visitor, false) : null });
  }

  /* 내 프로필 그림: 식구님과 같은 화면을 쓰고, 관리자는 사진을 직접 올릴 수 있습니다. */
  if (path === "/api/admin/me/avatar" && (request.method === "GET" || request.method === "PUT")) return handle_admin_avatar(request, env, user);

  /* 내 이름 바꾸기: 감사 로그에 바꾸기 전·후 이름을 남깁니다. */
  if (request.method === "PATCH" && path === "/api/admin/me/profile") {
    const body = await read_json_body(request);
    const display_name = clean_text(body.display_name, 40);
    if (!display_name) throw new ApiError(400, "NAME_REQUIRED", "이름을 입력해 주세요.");
    if (display_name !== user.display_name) {
      await env.DB.prepare("UPDATE admin_users SET display_name = ?, updated_at = ? WHERE id = ?")
        .bind(display_name, new Date().toISOString(), user.id)
        .run();
      await write_audit(env.DB, org.id, user.id, display_name, "admin.rename", display_name, user.id, `${user.display_name} → ${display_name}`);
    }
    return Response.json({ ok: true, display_name });
  }

  /* 내 자동 로그아웃 시간: 30분 단위, 최대 5시간. 감사 로그에 바꾸기 전·후를 남깁니다. */
  if (request.method === "PATCH" && path === "/api/admin/me/session") {
    const body = await read_json_body(request);
    const session_minutes = clean_session_minutes(body.session_minutes);
    const before = effective_session_minutes(user.session_minutes);
    if (session_minutes !== before) {
      await env.DB.prepare("UPDATE admin_users SET session_minutes = ?, updated_at = ? WHERE id = ?")
        .bind(session_minutes, new Date().toISOString(), user.id)
        .run();
      await write_audit(env.DB, org.id, user.id, user.display_name, "admin.session_minutes", user.display_name, user.id,
        `${format_session_minutes(before)} → ${format_session_minutes(session_minutes)}`);
    }
    return Response.json({ ok: true, session_minutes });
  }

  if (request.method === "POST" && path === "/api/admin/me/password") {
    assert_method(methods, "password");
    const body = await read_json_body(request);
    const new_password = clean_password(body.new_password);
    // 이미 비밀번호가 있고 임시 비밀번호가 아니면 지금 비밀번호를 확인합니다.
    if (user.password_hash && !user.must_change_password) {
      const ok = await verify_password(String(body.current_password ?? ""), user.password_salt, user.password_hash);
      if (!ok) throw new ApiError(400, "CURRENT_PASSWORD_WRONG", "지금 비밀번호가 맞지 않습니다.");
    }
    if (!shown_email(user.email)) await save_first_email(env.DB, user.id, clean_text(body.email, 254).toLowerCase());
    const { salt, hash } = await hash_password(new_password);
    await env.DB.prepare(
      "UPDATE admin_users SET password_salt = ?, password_hash = ?, must_change_password = 0, updated_at = ? WHERE id = ?",
    )
      .bind(salt, hash, new Date().toISOString(), user.id)
      .run();
    await write_audit(env.DB, org.id, user.id, user.display_name, "admin.password_set", user.display_name, user.id);
    return Response.json({ ok: true });
  }

  if (request.method === "POST" && path === "/api/admin/me/passkeys/options") {
    assert_method(methods, "passkey");
    const { rp_id } = webauthn_origin(request);
    const existing = await env.DB.prepare("SELECT id, transports_json FROM admin_passkeys WHERE admin_id = ?")
      .bind(user.id)
      .all<{ id: string; transports_json: string }>();
    const options = await generateRegistrationOptions({
      rpName: RP_NAME,
      rpID: rp_id,
      userName: shown_email(user.email) || user.display_name,
      userDisplayName: user.display_name,
      userID: new TextEncoder().encode(user.id),
      attestationType: "none",
      excludeCredentials: existing.results.map((p) => ({ id: p.id })),
      authenticatorSelection: { residentKey: "required", userVerification: "required" },
    });
    await save_challenge(env.DB, options.challenge, "register", user.id);
    return Response.json({ options });
  }

  if (request.method === "POST" && path === "/api/admin/me/passkeys") {
    assert_method(methods, "passkey");
    const body = await read_json_body(request);
    const response = body.response as RegistrationResponseJSON | undefined;
    if (!response || typeof response.id !== "string") throw new ApiError(400, "INVALID_PASSKEY", "패스키 응답이 올바르지 않습니다.");
    const { origin, rp_id } = webauthn_origin(request);
    let verification;
    try {
      verification = await verifyRegistrationResponse({
        response,
        expectedChallenge: (challenge) => take_challenge(env.DB, challenge, "register", user.id),
        expectedOrigin: origin,
        expectedRPID: rp_id,
        requireUserVerification: true,
      });
    } catch {
      throw new ApiError(400, "PASSKEY_NOT_SAVED", "패스키를 확인하지 못했습니다. 다시 시도해 주세요.");
    }
    if (!verification.verified) throw new ApiError(400, "PASSKEY_NOT_SAVED", "패스키를 확인하지 못했습니다. 다시 시도해 주세요.");
    const credential = verification.registrationInfo.credential;
    const label = clean_text(body.label, 40) || "패스키";
    await env.DB.prepare(
      "INSERT INTO admin_passkeys (id, admin_id, org_id, public_key, counter, transports_json, label, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
    )
      .bind(
        credential.id,
        user.id,
        org.id,
        bytes_to_base64url(credential.publicKey),
        credential.counter,
        JSON.stringify(credential.transports ?? []),
        label,
        new Date().toISOString(),
      )
      .run();
    await write_audit(env.DB, org.id, user.id, user.display_name, "admin.passkey_add", user.display_name, user.id, label);
    return Response.json({ ok: true }, { status: 201 });
  }

  const passkey_match = /^\/api\/admin\/me\/passkeys\/([A-Za-z0-9_-]{8,512})$/.exec(path);
  if (request.method === "DELETE" && passkey_match) {
    const result = await env.DB.prepare("DELETE FROM admin_passkeys WHERE id = ? AND admin_id = ?")
      .bind(passkey_match[1], user.id)
      .run();
    if (!result.meta.changes) throw new ApiError(404, "PASSKEY_NOT_FOUND", "패스키를 찾을 수 없습니다.");
    await write_audit(env.DB, org.id, user.id, user.display_name, "admin.passkey_remove", user.display_name, user.id);
    return Response.json({ ok: true });
  }

  if (request.method === "POST" && path === "/api/admin/me/kakao") {
    if (!kakao_ready(env, methods)) assert_method([], "kakao");
    const body = await read_json_body(request);
    const kakao_id = await verify_kakao_code(env, clean_text(body.code, 1024), clean_text(body.redirect_uri, 300));
    const taken = await env.DB.prepare("SELECT id FROM admin_users WHERE kakao_id = ? AND id <> ?").bind(kakao_id, user.id).first<{ id: string }>();
    if (taken) throw new ApiError(409, "KAKAO_TAKEN", "이 카카오 계정은 다른 관리자 계정에 연결되어 있습니다.");
    await env.DB.prepare("UPDATE admin_users SET kakao_id = ?, updated_at = ? WHERE id = ?").bind(kakao_id, new Date().toISOString(), user.id).run();
    await write_audit(env.DB, org.id, user.id, user.display_name, "admin.kakao_link", user.display_name, user.id);
    return Response.json({ ok: true });
  }

  if (request.method === "DELETE" && path === "/api/admin/me/kakao") {
    await env.DB.prepare("UPDATE admin_users SET kakao_id = NULL, updated_at = ? WHERE id = ?").bind(new Date().toISOString(), user.id).run();
    await write_audit(env.DB, org.id, user.id, user.display_name, "admin.kakao_unlink", user.display_name, user.id);
    return Response.json({ ok: true });
  }

  if (request.method === "POST" && path === "/api/admin/me/google") {
    if (!google_ready(env, methods)) assert_method([], "google");
    const body = await read_json_body(request);
    const identity = await verify_google_id_token(String(body.credential ?? ""), google_audiences(env));
    const taken = await env.DB.prepare("SELECT id FROM admin_users WHERE google_sub = ? AND id <> ?")
      .bind(identity.sub, user.id)
      .first<{ id: string }>();
    if (taken) throw new ApiError(409, "GOOGLE_TAKEN", "이 Google 계정은 다른 관리자 계정에 연결되어 있습니다.");
    await env.DB.prepare("UPDATE admin_users SET google_sub = ?, updated_at = ? WHERE id = ?")
      .bind(identity.sub, new Date().toISOString(), user.id)
      .run();
    await write_audit(env.DB, org.id, user.id, user.display_name, "admin.google_link", user.display_name, user.id);
    return Response.json({ ok: true });
  }

  if (request.method === "DELETE" && path === "/api/admin/me/google") {
    await env.DB.prepare("UPDATE admin_users SET google_sub = NULL, updated_at = ? WHERE id = ?")
      .bind(new Date().toISOString(), user.id)
      .run();
    await write_audit(env.DB, org.id, user.id, user.display_name, "admin.google_unlink", user.display_name, user.id);
    return Response.json({ ok: true });
  }

  return null;
}

async function handle_owner(request: Request, env: Env, path: string): Promise<Response | null> {
  const admin = await require_admin(request, env, ["owner"]);
  if (request.method !== "GET") await assert_recent_admin(request, env);
  const org = await require_org(env.DB);
  const methods = parse_login_methods(org);

  if (request.method === "GET" && path === "/api/admin/login-methods") {
    return Response.json({ methods, google_configured: Boolean(env.GOOGLE_CLIENT_ID), kakao_configured: Boolean(kakao_client_id(env)) });
  }

  if (request.method === "PATCH" && path === "/api/admin/login-methods") {
    const body = await read_json_body(request);
    const wanted = Array.isArray(body.methods) ? LOGIN_METHODS.filter((m) => (body.methods as unknown[]).includes(m)) : [];
    if (!wanted.length) throw new ApiError(400, "NO_LOGIN_METHOD", "로그인 방식은 한 가지 이상 켜 두어야 합니다.");
    // 바꾼 뒤에도 지금 소유자가 들어올 방법이 남아 있어야 합니다(스스로 잠기는 일 방지).
    const me = await find_user(env.DB, admin.admin_id);
    if (!(await usable_methods(env.DB, me, wanted, env)).length) {
      throw new ApiError(
        400,
        "WOULD_LOCK_OUT",
        "이대로 바꾸면 지금 계정으로 다시 들어올 방법이 없습니다. 먼저 남겨 둘 방식으로 내 로그인 방법을 등록해 주세요.",
      );
    }
    await env.DB.prepare("UPDATE organizations SET login_methods_json = ?, updated_at = ? WHERE id = ?")
      .bind(JSON.stringify(wanted), new Date().toISOString(), org.id)
      .run();
    await write_audit(env.DB, org.id, admin.admin_id, admin.display_name, "org.login_methods", org.name, org.id, wanted.join(","));
    return Response.json({ methods: wanted, google_configured: Boolean(env.GOOGLE_CLIENT_ID), kakao_configured: Boolean(kakao_client_id(env)) });
  }

  if (request.method === "GET" && path === "/api/admin/accounts") {
    const rows = await env.DB.prepare(
      `SELECT u.*, (SELECT COUNT(*) FROM admin_passkeys p WHERE p.admin_id = u.id) AS passkeys
       FROM admin_users u WHERE u.org_id = ? ORDER BY u.created_at ASC`,
    )
      .bind(org.id)
      .all<AdminUserRow & { passkeys: number }>();
    return Response.json({ accounts: rows.results.map(serialize_account), current_admin_id: admin.admin_id });
  }

  // 관리자로 지정: 승인된 식구 중에서 고릅니다. 해제했던 분이면 그 계정을 다시 켭니다.
  if (request.method === "POST" && path === "/api/admin/accounts") {
    const body = await read_json_body(request);
    const role = clean_role(body.role);
    const visitor = await env.DB.prepare("SELECT * FROM visitors WHERE id = ? AND org_id = ? AND deleted_at IS NULL AND id <> 'tester_sample_qr'")
      .bind(clean_text(body.visitor_id, 64), org.id)
      .first<VisitorRow & { google_sub: string | null; kakao_id: string | null }>();
    if (!visitor) throw new ApiError(404, "MEMBER_NOT_FOUND", "식구 명단에서 찾을 수 없습니다. 먼저 식구로 등록해 주세요.");
    if (visitor.approval_status !== "approved") throw new ApiError(400, "MEMBER_PENDING", "승인을 기다리는 분입니다. 식구 명단에서 먼저 승인해 주세요.");
    const before = await env.DB.prepare("SELECT * FROM admin_users WHERE visitor_id = ?").bind(visitor.id).first<AdminUserRow>();
    if (before && !before.disabled_at) throw new ApiError(409, "ALREADY_ADMIN", "이미 관리자인 분입니다.");
    const same_login = await env.DB.prepare("SELECT display_name FROM admin_users WHERE id <> ? AND (google_sub = ? OR kakao_id = ?)")
      .bind(before?.id ?? "", visitor.google_sub, visitor.kakao_id)
      .first<{ display_name: string }>();
    if (same_login) throw new ApiError(409, "ALREADY_ADMIN", `같은 소셜 로그인을 쓰는 관리자 계정(${same_login.display_name})이 이미 있습니다.`);

    const now = new Date().toISOString();
    const id = before?.id ?? crypto.randomUUID();
    const name = visitor_name(visitor).slice(0, 60);
    await (before
      ? env.DB.prepare(
          "UPDATE admin_users SET role = ?, display_name = ?, disabled_at = NULL, google_sub = COALESCE(google_sub, ?), kakao_id = COALESCE(kakao_id, ?), updated_at = ? WHERE id = ?",
        ).bind(role, name, visitor.google_sub, visitor.kakao_id, now, id)
      : env.DB.prepare(
          `INSERT INTO admin_users (id, org_id, email, display_name, role, password_salt, password_hash, google_sub, kakao_id, visitor_id, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, '', '', ?, ?, ?, ?, ?)`,
        ).bind(id, org.id, no_email_for(visitor.id), name, role, visitor.google_sub, visitor.kakao_id, visitor.id, now, now)
    ).run();
    const user = await find_user(env.DB, id);
    const ways = await usable_methods(env.DB, user, methods, env);
    // 이미 로그인할 방법(식구 앱의 소셜 로그인 등)이 있으면 일회용 코드가 필요 없습니다.
    const invite = ways.length ? null : await issue_invite(env.DB, user, admin.admin_id);
    await write_audit(env.DB, org.id, admin.admin_id, admin.display_name, "admin.create", name, id, role);
    return Response.json({ account: serialize_account({ ...user, passkeys: await passkey_count(env.DB, id) }), ways, invite }, { status: 201 });
  }

  const match = /^\/api\/admin\/accounts\/([0-9a-f-]{36})(?:\/(reset-login))?$/.exec(path);
  if (!match) return null;
  const target = await find_user(env.DB, match[1] ?? "");
  if (target.org_id !== org.id) throw new ApiError(404, "ACCOUNT_NOT_FOUND", "관리자 계정을 찾을 수 없습니다.");
  const is_self = target.id === admin.admin_id;

  if (request.method === "PATCH" && !match[2]) {
    const body = await read_json_body(request);
    const role = body.role !== undefined ? clean_role(body.role) : target.role;
    const display_name = body.display_name !== undefined ? clean_text(body.display_name, 60) || target.display_name : target.display_name;
    const disabled = body.disabled !== undefined ? Boolean(body.disabled) : Boolean(target.disabled_at);
    const session_before = effective_session_minutes(target.session_minutes);
    const session_minutes = body.session_minutes !== undefined ? clean_session_minutes(body.session_minutes) : session_before;
    if (is_self && (role !== "owner" || disabled)) {
      throw new ApiError(400, "SELF_CHANGE", "내 계정의 역할을 낮추거나 멈출 수 없습니다. 다른 소유자에게 요청해 주세요.");
    }
    const losing_owner = target.role === "owner" && !target.disabled_at && (role !== "owner" || disabled);
    if (losing_owner && (await active_owner_count(env.DB, org.id)) <= 1) {
      throw new ApiError(400, "LAST_OWNER", "소유자는 한 명 이상 있어야 합니다.");
    }
    const now = new Date().toISOString();
    await env.DB.batch([
      env.DB.prepare(
        "UPDATE admin_users SET role = ?, display_name = ?, disabled_at = ?, session_minutes = ?, updated_at = ? WHERE id = ?",
      ).bind(role, display_name, disabled ? target.disabled_at ?? now : null, session_minutes, now, target.id),
      // 역할이 바뀌거나 멈추면 열려 있던 로그인을 끊습니다.
      ...(role !== target.role || disabled ? [env.DB.prepare("DELETE FROM admin_sessions WHERE admin_id = ?").bind(target.id)] : []),
      ...(disabled ? [env.DB.prepare("DELETE FROM admin_invites WHERE admin_id = ?").bind(target.id)] : []),
    ]);
    const account_changed = role !== target.role || display_name !== target.display_name || disabled !== Boolean(target.disabled_at);
    if (account_changed) {
      await write_audit(env.DB, org.id, admin.admin_id, admin.display_name, "admin.update", display_name, target.id,
        `${role}${disabled ? ",disabled" : ""}`);
    }
    if (session_minutes !== session_before) {
      await write_audit(env.DB, org.id, admin.admin_id, admin.display_name, "admin.session_minutes", display_name, target.id,
        `${format_session_minutes(session_before)} → ${format_session_minutes(session_minutes)}`);
    }
    return Response.json({ ok: true });
  }

  if (request.method === "POST" && match[2] === "reset-login") {
    if (is_self) throw new ApiError(400, "SELF_CHANGE", "내 로그인은 「내 정보·보안」에서 바꿔 주세요.");
    // 인수인계·기기 분실: 비밀번호·패스키·Google·카카오 연결을 모두 지우고 새 일회용 코드를 줍니다.
    const now = new Date().toISOString();
    await env.DB.batch([
      env.DB.prepare(
        "UPDATE admin_users SET password_salt = '', password_hash = '', google_sub = NULL, kakao_id = NULL, must_change_password = 0, updated_at = ? WHERE id = ?",
      ).bind(now, target.id),
      env.DB.prepare("DELETE FROM admin_passkeys WHERE admin_id = ?").bind(target.id),
      env.DB.prepare("DELETE FROM admin_sessions WHERE admin_id = ?").bind(target.id),
    ]);
    const invite = await issue_invite(env.DB, target, admin.admin_id);
    await write_audit(env.DB, org.id, admin.admin_id, admin.display_name, "admin.reset_login", target.display_name, target.id);
    return Response.json({ invite });
  }

  return null;
}

