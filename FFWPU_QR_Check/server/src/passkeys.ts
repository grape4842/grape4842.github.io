// 패스키(Face ID·지문·화면 잠금): 관리자와 식구님이 같은 코드를 씁니다. 표와 주인 칸만 다릅니다.
// 누가 부를 수 있는지, 틀린 횟수 제한, 감사 로그는 부르는 쪽(admin_auth.ts, pass.ts)에서 정합니다.
import {
  generateAuthenticationOptions,
  generateRegistrationOptions,
  verifyAuthenticationResponse,
  verifyRegistrationResponse,
  type AuthenticationResponseJSON,
  type RegistrationResponseJSON,
} from "@simplewebauthn/server";
import { clean_text, count_rate_request } from "./security";
import { ApiError, type Env } from "./types";

export type PasskeyKind = "admin" | "member";
type PasskeyRow = { id: string; owner_id: string; public_key: string; counter: number; transports_json: string };

const TABLES = {
  admin: { table: "admin_passkeys", owner: "admin_id", rp_name: "QR 출석 관리자" },
  member: { table: "visitor_passkeys", owner: "visitor_id", rp_name: "QR 출석" },
} as const;
const OPTIONS_RATE_POLICY = { max_attempts: 30, window_ms: 600_000, lock_ms: 600_000 };
const CHALLENGE_MINUTES = 5;
const MAX_PASSKEYS = 10;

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

/** 챌린지를 받은 사람과 쓰는 사람이 같아야 합니다. 로그인 전(owner_id 없음)이면 종류만 봅니다. */
const challenge_scope = (kind: PasskeyKind, owner_id: string | null): string => `${kind}:${owner_id ?? ""}`;

async function save_challenge(db: D1Database, challenge: string, purpose: "register" | "login", scope: string): Promise<void> {
  await db
    .prepare("INSERT INTO webauthn_challenges (challenge, purpose, admin_id, expires_at) VALUES (?, ?, ?, ?)")
    .bind(challenge, purpose, scope, new Date(Date.now() + CHALLENGE_MINUTES * 60_000).toISOString())
    .run();
}

/** 챌린지는 한 번만 쓸 수 있습니다. 지운 줄이 있을 때만 통과라 동시에 두 번 보내도 한 번만 됩니다. */
async function take_challenge(db: D1Database, challenge: string, purpose: "register" | "login", scope: string): Promise<boolean> {
  const result = await db
    .prepare("DELETE FROM webauthn_challenges WHERE challenge = ? AND purpose = ? AND admin_id = ? AND expires_at > ?")
    .bind(challenge, purpose, scope, new Date().toISOString())
    .run();
  return Boolean(result.meta.changes);
}

async function passkey_ids(db: D1Database, kind: PasskeyKind, owner_id: string): Promise<Array<{ id: string }>> {
  const { table, owner } = TABLES[kind];
  return (await db.prepare(`SELECT id FROM ${table} WHERE ${owner} = ?`).bind(owner_id).all<{ id: string }>()).results;
}

export async function passkey_count(db: D1Database, kind: PasskeyKind, owner_id: string): Promise<number> {
  return (await passkey_ids(db, kind, owner_id)).length;
}

export async function list_passkeys(db: D1Database, kind: PasskeyKind, owner_id: string) {
  const { table, owner } = TABLES[kind];
  const rows = await db
    .prepare(`SELECT id, label, created_at, last_used_at FROM ${table} WHERE ${owner} = ? ORDER BY created_at ASC`)
    .bind(owner_id)
    .all<{ id: string; label: string; created_at: string; last_used_at: string | null }>();
  return rows.results.map((p) => ({ ...p, id_hint: p.id.slice(-6) }));
}

/**
 * 로그인·본인 재확인 준비. owner_id가 있으면 그 사람의 패스키만 받고, 없으면 기기에 저장된 목록에서 고르게 합니다.
 * 준비 요청도 횟수를 셉니다(봇이 챌린지를 대량으로 만들어 DB를 채우지 못하게).
 */
export async function passkey_login_options(request: Request, env: Env, kind: PasskeyKind, owner_id: string | null, rate_id: string): Promise<Response> {
  await count_rate_request(env.DB, `passkey_options:${kind}:${rate_id}`, OPTIONS_RATE_POLICY);
  const options = await generateAuthenticationOptions({
    rpID: webauthn_origin(request).rp_id,
    userVerification: "required",
    ...(owner_id ? { allowCredentials: await passkey_ids(env.DB, kind, owner_id) } : {}),
  });
  await save_challenge(env.DB, options.challenge, "login", challenge_scope(kind, owner_id));
  return Response.json({ options });
}

