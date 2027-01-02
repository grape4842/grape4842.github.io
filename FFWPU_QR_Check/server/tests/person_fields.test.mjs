// 성별·천일국 국민증번호(선택)와 직분(관리자만)의 저장·가림 테스트. 실행: npm test (server 폴더)
import { DatabaseSync } from "node:sqlite";
import { readdirSync, readFileSync } from "node:fs";
import { create_admin_session, serialize_visitor } from "../.test-build/db.mjs";
import { handle_admin } from "../.test-build/admin.mjs";
import { handle_scanner } from "../.test-build/scanner.mjs";
import { handle_pass } from "../.test-build/pass.mjs";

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
const env = { DB: { prepare: (sql) => statement(sql), batch: async (list) => list.map((item) => item.run_now()) }, RATE_LIMIT_PEPPER: "t", AUDIT_CHAIN_KEY: "t" };
const time = new Date().toISOString();
const get = (sql, ...args) => db.prepare(sql).get(...args);
const org = { id: "org" };
for (const c of db.prepare("PRAGMA table_info(organizations)").all()) {
  if (c.notnull && c.dflt_value === null && c.name !== "id") org[c.name] = /INT/.test(c.type) ? 1 : /_at$/.test(c.name) ? time : "시험";
}
if (!get("SELECT id FROM organizations")) db.prepare(`INSERT INTO organizations (${Object.keys(org).join(",")}) VALUES (${Object.keys(org).map(() => "?").join(",")})`).run(...Object.values(org));
const org_id = get("SELECT id FROM organizations").id;
let fails = 0;
const check = (name, ok, detail) => { console.log(ok ? "PASS" : "FAIL", name, ok ? "" : JSON.stringify(detail)); if (!ok) fails++; };
const tokens = {};
for (const role of ["manager", "scanner"]) {
  db.prepare("INSERT INTO admin_users (id, org_id, email, display_name, role, password_salt, password_hash, created_at, updated_at) VALUES (?, ?, ?, ?, ?, '', '', ?, ?)").run(role, org_id, `${role}@example.com`, role, role, time, time);
  tokens[role] = (await create_admin_session(env.DB, { id: role, org_id, role })).token;
}
async function call(headers, method, path, body, handler) {
  const request = new Request(`https://api.test${path}`, { method, headers: { "Content-Type": "application/json", ...headers }, body: body ? JSON.stringify(body) : undefined });
  try { const r = await handler(request, env, path); return { status: r.status, ...(await r.json()) }; }
  catch (error) { return { status: error.status ?? 500, code: error.code, message: error.message }; }
}
const by = (role) => ({ Authorization: `Bearer ${tokens[role]}` });
const person = { f_name: "김하나", f_gender: "여성", f_citizen_no: "ABC-12345", f_position: "구역장" };
const consents = ["personal_info", "sensitive_info"];
const profile = (id) => JSON.parse(get("SELECT profile_data_json p FROM visitors WHERE id = ?", id).p);

const self = await call({}, "POST", "/api/pass/register", { profile_data: person, birth_date: "1990-01-01", consents, device: { device_id: "d1", platform: "web" } }, handle_pass);
check("본인 등록", self.status === 201, self);
const child_birth = `${new Date().getFullYear() - 13}-12-31`;
const child = (extra) => call({}, "POST", "/api/pass/register", { profile_data: { f_name: "김어린" }, birth_date: child_birth, consents, device: { device_id: "d9", platform: "web" }, ...extra }, handle_pass);
check("14세 미만은 혼자 등록 못 함", (await child()).code === "GUARDIAN_REQUIRED" && (await child({ approval_reason: "minor" })).code === "GUARDIAN_REQUIRED");
const no_birth = { profile_data: { f_name: "박무일" }, contact_phone: "010-7777-8888", consents };
check("생년월일이 없으면 본인·현장·관리자 등록 모두 안 됨", (await call({}, "POST", "/api/pass/register", { ...no_birth, device: { device_id: "d7", platform: "web" } }, handle_pass)).code === "BIRTH_DATE_REQUIRED"
  && (await call(by("scanner"), "POST", "/api/scanner/register", no_birth, handle_scanner)).code === "BIRTH_DATE_REQUIRED"
  && (await call(by("manager"), "POST", "/api/admin/visitors", no_birth, handle_admin)).code === "BIRTH_DATE_REQUIRED");
