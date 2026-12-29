import { handle_notice_setting, notify_admins, notify_member } from "../notices";
import { delete_passkey, list_passkeys, passkey_count, passkey_login_options, passkey_register_options, save_passkey, verify_passkey } from "../passkeys";
import { avatar_images, avatar_settings, save_avatar, save_theme_color } from "../profile_icons";
import {
  change_request_values,
  create_visitor_device_binding,
  ensure_schedule_occurrence,
  is_schedule_open_now,
  is_schedule_open_for_place_qr,
  nearest_schedule_today,
  next_place_qr_schedule,
  place_qr_open_before_min,
  perform_check_in,
  require_org,
  require_visitor_device,
  serialize_visitor,
  mask_citizen_no,
  visitor_name,
  write_audit,
} from "../db";
import {
  assert_rate_limit,
  clean_birth_date,
  clean_locale,
  clean_phone,
  clean_text,
  clear_rate_limit,
  create_qr_token,
  create_short_code,
  count_rate_request,
  get_client_key,
  mask_name,
  mask_phone,
  random_hex,
  is_recently_verified,
  read_json_body,
  record_rate_failure,
  sha256_hex,
  assert_human,
} from "../security";
import { verify_google_id_token } from "../google";
import { kakao_client_id, verify_kakao_code } from "../kakao";
import { ADMIN_ONLY_PROFILE_KEYS, ApiError, SELF_EDITABLE_PROFILE_KEYS, type ChangeRequestRow, type Env, type PlaceRow, type ScheduleRow, type VisitorRow } from "../types";

type FamilyRow = Pick<VisitorRow, "id" | "profile_data_json" | "family_relation" | "avatar_icon" | "avatar_color" | "avatar_icon_color">;
/** 보호자 확인(이름·번호 끝 4자리)의 시도 제한 */
const LOOKUP_RATE_POLICY = { max_attempts: 5, window_ms: 300_000, lock_ms: 30_000 };
const CLAIM_RATE_POLICY = { max_attempts: 10, window_ms: 600_000, lock_ms: 600_000 };
const PLACE_CODE_WINDOW_MS = 120_000;
/** 본인 등록: 교회 와이파이 한 곳에서 여러 식구가 함께 등록해도 넉넉한 수준, 넘으면 30분 잠금 */
const REGISTER_RATE_POLICY = { max_attempts: 30, window_ms: 3_600_000, lock_ms: 1_800_000 };
/** 승인 대기 등록 상한: 이보다 많으면 봇 공격으로 보고 새 본인 등록을 멈춥니다 */
const MAX_PENDING_REGISTRATIONS = 300;
/** 본인 정보 수정 요청: 한 시간에 10번까지 */
const CHANGE_REQUEST_RATE_POLICY = { max_attempts: 10, window_ms: 3_600_000, lock_ms: 1_800_000 };

/** 본인이 만드는 옮기기·가족 코드: 한 시간에 10번까지, 10분 동안 유효 */
const SELF_CODE_RATE_POLICY = { max_attempts: 10, window_ms: 3_600_000, lock_ms: 1_800_000 };
const SELF_CODE_TTL_MS = 10 * 60_000;

/** 담당자 확인 요청: 하루 동안 유효, 교회 전체 대기 100건까지 */
const LINK_REQUEST_TTL_MS = 24 * 3_600_000;
const MAX_PENDING_LINK_REQUESTS = 100;

function clean_device_input(raw: unknown): Record<string, string> {
  const input = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const keys = ["device_id", "platform", "device_model", "device_name", "os_version", "app_version"];
  return Object.fromEntries(keys.map((key) => [key, clean_text(input[key], 128)]));
}

/** 소셜 로그인: 회사마다 저장하는 칸만 다르고 규칙은 같습니다. 계정 고유번호만 저장합니다. */
type SocialProvider = "google" | "kakao";
const SOCIAL_COLUMNS: Record<SocialProvider, "google_sub" | "kakao_id"> = { google: "google_sub", kakao: "kakao_id" };
const SOCIAL_LABELS: Record<SocialProvider, string> = { google: "Google", kakao: "카카오" };

function social_client_id(env: Env, provider: SocialProvider): string | null {
  if (provider === "google") return env.GOOGLE_CLIENT_ID || null;
  return kakao_client_id(env);
}

async function verify_social_id(env: Env, provider: SocialProvider, body: Record<string, unknown>): Promise<string> {
  const client_id = social_client_id(env, provider);
  if (!client_id) throw new ApiError(404, "SOCIAL_LOGIN_OFF", `${SOCIAL_LABELS[provider]} 로그인을 쓰지 않는 교회입니다.`);
  if (provider === "google") return (await verify_google_id_token(String(body.credential ?? ""), client_id)).sub;
  return verify_kakao_code(env, clean_text(body.code, 1024), clean_text(body.redirect_uri, 300));
}

/**
 * 식구님은 비밀번호가 없습니다. 패스키와 연결한 Google·카카오로 확인하고, 소셜 로그인이 없으면 등록된 생년월일·전화번호도 받습니다.
 * 패스키만 있는 분에게 생년월일·전화번호를 남겨 두는 까닭: 휴대폰에서 패스키를 지우면 확인할 방법이 없어 스스로 잠깁니다.
 */
type ReauthWay = SocialProvider | "passkey" | "birth" | "phone";
async function reauth_ways(env: Env, visitor: VisitorRow): Promise<ReauthWay[]> {
  const passkey = (await passkey_count(env.DB, "member", visitor.id)) ? ["passkey" as const] : [];
  const social = (["google", "kakao"] as const).filter((provider) => visitor[SOCIAL_COLUMNS[provider]] && social_client_id(env, provider));
  if (social.length) return [...passkey, ...social];
  return [...passkey, ...(visitor.birth_date ? ["birth" as const] : []), ...(get_last_four_digits(visitor.contact_phone).length === 4 ? ["phone" as const] : [])];
}

/** 중요한 동작 앞의 본인 재확인. 확인할 정보가 하나도 없는 분은 지나갑니다(담당자가 등록만 해 둔 경우). */
async function assert_recent_member(env: Env, device_row_id: string, visitor: VisitorRow): Promise<void> {
  const device = await env.DB.prepare("SELECT COALESCE(verified_at, bound_at) AS verified_at FROM visitor_devices WHERE id = ?")
    .bind(device_row_id)
    .first<{ verified_at: string }>();
  if (device && is_recently_verified(device.verified_at)) return;
  if ((await reauth_ways(env, visitor)).length) throw new ApiError(403, "REAUTH_REQUIRED", "중요한 작업이라 본인 확인이 한 번 더 필요합니다.");
}

/** 기기 비밀값으로 확인한 본인의 정보 */
async function require_own_visitor(request: Request, env: Env) {
  const ctx = await require_visitor_device(request, env);
  const org = await require_org(env.DB);
  const visitor = await env.DB.prepare("SELECT * FROM visitors WHERE id = ? AND org_id = ? AND deleted_at IS NULL")
    .bind(ctx.visitor_id, org.id)
    .first<VisitorRow>();
  if (!visitor) throw new ApiError(404, "VISITOR_NOT_FOUND", "패스를 찾을 수 없습니다.");
  return { visitor, org, ctx };
}

