// 성별·천일국 국민증번호(선택)와 직분(관리자만)의 저장·가림 테스트. 실행: npm test (server 폴더)
import { DatabaseSync } from "node:sqlite";
import { readdirSync, readFileSync } from "node:fs";
import { create_admin_session, serialize_visitor } from "../.test-build/db.mjs";
import { handle_admin } from "../.test-build/admin.mjs";
import { handle_scanner } from "../.test-build/scanner.mjs";
import { handle_pass } from "../.test-build/pass.mjs";
import { handle_public_auth } from "../.test-build/public_auth.mjs";
import { is_place_code_fresh, place_screen_code } from "../.test-build/place_screen.mjs";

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
const guardian = { name: "김보호", phone: "010-1234-5678", relation: "어머니" };
const with_guardian = { guardian, consents: [...consents, "guardian"] };
check("보호자 칸이나 동의가 하나라도 빠지면 안 됨", (await child({ guardian })).code === "GUARDIAN_REQUIRED" && (await child({ ...with_guardian, guardian: { ...guardian, relation: "" } })).code === "GUARDIAN_REQUIRED" && (await child({ ...with_guardian, guardian: { ...guardian, phone: "" } })).code === "GUARDIAN_REQUIRED");
const kid = await child(with_guardian);
const kid_row = get("SELECT contact_phone_alt, contact_note, approval_status FROM visitors WHERE id = ?", kid.visitor?.id ?? "");
check("보호자와 함께 등록하면 승인 대기", kid.status === 201 && kid_row.contact_phone_alt === "+821012345678" && kid_row.contact_note === "김보호 (어머니)" && kid_row.approval_status === "pending", [kid, kid_row]);
check("본인 기기에는 보호자 정보를 보내지 않음", !JSON.stringify(kid).includes("김보호") && !JSON.stringify(kid).includes("12345678"), kid);
check("보호자 동의가 기록됨", get("SELECT COUNT(*) n FROM consents WHERE visitor_id = ? AND consent_type = 'guardian'", kid.visitor?.id ?? "").n === 1);
const field_kid = { profile_data: { f_name: "박어린" }, birth_date: child_birth, consents };
check("현장·관리자 등록도 보호자가 필요함", (await call(by("scanner"), "POST", "/api/scanner/register", field_kid, handle_scanner)).code === "GUARDIAN_REQUIRED" && (await call(by("manager"), "POST", "/api/admin/visitors", field_kid, handle_admin)).code === "GUARDIAN_REQUIRED");
const field_done = await call(by("scanner"), "POST", "/api/scanner/register", { ...field_kid, ...with_guardian }, handle_scanner);
check("현장 등록 응답에도 보호자 정보 없음", field_done.status === 201 && !JSON.stringify(field_done).includes("김보호"), field_done);
const admin_kid = await call(by("manager"), "POST", "/api/admin/visitors", { ...field_kid, profile_data: { f_name: "최어린", f_group: "찬양대" }, ...with_guardian }, handle_admin);
check("관리자 등록은 부서와 보호자 저장", admin_kid.status === 201 && admin_kid.visitor.contact_note === "김보호 (어머니)" && admin_kid.visitor.profile_data.f_group === "찬양대", admin_kid);
const changed_kid = await call(by("manager"), "PATCH", `/api/admin/visitors/${admin_kid.visitor?.id}`, { contact_note: "김보호 (고모)", contact_phone_alt: "010-9999-0000" }, handle_admin);
check("관리자가 보호자 정보를 고침", changed_kid.visitor?.contact_note === "김보호 (고모)" && changed_kid.visitor?.contact_phone_alt === "+821099990000", changed_kid);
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

// 화면용 장소 QR
const save_place = (body) => call(by("manager"), "POST", "/api/admin/places", body, handle_admin);
const screen = (screen_key) => call({}, "POST", "/api/public/place-screen", { screen_key }, handle_public_auth);
const place_row = () => get("SELECT * FROM places WHERE name = '입구'");
await save_place({ name: "입구" });
check("기본은 인쇄용", place_row()?.rotating_qr === 0 && place_row().screen_key === null, place_row());
await save_place({ id: place_row().id, name: "입구", rotating_qr: true });
const place = place_row();
const shown = await screen(place.screen_key);
check("비밀값으로 화면 QR을 받음", shown.status === 200 && shown.place_token === place.place_token && /^[0-9a-f]{10}$/.test(shown.code) && !JSON.stringify(shown).includes(place.screen_key), shown);
check("다른 값·빈 값으로는 못 받음", (await screen("x")).status === 404 && (await screen("")).status === 404);
db.prepare("UPDATE visitors SET approval_status = 'approved' WHERE id = ?").run(id);
const scan = (code) => call(mine, "POST", "/api/pass/place-check-in", { scanned_value: `QRCHECK:PLACE:${place.place_token}${code}` }, handle_pass);
check("지금 QR은 통과", (await scan(`:${shown.code}`)).status === "closed", await scan(`:${shown.code}`));
check("번호 없음·지어낸 번호는 막음", (await scan("")).status === "stale" && (await scan(":0000000000")).status === "stale");
const base = Math.floor(Date.now() / 60000) * 60000;
const old_code = (minutes) => place_screen_code(place.screen_key, place.id, base - minutes * 60000).then((made) => made.code);
const fresh = async (minutes) => is_place_code_fresh(place.screen_key, place.id, await old_code(minutes), base);
check("앞의 두 QR까지만 받음", (await fresh(2)) && !(await fresh(3)) && !(await fresh(-1)));
await save_place({ id: place.id, name: "입구", rotating_qr: false });
check("인쇄용으로 되돌리면 화면 주소는 닫히고 인쇄 QR은 통과", (await screen(place.screen_key)).status === 404 && (await scan("")).status === "closed");
process.exit(fails ? 1 : 0);