/** 패스키 응답을 확인해 주인의 id를 돌려줍니다. 등록되지 않았거나 확인하지 못하면 null 입니다. */
export async function verify_passkey(request: Request, env: Env, kind: PasskeyKind, owner_id: string | null, raw: unknown): Promise<string | null> {
  const response = raw as AuthenticationResponseJSON | undefined;
  if (!response || typeof response.id !== "string") throw new ApiError(400, "INVALID_PASSKEY", "패스키 응답이 올바르지 않습니다.");
  const { table, owner } = TABLES[kind];
  const passkey = await env.DB.prepare(`SELECT id, ${owner} AS owner_id, public_key, counter, transports_json FROM ${table} WHERE id = ?`)
    .bind(clean_text(response.id, 512))
    .first<PasskeyRow>();
  if (!passkey || (owner_id && passkey.owner_id !== owner_id)) return null;
  const { origin, rp_id } = webauthn_origin(request);
  const result = await verifyAuthenticationResponse({
    response,
    expectedChallenge: (challenge) => take_challenge(env.DB, challenge, "login", challenge_scope(kind, owner_id)),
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
  if (!result?.verified) return null;
  await env.DB.prepare(`UPDATE ${table} SET counter = ?, last_used_at = ? WHERE id = ?`)
    .bind(result.authenticationInfo.newCounter, new Date().toISOString(), passkey.id)
    .run();
  return passkey.owner_id;
}

/** 등록 준비. name은 기기의 패스키 목록에 보이는 이름이고 서버에는 남지 않습니다. */
export async function passkey_register_options(
  request: Request, env: Env, kind: PasskeyKind, owner: { id: string; name: string; display_name: string },
): Promise<Response> {
  await count_rate_request(env.DB, `passkey_options:${kind}:${owner.id}`, OPTIONS_RATE_POLICY);
  const own = await passkey_ids(env.DB, kind, owner.id);
  if (own.length >= MAX_PASSKEYS) throw new ApiError(400, "TOO_MANY_PASSKEYS", `패스키는 ${MAX_PASSKEYS}개까지 등록할 수 있습니다. 쓰지 않는 것을 먼저 삭제해 주세요.`);
  const options = await generateRegistrationOptions({
    rpName: TABLES[kind].rp_name,
    rpID: webauthn_origin(request).rp_id,
    userName: owner.name,
    userDisplayName: owner.display_name,
    userID: new TextEncoder().encode(owner.id),
    attestationType: "none",
    excludeCredentials: own,
    authenticatorSelection: { residentKey: "required", userVerification: "required" },
  });
  await save_challenge(env.DB, options.challenge, "register", challenge_scope(kind, owner.id));
  return Response.json({ options });
}

/** 새 패스키를 확인하고 저장합니다. 저장한 이름을 돌려줍니다. */
export async function save_passkey(
  request: Request, env: Env, kind: PasskeyKind, org_id: string, owner_id: string, body: Record<string, unknown>,
): Promise<string> {
  const response = body.response as RegistrationResponseJSON | undefined;
  if (!response || typeof response.id !== "string") throw new ApiError(400, "INVALID_PASSKEY", "패스키 응답이 올바르지 않습니다.");
  const { origin, rp_id } = webauthn_origin(request);
  const result = await verifyRegistrationResponse({
    response,
    expectedChallenge: (challenge) => take_challenge(env.DB, challenge, "register", challenge_scope(kind, owner_id)),
    expectedOrigin: origin,
    expectedRPID: rp_id,
    requireUserVerification: true,
  }).catch(() => null);
  if (!result?.verified) throw new ApiError(400, "PASSKEY_NOT_SAVED", "패스키를 확인하지 못했습니다. 다시 시도해 주세요.");
  const { credential } = result.registrationInfo;
  const label = clean_text(body.label, 40) || "패스키";
  const { table, owner } = TABLES[kind];
  await env.DB.prepare(`INSERT INTO ${table} (id, ${owner}, org_id, public_key, counter, transports_json, label, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`)
    .bind(credential.id, owner_id, org_id, bytes_to_base64url(credential.publicKey), credential.counter, JSON.stringify(credential.transports ?? []), label, new Date().toISOString())
    .run();
  return label;
}

export async function delete_passkey(db: D1Database, kind: PasskeyKind, owner_id: string, passkey_id: string): Promise<void> {
  const { table, owner } = TABLES[kind];
  const result = await db.prepare(`DELETE FROM ${table} WHERE id = ? AND ${owner} = ?`).bind(passkey_id, owner_id).run();
  if (!result.meta.changes) throw new ApiError(404, "PASSKEY_NOT_FOUND", "패스키를 찾을 수 없습니다.");
}
