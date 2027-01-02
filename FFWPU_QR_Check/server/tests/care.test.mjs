// 관리자 돌봄 기능(엑셀 가져오기·동의·정착 단계·출석 취소·보호자 확인) 테스트. 실행: npm test (server 폴더)
import { DatabaseSync } from "node:sqlite";
import { readdirSync, readFileSync } from "node:fs";
import { create_admin_session } from "../.test-build/db.mjs";
import { handle_admin } from "../.test-build/admin.mjs";

const db = new DatabaseSync(":memory:");
const folder = new URL("../migrations/", import.meta.url);
for (const file of readdirSync(folder).sort()) db.exec(readFileSync(new URL(file, folder), "utf8"));
const statement = (sql, args = []) => ({
  run_now: () => db.prepare(sql).run(...args),
  // Node 22의 node:sqlite는 번호 자리(?1)를 채우지 못합니다. D1처럼 번호에 맞는 값으로 풀어 줍니다.
  bind: (...values) => {
    if (!/\?\d/.test(sql)) return statement(sql, values);
    const ordered = [];
    return statement(sql.replace(/\?(\d+)/g, (_, number) => { ordered.push(values[number - 1]); return "?"; }), ordered);
  },
  first: async () => db.prepare(sql).get(...args) ?? null,
  all: async () => ({ results: db.prepare(sql).all(...args) }),
  run: async () => ({ meta: { changes: Number(db.prepare(sql).run(...args).changes) } }),
});
// D1의 batch는 트랜잭션이라 중간에 다른 요청이 끼어들지 않습니다. 여기서도 한 번에 실행합니다.
const DB = { prepare: (sql) => statement(sql), batch: async (list) => list.map((item) => item.run_now()) };
const env = { DB, RATE_LIMIT_PEPPER: "test_only", AUDIT_CHAIN_KEY: "test_only" };
const time = new Date().toISOString();
const fill = (table, values) => {
  const names = Object.keys(values);
  db.prepare(`INSERT INTO ${table} (${names.join(",")}) VALUES (${names.map(() => "?").join(",")})`).run(...Object.values(values));
};
const org_values = { id: "org" };
for (const column of db.prepare("PRAGMA table_info(organizations)").all()) {
  if (column.notnull && column.dflt_value === null && column.name !== "id") org_values[column.name] = /INT/.test(column.type) ? 1 : /_at$/.test(column.name) ? time : "시험";
}
if (!db.prepare("SELECT id FROM organizations").get()) fill("organizations", org_values);
const org_id = db.prepare("SELECT id FROM organizations").get().id;
const get = (sql, ...args) => db.prepare(sql).get(...args);
let fails = 0;
function check(name, ok, detail = "") {
  console.log(ok ? "PASS" : "FAIL", name, ok ? "" : JSON.stringify(detail));
  if (!ok) fails++;
}
const tokens = {};
for (const role of ["owner", "manager", "scanner"]) {
  fill("admin_users", { id: role, org_id, email: `${role}@example.com`, display_name: role, role, password_salt: "", password_hash: "", created_at: time, updated_at: time });
  tokens[role] = (await create_admin_session(DB, { id: role, org_id, role })).token;
}
async function call(role, method, path, body) {
  const request = new Request(`https://api.test${path}`, { method, headers: { "Content-Type": "application/json", Authorization: `Bearer ${tokens[role]}` }, ...(body ? { body: JSON.stringify(body) } : {}) });
  try {
    const response = await handle_admin(request, env, path);
    return { status: response.status, ...(await response.json()) };
  } catch (error) { return { status: error.status ?? 500, code: error.code, message: error.message }; }
}
const add_visitor = (id, name, extra = {}) => fill("visitors", { id, org_id, qr_token: `qr_${id}`, qr_token_issued_at: time, profile_data_json: JSON.stringify({ f_name: name }), created_at: time, updated_at: time, ...extra });
const count = () => get("SELECT count(*) AS n FROM visitors").n;

