// 전체 백업(소유자): 표를 나눠 보내면 관리자 브라우저가 비밀번호로 암호화해 파일로 저장합니다.
// 비밀번호는 서버로 오지 않습니다. 되살리기: server/scripts/restore_backup.mjs
import { assert_recent_admin } from "./admin_auth";
import { require_admin, require_org, write_audit } from "../db";
import { ApiError, type Env } from "../types";

/** 되살릴 때 넣는 순서(가리키는 표가 먼저). 화면은 거꾸로 받아 갑니다. 그래야 받는 동안 새로 생긴 줄도 가리키는 줄이 빠지지 않습니다. */
export const BACKUP_TABLES = [
  "organizations", "profile_icons", "admin_users", "admin_passkeys", "visitors", "visitor_passkeys", "visitor_devices", "scanner_devices", "places",
  "event_schedules", "attendance_events", "attendance_logs", "consents", "visitor_change_requests",
  "attendance_cancel_requests", "guardian_checks", "audit_logs",
];
/** 잠깐 쓰고 버리는 로그인·연결 코드라 백업하지 않는 표. 새 표를 만들면 두 목록 중 하나에 꼭 넣습니다(tests/backup.test.mjs 가 확인). */
export const BACKUP_SKIPPED_TABLES = [
  "admin_sessions", "admin_invites", "device_pair_codes", "pass_claims", "family_codes", "link_requests", "webauthn_challenges", "rate_limits",
  "visit_requests", // 2027-01-03에 없앤 심방 신청. 빈 표만 남아 있습니다.
  "push_keys", "push_subscriptions", // 알림은 새 서버에서 다시 켭니다. 서버의 개인 키를 백업 파일에 넣지 않습니다.
];
const PAGE_ROWS = 1000;
const BACKUP_DAYS = 30;

export async function handle_backup(request: Request, env: Env, path: string): Promise<Response | null> {
  if (!path.startsWith("/api/admin/backup/")) return null;
  const admin = await require_admin(request, env, ["owner"]);
  const org = await require_org(env.DB);

  if (request.method === "GET" && path === "/api/admin/backup/status") {
    const last = org.last_backup_at ?? null;
    return Response.json({ last_backup_at: last, is_due: !last || Date.now() - Date.parse(last) > BACKUP_DAYS * 86_400_000, tables: BACKUP_TABLES });
  }

  if (request.method === "GET" && path === "/api/admin/backup/rows") {
    await assert_recent_admin(request, env);
    const params = new URL(request.url).searchParams;
    const table = params.get("table") ?? "";
    const after = Number(params.get("after") ?? 0);
    // 표 이름은 위 목록에 있는 것만 문장에 넣습니다.
    if (!BACKUP_TABLES.includes(table) || !Number.isSafeInteger(after) || after < 0) throw new ApiError(400, "INVALID_TABLE", "백업할 자료를 찾을 수 없습니다.");
    const scope = table === "organizations" ? "id = ?" : table === "consents" ? "visitor_id IN (SELECT id FROM visitors WHERE org_id = ?)" : "org_id = ?";
    const found = await env.DB.prepare(`SELECT rowid AS backup_rowid, * FROM ${table} WHERE ${scope} AND rowid > ? ORDER BY rowid LIMIT ${PAGE_ROWS}`)
      .bind(org.id, after)
      .all<Record<string, unknown>>();
    // 내려받기를 끝까지 하지 않아도 명단을 꺼낸 것은 기록에 남깁니다.
    if (table === "visitors" && after === 0) await write_audit(env.DB, org.id, admin.admin_id, admin.display_name, "backup.read", "전체 백업");
    const next = found.results.length === PAGE_ROWS ? Number(found.results.at(-1)?.backup_rowid) : null;
    const rows = found.results.map(({ backup_rowid: _, ...row }) =>
      table === "admin_users" ? { ...row, password_hash: "", password_salt: "", must_change_password: 1 } : row);
    return Response.json({ rows, next });
  }

  if (request.method === "POST" && path === "/api/admin/backup/done") {
    const now = new Date().toISOString();
    await env.DB.prepare("UPDATE organizations SET last_backup_at = ? WHERE id = ?").bind(now, org.id).run();
    await write_audit(env.DB, org.id, admin.admin_id, admin.display_name, "backup.done", "전체 백업", null, "암호화한 파일로 저장");
    return Response.json({ last_backup_at: now });
  }
  return null;
}
