// 중복 등록 합치기, 기간별 출석, 스캐너 로그인·서버 시각 테스트. 실행: npm test (server 폴더)
import { DatabaseSync } from "node:sqlite";
import { readdirSync, readFileSync } from "node:fs";
import { create_admin_session } from "../.test-build/db.mjs";
import { handle_admin } from "../.test-build/admin.mjs";
import { handle_scanner } from "../.test-build/scanner.mjs";
import { handle_public_auth } from "../.test-build/public_auth.mjs";

const db = new DatabaseSync(":memory:");
const folder = new URL("../migrations/", import.meta.url);
for (const file of readdirSync(folder).sort()) db.exec(readFileSync(new URL(file, folder), "utf8"));
const statement = (sql, args = []) => ({
  run_now: () => ({ meta: { changes: Number(db.prepare(sql).run(...args).changes) } }),
  bind: (...values) => statement(sql, values),
  first: async () => db.prepare(sql).get(...args) ?? null,
  all: async () => ({ results: db.prepare(sql).all(...args) }),
  run: async () => ({ meta: { changes: Number(db.prepare(sql).run(...args).changes) } }),
});
const batch = async (list) => { db.exec("BEGIN"); try { const out = list.map((item) => item.run_now()); db.exec("COMMIT"); return out; } catch (error) { db.exec("ROLLBACK"); throw error; } };
const hub = { idFromName: () => 1, get: () => ({ notify_check_in: async () => {} }) };
const env = { DB: { prepare: (sql) => statement(sql), batch }, RATE_LIMIT_PEPPER: "t", AUDIT_CHAIN_KEY: "t", ATTENDANCE_HUB: hub };
const time = new Date().toISOString();
const fill = (table, v) => db.prepare(`INSERT INTO ${table} (${Object.keys(v).join(",")}) VALUES (${Object.keys(v).map(() => "?").join(",")})`).run(...Object.values(v));
const org_values = { id: "org" };
for (const c of db.prepare("PRAGMA table_info(organizations)").all()) if (c.notnull && c.dflt_value === null && c.name !== "id") org_values[c.name] = /INT/.test(c.type) ? 1 : /_at$/.test(c.name) ? time : "시험";
if (!db.prepare("SELECT id FROM organizations").get()) fill("organizations", org_values);
const org_id = db.prepare("SELECT id FROM organizations").get().id;
const get = (sql, ...a) => db.prepare(sql).get(...a);
const tokens = {};
for (const role of ["owner", "scanner"]) {
  fill("admin_users", { id: role, org_id, email: `${role}@example.com`, display_name: role, role, password_salt: "", password_hash: "", created_at: time, updated_at: time });
  tokens[role] = (await create_admin_session(env.DB, { id: role, org_id, role })).token;
}
const add = (id, name, x = {}) => fill("visitors", { id, org_id, qr_token: `qr_${id}`, qr_token_issued_at: time, profile_data_json: JSON.stringify({ f_name: name }), created_at: time, updated_at: time, ...x });
const event = (id) => fill("attendance_events", { id, org_id, name: `예배 ${id}`, starts_at: time });
const log = (id, visitor_id, at, event_id = null) => fill("attendance_logs", { id, org_id, visitor_id, event_id, checked_in_at: at });
let fails = 0;
const check = (name, ok, detail) => { console.log(ok ? "PASS" : "FAIL", name, ok ? "" : JSON.stringify(detail)); if (!ok) fails++; };
async function call(who, method, path, body, handler = handle_admin) {
  const request = new Request(`https://api.test${path}`, { method, headers: { "Content-Type": "application/json", ...(who ? { Authorization: `Bearer ${tokens[who] ?? who}` } : {}) }, body: body ? JSON.stringify(body) : undefined });
  try { const r = await handler(request, env, path.split("?")[0]); return r ? { status: r.status, ...(await r.json()) } : { status: 404 }; }
  catch (error) { return { status: error.status ?? 500, code: error.code, message: error.message }; }
}
const merge = (keep, from_id, who = "owner") => call(who, "POST", `/api/admin/visitors/${keep}/merge`, { from_id });