/** 요청 본문에서 고칠 수 있는 항목만 골라 정리합니다(허용 목록 밖의 키는 버림). */
function clean_self_changes(body: Record<string, unknown>): Record<string, string> {
  const out: Record<string, string> = {};
  // 생년월일·전화번호는 본인 확인에 쓰이므로 지울 수 없습니다(빈 값이면 바꾸지 않음).
  const birth_date = clean_birth_date(body.birth_date);
  if (birth_date) {
    if (birth_date > new Date().toISOString().slice(0, 10)) throw new ApiError(400, "INVALID_BIRTH_DATE", "생년월일이 오늘보다 늦습니다.");
    out.birth_date = birth_date;
  }
  const contact_phone = clean_phone(body.contact_phone);
  if (contact_phone) out.contact_phone = contact_phone;
  const raw = body.profile_data;
  if (!raw || typeof raw !== "object") return out;
  for (const key of SELF_EDITABLE_PROFILE_KEYS) {
    const value = (raw as Record<string, unknown>)[key];
    if (value === undefined) continue;
    // 이름은 지울 수 없습니다(빈 값이면 바꾸지 않음).
    if (key === "f_name") {
      const name = clean_text(value, 40);
      if (name) out[key] = name;
      continue;
    }
    // 국민증번호는 본인 기기에 전체가 보이지 않으므로, 빈 값이면 바꾸지 않습니다.
    if (key === "f_citizen_no" && !clean_text(value, 120)) continue;
    out[key] = clean_text(value, 120);
  }
  return out;
}

function serialize_change_request(row: ChangeRequestRow | null) {
  if (!row) return null;
  const changes = JSON.parse(row.changes_json) as Record<string, string>;
  if (changes.contact_phone) changes.contact_phone = mask_phone(changes.contact_phone);
  if (changes.f_citizen_no) changes.f_citizen_no = mask_citizen_no(changes.f_citizen_no);
  return {
    id: row.id,
    status: row.status,
    changes,
    created_at: row.created_at,
    decided_at: row.decided_at,
    reject_reason: row.reject_reason,
  };
}

function normalize_person_name(name: string): string {
  return name.normalize("NFC").replace(/\s+/g, "").toLowerCase();
}

function get_last_four_digits(phone: string | null): string {
  const digits = (phone ?? "").replace(/\D/g, "");
  return digits.length >= 4 ? digits.slice(-4) : "";
}

function parse_place_qr(value: string): { place_token: string; minute_code: string | null } | null {
  const trimmed = value.trim();
  const match = /^QRCHECK:PLACE:([A-Za-z0-9_-]+)(?::(\d{6,12}))?$/.exec(trimmed);
  if (!match?.[1]) return null;
  return { place_token: match[1], minute_code: match[2] ?? null };
}

function is_minute_code_fresh(minute_code: string | null, now: Date): boolean {
  if (!minute_code || !/^\d+$/.test(minute_code)) return false;
  const current = Math.floor(now.getTime() / 60_000);
  const code_num = Number(minute_code);
  return Math.abs(current - code_num) <= Math.ceil(PLACE_CODE_WINDOW_MS / 60_000);
}