// 엑셀 가져오기
add_visitor("v1", "김하나", { birth_date: "1990-01-05", contact_phone: "+821012345678", attendance_count: 3 });
add_visitor("v2", "이둘");
const rows = [
  { line: 2, name: "김 하나", birth_date: "1990-01-05" },
  { line: 3, name: "김하나", birth_date: "1970-02-02", phone: "010-1111-2222" },
  { line: 4, name: "이둘", birth_date: "1980-03-03" },
  { line: 5, name: "박셋", birth_date: "1985-04-04" },
  { line: 6, name: "박셋", birth_date: "1985-04-04" },
  { line: 7, name: "최넷", birth_date: "1990-13-40" },
  { line: 8, name: "" },
];
const preview = await call("manager", "POST", "/api/admin/import", { rows, preview: true });
check("미리보기는 저장하지 않음", preview.new_count === 2 && preview.added === 0 && count() === 2, preview);
check("같은 분·확인 필요·잘못된 줄 구분", preview.results.map((r) => r.result).join() === "exists,new,check,new,exists,error,error", preview.results);
const imported = await call("manager", "POST", "/api/admin/import", { rows });
const third = get("SELECT * FROM visitors WHERE json_extract(profile_data_json, '$.f_name') = '박셋'");
check("승인 대기·동의 전으로 저장", imported.added === 2 && count() === 4 && third.approval_status === "pending" && third.approval_reason === null && !get("SELECT id FROM consents WHERE visitor_id = ?", third.id), third);
check("다시 가져와도 늘지 않음", (await call("manager", "POST", "/api/admin/import", { rows })).added === 0 && count() === 4);
check("입구 봉사자는 가져올 수 없음", (await call("scanner", "POST", "/api/admin/import", { rows })).status === 403);

// 동의·승인·정착 단계·삭제 요청
const v = `/api/admin/visitors/${third.id}`;
await call("manager", "POST", `${v}/consent`, { consent_type: "personal_info" });
await call("manager", "POST", `${v}/consent`, { consent_type: "personal_info" });
check("동의는 한 번만 기록", get("SELECT count(*) AS n FROM consents WHERE visitor_id = ? AND withdrawn_at IS NULL", third.id).n === 1);
await call("manager", "POST", `${v}/consent`, { consent_type: "personal_info", withdraw: true });
check("동의 철회", get("SELECT count(*) AS n FROM consents WHERE visitor_id = ? AND withdrawn_at IS NULL", third.id).n === 0);
await call("manager", "POST", `${v}/approve`);
check("승인", get("SELECT approval_status AS s FROM visitors WHERE id = ?", third.id).s === "approved");
await call("manager", "POST", `${v}/unapprove`);
check("승인 되돌리기", get("SELECT approval_status AS s FROM visitors WHERE id = ?", third.id).s === "pending");
check("정착 단계", (await call("manager", "POST", `${v}/stage`, { stage: "양육 과정" })).ok && get("SELECT care_stage AS s FROM visitors WHERE id = ?", third.id).s === "양육 과정" && (await call("manager", "POST", `${v}/stage`, { stage: "없는 단계" })).status === 400);
await call("manager", "POST", `${v}/deletion-request`);
const asked = get("SELECT deletion_requested_at AS d FROM visitors WHERE id = ?", third.id).d;
await call("manager", "DELETE", `${v}/deletion-request`);
check("삭제 요청 접수·취소", Boolean(asked) && get("SELECT deletion_requested_at AS d FROM visitors WHERE id = ?", third.id).d === null);