// 합치기
event("e1"); event("e2");
add("a", "홍 길동", { birth_date: "1990-01-01", attendance_count: 3, google_sub: "ga", last_checked_in_at: "2026-11-01T00:00:00.000Z", profile_data_json: JSON.stringify({ f_name: "홍 길동", f_zone: "" }) });
add("b", "홍길동", { attendance_count: 5, google_sub: "gb", kakao_id: "kb", contact_phone: "+821012345678", last_checked_in_at: "2026-12-01T00:00:00.000Z", profile_data_json: JSON.stringify({ f_name: "홍길동", f_zone: "2구역" }) });
add("c", "자녀", { companion_ids_json: '["b"]' });
log("l1", "a", "2026-11-01T00:00:00.000Z", "e1"); log("l2", "b", "2026-11-01T00:01:00.000Z", "e1"); log("l3", "b", "2026-12-01T00:00:00.000Z", "e2"); log("l4", "b", "2026-12-02T00:00:00.000Z");
fill("visitor_devices", { id: "d1", visitor_id: "b", org_id, device_id: "x", device_token_hash: "h1", platform: "web", bound_at: time });
for (const [id, v, t] of [["k1", "a", "personal_info"], ["k2", "b", "personal_info"], ["k3", "b", "sensitive_info"]]) fill("consents", { id, visitor_id: v, consent_type: t, policy_version: "1", agreed_at: time });
db.prepare("UPDATE admin_users SET visitor_id = 'b' WHERE id = 'scanner'").run();
check("현장 봉사자는 합칠 수 없음", (await merge("a", "b", "scanner")).status === 403);
check("자기 자신과는 합칠 수 없음", (await merge("a", "a")).code === "INVALID_MERGE");
check("이름이 다르면 거절", (await merge("a", "c")).code === "DIFFERENT_PERSON");
db.exec("INSERT INTO profile_icons (id, org_id, name, image_data, sort_order, created_at, owner_visitor_id) SELECT 'photo_b', org_id, '내 사진', 'x', 0, 'now', 'b' FROM visitors WHERE id = 'b'; UPDATE visitors SET avatar_icon = 'photo_b' WHERE id = 'b'");
const done = await merge("a", "b");
check("그림이 없던 분은 합친 쪽 사진을 이어받음", get("SELECT i.id FROM visitors v JOIN profile_icons i ON i.id = v.avatar_icon AND i.owner_visitor_id = v.id WHERE v.id = 'a'")?.id === "photo_b");
const [a, b] = [get("SELECT * FROM visitors WHERE id = 'a'"), get("SELECT * FROM visitors WHERE id = 'b'")];
check("합치기 성공", done.ok === true, done);
check("겹친 예배는 한 번만 셈(3+5-1)", a.attendance_count === 7 && get("SELECT count(*) n FROM attendance_logs WHERE visitor_id = 'a'").n === 3, a);
check("마지막 출석은 늦은 쪽", a.last_checked_in_at === "2026-12-01T00:00:00.000Z");
check("빈 칸만 채움", a.birth_date === "1990-01-01" && a.contact_phone === "+821012345678" && JSON.parse(a.profile_data_json).f_zone === "2구역" && JSON.parse(a.profile_data_json).f_name === "홍 길동", a);
check("소셜 로그인은 남길 쪽 먼저, 없으면 옮김", a.google_sub === "ga" && a.kakao_id === "kb" && !b.google_sub && !b.kakao_id);
check("기기·관리자 연결·동반 가족도 옮김", get("SELECT visitor_id v FROM visitor_devices").v === "a" && get("SELECT visitor_id v FROM admin_users WHERE id = 'scanner'").v === "a" && get("SELECT companion_ids_json v FROM visitors WHERE id = 'c'").v === '["a"]');
check("동의는 없는 것만 옮김", get("SELECT count(*) n FROM consents WHERE visitor_id = 'a'").n === 2);
check("다른 쪽은 휴지통으로", Boolean(b.deleted_at) && b.attendance_count === 0);
check("감사 로그", get("SELECT count(*) n FROM audit_logs WHERE action = 'visitor.merge'").n === 1);
check("이미 합친 분은 다시 못 합침", (await merge("a", "b")).code === "VISITOR_NOT_FOUND");
add("d", "홍길동", { birth_date: "1991-01-01" });
check("생년월일이 다르면 거절", (await merge("a", "d")).code === "DIFFERENT_PERSON");
add("e", "홍길동"); db.prepare("UPDATE admin_users SET visitor_id = 'e' WHERE id = 'owner'").run();
check("관리자 계정이 둘이면 거절", (await merge("a", "e")).code === "TWO_ADMINS");
db.prepare("UPDATE admin_sessions SET created_at = '2020-01-01T00:00:00.000Z', verified_at = NULL WHERE admin_id = 'owner'").run();
db.prepare("UPDATE admin_users SET google_sub = 'own' WHERE id = 'owner'").run();
env.GOOGLE_CLIENT_ID = "g";
const again = await merge("a", "e");
check("오래된 로그인은 본인 재확인", ["REAUTH_REQUIRED", "TWO_ADMINS"].includes(again.code), again);

// 기간별 출석(한국 날짜)
log("m1", "c", "2026-10-31T15:00:00.000Z"); log("m2", "c", "2026-10-31T14:59:59.000Z");
const span = await call("owner", "GET", "/api/admin/attendance?from=2026-11-01&to=2026-11-01");
check("한국 날짜 하루", span.rows?.length === 2 && span.truncated === false, span);
check("행사 이름", span.rows?.some((r) => r.event_name === "예배 e1"));
check("거꾸로 된 기간", (await call("owner", "GET", "/api/admin/attendance?from=2026-11-02&to=2026-11-01")).code === "INVALID_PERIOD");
check("봉사자는 볼 수 없음", (await call("scanner", "GET", "/api/admin/attendance?from=2026-11-01&to=2026-11-01")).status === 403);

// 스캐너
fill("scanner_devices", { id: "s1", org_id, name: "옛 기기", token_hash: "x", paired_at: time });
check("QR이 담긴 명단 주소는 없어짐", (await call("scanner", "GET", "/api/scanner/roster", null, handle_scanner)).status === 404);
check("기기 토큰으로는 출석을 못 찍음", (await call("old_token", "POST", "/api/scanner/check-in", { qr_token: "qr_d" }, handle_scanner)).status === 401);
check("기기 등록 주소는 없어짐", (await call(null, "POST", "/api/scanner/pair", { code: "A" }, handle_public_auth)).status === 404);
const scanned = await call("scanner", "POST", "/api/scanner/check-in", { qr_token: "qr_d", checked_in_at: "2001-01-01T00:00:00.000Z" }, handle_scanner);
check("출석 답에 QR 값이 없음", scanned.visitor && !JSON.stringify(scanned).includes("qr_token"), scanned);
check("출석은 서버 시각", scanned.status === "ok" && Date.now() - new Date(get("SELECT checked_in_at v FROM attendance_logs WHERE visitor_id = 'd'").v) < 60_000, scanned);
process.exit(fails ? 1 : 0);