check("앞날 생년월일은 안 됨", (await call(by("manager"), "POST", "/api/admin/visitors", { ...no_birth, birth_date: "2999-01-01" }, handle_admin)).code === "INVALID_BIRTH_DATE");
const claimed = await call({}, "POST", "/api/pass/register", { profile_data: { f_name: "이성인" }, birth_date: "1992-02-02", contact_phone: "010-5555-6666", approval_reason: "minor", consents, device: { device_id: "d8", platform: "web" } }, handle_pass);
check("승인 사유를 적어 보내도 담당자 승인 대기", claimed.visitor?.approval_status === "pending" && get("SELECT approval_reason p FROM visitors WHERE id = ?", claimed.visitor.id).p === "self", claimed);
check("보호자 이름으로 스스로 승인하는 주소는 없어짐", (await call({ Authorization: `Bearer ${claimed.device_secret}` }, "POST", "/api/pass/guardian-approve", { name: "김하나", digits: "3333" }, handle_pass)).status !== 200 && get("SELECT approval_status p FROM visitors WHERE id = ?", claimed.visitor.id).p === "pending");
const id = self.visitor.id;
check("성별·국민증번호는 저장, 직분은 저장 안 함", profile(id).f_gender === "여성" && profile(id).f_citizen_no === "ABC-12345" && !("f_position" in profile(id)), profile(id));
check("본인 기기에는 끝 두 자리만", self.visitor.profile_data.f_citizen_no === "••••45", self.visitor.profile_data);
check("짧은 번호는 모두 가림", serialize_visitor({ profile_data_json: '{"f_citizen_no":"1234"}' }, false).profile_data.f_citizen_no === "••••");

const field = await call(by("scanner"), "POST", "/api/scanner/register", { profile_data: { ...person, f_name: "박둘" }, birth_date: "1991-01-01", contact_phone: "010-2222-3333", consents }, handle_scanner);
check("현장 등록도 직분은 저장 안 함", field.status === 201 && !("f_position" in profile(field.visitor.id)) && field.visitor.profile_data.f_citizen_no === "••••45", field);

const made = await call(by("manager"), "PATCH", `/api/admin/visitors/${id}`, { profile_data: { f_position: "구역장" } }, handle_admin);
check("관리자는 직분을 적고 번호를 모두 봄", made.visitor?.profile_data.f_position === "구역장" && made.visitor.profile_data.f_citizen_no === "ABC-12345", made);

const mine = { Authorization: `Bearer ${self.device_secret}`, "X-Device-Secret": self.device_secret, "X-Device-Token": self.device_secret, "X-Visitor-Id": id };
const change = (profile_data) => call(mine, "POST", "/api/pass/me/change-request", { profile_data }, handle_pass);
const sent = await change({ f_citizen_no: "XYZ-98765", f_position: "교회장" });
check("수정 요청의 번호는 가리고 직분은 빠짐", sent.request?.changes.f_citizen_no === "••••65" && !("f_position" in sent.request.changes), sent);
check("관리자 확인용 값은 그대로", JSON.parse(get("SELECT changes_json c FROM visitor_change_requests WHERE status = 'pending'").c).f_citizen_no === "XYZ-98765");
const blank = await change({ f_citizen_no: "", f_gender: "" });
check("번호 칸을 비우면 그대로 둠", blank.request && !("f_citizen_no" in blank.request.changes) && blank.request.changes.f_gender === "", blank);
process.exit(fails ? 1 : 0);