export async function handle_pass(request: Request, env: Env, path: string): Promise<Response | null> {
  if (request.method === "POST" && path === "/api/pass/register") {
    const org = await require_org(env.DB);
    // 봇이 가짜 등록으로 명단을 채우지 못하게: 같은 곳(교회 와이파이 포함)에서 1시간에 30번까지만 받습니다.
    await count_rate_request(env.DB, `register:${await get_client_key(request, env)}`, REGISTER_RATE_POLICY);
    const body = await read_json_body(request, 16_000);
    await assert_human(request, env, body.turnstile_token, "pass_register");
    // 함정 칸(website): 사람에게는 보이지 않는 칸이라 값이 있으면 자동 입력 봇입니다.
    if (clean_text(body.website, 200)) {
      throw new ApiError(400, "REGISTER_REJECTED", "등록을 처리하지 못했습니다. 담당자에게 문의해 주세요.");
    }
    // 승인 대기 명단이 비정상적으로 많으면 새 본인 등록을 잠시 멈춥니다(관리자가 정리 후 다시 열림).
    const pending_row = await env.DB.prepare(
      "SELECT COUNT(*) AS cnt FROM visitors WHERE org_id = ? AND approval_status = 'pending' AND approval_reason IS NOT NULL AND deleted_at IS NULL", // 엑셀로 넣은 분은 세지 않습니다
    )
      .bind(org.id)
      .first<{ cnt: number }>();
    if ((pending_row?.cnt ?? 0) >= MAX_PENDING_REGISTRATIONS) {
      throw new ApiError(429, "TOO_MANY_PENDING", "승인을 기다리는 등록이 많아 잠시 받을 수 없습니다. 담당자에게 말씀해 주세요.");
    }
    const profile_raw = body.profile_data && typeof body.profile_data === "object" ? (body.profile_data as Record<string, unknown>) : {};
    const profile_data: Record<string, string> = {};
    for (const [k, v] of Object.entries(profile_raw)) {
      const clean_k = clean_text(k, 40);
      const clean_v = clean_text(v, 120);
      if (clean_k && clean_v && !ADMIN_ONLY_PROFILE_KEYS.includes(clean_k)) profile_data[clean_k] = clean_v;
    }
    if (!profile_data.f_name) throw new ApiError(400, "NAME_REQUIRED", "이름을 입력해 주세요.");

    const contact_phone = clean_phone(body.contact_phone);
    const contact_phone_alt = clean_phone(body.contact_phone_alt);
    const contact_note = clean_text(body.contact_note, 60) || null;
    const birth_date = clean_birth_date(body.birth_date);
    const preferred_locale = clean_locale(body.preferred_locale);
    const approval_reason = body.approval_reason === "minor" ? "minor" : "self";
    const consents_raw = Array.isArray(body.consents) ? body.consents : [];
    const consents = consents_raw.filter(
      (c): c is "personal_info" | "sensitive_info" | "guardian" =>
        c === "personal_info" || c === "sensitive_info" || c === "guardian",
    );
    if (!consents.includes("personal_info") || !consents.includes("sensitive_info")) {
      throw new ApiError(400, "CONSENT_REQUIRED", "필수 개인정보 및 민감정보 동의가 필요합니다.");
    }

    const now = new Date().toISOString();
    const visitor_id = crypto.randomUUID();
    const qr_token = create_qr_token();
    const stmts: D1PreparedStatement[] = [
      env.DB.prepare(
        `INSERT INTO visitors (id, org_id, qr_token, qr_token_issued_at, profile_data_json, preferred_locale, contact_phone, contact_phone_alt, contact_note, birth_date, approval_status, approval_reason, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?, ?)`,
      ).bind(
        visitor_id,
        org.id,
        qr_token,
        now,
        JSON.stringify(profile_data),
        preferred_locale,
        contact_phone,
        contact_phone_alt,
        contact_note,
        birth_date,
        approval_reason,
        now,
        now,
      ),
    ];
    for (const c_type of consents) {
      stmts.push(
        env.DB.prepare(
          "INSERT INTO consents (id, visitor_id, consent_type, policy_version, agreed_at) VALUES (?, ?, ?, ?, ?)",
        ).bind(crypto.randomUUID(), visitor_id, c_type, org.privacy_policy_version, now),
      );
    }
    await env.DB.batch(stmts);

    const device_input = (body.device && typeof body.device === "object" ? body.device : {}) as Record<string, unknown>;
    const { device_secret } = await create_visitor_device_binding(env.DB, org, visitor_id, device_input);
    const created = await env.DB.prepare("SELECT * FROM visitors WHERE id = ?").bind(visitor_id).first<VisitorRow>();
    await write_audit(
      env.DB,
      org.id,
      null,
      "본인 등록",
      "visitor.create",
      mask_name(profile_data.f_name),
      visitor_id,
      "본인 등록 (승인 대기)",
    );
    await notify_admins(request, env, org.id, "newcomer");

    return Response.json(
      {
        device_secret,
        visitor: created ? serialize_visitor(created, false) : null,
      },
      { status: 201 },
    );
  }

  // 담당자 확인: 이름과 확인 정보로 요청만 남깁니다. 맞는 분이 있는지는 알려 주지 않습니다(명단 캐내기 방지).
  if (request.method === "POST" && path === "/api/pass/link-request") {
    const org = await require_org(env.DB);
    await count_rate_request(env.DB, `link_request:${await get_client_key(request, env)}`, REGISTER_RATE_POLICY);
    const body = await read_json_body(request);
    await assert_human(request, env, body.turnstile_token, "pass_lookup");
    const typed_name = clean_text(body.name, 80);
    const name = normalize_person_name(typed_name);
    const method = body.method === "birth" ? "birth" : "phone";
    const last_four = clean_text(body.digits, 4).replace(/\D/g, "");
    const birth_date = method === "birth" ? clean_birth_date(body.birth_date) : null;
    if (!name || (method === "phone" && last_four.length !== 4) || (method === "birth" && !birth_date)) {
      throw new ApiError(400, "INVALID_LOOKUP_INPUT", "이름과 확인 정보를 정확히 입력해 주세요.");
    }
    const now = new Date();
    const pending = await env.DB.prepare("SELECT COUNT(*) AS cnt FROM link_requests WHERE org_id = ? AND status = 'pending' AND expires_at > ?")
      .bind(org.id, now.toISOString())
      .first<{ cnt: number }>();
    if ((pending?.cnt ?? 0) >= MAX_PENDING_LINK_REQUESTS) {
      throw new ApiError(429, "TOO_MANY_PENDING", "확인을 기다리는 요청이 많아 잠시 받을 수 없습니다. 담당자에게 말씀해 주세요.");
    }

    const rows = await env.DB.prepare("SELECT * FROM visitors WHERE org_id = ? AND deleted_at IS NULL").bind(org.id).all<VisitorRow>();
    const matches = rows.results.filter((row) => {
      if (normalize_person_name(visitor_name(row)) !== name) return false;
      if (method === "birth") return row.birth_date === birth_date;
      return get_last_four_digits(row.contact_phone) === last_four || get_last_four_digits(row.contact_phone_alt) === last_four;
    });
    const request_secret = random_hex(32);
    const confirm_code = String(crypto.getRandomValues(new Uint32Array(1))[0]! % 10_000).padStart(4, "0");
    const expires_at = new Date(now.getTime() + LINK_REQUEST_TTL_MS).toISOString();
    await env.DB.prepare(
      `INSERT INTO link_requests (id, org_id, secret_hash, confirm_code, typed_name, match_kind, visitor_id, device_json, created_at, expires_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
      .bind(
        crypto.randomUUID(),
        org.id,
        await sha256_hex(request_secret),
        confirm_code,
        typed_name,
        matches.length === 1 ? "one" : matches.length ? "many" : "none",
        matches.length === 1 ? matches[0]!.id : null,
        JSON.stringify(clean_device_input(body.device)),
        now.toISOString(),
        expires_at,
      )
      .run();
    await notify_admins(request, env, org.id, "request");
    return Response.json({ status: "pending", request_secret, confirm_code, expires_at }, { status: 201 });
  }

  // 요청한 휴대폰이 결과를 확인합니다. 승인됐으면 이때 한 번만 연결합니다.
  if (request.method === "POST" && path === "/api/pass/link-request/status") {
    const org = await require_org(env.DB);
    const body = await read_json_body(request);
    const secret_hash = await sha256_hex(clean_text(body.request_secret, 128));
    const row = await env.DB.prepare("SELECT id, visitor_id, device_json, status, expires_at FROM link_requests WHERE secret_hash = ? AND org_id = ?")
      .bind(secret_hash, org.id)
      .first<{ id: string; visitor_id: string | null; device_json: string; status: string; expires_at: string }>();
    if (!row || row.status === "used" || new Date(row.expires_at).getTime() <= Date.now()) return Response.json({ status: "expired" });
    if (row.status !== "approved" || !row.visitor_id) return Response.json({ status: row.status });
    const visitor = await env.DB.prepare("SELECT * FROM visitors WHERE id = ? AND deleted_at IS NULL").bind(row.visitor_id).first<VisitorRow>();
    if (!visitor) return Response.json({ status: "expired" });
    // 동시에 두 번 확인해도 한 번만 연결되게, 먼저 사용 처리한 쪽만 진행합니다.
    const taken = await env.DB.prepare("UPDATE link_requests SET status = 'used' WHERE id = ? AND status = 'approved'").bind(row.id).run();
    if (!taken.meta.changes) return Response.json({ status: "expired" });
    let device_secret: string;
    try {
      ({ device_secret } = await create_visitor_device_binding(env.DB, org, visitor.id, JSON.parse(row.device_json)));
    } catch (error) {
      await env.DB.prepare("UPDATE link_requests SET status = 'approved' WHERE id = ?").bind(row.id).run();
      throw error;
    }
    await write_audit(env.DB, org.id, null, "패스 기기", "pass.link_use", mask_name(visitor_name(visitor)), visitor.id, "담당자 확인으로 연결");
    return Response.json({ status: "found", device_secret, visitor: serialize_visitor(visitor, false) });
  }

  // 소셜 로그인 버튼을 띄울 공개 번호. 설정하지 않은 쪽은 null 입니다.
  if (request.method === "GET" && path === "/api/pass/social") {
    return Response.json({ google_client_id: social_client_id(env, "google"), kakao_client_id: social_client_id(env, "kakao") });
  }

  // 소셜 로그인으로 찾기: 미리 연결해 둔 계정만 됩니다. 이메일이나 이름이 같다고 이어 주지 않습니다.
  const social_match = /^\/api\/pass\/(me\/)?(google|kakao)$/.exec(path);
  if (social_match && !social_match[1] && request.method === "POST") {
    const provider = social_match[2] as SocialProvider;
    const org = await require_org(env.DB);
    const rate_key = `pass_social:${await get_client_key(request, env)}`;
    await assert_rate_limit(env.DB, rate_key, CLAIM_RATE_POLICY);
    const body = await read_json_body(request);
    const social_id = await verify_social_id(env, provider, body).catch(async (error) => {
      await record_rate_failure(env.DB, rate_key, CLAIM_RATE_POLICY);
      throw error;
    });
    const visitor = await env.DB.prepare(`SELECT * FROM visitors WHERE org_id = ? AND ${SOCIAL_COLUMNS[provider]} = ? AND deleted_at IS NULL`)
      .bind(org.id, social_id)
      .first<VisitorRow>();
    if (!visitor) {
      await record_rate_failure(env.DB, rate_key, CLAIM_RATE_POLICY);
      return Response.json({ status: "not_linked" });
    }
    await clear_rate_limit(env.DB, rate_key);
    const { device_secret } = await create_visitor_device_binding(env.DB, org, visitor.id, clean_device_input(body.device));
    await write_audit(env.DB, org.id, null, "패스 기기", "pass.social_use", mask_name(visitor_name(visitor)), visitor.id, `${SOCIAL_LABELS[provider]} 계정으로 연결`);
    return Response.json({ status: "found", device_secret, visitor: serialize_visitor(visitor, false) });
  }

  // 이미 연결된 휴대폰에서 내 계정을 이어 두거나 끊습니다.
  if (social_match?.[1] && (request.method === "POST" || request.method === "DELETE")) {
    const provider = social_match[2] as SocialProvider;
    const column = SOCIAL_COLUMNS[provider];
    const { visitor, org, ctx } = await require_own_visitor(request, env);
    await assert_recent_member(env, ctx.device_row_id, visitor);
    let social_id: string | null = null;
    if (request.method === "POST") {
      await count_rate_request(env.DB, `member_social:${visitor.id}`, SELF_CODE_RATE_POLICY);
      social_id = await verify_social_id(env, provider, await read_json_body(request));
      const taken = await env.DB.prepare(`SELECT id FROM visitors WHERE org_id = ? AND ${column} = ? AND id <> ?`)
        .bind(org.id, social_id, visitor.id)
        .first<{ id: string }>();
      if (taken) throw new ApiError(409, "SOCIAL_TAKEN", `이 ${SOCIAL_LABELS[provider]} 계정은 다른 분의 패스에 연결되어 있습니다.`);
    }
    await env.DB.prepare(`UPDATE visitors SET ${column} = ?, updated_at = ? WHERE id = ?`)
      .bind(social_id, new Date().toISOString(), visitor.id)
      .run();
    await write_audit(env.DB, org.id, null, "식구 본인", social_id ? "pass.social_link" : "pass.social_unlink", mask_name(visitor_name(visitor)), visitor.id, SOCIAL_LABELS[provider]);
    return Response.json({ linked: Boolean(social_id) });
  }

  // 패스키로 로그인: 미리 등록해 둔 지문·얼굴·화면 잠금으로 내 패스를 엽니다.
  if (request.method === "POST" && (path === "/api/pass/passkey/options" || path === "/api/pass/passkey/verify")) {
    const org = await require_org(env.DB);
    const client_key = await get_client_key(request, env);
    const rate_key = `pass_passkey:${client_key}`;
    await assert_rate_limit(env.DB, rate_key, CLAIM_RATE_POLICY);
    if (path === "/api/pass/passkey/options") return passkey_login_options(request, env, "member", null, client_key);
    const body = await read_json_body(request);
    const visitor_id = await verify_passkey(request, env, "member", null, body.response);
    const visitor = await env.DB.prepare("SELECT * FROM visitors WHERE id = ? AND org_id = ? AND deleted_at IS NULL").bind(visitor_id ?? "", org.id).first<VisitorRow>();
    if (!visitor) {
      await record_rate_failure(env.DB, rate_key, CLAIM_RATE_POLICY);
      return Response.json({ status: "not_linked" });
    }
    await clear_rate_limit(env.DB, rate_key);
    const { device_secret } = await create_visitor_device_binding(env.DB, org, visitor.id, clean_device_input(body.device));
    await write_audit(env.DB, org.id, null, "패스 기기", "pass.passkey_use", mask_name(visitor_name(visitor)), visitor.id, "패스키로 연결");
    return Response.json({ status: "found", device_secret, visitor: serialize_visitor(visitor, false) });
  }

  // 내 패스키 보기·등록·삭제. 등록과 삭제는 본인 재확인 뒤에만 합니다.
  const passkey_match = /^\/api\/pass\/me\/passkeys(?:\/([A-Za-z0-9_-]{1,512}))?$/.exec(path);
  if (passkey_match) {
    const { visitor, org, ctx } = await require_own_visitor(request, env);
    const label = mask_name(visitor_name(visitor));
    if (request.method === "GET" && !passkey_match[1]) return Response.json({ passkeys: await list_passkeys(env.DB, "member", visitor.id) });
    await assert_recent_member(env, ctx.device_row_id, visitor);
    if (request.method === "POST" && passkey_match[1] === "options") {
      const name = visitor_name(visitor);
      return passkey_register_options(request, env, "member", { id: visitor.id, name: `${name} (식구님)`, display_name: name });
    }
    if (request.method === "POST" && !passkey_match[1]) {
      const passkey_label = await save_passkey(request, env, "member", org.id, visitor.id, await read_json_body(request));
      await write_audit(env.DB, org.id, null, "식구 본인", "pass.passkey_add", label, visitor.id, passkey_label);
      return Response.json({ ok: true }, { status: 201 });
    }
    if (request.method === "DELETE" && passkey_match[1]) {
      await delete_passkey(env.DB, "member", visitor.id, passkey_match[1]);
      await write_audit(env.DB, org.id, null, "식구 본인", "pass.passkey_remove", label, visitor.id);
      return Response.json({ ok: true });
    }
  }

  if (request.method === "POST" && path === "/api/pass/claim") {
    const org = await require_org(env.DB);
    const client_key = await get_client_key(request, env);
    const rate_key = `claim:${client_key}`;
    await assert_rate_limit(env.DB, rate_key, CLAIM_RATE_POLICY);

    const body = await read_json_body(request);
    await assert_human(request, env, body.turnstile_token, "pass_claim");
    const code = clean_text(body.code, 12).toUpperCase();
    if (!code) throw new ApiError(400, "INVALID_CODE", "코드를 입력해 주세요.");
    const code_hash = await sha256_hex(code);
    const claim = await env.DB.prepare("SELECT * FROM pass_claims WHERE code_hash = ? AND org_id = ?")
      .bind(code_hash, org.id)
      .first<{ code_hash: string; visitor_id: string; expires_at: string; used_at: string | null }>();

    if (!claim) {
      await record_rate_failure(env.DB, rate_key, CLAIM_RATE_POLICY);
      return Response.json({ status: "unknown" });
    }
    if (claim.used_at) return Response.json({ status: "used" });
    if (new Date(claim.expires_at).getTime() <= Date.now()) return Response.json({ status: "expired" });

    const visitor = await env.DB.prepare("SELECT * FROM visitors WHERE id = ? AND deleted_at IS NULL")
      .bind(claim.visitor_id)
      .first<VisitorRow>();
    if (!visitor) return Response.json({ status: "unknown" });

    await clear_rate_limit(env.DB, rate_key);
    await env.DB.prepare("UPDATE pass_claims SET used_at = ? WHERE code_hash = ?").bind(new Date().toISOString(), code_hash).run();
    const device_input = (body.device && typeof body.device === "object" ? body.device : {}) as Record<string, unknown>;
    const { device_secret } = await create_visitor_device_binding(env.DB, org, visitor.id, device_input);
    await write_audit(
      env.DB,
      org.id,
      null,
      "패스 기기",
      "pass.claim_use",
      mask_name(visitor_name(visitor)),
      visitor.id,
      "새 휴대폰에서 패스 받음",
    );

    return Response.json({
      status: "ok",
      device_secret,
      visitor: serialize_visitor(visitor, false),
    });
  }

  if (request.method === "GET" && path === "/api/pass/me") {
    const ctx = await require_visitor_device(request, env);
    const visitor = await env.DB.prepare("SELECT * FROM visitors WHERE id = ? AND deleted_at IS NULL")
      .bind(ctx.visitor_id)
      .first<VisitorRow>();
    if (!visitor) throw new ApiError(404, "VISITOR_NOT_FOUND", "패스를 찾을 수 없습니다.");

    const [logs, family_rows] = await Promise.all([
      env.DB.prepare("SELECT * FROM attendance_logs WHERE visitor_id = ? ORDER BY checked_in_at DESC LIMIT 200")
        .bind(ctx.visitor_id)
        .all(),
      visitor.family_id
        ? env.DB.prepare("SELECT id, profile_data_json, family_relation, avatar_icon, avatar_color, avatar_icon_color FROM visitors WHERE org_id = ? AND family_id = ? AND deleted_at IS NULL")
            .bind(ctx.org_id, visitor.family_id)
            .all<FamilyRow>()
        : Promise.resolve({ results: [] as Array<FamilyRow> }),
    ]);

    const companion_ids = JSON.parse(visitor.companion_ids_json || "[]") as string[];
    return Response.json({
      google_linked: Boolean(visitor.google_sub),
      kakao_linked: Boolean(visitor.kakao_id),
      visitor: serialize_visitor(visitor, false),
      theme_hex: visitor.theme_hex,
      logs: logs.results.map((l: Record<string, unknown>) => ({
        id: l.id,
        org_id: l.org_id,
        visitor_id: l.visitor_id,
        event_id: l.event_id,
        scanned_by: l.scanned_by,
        checked_in_at: l.checked_in_at,
        method: l.method,
        stamp_id: l.stamp_id,
        snapshot_data: JSON.parse(String(l.snapshot_data_json ?? "{}")),
      })),
      family: family_rows.results.map((f) => ({
        id: f.id,
        name: JSON.parse(f.profile_data_json || "{}").f_name ?? "(이름 없음)",
        family_relation: f.family_relation,
        avatar_icon: f.avatar_icon,
        avatar_color: f.avatar_color,
        avatar_icon_color: f.avatar_icon_color,
        is_companion: companion_ids.includes(f.id),
      })),
      avatar_images: await avatar_images(env.DB, ctx.org_id, [visitor.avatar_icon, ...family_rows.results.map((f) => f.avatar_icon)]),
    });
  }

  /* 새 휴대폰으로 옮기기 코드: 지금 쓰는 기기에서 본인이 직접 만듭니다(10분, 한 번). */
  // 로그아웃: 이 기기의 연결만 끊습니다. 다른 기기와 출석 기록은 그대로입니다.
  if (request.method === "POST" && path === "/api/pass/me/logout") {
    const { visitor, org, ctx } = await require_own_visitor(request, env);
    await env.DB.prepare("UPDATE visitor_devices SET revoked_at = ? WHERE id = ?").bind(new Date().toISOString(), ctx.device_row_id).run();
    await write_audit(env.DB, org.id, null, "식구 본인", "pass.logout", mask_name(visitor_name(visitor)), visitor.id, "이 기기에서 로그아웃");
    return Response.json({ ok: true });
  }

  if (request.method === "POST" && path === "/api/pass/me/reauth/passkey") {
    const { visitor } = await require_own_visitor(request, env);
    return passkey_login_options(request, env, "member", visitor.id, visitor.id);
  }

  if (path === "/api/pass/me/reauth" && (request.method === "GET" || request.method === "POST")) {
    const { visitor, ctx } = await require_own_visitor(request, env);
    const ways = await reauth_ways(env, visitor);
    if (request.method === "GET") {
      return Response.json({ ways, google_client_id: social_client_id(env, "google"), kakao_client_id: social_client_id(env, "kakao") });
    }
    const rate_key = `member_reauth:${visitor.id}`;
    await assert_rate_limit(env.DB, rate_key, CLAIM_RATE_POLICY);
    const body = await read_json_body(request);
    const way = ways.find((item) => item === body.way);
    if (!way) throw new ApiError(400, "INVALID_WAY", "이 계정에 등록된 확인 방법이 아닙니다.");
    let is_me = false;
    if (way === "passkey") is_me = (await verify_passkey(request, env, "member", visitor.id, body.response)) === visitor.id;
    else if (way === "birth") is_me = clean_birth_date(body.birth_date) === visitor.birth_date;
    else if (way === "phone") is_me = clean_text(body.digits, 4) === get_last_four_digits(visitor.contact_phone);
    else {
      const social_id = await verify_social_id(env, way, body).catch(async (error) => {
        await record_rate_failure(env.DB, rate_key, CLAIM_RATE_POLICY);
        throw error;
      });
      is_me = social_id === visitor[SOCIAL_COLUMNS[way]];
    }
    if (!is_me) {
      await record_rate_failure(env.DB, rate_key, CLAIM_RATE_POLICY);
      throw new ApiError(403, "REAUTH_FAILED", "등록된 정보와 맞지 않습니다.");
    }
    await clear_rate_limit(env.DB, rate_key);
    await env.DB.prepare("UPDATE visitor_devices SET verified_at = ? WHERE id = ?").bind(new Date().toISOString(), ctx.device_row_id).run();
    return Response.json({ ok: true });
  }

  if (request.method === "POST" && path === "/api/pass/me/claim-code") {
    const { visitor, org, ctx } = await require_own_visitor(request, env);
    await assert_recent_member(env, ctx.device_row_id, visitor);
    await count_rate_request(env.DB, `self_code:${visitor.id}`, SELF_CODE_RATE_POLICY);
    const code = create_short_code(8);
    const expires_at = new Date(Date.now() + SELF_CODE_TTL_MS).toISOString();
    await env.DB.batch([
      env.DB.prepare("DELETE FROM pass_claims WHERE visitor_id = ? AND used_at IS NULL").bind(visitor.id),
      env.DB.prepare("INSERT INTO pass_claims (code_hash, org_id, visitor_id, expires_at) VALUES (?, ?, ?, ?)")
        .bind(await sha256_hex(code), org.id, visitor.id, expires_at),
    ]);
    await write_audit(env.DB, org.id, null, "식구 본인", "pass.claim_create", mask_name(visitor_name(visitor)), visitor.id, "새 휴대폰으로 옮기기");
    return Response.json({ code, expires_at });
  }

  /* 가족 연결 코드 만들기: 상대가 자기 휴대폰에 입력해야 연결되므로 두 사람이 모두 동의한 것이 됩니다. */
  if (request.method === "POST" && path === "/api/pass/me/family-code") {
    const { visitor, org } = await require_own_visitor(request, env);
    if (visitor.approval_status !== "approved") throw new ApiError(403, "NOT_APPROVED", "등록이 승인된 뒤에 가족을 연결할 수 있습니다.");
    await count_rate_request(env.DB, `self_code:${visitor.id}`, SELF_CODE_RATE_POLICY);
    const code = create_short_code(8);
    const expires_at = new Date(Date.now() + SELF_CODE_TTL_MS).toISOString();
    await env.DB.batch([
      env.DB.prepare("DELETE FROM family_codes WHERE visitor_id = ?").bind(visitor.id),
      env.DB.prepare("INSERT INTO family_codes (code_hash, org_id, visitor_id, expires_at) VALUES (?, ?, ?, ?)")
        .bind(await sha256_hex(`family:${code}`), org.id, visitor.id, expires_at),
    ]);
    return Response.json({ code, expires_at });
  }

  if (path === "/api/pass/me/family") {
    const { visitor, org } = await require_own_visitor(request, env);
    const label = mask_name(visitor_name(visitor));

    if (request.method === "POST") {
      if (visitor.approval_status !== "approved") throw new ApiError(403, "NOT_APPROVED", "등록이 승인된 뒤에 가족을 연결할 수 있습니다.");
      // 이미 묶인 가족까지 남의 가족에 딸려 들어가지 않게, 먼저 나온 뒤에만 새로 들어갑니다.
      if (visitor.family_id) throw new ApiError(409, "ALREADY_IN_FAMILY", "이미 연결된 가족이 있습니다. 상대방이 이 휴대폰의 코드를 입력하거나, 먼저 가족에서 나가 주세요.");
      const rate_key = `family:${visitor.id}`;
      await assert_rate_limit(env.DB, rate_key, CLAIM_RATE_POLICY);
      const code = clean_text((await read_json_body(request)).code, 12).toUpperCase().replace(/[^A-Z0-9]/g, "");
      const code_hash = await sha256_hex(`family:${code}`);
      const now_iso = new Date().toISOString();
      const row = await env.DB.prepare("SELECT visitor_id FROM family_codes WHERE code_hash = ? AND org_id = ? AND used_at IS NULL AND expires_at > ?")
        .bind(code_hash, org.id, now_iso)
        .first<{ visitor_id: string }>();
      const other = row
        ? await env.DB.prepare("SELECT * FROM visitors WHERE id = ? AND org_id = ? AND deleted_at IS NULL").bind(row.visitor_id, org.id).first<VisitorRow>()
        : null;
      if (!other || other.id === visitor.id) {
        await record_rate_failure(env.DB, rate_key, CLAIM_RATE_POLICY);
        throw new ApiError(400, "INVALID_FAMILY_CODE", "맞는 가족 코드가 없거나 시간이 지났습니다. 새 코드를 받아 주세요.");
      }
      const family_id = other.family_id ?? crypto.randomUUID();
      await env.DB.batch([
        env.DB.prepare("UPDATE visitors SET family_id = ?, updated_at = ? WHERE id IN (?, ?)").bind(family_id, now_iso, visitor.id, other.id),
        env.DB.prepare("UPDATE family_codes SET used_at = ? WHERE code_hash = ?").bind(now_iso, code_hash),
      ]);
      await clear_rate_limit(env.DB, rate_key);
      await write_audit(env.DB, org.id, null, "식구 본인", "family.link", `${mask_name(visitor_name(other))} · ${label}`, visitor.id);
      return Response.json({ ok: true, name: visitor_name(other) });
    }

    if (request.method === "PATCH") {
      const wanted = (await read_json_body(request)).companion_ids;
      const rows = visitor.family_id
        ? await env.DB.prepare("SELECT id FROM visitors WHERE org_id = ? AND family_id = ? AND id != ? AND deleted_at IS NULL")
            .bind(org.id, visitor.family_id, visitor.id)
            .all<{ id: string }>()
        : { results: [] };
      const ids = rows.results.map((item) => item.id).filter((id) => Array.isArray(wanted) && wanted.includes(id));
      await env.DB.prepare("UPDATE visitors SET companion_ids_json = ?, updated_at = ? WHERE id = ?")
        .bind(JSON.stringify(ids), new Date().toISOString(), visitor.id)
        .run();
      return Response.json({ ok: true, companion_ids: ids });
    }

    if (request.method === "DELETE") {
      if (visitor.family_id) {
        await env.DB.batch([
          env.DB.prepare("UPDATE visitors SET family_id = NULL, family_relation = NULL, companion_ids_json = '[]' WHERE id = ?").bind(visitor.id),
          // 한 사람만 남으면 그 묶음도 풉니다.
          env.DB.prepare(
            "UPDATE visitors SET family_id = NULL, companion_ids_json = '[]' WHERE org_id = ?1 AND family_id = ?2 AND (SELECT COUNT(*) FROM visitors WHERE org_id = ?1 AND family_id = ?2) = 1",
          ).bind(org.id, visitor.family_id),
        ]);
        await write_audit(env.DB, org.id, null, "식구 본인", "family.unlink", label, visitor.id);
      }
      return Response.json({ ok: true });
    }
  }

  if (request.method === "PATCH" && path === "/api/pass/me") {
    const ctx = await require_visitor_device(request, env);
    const body = await read_json_body(request);
    // SQL 문장은 고정해 두고 값만 바인딩합니다(문자열로 쿼리를 조립하지 않음).
    const now_iso = new Date().toISOString();
    if (body.preferred_locale !== undefined) {
      await env.DB.prepare("UPDATE visitors SET preferred_locale = ?, updated_at = ? WHERE id = ?")
        .bind(clean_locale(body.preferred_locale), now_iso, ctx.visitor_id)
        .run();
    }
    if (body.stamp_id !== undefined) {
      await env.DB.prepare("UPDATE visitors SET stamp_id = ?, updated_at = ? WHERE id = ?")
        .bind(body.stamp_id ? clean_text(body.stamp_id, 80) : null, now_iso, ctx.visitor_id)
        .run();
    }
    const updated = await env.DB.prepare("SELECT * FROM visitors WHERE id = ?").bind(ctx.visitor_id).first<VisitorRow>();
    return Response.json({ visitor: updated ? serialize_visitor(updated, false) : null });
  }

  /* 프로필 아이콘: 관리자 승인 없이 바로 바뀝니다. */
  if (path === "/api/pass/me/avatar" && (request.method === "GET" || request.method === "PUT")) {
    const { visitor, org } = await require_own_visitor(request, env);
    if (request.method === "PUT") {
      const body = await read_json_body(request);
      await save_avatar(env.DB, org.id, visitor.id, body.icon, body.color, body.icon_color);
      return Response.json({ ok: true });
    }
    return Response.json(await avatar_settings(env.DB, org.id, visitor));
  }

  /* 내 테마 색: 로그인한 기기마다 같은 색이 보입니다. */
  if (path === "/api/pass/me/theme" && request.method === "PUT") {
    const { visitor } = await require_own_visitor(request, env);
    return save_theme_color(request, env.DB, visitor.id);
  }

  /* 승인 알림을 이 기기에서 받을지 */
  if (path === "/api/pass/me/notice") {
    const { org, ctx } = await require_own_visitor(request, env);
    return handle_notice_setting(request, env, org.id, "member", ctx.device_row_id);
  }

  /* 본인 정보 수정 요청: 바로 바꾸지 않고 관리자 승인 대기로 둡니다. */
  if (path === "/api/pass/me/change-request") {
    const ctx = await require_visitor_device(request, env);
    const org = await require_org(env.DB);
    const visitor = await env.DB.prepare("SELECT * FROM visitors WHERE id = ? AND deleted_at IS NULL")
      .bind(ctx.visitor_id)
      .first<VisitorRow>();
    if (!visitor) throw new ApiError(404, "VISITOR_NOT_FOUND", "패스를 찾을 수 없습니다.");
    const label = mask_name(visitor_name(visitor));

    if (request.method === "GET") {
      const latest = await env.DB.prepare(
        "SELECT * FROM visitor_change_requests WHERE visitor_id = ? AND status <> 'canceled' ORDER BY created_at DESC LIMIT 1",
      )
        .bind(visitor.id)
        .first<ChangeRequestRow>();
      return Response.json({
        request: serialize_change_request(latest),
        current: { birth_date: visitor.birth_date, contact_phone: mask_phone(visitor.contact_phone) },
      });
    }

    if (request.method === "POST") {
      await count_rate_request(env.DB, `change:${visitor.id}`, CHANGE_REQUEST_RATE_POLICY);
      const body = await read_json_body(request);
      const changes = clean_self_changes(body);
      const current = change_request_values(visitor);
      const differing = Object.keys(changes).filter((key) => (current[key] ?? "") !== changes[key]);
      const now_iso = new Date().toISOString();
      // 마지막 요청만 남긴다: 앞의 대기 요청은 취소하고 내용을 비운다.
      const replaced = await env.DB.prepare(
        "UPDATE visitor_change_requests SET status = 'canceled', changes_json = '{}', decided_at = ? WHERE visitor_id = ? AND status = 'pending'",
      )
        .bind(now_iso, visitor.id)
        .run();
      if (!differing.length) {
        if (!replaced.meta.changes) throw new ApiError(400, "NO_CHANGES", "바뀐 내용이 없습니다.");
        await write_audit(env.DB, org.id, null, "식구 본인", "visitor.change_cancel", label, visitor.id);
        return Response.json({ request: null });
      }
      const id = crypto.randomUUID();
      const kept: Record<string, string> = {};
      for (const key of differing) kept[key] = changes[key]!;
      await env.DB.prepare(
        "INSERT INTO visitor_change_requests (id, org_id, visitor_id, changes_json, status, created_at) VALUES (?, ?, ?, ?, 'pending', ?)",
      )
        .bind(id, org.id, visitor.id, JSON.stringify(kept), now_iso)
        .run();
      await write_audit(env.DB, org.id, null, "식구 본인", "visitor.change_request", label, visitor.id, differing.join(", "));
      await notify_admins(request, env, org.id, "request");
      const created = await env.DB.prepare("SELECT * FROM visitor_change_requests WHERE id = ?").bind(id).first<ChangeRequestRow>();
      return Response.json({ request: serialize_change_request(created) }, { status: 201 });
    }

    if (request.method === "DELETE") {
      const now_iso = new Date().toISOString();
      const result = await env.DB.prepare(
        "UPDATE visitor_change_requests SET status = 'canceled', changes_json = '{}', decided_at = ? WHERE visitor_id = ? AND status = 'pending'",
      )
        .bind(now_iso, visitor.id)
        .run();
      if (result.meta.changes) {
        await write_audit(env.DB, org.id, null, "식구 본인", "visitor.change_cancel", label, visitor.id);
      }
      return Response.json({ ok: true });
    }
  }

  if (request.method === "POST" && path === "/api/pass/guardian-approve") {
    const ctx = await require_visitor_device(request, env);
    const org = await require_org(env.DB);
    const client_key = await get_client_key(request, env);
    const rate_key = `guardian:${client_key}:${ctx.visitor_id}`;
    await assert_rate_limit(env.DB, rate_key, LOOKUP_RATE_POLICY);

    const child = await env.DB.prepare("SELECT * FROM visitors WHERE id = ? AND deleted_at IS NULL")
      .bind(ctx.visitor_id)
      .first<VisitorRow>();
    if (!child || child.approval_status !== "pending" || child.approval_reason !== "minor") {
      throw new ApiError(400, "NOT_MINOR_PENDING", "보호자 승인이 필요한 상태가 아닙니다.");
    }

    const body = await read_json_body(request);
    const name = normalize_person_name(clean_text(body.name, 80));
    const last_four = clean_text(body.digits, 4).replace(/\D/g, "");
    if (!name || last_four.length !== 4) {
      throw new ApiError(400, "INVALID_INPUT", "보호자 이름과 번호 끝 4자리를 입력해 주세요.");
    }

    const adults = await env.DB.prepare(
      "SELECT * FROM visitors WHERE org_id = ? AND id != ? AND deleted_at IS NULL AND approval_status = 'approved'",
    )
      .bind(org.id, child.id)
      .all<VisitorRow>();

    const matches = adults.results.filter((v) => {
      if (normalize_person_name(visitor_name(v)) !== name) return false;
      return get_last_four_digits(v.contact_phone) === last_four || get_last_four_digits(v.contact_phone_alt) === last_four;
    });

    if (matches.length !== 1) {
      const fail = await record_rate_failure(env.DB, rate_key, LOOKUP_RATE_POLICY);
      throw new ApiError(403, "GUARDIAN_NOT_FOUND", "보호자 정보를 찾지 못했습니다.", {
        attempts_left: fail.attempts_left,
        locked_seconds: fail.locked_seconds,
      });
    }

    await clear_rate_limit(env.DB, rate_key);
    const guardian = matches[0]!;
    const family_id = guardian.family_id ?? child.family_id ?? crypto.randomUUID();
    const now = new Date().toISOString();
    const stmts: D1PreparedStatement[] = [
      env.DB.prepare(
        "UPDATE visitors SET approval_status = 'approved', approved_by = ?, approved_at = ?, family_id = ?, updated_at = ? WHERE id = ?",
      ).bind(`guardian:${guardian.id}`, now, family_id, now, child.id),
    ];
    if (!guardian.family_id) {
      stmts.push(env.DB.prepare("UPDATE visitors SET family_id = ?, updated_at = ? WHERE id = ?").bind(family_id, now, guardian.id));
    }
    await env.DB.batch(stmts);
    await write_audit(
      env.DB,
      org.id,
      null,
      "보호자 승인",
      "visitor.approve",
      mask_name(visitor_name(child)),
      child.id,
      `보호자 승인 (${mask_name(visitor_name(guardian))})`,
    );
    await notify_member(request, env, org.id, child.id, "approved");

    const updated = await env.DB.prepare("SELECT * FROM visitors WHERE id = ?").bind(child.id).first<VisitorRow>();
    return Response.json({ ok: true, visitor: updated ? serialize_visitor(updated, false) : null });
  }

  if (request.method === "POST" && path === "/api/pass/deletion-request") {
    const ctx = await require_visitor_device(request, env);
    const visitor = await env.DB.prepare("SELECT * FROM visitors WHERE id = ? AND deleted_at IS NULL")
      .bind(ctx.visitor_id)
      .first<VisitorRow>();
    if (!visitor) throw new ApiError(404, "VISITOR_NOT_FOUND", "패스를 찾을 수 없습니다.");
    await assert_recent_member(env, ctx.device_row_id, visitor);
    if (!visitor.deletion_requested_at) {
      const now = new Date().toISOString();
      await env.DB.prepare("UPDATE visitors SET deletion_requested_at = ?, updated_at = ? WHERE id = ?")
        .bind(now, now, visitor.id)
        .run();
      await write_audit(
        env.DB,
        ctx.org_id,
        null,
        "방문자 본인",
        "visitor.deletion_request",
        mask_name(visitor_name(visitor)),
        visitor.id,
        "본인 요청",
      );
    }
    const updated = await env.DB.prepare("SELECT * FROM visitors WHERE id = ?").bind(visitor.id).first<VisitorRow>();
    return Response.json({ ok: true, visitor: updated ? serialize_visitor(updated, false) : null });
  }

  // 요청 거두기는 정보를 지키는 쪽이라 다시 확인하지 않습니다.
  if (request.method === "DELETE" && path === "/api/pass/deletion-request") {
    const { visitor, org } = await require_own_visitor(request, env);
    if (visitor.deletion_requested_at) {
      await env.DB.prepare("UPDATE visitors SET deletion_requested_at = NULL, updated_at = ? WHERE id = ?").bind(new Date().toISOString(), visitor.id).run();
      await write_audit(env.DB, org.id, null, "식구 본인", "visitor.deletion_cancel", mask_name(visitor_name(visitor)), visitor.id, "본인이 거둠");
    }
    return Response.json({ ok: true });
  }

  if (request.method === "POST" && path === "/api/pass/place-check-in") {
    const ctx = await require_visitor_device(request, env);
    const org = await require_org(env.DB);
    const visitor = await env.DB.prepare("SELECT * FROM visitors WHERE id = ? AND deleted_at IS NULL")
      .bind(ctx.visitor_id)
      .first<VisitorRow>();
    if (!visitor) return Response.json({ status: "unknown_visitor", event_name: null, place_name: null });
    if (visitor.approval_status === "pending") return Response.json({ status: "pending", event_name: null, place_name: null });

    const body = await read_json_body(request);
    const parsed = parse_place_qr(clean_text(body.scanned_value, 200));
    if (!parsed) return Response.json({ status: "unknown_place", event_name: null, place_name: null });

    const place = await env.DB.prepare("SELECT * FROM places WHERE org_id = ? AND place_token = ?")
      .bind(org.id, parsed.place_token)
      .first<PlaceRow>();
    if (!place) return Response.json({ status: "unknown_place", event_name: null, place_name: null });

    const now = new Date();
    if (place.rotating_qr && !is_minute_code_fresh(parsed.minute_code, now)) {
      return Response.json({ status: "stale", event_name: null, place_name: place.name });
    }

    const schedules = await env.DB.prepare("SELECT * FROM event_schedules WHERE org_id = ? AND place_id = ? ORDER BY start_time ASC")
      .bind(org.id, place.id)
      .all<ScheduleRow>();
    const open_schedule =
      schedules.results.find((s) => is_schedule_open_for_place_qr(s, now)) ??
      (place.allow_any_time ? nearest_schedule_today(schedules.results, now) : null);
    if (!open_schedule) {
      // 예배 시간이 아니면 출석을 남기지 않고, 다음 예배(요일·시각)만 알려 줍니다.
      return Response.json({
        status: "closed",
        event_name: null,
        place_name: place.name,
        next_schedule: next_place_qr_schedule(schedules.results, now),
        open_before_min: place_qr_open_before_min,
      });
    }

    const event = await ensure_schedule_occurrence(env.DB, org.id, open_schedule, now);
    const result = await perform_check_in(env, org, {
      qr_token: visitor.qr_token,
      target: { kind: "event", event_id: event.id },
      method: "place_qr",
      actor_id: null,
    });

    return Response.json({
      status: result.status === "ok" ? "ok" : result.status === "duplicate" ? "duplicate" : "unknown_visitor",
      event_name: result.event_name ?? null,
      place_name: place.name,
      companion_names: (result.companions ?? []).map((c) => c.profile_data.f_name ?? "(이름 없음)"),
    });
  }

  // 단기 1회용 WebSocket 티켓 발급 (device_secret을 URL에 넣지 않기 위함)
  if (request.method === "POST" && path === "/api/pass/ws-ticket") {
    const ctx = await require_visitor_device(request, env);
    const ticket = random_hex(24);
    const ticket_hash = await sha256_hex(`ws:${ticket}`);
    const expires_at = new Date(Date.now() + 60_000).toISOString();
    await env.DB.prepare(
      "INSERT INTO pass_claims (code_hash, org_id, visitor_id, expires_at) VALUES (?, ?, ?, ?)",
    )
      .bind(ticket_hash, ctx.org_id, ctx.visitor_id, expires_at)
      .run();
    return Response.json({ ticket, expires_at });
  }

  if (request.method === "GET" && path === "/api/pass/ws") {
    const url = new URL(request.url);
    const ticket = clean_text(url.searchParams.get("ticket"), 64);
    if (!ticket) throw new ApiError(401, "MISSING_TICKET", "실시간 연결 티켓이 필요합니다.");
    const ticket_hash = await sha256_hex(`ws:${ticket}`);
    const row = await env.DB.prepare(
      "SELECT code_hash, org_id, visitor_id, expires_at, used_at FROM pass_claims WHERE code_hash = ?",
    )
      .bind(ticket_hash)
      .first<{ code_hash: string; org_id: string; visitor_id: string; expires_at: string; used_at: string | null }>();
    if (!row || row.used_at || new Date(row.expires_at).getTime() <= Date.now()) {
      throw new ApiError(401, "INVALID_TICKET", "만료되었거나 유효하지 않은 연결 티켓입니다.");
    }
    await env.DB.prepare("UPDATE pass_claims SET used_at = ? WHERE code_hash = ?")
      .bind(new Date().toISOString(), ticket_hash)
      .run();

    const hub = env.ATTENDANCE_HUB.get(env.ATTENDANCE_HUB.idFromName(row.org_id));
    const headers = new Headers(request.headers);
    headers.set("x-visitor-id", row.visitor_id);
    headers.set("x-org-id", row.org_id);
    return hub.fetch("https://hub.internal/connect", { headers });
  }

  return null;
}
