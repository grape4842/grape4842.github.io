// 관리자 계정을 식구로 자동 등록·연결하는 테스트. 실행: npm test (server 폴더)
import { DatabaseSync } from "node:sqlite";
import { readdirSync, readFileSync } from "node:fs";
import { create_admin_session } from "../.test-build/db.mjs";
import * as admin_auth from "../.test-build/admin_auth.mjs";
import { handle_pass } from "../.test-build/pass.mjs";
import { ensure_admin_visitor } from "../.test-build/db.mjs";

const db = new DatabaseSync(":memory:");
const folder = new URL("../migrations/", import.meta.url);
for (const file of readdirSync(folder).sort()) db.exec(readFileSync(new URL(file, folder), "utf8"));
const statement = (sql, args = []) => ({
  run_now: () => db.prepare(sql).run(...args),
  bind: (...values) => statement(sql, values),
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
const add_admin = (id, name, extra = {}) => fill("admin_users", { id, org_id, email: `${id}@example.com`, display_name: name, role: "scanner", password_salt: "", password_hash: "", created_at: time, updated_at: time, ...extra });
const add_visitor = (id, name, extra = {}) => fill("visitors", { id, org_id, qr_token: `qr_${id}`, qr_token_issued_at: time, profile_data_json: JSON.stringify({ f_name: name }), created_at: time, updated_at: time, ...extra });
const visitor = (id) => db.prepare("SELECT * FROM visitors WHERE id = ?").get(id);
const linked = (id) => db.prepare("SELECT visitor_id FROM admin_users WHERE id = ?").get(id).visitor_id;
const count = () => db.prepare("SELECT count(*) AS n FROM visitors").get().n;
let fails = 0;
function check(name, ok, detail = "") {
  console.log(ok ? "PASS" : "FAIL", name, ok ? "" : JSON.stringify(detail));
  if (!ok) fails++;
}
async function open_pass(admin_id, body) {
  const { token } = await create_admin_session(DB, { id: admin_id, org_id, role: "scanner" });
  const request = new Request("https://api.test/api/admin/me/pass", { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` }, body: JSON.stringify(body) });
  return (await admin_auth.handle_account_routes(request, env, "/api/admin/me/pass")).json();
}

add_admin("a1", "새관리자", { google_sub: "g1", kakao_id: "k1" });
await Promise.all([ensure_admin_visitor(DB, "a1"), ensure_admin_visitor(DB, "a1")]);
await ensure_admin_visitor(DB, "a1");
const made = visitor(linked("a1"));
check("새 관리자는 승인된 식구로 한 번만 등록", count() === 1 && made.approval_status === "approved" && JSON.parse(made.profile_data_json).f_name === "새관리자", made);
check("식구 앱에도 같은 간편 로그인", made.google_sub === "g1" && made.kakao_id === "k1", made);

add_visitor("v2", "다른이름", { kakao_id: "k2" });
add_admin("a2", "관리자둘", { kakao_id: "k2" });
await ensure_admin_visitor(DB, "a2");
check("같은 카카오 계정의 식구에 연결", linked("a2") === "v2" && count() === 2);

add_visitor("v3", "김하나");
add_admin("a3", "김하나");
check("같은 이름은 자동으로 만들거나 잇지 않음", (await ensure_admin_visitor(DB, "a3")).status === "same_name" && linked("a3") === null && count() === 3);

const opened = await open_pass("a1", { device: { device_id: "d1", platform: "web" } });
check("관리자 로그인으로 내 패스 열기", opened.status === "found" && opened.visitor.id === made.id, opened);
const me = await handle_pass(new Request("https://api.test/api/pass/me", { headers: { Authorization: `Bearer ${opened.device_secret}` } }), env, "/api/pass/me");
check("받은 비밀값으로 식구 앱이 열림", me.status === 200);
const pass_call = (method, path) => handle_pass(new Request(`https://api.test${path}`, { method, headers: { Authorization: `Bearer ${opened.device_secret}` } }), env, path).then((r) => r.status, (e) => e.status);
check("남의 패스는 내 계정에 이어지지 않음", (await open_pass("a3", { pass_secret: opened.device_secret })).status === "none" && linked("a3") === null);

check("로그아웃하면 이 기기 연결만 끊김", (await pass_call("POST", "/api/pass/me/logout")) === 200 && (await pass_call("GET", "/api/pass/me")) === 401 && visitor(made.id).deleted_at === null);
const { sha256_hex } = await import("../.test-build/security.mjs");
fill("visitor_devices", { id: "dev3", visitor_id: "v3", org_id, device_id: "d3", device_token_hash: await sha256_hex("secret3"), platform: "web", bound_at: time });
check("이름이 같은 본인 패스를 쓰고 있으면 연결", (await open_pass("a3", { pass_secret: "secret3" })).status === "linked" && linked("a3") === "v3");

db.prepare("UPDATE visitors SET deleted_at = ? WHERE id = ?").run(time, made.id);
check("지운 식구 정보는 다시 만들지 않음", (await ensure_admin_visitor(DB, "a1")).status === "deleted" && count() === 3);
process.exit(fails ? 1 : 0);