// 출석 취소: 한국 시각 하루만 지움
const log = (id, at) => fill("attendance_logs", { id, org_id, visitor_id: "v1", checked_in_at: at });
log("l1", "2026-12-19T15:30:00.000Z"); // 한국 20일 00:30
log("l2", "2026-12-20T14:59:00.000Z"); // 한국 20일 23:59
log("l3", "2026-12-20T15:00:00.000Z"); // 한국 21일 00:00
const cancel_body = { visitor_id: "v1", cancel_date: "2026-12-20", reason: "잘못 찍음" };
await call("manager", "POST", "/api/admin/attendance-cancels", cancel_body);
check("같은 날 두 번 신청 안 됨", (await call("manager", "POST", "/api/admin/attendance-cancels", cancel_body)).status === 409);
const cancel = get("SELECT * FROM attendance_cancel_requests");
const twice = await Promise.all([1, 2].map(() => call("owner", "POST", `/api/admin/attendance-cancels/${cancel.id}/approve`)));
const after = get("SELECT * FROM visitors WHERE id = 'v1'");
check("승인하면 그날 기록만 지우고 횟수도 한 번만 뺌", twice.some((r) => r.ok) && after.attendance_count === 1 && get("SELECT group_concat(id) AS ids FROM attendance_logs").ids === "l3" && after.last_checked_in_at === "2026-12-20T15:00:00.000Z", { twice, after });
check("지운 기록 보관", JSON.parse(get("SELECT removed_logs_json AS j FROM attendance_cancel_requests").j).length === 2);
await call("manager", "POST", "/api/admin/attendance-cancels", { ...cancel_body, cancel_date: "2026-11-01" });
const empty = get("SELECT id FROM attendance_cancel_requests WHERE status = 'pending'");
check("기록 없는 날은 승인 안 됨, 반려는 됨", (await call("owner", "POST", `/api/admin/attendance-cancels/${empty.id}/approve`)).code === "NO_ATTENDANCE" && (await call("owner", "POST", `/api/admin/attendance-cancels/${empty.id}/reject`)).ok);

// 보호자 확인: 입구 봉사자도 가능, 어린이 정보는 최소한만
add_visitor("kid", "김아이", { birth_date: `${new Date().getUTCFullYear() - 5}-06-01`, contact_phone: "+821099998888" });
check("보호자 확인 기록", (await call("scanner", "POST", "/api/admin/guardian-checks", { visitor_id: "kid", guardian_name: "김부모", phone_last4: "5678" })).status === 201);
const guardian = await call("scanner", "GET", "/api/admin/guardian-checks");
check("어린이 이름과 태어난 해만 보냄", guardian.children.length === 1 && Object.keys(guardian.children[0]).join() === "id,name,birth_year" && guardian.checks[0].child_name === "김아이" && !JSON.stringify(guardian).includes("phone"), guardian);

// 전화번호 표시 수준과 첫 자료
check("표시 수준은 교회장님만", (await call("manager", "PATCH", "/api/admin/organization", { phone_masking: "none" })).status === 403);
await call("owner", "PATCH", "/api/admin/organization", { phone_masking: "full" });
const boot = await call("manager", "GET", "/api/admin/bootstrap");
check("첫 자료에 함께 보냄", boot.organization.phone_masking === "full" && boot.request_count === 0 && boot.cancel_requests.length === 2 && boot.visitors.some((x) => x.care_stage === "양육 과정"), boot.organization);

// 도장: 목록은 한 벌, 행사에 정한 도장은 식구님 목록에서 빠지고, 지운 도장은 행사에서도 풀림
const stamps = [{ id: "logo", name: "기본", logo_id: "logo", image_url: "" }, { id: "s1", name: "대예배", logo_id: "ffwpu", image_url: "data:image/png;base64,AAAA" }];
check("도장 저장은 소유자만", (await call("manager", "PATCH", "/api/admin/organization", { stamp_designs: stamps })).status === 403);
check("도장 저장", (await call("owner", "PATCH", "/api/admin/organization", { stamp_designs: stamps })).organization?.stamp_designs.length === 2);
check("잘못된 도장 목록 거절", (await Promise.all([[], [stamps[0], stamps[0]], [{ ...stamps[0], name: "" }], [{ ...stamps[0], image_url: "https://example.com/a.png" }]]
  .map((list) => call("owner", "PATCH", "/api/admin/organization", { stamp_designs: list })))).every((r) => r.status === 400));
fill("event_schedules", { id: "sc1", org_id, name: "대예배", weekday: 0, start_time: "10:00", end_time: "11:00", stamp_id: "s1", created_at: time, updated_at: time });
await call("owner", "PATCH", "/api/admin/organization", { stamp_designs: [stamps[0]] });
check("지운 도장은 일정에서도 풀림", get("SELECT stamp_id AS s FROM event_schedules WHERE id = 'sc1'").s === null);

if (fails) process.exit(1);
