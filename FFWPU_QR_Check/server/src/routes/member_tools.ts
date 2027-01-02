// 기간별 출석 기록(통계용)과 중복 등록 합치기
import { require_admin, require_org, visitor_name, write_audit } from "../db";
import { clean_text, mask_name, read_json_body } from "../security";
import { assert_position_fits_account } from "../position_rule";
import { ApiError, type Env, type VisitorRow } from "../types";
import { assert_recent_admin } from "./admin_auth";

const MAX_STAT_ROWS = 50_000;
const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** 한국 날짜의 0시를 서버 시각으로 바꿉니다. */
function korea_midnight(day: string, add_days = 0): string {
  const time = DAY.test(day) ? new Date(`${day}T00:00:00+09:00`).getTime() : NaN;
  if (Number.isNaN(time)) throw new ApiError(400, "INVALID_PERIOD", "기간을 확인해 주세요.");
  return new Date(time + add_days * 86_400_000).toISOString();
}

const parse = (json: string | null) => JSON.parse(json || "{}") as Record<string, string>;

export async function handle_member_tools(request: Request, env: Env, path: string): Promise<Response | null> {
  if (request.method === "GET" && path === "/api/admin/attendance") {
    await require_admin(request, env, ["owner", "manager"]);
    const org = await require_org(env.DB);
    const query = new URL(request.url).searchParams;
    const from = korea_midnight(query.get("from") ?? "");
    const to = korea_midnight(query.get("to") ?? "", 1);
    if (from >= to) throw new ApiError(400, "INVALID_PERIOD", "시작일이 끝일보다 늦습니다.");
    const rows = await env.DB.prepare(
      `SELECT l.visitor_id, l.checked_in_at, COALESCE(e.name, '') AS event_name
       FROM attendance_logs l LEFT JOIN attendance_events e ON e.id = l.event_id
       WHERE l.org_id = ? AND l.checked_in_at >= ? AND l.checked_in_at < ? ORDER BY l.checked_in_at DESC LIMIT ?`,
    )
      .bind(org.id, from, to, MAX_STAT_ROWS + 1)
      .all();
    return Response.json({ rows: rows.results.slice(0, MAX_STAT_ROWS), truncated: rows.results.length > MAX_STAT_ROWS });
  }

  const match = /^\/api\/admin\/visitors\/([a-zA-Z0-9_-]+)\/merge$/.exec(path);
  if (request.method !== "POST" || !match) return null;

  const admin = await require_admin(request, env, ["owner", "manager"]);
  const org = await require_org(env.DB);
  await assert_recent_admin(request, env);
  const keep_id = match[1] ?? "";
  const drop_id = clean_text((await read_json_body(request)).from_id, 80);
  if (!drop_id || drop_id === keep_id) throw new ApiError(400, "INVALID_MERGE", "합칠 두 분을 다시 골라 주세요.");
  const find = (id: string) =>
    env.DB.prepare("SELECT * FROM visitors WHERE id = ? AND org_id = ? AND deleted_at IS NULL").bind(id, org.id).first<VisitorRow & { google_sub: string | null; kakao_id: string | null }>();
  const [keep, drop] = [await find(keep_id), await find(drop_id)];
  if (!keep || !drop) throw new ApiError(404, "VISITOR_NOT_FOUND", "식구 정보를 찾을 수 없습니다. 화면을 새로 고쳐 주세요.");
  // 이름이 다르거나 생년월일이 서로 다르면 다른 분입니다. 잘못 누른 합치기를 서버에서도 막습니다.
  const key = (row: VisitorRow) => visitor_name(row).replace(/\s/g, "").toLowerCase();
  if (key(keep) !== key(drop) || (keep.birth_date && drop.birth_date && keep.birth_date !== drop.birth_date)) {
    throw new ApiError(400, "DIFFERENT_PERSON", "이름이나 생년월일이 달라 합칠 수 없습니다. 같은 분이면 정보를 먼저 고쳐 주세요.");
  }
  const linked = await env.DB.prepare("SELECT COUNT(*) AS n FROM admin_users WHERE visitor_id IN (?, ?)").bind(keep_id, drop_id).first<{ n: number }>();
  if ((linked?.n ?? 0) > 1) throw new ApiError(409, "TWO_ADMINS", "두 정보가 서로 다른 관리자 계정에 연결되어 있어 합칠 수 없습니다.");

  const now = new Date().toISOString();
  // 남길 분의 값이 먼저이고, 비어 있는 칸만 다른 쪽 값으로 채웁니다.
  const profile = parse(drop.profile_data_json);
  for (const [name, value] of Object.entries(parse(keep.profile_data_json))) if (value) profile[name] = value;
  await assert_position_fits_account(env.DB, profile.f_position, [keep_id, drop_id]);
  const run = (sql: string, ...values: unknown[]) => env.DB.prepare(sql).bind(...values);
  const move = (table: string) => run(`UPDATE OR IGNORE ${table} SET visitor_id = ? WHERE visitor_id = ?`, keep_id, drop_id);

  await env.DB.batch([
    // 같은 예배에 둘 다 찍힌 출석은 한 번으로 셉니다. 횟수를 먼저 정하고 기록을 옮깁니다.
    run(
      `UPDATE visitors SET attendance_count = MAX(0, attendance_count + (SELECT attendance_count FROM visitors WHERE id = ?)
         - (SELECT COUNT(*) FROM attendance_logs a JOIN attendance_logs b ON a.event_id = b.event_id WHERE a.visitor_id = ? AND b.visitor_id = ?))
       WHERE id = ?`,
      drop_id, keep_id, drop_id, keep_id,
    ),
    run("DELETE FROM attendance_logs WHERE visitor_id = ? AND event_id IN (SELECT event_id FROM attendance_logs WHERE visitor_id = ? AND event_id IS NOT NULL)", drop_id, keep_id),
    move("attendance_logs"),
    move("visitor_devices"),
    move("visitor_passkeys"),
    run(
      `UPDATE consents SET visitor_id = ? WHERE visitor_id = ? AND withdrawn_at IS NULL
       AND consent_type NOT IN (SELECT consent_type FROM consents WHERE visitor_id = ? AND withdrawn_at IS NULL)`,
      keep_id, drop_id, keep_id,
    ),
    ...["visitor_change_requests", "link_requests", "attendance_cancel_requests", "guardian_checks", "admin_users"].map(move),
    run("DELETE FROM family_codes WHERE visitor_id = ?", drop_id),
    run("DELETE FROM pass_claims WHERE visitor_id = ?", drop_id),
    run("UPDATE visitors SET companion_ids_json = replace(companion_ids_json, ?, ?) WHERE org_id = ? AND companion_ids_json LIKE ?", `"${drop_id}"`, `"${keep_id}"`, org.id, `%"${drop_id}"%`),
    // 소셜 로그인은 한 분에게만 붙을 수 있어 먼저 비웁니다.
    run("UPDATE visitors SET google_sub = NULL, kakao_id = NULL, attendance_count = 0, deleted_at = ?, updated_at = ? WHERE id = ?", now, now, drop_id),
    run(
      `UPDATE visitors SET profile_data_json = ?, birth_date = COALESCE(birth_date, ?), contact_phone = COALESCE(contact_phone, ?), contact_phone_alt = COALESCE(contact_phone_alt, ?),
         contact_note = COALESCE(contact_note, ?), family_relation = CASE WHEN family_id IS NULL THEN ? ELSE family_relation END, family_id = COALESCE(family_id, ?), stamp_id = COALESCE(stamp_id, ?), theme_hex = COALESCE(theme_hex, ?),
         google_sub = COALESCE(google_sub, ?), kakao_id = COALESCE(kakao_id, ?),
         last_checked_in_at = NULLIF(MAX(COALESCE(last_checked_in_at, ''), ?), ''), updated_at = ? WHERE id = ?`,
      JSON.stringify(profile), drop.birth_date, drop.contact_phone, drop.contact_phone_alt, drop.contact_note, drop.family_relation, drop.family_id, drop.stamp_id, drop.theme_hex,
      drop.google_sub, drop.kakao_id, drop.last_checked_in_at ?? "", now, keep_id,
    ),
    // 남길 분이 고른 그림이 없으면 다른 쪽의 프로필 그림(직접 올린 사진 포함)을 이어받습니다.
    ...(keep.avatar_icon || !drop.avatar_icon ? [] : [
      run("DELETE FROM profile_icons WHERE owner_visitor_id = ?", keep_id),
      run("UPDATE profile_icons SET owner_visitor_id = ? WHERE owner_visitor_id = ?", keep_id, drop_id),
      run("UPDATE visitors SET avatar_icon = ?, avatar_color = COALESCE(avatar_color, ?), avatar_icon_color = COALESCE(avatar_icon_color, ?) WHERE id = ?", drop.avatar_icon, drop.avatar_color, drop.avatar_icon_color, keep_id),
    ]),
  ]);
  await write_audit(env.DB, org.id, admin.admin_id, admin.display_name, "visitor.merge", mask_name(visitor_name(keep)), keep_id, `합친 뒤 휴지통으로 옮긴 등록: ${drop_id}`);
  return Response.json({ ok: true });
}
