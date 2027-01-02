import { check_live_pass, parse_live_pass } from "./live_pass";
import {
  clean_text,
  create_qr_token,
  mask_name,
  random_hex,
  read_bearer_token,
  sha256_hex,
} from "./security";
import {
  ApiError,
  type AdminContext,
  type Env,
  type EventRow,
  type OrgRow,
  type ScheduleRow,
  type VisitorDeviceContext,
  type VisitorRow,
} from "./types";

function parse_json<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export async function get_primary_org(db: D1Database): Promise<OrgRow | null> {
  return db.prepare("SELECT * FROM organizations ORDER BY created_at ASC LIMIT 1").first<OrgRow>();
}

export async function require_org(db: D1Database): Promise<OrgRow> {
  const org = await get_primary_org(db);
  if (!org) throw new ApiError(503, "NOT_INITIALIZED", "서버 초기 설정이 아직 완료되지 않았습니다.");
  return org;
}

export function serialize_org(row: OrgRow) {
  return {
    id: row.id,
    name: row.name,
    logo_url: row.logo_url,
    theme_hex: row.theme_hex,
    accessible_bg_hex: row.accessible_bg_hex,
    accessible_fg_hex: row.accessible_fg_hex,
    app_icon_preset: row.app_icon_preset,
    welcome_template: parse_json<Record<string, string>>(row.welcome_template_json, {}),
    field_schemas: parse_json<Array<Record<string, unknown>>>(row.field_schemas_json, []),
    terminology: parse_json<{ member_noun: string; org_noun: string }>(row.terminology_json, {
      member_noun: "방문자",
      org_noun: "기관",
    }),
    theme_palette: parse_json<Array<Record<string, unknown>>>(row.theme_palette_json, []),
    stamp_designs: parse_json<Array<Record<string, unknown>>>(row.stamp_designs_json, []),
    max_passes_per_device: row.max_passes_per_device,
    duplicate_scan_minutes: row.duplicate_scan_minutes,
    phone_masking: row.phone_masking,
    privacy_policy_version: row.privacy_policy_version,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

/** 천일국 국민증번호는 소유자·매니저에게만 전부 보내고, 본인 기기와 스캐너에는 끝 두 자리만 보냅니다. */
export const mask_citizen_no = (value: string): string => `••••${value.length > 4 ? value.slice(-2) : ""}`;

export function serialize_visitor(row: VisitorRow, include_sensitive: boolean) {
  const profile_data = parse_json<Record<string, string>>(row.profile_data_json, {});
  if (!include_sensitive && profile_data.f_citizen_no) profile_data.f_citizen_no = mask_citizen_no(profile_data.f_citizen_no);
  return {
    id: row.id,
    org_id: row.org_id,
    qr_token: row.qr_token,
    profile_data,
    preferred_locale: row.preferred_locale,
    attendance_count: row.attendance_count,
    last_checked_in_at: row.last_checked_in_at,
    contact_phone: include_sensitive ? row.contact_phone : null,
    contact_phone_alt: include_sensitive ? row.contact_phone_alt : null,
    contact_note: include_sensitive ? row.contact_note : null,
    birth_date: include_sensitive ? row.birth_date : null,
    family_id: row.family_id,
    family_relation: row.family_relation,
    stamp_id: row.stamp_id,
    avatar_icon: row.avatar_icon,
    avatar_color: row.avatar_color,
    avatar_icon_color: row.avatar_icon_color,
    created_at: row.created_at,
    updated_at: row.updated_at,
    deleted_at: row.deleted_at,
    approval_status: row.approval_status,
    approval_reason: row.approval_reason,
    approved_by: row.approved_by,
    approved_at: row.approved_at,
    deletion_requested_at: row.deletion_requested_at,
    ...(include_sensitive ? { care_stage: row.care_stage } : {}),
  };
}

/** 본인 기기에 보내는 내 정보: 이름표용 고정 QR 대신 30초 QR의 비밀값을 보냅니다. */
export function serialize_own_visitor(row: VisitorRow) {
  return { ...serialize_visitor(row, false), qr_token: undefined, pass_key: row.pass_key };
}

/** 수정 요청과 견줄 지금 값: profile_data와 따로 저장된 열을 한데 모읍니다. */
export function change_request_values(row: Pick<VisitorRow, "profile_data_json" | "birth_date" | "contact_phone">): Record<string, string> {
  return {
    ...parse_json<Record<string, string>>(row.profile_data_json, {}),
    birth_date: row.birth_date ?? "",
    contact_phone: row.contact_phone ?? "",
  };
}

export function visitor_name(row: VisitorRow): string {
  const profile = parse_json<Record<string, string>>(row.profile_data_json, {});
  return profile.f_name?.trim() || "(이름 없음)";
}

/** 관리자 자동 로그아웃 시간(분): 기본값과 계정별로 고를 수 있는 범위(30분 단위, 최대 5시간) */
export const ADMIN_SESSION_MINUTES_DEFAULT = 60;
export const ADMIN_SESSION_MINUTES_MIN = 30;
export const ADMIN_SESSION_MINUTES_MAX = 300;
export const ADMIN_SESSION_MINUTES_STEP = 30;

/** 30분 단위로 30~300분 사이인 정수인지 */
export function is_valid_session_minutes(value: unknown): value is number {
  return (
    typeof value === "number" &&
    Number.isInteger(value) &&
    value >= ADMIN_SESSION_MINUTES_MIN &&
    value <= ADMIN_SESSION_MINUTES_MAX &&
    value % ADMIN_SESSION_MINUTES_STEP === 0
  );
}

/** 감사 로그·안내용 표기: 90 → "1시간 30분" */
export function format_session_minutes(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (!hours) return `${rest}분`;
  return rest ? `${hours}시간 ${rest}분` : `${hours}시간`;
}

/** DB 값이 범위를 벗어났을 때도 안전한 값(기본 1시간)으로 씁니다. */
export function effective_session_minutes(value: unknown): number {
  return is_valid_session_minutes(value) ? value : ADMIN_SESSION_MINUTES_DEFAULT;
}
/** 관리자 세션 최대 유지 시간(시간) */
export const ADMIN_SESSION_HOURS = 12;

/** 관리자 세션을 새로 만들고 원문 토큰을 돌려줍니다(DB에는 해시만 저장). */
export async function create_admin_session(
  db: D1Database,
  user: { id: string; org_id: string; role: "owner" | "manager" | "scanner" },
): Promise<{ token: string; expires_at: string }> {
  const token = random_hex(32);
  const token_hash = await sha256_hex(token);
  const now = new Date().toISOString();
  const expires_at = new Date(Date.now() + ADMIN_SESSION_HOURS * 3600_000).toISOString();
  await db
    .prepare(
      "INSERT INTO admin_sessions (token_hash, admin_id, org_id, role, expires_at, created_at, last_seen_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
    )
    .bind(token_hash, user.id, user.org_id, user.role, expires_at, now, now)
    .run();
  return { token, expires_at };
}

/** 식구 명단에서 지정한 관리자는 이메일이 없을 수 있습니다. 칸은 비울 수 없어 쓸 수 없는 주소를 넣고, 화면에는 빈 값으로 보냅니다. */
const NO_EMAIL_DOMAIN = "@no-email.invalid";
export const no_email_for = (visitor_id: string): string => `member-${visitor_id}${NO_EMAIL_DOMAIN}`;
export const shown_email = (email: string): string => (email.endsWith(NO_EMAIL_DOMAIN) ? "" : email);

type LinkedAdmin = { id: string; org_id: string; display_name: string; google_sub: string | null; kakao_id: string | null; visitor_id: string | null };

/**
 * 관리자를 식구로도 등록합니다. 순서: 이미 연결된 식구 → 같은 Google·카카오 계정의 식구 → 관리자 이름으로 새 식구(승인됨).
 * - 이름이 같은 식구가 이미 있으면 같은 분인지 알 수 없어 만들지도 잇지도 않습니다(link_admin_pass로 잇습니다).
 * - 관리자가 지운 식구 정보는 다시 만들지 않습니다.
 * 식구 패스에도 같은 Google·카카오로 로그인할 수 있게, 비어 있는 소셜 로그인 칸을 관리자 계정 값으로 채웁니다.
 */
export async function ensure_admin_visitor(db: D1Database, admin_id: string): Promise<{ status: "ok"; visitor_id: string } | { status: "same_name" | "deleted" }> {
  const read_admin = () => db.prepare("SELECT id, org_id, display_name, google_sub, kakao_id, visitor_id FROM admin_users WHERE id = ?").bind(admin_id).first<LinkedAdmin>();
  const admin = await read_admin();
  if (!admin) return { status: "deleted" };
  let visitor_id = admin.visitor_id;
  const now = new Date().toISOString();

  if (!visitor_id) {
    const same_account = await db
      .prepare(
        `SELECT id FROM visitors WHERE org_id = ? AND deleted_at IS NULL AND (google_sub = ? OR kakao_id = ?)
         AND id NOT IN (SELECT visitor_id FROM admin_users WHERE visitor_id IS NOT NULL) LIMIT 1`,
      )
      .bind(admin.org_id, admin.google_sub, admin.kakao_id)
      .first<{ id: string }>();
    if (same_account) {
      visitor_id = same_account.id;
      await db.prepare("UPDATE admin_users SET visitor_id = ?, updated_at = ? WHERE id = ? AND visitor_id IS NULL").bind(visitor_id, now, admin.id).run();
      await write_audit(db, admin.org_id, admin.id, admin.display_name, "admin.member_link", mask_name(admin.display_name), visitor_id, "같은 소셜 로그인 계정");
    } else {
      const same_name = await db
        .prepare("SELECT id FROM visitors WHERE org_id = ? AND deleted_at IS NULL AND trim(json_extract(profile_data_json, '$.f_name')) = ? LIMIT 1")
        .bind(admin.org_id, admin.display_name)
        .first<{ id: string }>();
      if (same_name) return { status: "same_name" };
      const new_id = crypto.randomUUID();
      // 두 기기에서 동시에 로그인해도 한 명만 생기게, 아직 연결이 없을 때만 넣고 잇습니다.
      await db.batch([
        db
          .prepare(
            `INSERT INTO visitors (id, org_id, qr_token, qr_token_issued_at, profile_data_json, approval_status, approved_by, approved_at, created_at, updated_at)
             SELECT ?, org_id, ?, ?, ?, 'approved', ?, ?, ?, ? FROM admin_users WHERE id = ? AND visitor_id IS NULL`,
          )
          .bind(new_id, create_qr_token(), now, JSON.stringify({ f_name: admin.display_name }), `admin:${admin.id}`, now, now, now, admin.id),
        db.prepare("UPDATE admin_users SET visitor_id = ?, updated_at = ? WHERE id = ? AND visitor_id IS NULL").bind(new_id, now, admin.id),
      ]);
      visitor_id = (await read_admin())?.visitor_id ?? null;
      if (visitor_id === new_id) {
        await write_audit(db, admin.org_id, admin.id, admin.display_name, "visitor.create", mask_name(admin.display_name), new_id, "관리자 계정 자동 등록");
      }
    }
  }
  if (!visitor_id) return { status: "deleted" };
  const alive = await db.prepare("SELECT id FROM visitors WHERE id = ? AND deleted_at IS NULL").bind(visitor_id).first<{ id: string }>();
  if (!alive) return { status: "deleted" };
  for (const column of ["google_sub", "kakao_id"] as const) {
    if (!admin[column]) continue;
    await db
      .prepare(`UPDATE visitors SET ${column} = ? WHERE id = ? AND ${column} IS NULL AND NOT EXISTS (SELECT 1 FROM visitors WHERE org_id = ? AND ${column} = ?)`)
      .bind(admin[column], visitor_id, admin.org_id, admin[column])
      .run();
  }
  return { status: "ok", visitor_id };
}

/** 관리자가 같은 화면에서 쓰고 있는 식구 패스를 자기 계정에 잇습니다. 이름이 같고 양쪽 모두 아직 연결이 없을 때만 합니다. */
export async function link_admin_pass(db: D1Database, admin_id: string, pass_secret: string): Promise<boolean> {
  const row = await db
    .prepare(
      `SELECT v.id, a.org_id, a.display_name FROM visitor_devices d JOIN visitors v ON v.id = d.visitor_id JOIN admin_users a ON a.id = ? AND a.org_id = v.org_id
       WHERE d.device_token_hash = ? AND d.revoked_at IS NULL AND v.deleted_at IS NULL AND a.visitor_id IS NULL
         AND trim(json_extract(v.profile_data_json, '$.f_name')) = a.display_name
         AND v.id NOT IN (SELECT visitor_id FROM admin_users WHERE visitor_id IS NOT NULL)`,
    )
    .bind(admin_id, await sha256_hex(pass_secret))
    .first<{ id: string; org_id: string; display_name: string }>();
  if (!row) return false;
  await db.prepare("UPDATE admin_users SET visitor_id = ?, updated_at = ? WHERE id = ? AND visitor_id IS NULL").bind(row.id, new Date().toISOString(), admin_id).run();
  await write_audit(db, row.org_id, admin_id, row.display_name, "admin.member_link", mask_name(row.display_name), row.id, "본인이 쓰던 패스");
  await ensure_admin_visitor(db, admin_id);
  return true;
}

export async function authenticate_admin(request: Request, env: Env): Promise<AdminContext | null> {
  const token = read_bearer_token(request);
  if (!token) return null;
  const hash = await sha256_hex(token);
  const now = new Date().toISOString();
  const row = await env.DB.prepare(
    `SELECT s.admin_id, s.org_id, s.role, s.expires_at, s.last_seen_at, u.display_name, u.email, u.session_minutes
     FROM admin_sessions s
     JOIN admin_users u ON u.id = s.admin_id
     WHERE s.token_hash = ? AND s.expires_at > ? AND u.disabled_at IS NULL`,
  )
    .bind(hash, now)
    .first<{
      admin_id: string;
      org_id: string;
      role: "owner" | "manager" | "scanner";
      expires_at: string;
      last_seen_at: string;
      display_name: string;
      email: string;
      session_minutes: number;
    }>();
  if (!row) return null;
  // 계정별 시간(기본 1시간) 동안 아무 요청이 없으면 로그아웃합니다(공용 PC에 열려 있는 일을 막기 위함).
  const session_minutes = effective_session_minutes(row.session_minutes);
  if (Date.now() - new Date(row.last_seen_at).getTime() > session_minutes * 60_000) {
    await env.DB.prepare("DELETE FROM admin_sessions WHERE token_hash = ?").bind(hash).run();
    return null;
  }
  await env.DB.prepare("UPDATE admin_sessions SET last_seen_at = ? WHERE token_hash = ?").bind(now, hash).run();
  return {
    kind: "admin",
    admin_id: row.admin_id,
    org_id: row.org_id,
    role: row.role,
    display_name: row.display_name,
    email: shown_email(row.email),
    session_minutes,
  };
}

export async function require_admin(
  request: Request,
  env: Env,
  allowed_roles: ReadonlyArray<"owner" | "manager" | "scanner"> = ["owner", "manager"],
): Promise<AdminContext> {
  const ctx = await authenticate_admin(request, env);
  if (!ctx) throw new ApiError(401, "UNAUTHORIZED", "관리자 로그인이 필요합니다.");
  if (!allowed_roles.includes(ctx.role)) {
    throw new ApiError(403, "FORBIDDEN", "이 작업을 실행할 권한이 없습니다.");
  }
  return ctx;
}

/** 스캐너는 로그인한 계정(소유자·매니저·현장 봉사자)만 씁니다. 로그인 없이 쓰던 기기 등록 방식은 없앴습니다. */
export async function authenticate_scanner(request: Request, env: Env): Promise<AdminContext> {
  const admin = await authenticate_admin(request, env);
  if (!admin) throw new ApiError(401, "UNAUTHORIZED", "스캐너는 로그인한 뒤에 쓸 수 있습니다.");
  return admin;
}

export async function require_visitor_device(request: Request, env: Env): Promise<VisitorDeviceContext> {
  const token = read_bearer_token(request);
  if (!token) throw new ApiError(401, "UNAUTHORIZED", "기기 인증이 필요합니다.");
  const hash = await sha256_hex(token);
  const row = await env.DB.prepare(
    `SELECT vd.id, vd.visitor_id, vd.org_id, vd.device_id
     FROM visitor_devices vd
     JOIN visitors v ON v.id = vd.visitor_id
     WHERE vd.device_token_hash = ? AND vd.revoked_at IS NULL AND v.deleted_at IS NULL`,
  )
    .bind(hash)
    .first<{ id: string; visitor_id: string; org_id: string; device_id: string }>();
  if (!row) throw new ApiError(401, "INVALID_DEVICE", "기기 연결이 해제되었거나 패스를 찾을 수 없습니다.");
  await env.DB.prepare("UPDATE visitor_devices SET last_seen_at = ? WHERE id = ?")
    .bind(new Date().toISOString(), row.id)
    .run();
  return {
    kind: "visitor_device",
    device_row_id: row.id,
    visitor_id: row.visitor_id,
    org_id: row.org_id,
    device_id: row.device_id,
  };
}

// ---------------------------------------------------------------------
// 감사 로그 해시 체인 (변조 흔적 남기기)
// - 새 기록마다 바로 앞 기록의 id·해시를 함께 적고, 자기 내용 + 앞 해시로 새 해시를 만듭니다.
// - 중간 기록을 고치면 그 기록의 해시가, 지우면 뒤 기록이 가리키는 앞 기록이 맞지 않게 됩니다.
// - 비밀 키(AUDIT_CHAIN_KEY)가 있으면 HMAC으로 만들어, DB만 손댄 사람은 해시를 다시 계산할 수 없습니다.
// - 해시 앞의 "h1:"(HMAC) / "s1:"(SHA-256)로 만든 방식을 구분합니다.
// ---------------------------------------------------------------------
let audit_chain_key: string | undefined;

/** 요청마다 index.ts가 서버 비밀 키를 알려 줍니다. */
export function set_audit_chain_key(key: string | undefined): void {
  audit_chain_key = key || undefined;
}

export interface AuditChainRow {
  id: number;
  org_id: string;
  actor_id: string | null;
  actor_name: string;
  action: string;
  target_label: string;
  target_id: string | null;
  detail: string;
  created_at: string;
  prev_id: number | null;
  prev_hash: string | null;
  row_hash: string | null;
}

export function audit_row_payload(row: Omit<AuditChainRow, "id" | "row_hash">): string {
  return JSON.stringify([
    row.org_id,
    row.actor_id,
    row.actor_name,
    row.action,
    row.target_label,
    row.target_id,
    row.detail,
    row.created_at,
    row.prev_id,
    row.prev_hash ?? "",
  ]);
}

async function hmac_sha256_hex(key: string, text: string): Promise<string> {
  const crypto_key = await crypto.subtle.importKey("raw", new TextEncoder().encode(key), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const signature = await crypto.subtle.sign("HMAC", crypto_key, new TextEncoder().encode(text));
  return Array.from(new Uint8Array(signature), (b) => b.toString(16).padStart(2, "0")).join("");
}

/** key가 있으면 "h1:" + HMAC, 없으면 "s1:" + SHA-256 */
export async function compute_audit_hash(payload: string, key: string | undefined): Promise<string> {
  return key ? `h1:${await hmac_sha256_hex(key, payload)}` : `s1:${await sha256_hex(payload)}`;
}

export interface AuditChainProblem {
  id: number;
  kind: "altered" | "previous_missing" | "previous_mismatch" | "key_missing";
}

/** 기록 목록(id 오름차순)을 검사해 문제 목록을 돌려줍니다. 체인 이전(해시 없는) 기록은 건너뜁니다. */
export async function find_audit_chain_problems(rows: AuditChainRow[], key: string | undefined): Promise<AuditChainProblem[]> {
  const by_id = new Map<number, AuditChainRow>();
  rows.forEach((row) => by_id.set(row.id, row));
  const problems: AuditChainProblem[] = [];
  for (const row of rows) {
    if (!row.row_hash) continue;
    const uses_key = row.row_hash.startsWith("h1:");
    if (uses_key && !key) {
      problems.push({ id: row.id, kind: "key_missing" });
      continue;
    }
    const expected = await compute_audit_hash(audit_row_payload(row), uses_key ? key : undefined);
    if (expected !== row.row_hash) problems.push({ id: row.id, kind: "altered" });
    if (row.prev_id !== null && row.prev_id !== undefined) {
      const prev = by_id.get(row.prev_id);
      if (!prev) problems.push({ id: row.id, kind: "previous_missing" });
      else if ((prev.row_hash ?? "") !== (row.prev_hash ?? "")) problems.push({ id: row.id, kind: "previous_mismatch" });
    }
  }
  return problems;
}

export async function write_audit(
  db: D1Database,
  org_id: string,
  actor_id: string | null,
  actor_name: string,
  action: string,
  target_label: string,
  target_id: string | null = null,
  detail = "",
): Promise<void> {
  const last = await db
    .prepare("SELECT id, row_hash FROM audit_logs WHERE org_id = ? ORDER BY id DESC LIMIT 1")
    .bind(org_id)
    .first<{ id: number; row_hash: string | null }>();
  const row = {
    org_id,
    actor_id,
    actor_name: clean_text(actor_name, 60),
    action: clean_text(action, 40),
    target_label: clean_text(target_label, 80),
    target_id,
    detail: clean_text(detail, 200),
    created_at: new Date().toISOString(),
    prev_id: last?.id ?? null,
    prev_hash: last?.row_hash ?? "",
  };
  const row_hash = await compute_audit_hash(audit_row_payload(row), audit_chain_key);
  await db
    .prepare(
      "INSERT INTO audit_logs (org_id, actor_id, actor_name, action, target_label, target_id, detail, created_at, prev_id, prev_hash, row_hash) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
    )
    .bind(row.org_id, row.actor_id, row.actor_name, row.action, row.target_label, row.target_id, row.detail, row.created_at, row.prev_id, row.prev_hash, row_hash)
    .run();
}

/** 이 기관의 감사 로그 전체를 검사합니다(소유자 화면의 「기록 무결성 확인」). */
export async function verify_audit_chain(db: D1Database, org_id: string): Promise<{
  checked: number;
  chained: number;
  problems: AuditChainProblem[];
  keyed: boolean;
}> {
  const rows = await db
    .prepare(
      "SELECT id, org_id, actor_id, actor_name, action, target_label, target_id, detail, created_at, prev_id, prev_hash, row_hash FROM audit_logs WHERE org_id = ? ORDER BY id ASC LIMIT 50000",
    )
    .bind(org_id)
    .all<AuditChainRow>();
  const list = rows.results;
  const problems = await find_audit_chain_problems(list, audit_chain_key);
  return { checked: list.length, chained: list.filter((r) => r.row_hash).length, problems, keyed: Boolean(audit_chain_key) };
}

export async function create_visitor_device_binding(
  db: D1Database,
  org: OrgRow,
  visitor_id: string,
  device_input: {
    device_id?: unknown;
    platform?: unknown;
    device_model?: unknown;
    device_name?: unknown;
    os_version?: unknown;
    app_version?: unknown;
  },
): Promise<{ device_secret: string; device_row_id: string }> {
  const device_id = clean_text(device_input.device_id, 128) || crypto.randomUUID();
  const platform_raw = clean_text(device_input.platform, 10);
  const platform = platform_raw === "android" || platform_raw === "ios" ? platform_raw : "web";
  const now = new Date().toISOString();

  const existing = await db
    .prepare("SELECT id FROM visitor_devices WHERE visitor_id = ? AND device_id = ? AND revoked_at IS NULL")
    .bind(visitor_id, device_id)
    .first<{ id: string }>();

  const device_secret = random_hex(32);
  const token_hash = await sha256_hex(device_secret);

  if (existing) {
    await db
      .prepare(
        `UPDATE visitor_devices
         SET device_token_hash = ?, platform = ?, device_model = ?, device_name = ?, os_version = ?, app_version = ?, last_seen_at = ?, verified_at = ?
         WHERE id = ?`,
      )
      .bind(
        token_hash,
        platform,
        clean_text(device_input.device_model, 80) || null,
        clean_text(device_input.device_name, 80) || null,
        clean_text(device_input.os_version, 40) || null,
        clean_text(device_input.app_version, 20) || null,
        now,
        now,
        existing.id,
      )
      .run();
    return { device_secret, device_row_id: existing.id };
  }

  const count_row = await db
    .prepare("SELECT COUNT(*) AS cnt FROM visitor_devices WHERE org_id = ? AND device_id = ? AND revoked_at IS NULL")
    .bind(org.id, device_id)
    .first<{ cnt: number }>();
  if ((count_row?.cnt ?? 0) >= org.max_passes_per_device) {
    throw new ApiError(409, "DEVICE_PASS_LIMIT", "이 기기에 보관할 수 있는 패스 수를 넘었습니다. 담당자에게 문의해 주세요.");
  }

  const row_id = crypto.randomUUID();
  await db
    .prepare(
      `INSERT INTO visitor_devices (id, visitor_id, org_id, device_id, device_token_hash, platform, device_model, device_name, os_version, app_version, last_seen_at, bound_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .bind(
      row_id,
      visitor_id,
      org.id,
      device_id,
      token_hash,
      platform,
      clean_text(device_input.device_model, 80) || null,
      clean_text(device_input.device_name, 80) || null,
      clean_text(device_input.os_version, 40) || null,
      clean_text(device_input.app_version, 20) || null,
      now,
      now,
    )
    .run();
  return { device_secret, device_row_id: row_id };
}

/** 한국 표준시 기준 YYYY-MM-DD, 요일(0=일), HH:MM 계산 */
function kst_parts(date: Date) {
  const kst = new Date(date.getTime() + 9 * 3600_000);
  const date_key = kst.toISOString().slice(0, 10);
  const weekday = kst.getUTCDay();
  const minutes = kst.getUTCHours() * 60 + kst.getUTCMinutes();
  return { date_key, weekday, minutes };
}

function parse_hm(hm: string): number {
  const [h, m] = hm.split(":").map(Number);
  return (h ?? 0) * 60 + (m ?? 0);
}

const day_ms = 86_400_000;

/** 끝 시각이 시작 시각보다 이르면 자정을 넘는 일정입니다 (예: 22:00~01:00). */
export function crosses_midnight(schedule: Pick<ScheduleRow, "start_time" | "end_time">): boolean {
  return parse_hm(schedule.end_time) < parse_hm(schedule.start_time);
}

/** 가족이 스캔되면 자동으로 함께 출석 처리하는 어린이 부서 (화면 js/common.js의 child_departments와 같게 유지) */
const CHILD_DEPARTMENTS = ["효동", "유치부", "유아부", "영아부"];

type RepeatRule = Pick<ScheduleRow, "weekday"> & Partial<Pick<ScheduleRow, "repeat_kind" | "month_day" | "starts_on" | "ends_on">>;

/** 그 날짜(한국 날짜)에 이 일정의 회차가 있는지: 매주 요일 또는 매월 날짜, 그리고 반복 기간 */
export function schedule_runs_on(schedule: RepeatRule, day: { date_key: string; weekday: number }): boolean {
  if (schedule.starts_on && day.date_key < schedule.starts_on) return false;
  if (schedule.ends_on && day.date_key > schedule.ends_on) return false;
  if (schedule.repeat_kind === "monthly") return Number(day.date_key.slice(8)) === schedule.month_day;
  return schedule.weekday === day.weekday;
}

/**
 * 지금(now)이 이 일정의 어느 회차 시간 안에 드는지 알려 줍니다.
 * 0 = 오늘 시작한 회차, 1 = 어제 시작해 자정을 넘은 회차(예: 월 22:00~화 01:00 의 화요일 00:30),
 * -1 = 내일 0시대에 시작하는데 여유 시간이 오늘 밤으로 당겨진 회차. 어느 회차에도 들지 않으면 null.
 * before_min/after_min: 시작 전·끝난 뒤 인정 여유(분).
 */
export function schedule_occurrence_offset(
  schedule: RepeatRule & Pick<ScheduleRow, "start_time" | "end_time">,
  now: Date,
  before_min: number,
  after_min: number,
): -1 | 0 | 1 | null {
  const { minutes } = kst_parts(now);
  const start = parse_hm(schedule.start_time);
  const end = parse_hm(schedule.end_time) + (crosses_midnight(schedule) ? 1440 : 0);
  for (const days_ago of [0, 1, -1] as const) {
    if (!schedule_runs_on(schedule, kst_parts(new Date(now.getTime() - days_ago * day_ms)))) continue;
    const at = minutes + days_ago * 1440; // 회차 시작일 0시 기준 분
    if (at >= start - before_min && at <= end + after_min) return days_ago;
  }
  return null;
}

export async function ensure_schedule_occurrence(db: D1Database, org_id: string, schedule: ScheduleRow, now: Date): Promise<EventRow> {
  // 자정을 넘은 회차(새벽 0~1시)는 전날 시작한 회차로 묶습니다.
  const offset = schedule_occurrence_offset(schedule, now, Math.max(schedule.grace_before_min, place_qr_open_before_min), schedule.grace_after_min) ?? 0;
  const { date_key } = kst_parts(new Date(now.getTime() - offset * day_ms));
  const occ_id = `${schedule.id}__${date_key}`;
  const existing = await db.prepare("SELECT * FROM attendance_events WHERE id = ? AND org_id = ?").bind(occ_id, org_id).first<EventRow>();
  if (existing) return existing;

  const starts_at = new Date(`${date_key}T${schedule.start_time}:00+09:00`).toISOString();
  const ends_at = new Date(
    new Date(`${date_key}T${schedule.end_time}:00+09:00`).getTime() + (crosses_midnight(schedule) ? day_ms : 0),
  ).toISOString();
  await db
    .prepare(
      "INSERT OR IGNORE INTO attendance_events (id, org_id, name, starts_at, ends_at, place_id, schedule_id, stamp_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
    )
    .bind(occ_id, org_id, schedule.name, starts_at, ends_at, schedule.place_id, schedule.id, schedule.stamp_id)
    .run();
  const created = await db.prepare("SELECT * FROM attendance_events WHERE id = ?").bind(occ_id).first<EventRow>();
  if (!created) throw new ApiError(500, "EVENT_CREATE_FAILED", "행사 회차를 생성할 수 없습니다.");
  return created;
}

export function is_schedule_open_now(schedule: ScheduleRow, now: Date): boolean {
  return schedule_occurrence_offset(schedule, now, schedule.grace_before_min, schedule.grace_after_min) !== null;
}

/** 장소 QR(봉사자 없이 혼자 찍는 출석)은 예배 시작 30분 전부터 끝날 때까지만 인정합니다.
 *  봉사자 스캔(is_schedule_open_now)보다 좁게 잡아 예배를 보지 않고 찍기만 하는 부정을 줄입니다. */
export const place_qr_open_before_min = 30;

export function is_schedule_open_for_place_qr(
  schedule: RepeatRule & Pick<ScheduleRow, "start_time" | "end_time">,
  now: Date,
): boolean {
  return schedule_occurrence_offset(schedule, now, place_qr_open_before_min, 0) !== null;
}

/** 예배 시간 외 출석을 허용한 장소에서 쓸, 오늘 회차 가운데 시작 시각이 가장 가까운 일정 */
export function nearest_schedule_today(schedules: readonly ScheduleRow[], now: Date): ScheduleRow | null {
  const today = kst_parts(now);
  const gap = (row: ScheduleRow) => Math.abs(parse_hm(row.start_time) - today.minutes);
  return schedules.filter((row) => schedule_runs_on(row, today)).sort((a, b) => gap(a) - gap(b))[0] ?? null;
}

/** 다음 장소 QR 출석 가능 일정(날짜·요일·시작 시각). 안내 문구용이며 1년 안에 없으면 null. */
export function next_place_qr_schedule(schedules: readonly ScheduleRow[], now: Date): { date: string; weekday: number; start_time: string; name: string } | null {
  const { minutes } = kst_parts(now);
  let best: { gap: number; row: ScheduleRow; day: { date_key: string; weekday: number } } | null = null;
  for (const row of schedules) {
    const open_at = parse_hm(row.start_time) - place_qr_open_before_min;
    for (let day_gap = 0; day_gap <= 366; day_gap++) {
      const gap = day_gap * 1440 + open_at - minutes;
      if (gap <= 0) continue;
      if (best && gap >= best.gap) break;
      const day = kst_parts(new Date(now.getTime() + day_gap * day_ms));
      if (!schedule_runs_on(row, day)) continue;
      best = { gap, row, day };
      break;
    }
  }
  return best ? { date: best.day.date_key, weekday: best.day.weekday, start_time: best.row.start_time, name: best.row.name } : null;
}

/** 한 번짜리 행사의 장소 QR 출석 시간. 반복 일정과 같이 시작 30분 전부터 끝날 때까지이고,
 *  끝 시각을 적지 않은 행사는 그날(한국 시간) 밤 12시까지 받습니다. */
function place_event_window(event: Pick<EventRow, "starts_at" | "ends_at">): { open_at: number; close_at: number } {
  const starts = new Date(event.starts_at);
  return {
    open_at: starts.getTime() - place_qr_open_before_min * 60_000,
    close_at: event.ends_at ? new Date(event.ends_at).getTime() : new Date(`${kst_parts(starts).date_key}T00:00:00+09:00`).getTime() + day_ms - 1,
  };
}

/** 지금 장소 QR로 출석할 한 번짜리 행사. any_time이면 시간이 아니어도 오늘 행사 가운데 시작이 가장 가까운 것을 고릅니다. */
export function pick_place_event<T extends Pick<EventRow, "starts_at" | "ends_at">>(events: readonly T[], now: Date, any_time = false): T | null {
  const at = now.getTime();
  const gap = (row: T) => Math.abs(new Date(row.starts_at).getTime() - at);
  const today = kst_parts(now).date_key;
  return events.filter((row) => {
    const { open_at, close_at } = place_event_window(row);
    return any_time ? kst_parts(new Date(row.starts_at)).date_key === today : at >= open_at && at <= close_at;
  }).sort((a, b) => gap(a) - gap(b))[0] ?? null;
}

/** 반복 일정과 한 번짜리 행사를 통틀어 다음에 장소 QR이 열리는 예배(안내 문구용) */
export function next_place_qr_service(schedules: readonly ScheduleRow[], events: readonly EventRow[], now: Date) {
  const list = events.filter((row) => place_event_window(row).open_at > now.getTime()).map((row) => {
    const { date_key, weekday, minutes } = kst_parts(new Date(row.starts_at));
    const two = (value: number) => String(value).padStart(2, "0");
    return { date: date_key, weekday, start_time: `${two(Math.floor(minutes / 60))}:${two(minutes % 60)}`, name: row.name };
  });
  const next_schedule = next_place_qr_schedule(schedules, now);
  if (next_schedule) list.push(next_schedule);
  return list.sort((a, b) => (a.date + a.start_time < b.date + b.start_time ? -1 : 1))[0] ?? null;
}

export async function perform_check_in(
  env: Env,
  org: OrgRow,
  params: {
    qr_token: string;
    target: { kind: "schedule"; schedule_id: string } | { kind: "event"; event_id: string } | null;
    method: "scanner" | "place_qr";
    actor_id: string | null;
    scanned_at?: string | null;
  },
) {
  const scanned_text = params.qr_token.trim();
  const live = parse_live_pass(scanned_text);
  let visitor_row = await env.DB.prepare(
    `SELECT * FROM visitors WHERE org_id = ? AND ${live ? "id" : "qr_token"} = ? AND deleted_at IS NULL`,
  )
    .bind(org.id, live ? live.visitor_id : scanned_text)
    .first<VisitorRow>();

  // 출석 시각은 늘 서버 시각입니다. 기기 시계가 틀려도 엉뚱한 날짜로 남지 않습니다.
  const now = new Date();
  const now_iso = now.toISOString();

  if (live && visitor_row) {
    const checked = await check_live_pass(live, visitor_row.pass_key, params.scanned_at ?? null);
    if (checked === "expired") return { status: "expired" as const, visitor: serialize_visitor(visitor_row, false), checked_in_at: now_iso };
    if (checked === "invalid") visitor_row = null; // 새로 발급하기 전의 QR이거나 지어낸 값
  }
  if (!visitor_row) {
    return { status: "not_found" as const, visitor: null, checked_in_at: now_iso };
  }
  if (visitor_row.approval_status === "pending") {
    return {
      status: "pending" as const,
      visitor: serialize_visitor(visitor_row, false),
      checked_in_at: now_iso,
    };
  }

  let event: EventRow | null = null;
  let schedule: ScheduleRow | null = null;
  if (params.target?.kind === "schedule") {
    schedule = await env.DB.prepare("SELECT * FROM event_schedules WHERE id = ? AND org_id = ?")
      .bind(params.target.schedule_id, org.id)
      .first<ScheduleRow>();
    if (schedule) event = await ensure_schedule_occurrence(env.DB, org.id, schedule, now);
  } else if (params.target?.kind === "event") {
    event = await env.DB.prepare("SELECT * FROM attendance_events WHERE id = ? AND org_id = ?")
      .bind(params.target.event_id, org.id)
      .first<EventRow>();
    if (event?.schedule_id) {
      schedule = await env.DB.prepare("SELECT * FROM event_schedules WHERE id = ?").bind(event.schedule_id).first<ScheduleRow>();
    }
  }

  const event_id = event?.id ?? null;
  let previous: { checked_in_at: string } | null = null;
  if (event_id) {
    previous = await env.DB.prepare(
      "SELECT checked_in_at FROM attendance_logs WHERE visitor_id = ? AND event_id = ? LIMIT 1",
    )
      .bind(visitor_row.id, event_id)
      .first<{ checked_in_at: string }>();
  } else {
    const window_start = new Date(now.getTime() - org.duplicate_scan_minutes * 60_000).toISOString();
    previous = await env.DB.prepare(
      "SELECT checked_in_at FROM attendance_logs WHERE visitor_id = ? AND event_id IS NULL AND checked_in_at >= ? ORDER BY checked_in_at DESC LIMIT 1",
    )
      .bind(visitor_row.id, window_start)
      .first<{ checked_in_at: string }>();
  }

  const hub_stub = env.ATTENDANCE_HUB.get(env.ATTENDANCE_HUB.idFromName(org.id));

  if (previous) {
    await (hub_stub as unknown as {
      notify_check_in: (org_id: string, events: Array<{ visitor_id: string; status: "ok" | "duplicate"; checked_in_at: string; attendance_count: number }>) => Promise<void>;
    }).notify_check_in(org.id, [
      {
        visitor_id: visitor_row.id,
        status: "duplicate",
        checked_in_at: previous.checked_in_at,
        attendance_count: visitor_row.attendance_count,
      },
    ]);
    return {
      status: "duplicate" as const,
      visitor: serialize_visitor(visitor_row, false),
      checked_in_at: now_iso,
      first_checked_in_at: previous.checked_in_at,
      event_name: event?.name ?? null,
    };
  }

  const field_schemas = parse_json<Array<{ key: string; active?: boolean }>>(org.field_schemas_json, []);
  const make_snapshot = (v: VisitorRow, extra: Record<string, string> = {}) => {
    const profile = parse_json<Record<string, string>>(v.profile_data_json, {});
    delete profile.f_citizen_no; // 출석 기록에는 남기지 않습니다.
    const snap: Record<string, string> = { ...(event ? { event_name: event.name } : {}), ...extra };
    for (const f of field_schemas) {
      if (f.active && f.key !== "f_name" && profile[f.key]) snap[f.key] = profile[f.key] ?? "";
    }
    return JSON.stringify(snap);
  };

  // 가족 동반 출석 확인
  let companions: VisitorRow[] = [];
  const chosen_ids = parse_json<string[]>(visitor_row.companion_ids_json, []);
  if (event_id && visitor_row.family_id) {
    const family_rows = await env.DB.prepare(
      "SELECT * FROM visitors WHERE org_id = ? AND family_id = ? AND id != ? AND deleted_at IS NULL AND approval_status = 'approved'",
    )
      .bind(org.id, visitor_row.family_id, visitor_row.id)
      .all<VisitorRow>();
    for (const member of family_rows.results) {
      const prof = parse_json<Record<string, string>>(member.profile_data_json, {});
      // 본인이 고른 가족, 어린이 부서 가족, 일정에 정한 동반 부서만 함께 처리합니다.
      if (
        chosen_ids.includes(member.id) ||
        CHILD_DEPARTMENTS.includes(prof.f_group ?? "") ||
        (schedule?.companion_group && prof.f_group === schedule.companion_group)
      ) {
        const already = await env.DB.prepare("SELECT id FROM attendance_logs WHERE visitor_id = ? AND event_id = ? LIMIT 1")
          .bind(member.id, event_id)
          .first<{ id: string }>();
        if (!already) companions.push(member);
      }
    }
  }

  const stamps = parse_json<Array<{ id: string }>>(org.stamp_designs_json, []);
  const resolve_stamp_id = (v: VisitorRow) => event?.stamp_id ?? schedule?.stamp_id ?? v.stamp_id ?? stamps[0]?.id ?? null;

  const statements: D1PreparedStatement[] = [
    env.DB.prepare(
      "INSERT INTO attendance_logs (id, org_id, visitor_id, event_id, scanned_by, checked_in_at, method, stamp_id, snapshot_data_json) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
    ).bind(
      crypto.randomUUID(),
      org.id,
      visitor_row.id,
      event_id,
      params.actor_id,
      now_iso,
      params.method,
      resolve_stamp_id(visitor_row),
      make_snapshot(visitor_row),
    ),
    env.DB.prepare(
      "UPDATE visitors SET attendance_count = attendance_count + 1, last_checked_in_at = ?, updated_at = ? WHERE id = ?",
    ).bind(now_iso, now_iso, visitor_row.id),
  ];

  for (const c of companions) {
    statements.push(
      env.DB.prepare(
        "INSERT OR IGNORE INTO attendance_logs (id, org_id, visitor_id, event_id, scanned_by, checked_in_at, method, stamp_id, snapshot_data_json) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
      ).bind(
        crypto.randomUUID(),
        org.id,
        c.id,
        event_id,
        params.actor_id,
        now_iso,
        params.method,
        resolve_stamp_id(c),
        make_snapshot(c, { with_family: "가족 동반" }),
      ),
      env.DB.prepare(
        "UPDATE visitors SET attendance_count = attendance_count + 1, last_checked_in_at = ?, updated_at = ? WHERE id = ?",
      ).bind(now_iso, now_iso, c.id),
    );
  }

  await env.DB.batch(statements);

  const updated_visitor = await env.DB.prepare("SELECT * FROM visitors WHERE id = ?").bind(visitor_row.id).first<VisitorRow>();
  const companion_ids = companions.map((c) => c.id);
  const hub_events: Array<{ visitor_id: string; status: "ok" | "duplicate"; checked_in_at: string; attendance_count: number; companion_ids?: string[] }> = [
    {
      visitor_id: visitor_row.id,
      status: "ok",
      checked_in_at: now_iso,
      attendance_count: updated_visitor?.attendance_count ?? visitor_row.attendance_count + 1,
      ...(companion_ids.length ? { companion_ids } : {}),
    },
    ...companions.map((c) => ({
      visitor_id: c.id,
      status: "ok" as const,
      checked_in_at: now_iso,
      attendance_count: c.attendance_count + 1,
    })),
  ];

  await (hub_stub as unknown as {
    notify_check_in: (org_id: string, events: typeof hub_events) => Promise<void>;
  }).notify_check_in(org.id, hub_events);

  return {
    status: "ok" as const,
    visitor: updated_visitor ? serialize_visitor(updated_visitor, false) : serialize_visitor(visitor_row, false),
    checked_in_at: now_iso,
    event_name: event?.name ?? null,
    companions: companions.map((c) => serialize_visitor({ ...c, attendance_count: c.attendance_count + 1 }, false)),
    masked_name: mask_name(visitor_name(visitor_row)),
  };
}
