// 중요한 동작 앞의 본인 재확인 테스트. 실행: npm test (server 폴더)
import { DatabaseSync } from "node:sqlite";
import { readdirSync, readFileSync } from "node:fs";
import { create_admin_session } from "../.test-build/db.mjs";
import { handle_admin } from "../.test-build/admin.mjs";
import { handle_pass } from "../.test-build/pass.mjs";
import { handle_account_routes, handle_login_routes } from "../.test-build/admin_auth.mjs";
import { hash_password } from "../.test-build/security.mjs";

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
const DB = { prepare: (sql) => statement(sql), batch: async (list) => list.map((item) => ({ meta: { changes: Number(item.run_now().changes) } })) };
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
const hash = async (text) => Buffer.from(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text))).toString("hex");
const add_visitor = async (id, name, extra = {}) => {
  fill("visitors", { id, org_id, qr_token: `qr_${id}`, qr_token_issued_at: time, profile_data_json: JSON.stringify({ f_name: name }), approval_status: "approved", created_at: time, updated_at: time, ...extra });
  tokens[id] = await hash(id); // 실제 비밀값처럼 64자리 16진수
  fill("visitor_devices", { id: `d_${id}`, visitor_id: id, org_id, device_id: id, device_token_hash: await hash(tokens[id]), platform: "web", bound_at: time });
};
async function call(who, method, path, body, handler = handle_admin) {
  const request = new Request(`https://api.test${path}`, { method, headers: { "Content-Type": "application/json", Authorization: `Bearer ${tokens[who]}` }, ...(body ? { body: JSON.stringify(body) } : {}) });
  try {
    const response = await handler(request, env, path.split("?")[0]);
    return { status: response.status, ...(await response.json()) };
  } catch (error) { return { status: error.status ?? 500, code: error.code, message: error.message }; }
}
const pass = (who, method, path, body) => call(who, method, path, body, handle_pass);
const old = new Date(Date.now() - 6 * 60_000).toISOString();
const age_admin = (id) => db.prepare("UPDATE admin_sessions SET created_at = ?, verified_at = NULL WHERE admin_id = ?").run(old, id);
const age_member = (id) => db.prepare("UPDATE visitor_devices SET bound_at = ?, verified_at = NULL WHERE visitor_id = ?").run(old, id);
const auth = (who, method, path, body) => call(who, method, path, body, handle_login_routes);
const account = (who, method, path, body) => call(who, method, path, body, handle_account_routes);
const REAUTH = "REAUTH_REQUIRED";

// 관리자
const secret = "correct horse";
const { salt, hash: password_hash } = await hash_password(secret);
db.prepare("UPDATE admin_users SET password_salt = ?, password_hash = ? WHERE id = 'owner'").run(salt, password_hash);
await add_visitor("v1", "김하나", { deleted_at: time });
await add_visitor("v9", "김아홉", { deleted_at: time });
const purge = (id) => call("owner", "DELETE", `/api/admin/visitors/${id}`);
const rows = () => call("owner", "GET", "/api/admin/backup/rows?table=visitors&after=0");
check("방금 로그인했으면 다시 묻지 않음", (await purge("v9")).ok === true);
age_admin("owner");
check("완전 삭제는 재확인", (await purge("v1")).code === REAUTH && Boolean(get("SELECT id FROM visitors WHERE id = 'v1'")));
check("백업은 재확인", (await rows()).code === REAUTH);
for (const [method, path, body] of [
  ["POST", "/api/admin/accounts", { email: "a@example.org", display_name: "새", role: "owner" }],
  ["PATCH", "/api/admin/login-methods", { methods: ["password"] }],
  ["DELETE", "/api/admin/me/google"], ["POST", "/api/admin/me/google", { credential: "x" }], ["POST", "/api/admin/me/kakao", { code: "x" }],
  ["POST", "/api/admin/me/passkeys/options", {}], ["DELETE", "/api/admin/me/passkeys/abcdefghij"],
]) check(`${method} ${path} 재확인`, (await account("owner", method, path, body)).code === REAUTH);
check("보기는 그대로", (await account("owner", "GET", "/api/admin/accounts")).status === 200 && (await call("owner", "GET", "/api/admin/backup/status")).status === 200);
const ways = await auth("owner", "GET", "/api/auth/reauth");
check("등록한 방법만 알려 줌", JSON.stringify(ways.ways) === '["password"]', ways);
check("틀린 비밀번호", (await auth("owner", "POST", "/api/auth/reauth", { way: "password", password: "x" })).code === "REAUTH_FAILED" && (await rows()).code === REAUTH);
check("등록하지 않은 방법은 거절", (await auth("owner", "POST", "/api/auth/reauth", { way: "google", credential: "x" })).code === "INVALID_WAY");
check("로그인 없이는 불가", (await auth("nobody", "POST", "/api/auth/reauth", { way: "password", password: secret })).status === 401);
check("맞으면 이어서 됨", (await auth("owner", "POST", "/api/auth/reauth", { way: "password", password: secret })).ok === true && Array.isArray((await rows()).rows) && (await purge("v1")).ok === true);
age_admin("owner");
check("5분이 지나면 다시 물음", (await rows()).code === REAUTH);
for (let i = 0; i < 10; i++) await auth("owner", "POST", "/api/auth/reauth", { way: "password", password: "x" });
check("10번 틀리면 맞는 비밀번호도 잠시 막힘", (await auth("owner", "POST", "/api/auth/reauth", { way: "password", password: secret })).status === 429);
age_admin("manager");
check("확인할 방법이 없는 계정은 잠기지 않음", (await account("manager", "POST", "/api/admin/me/passkeys/options", {})).code !== REAUTH);

// 식구님
await add_visitor("m1", "박하나", { birth_date: "1990-01-05", contact_phone: "+821012345678" });
await add_visitor("m2", "박둘", { birth_date: "1991-01-05", google_sub: "g-1" });
await add_visitor("m3", "박셋");
const ask = (who) => pass(who, "POST", "/api/pass/deletion-request", {});
const requested = (id) => get(`SELECT deletion_requested_at AS x FROM visitors WHERE id = '${id}'`).x;
["m1", "m2", "m3"].forEach(age_member);
check("삭제 요청은 재확인", (await ask("m1")).code === REAUTH && requested("m1") === null);
check("옮기기 코드는 재확인", (await pass("m1", "POST", "/api/pass/me/claim-code", {})).code === REAUTH);
check("계정 연결·끊기는 재확인", (await pass("m2", "DELETE", "/api/pass/me/google")).code === REAUTH && (await pass("m1", "POST", "/api/pass/me/kakao", { code: "x" })).code === REAUTH);
check("내 정보 보기는 그대로", (await pass("m1", "GET", "/api/pass/me")).status === 200);
check("연결한 계정이 없으면 생년월일·번호", JSON.stringify((await pass("m1", "GET", "/api/pass/me/reauth")).ways) === '["birth","phone"]');
check("틀린 정보", (await pass("m1", "POST", "/api/pass/me/reauth", { way: "birth", birth_date: "1990-01-06" })).code === "REAUTH_FAILED" && (await pass("m1", "POST", "/api/pass/me/reauth", { way: "phone", digits: "" })).code === "REAUTH_FAILED");
check("맞으면 요청됨", (await pass("m1", "POST", "/api/pass/me/reauth", { way: "phone", digits: "5678" })).ok === true && (await ask("m1")).ok === true && Boolean(requested("m1")));
check("요청 거두기", (await pass("m1", "DELETE", "/api/pass/deletion-request")).ok === true && requested("m1") === null);
env.GOOGLE_CLIENT_ID = "client";
check("Google을 연결한 분은 생년월일로 대신할 수 없음", JSON.stringify((await pass("m2", "GET", "/api/pass/me/reauth")).ways) === '["google"]' && (await pass("m2", "POST", "/api/pass/me/reauth", { way: "birth", birth_date: "1991-01-05" })).code === "INVALID_WAY");
check("확인할 정보가 없는 분은 막히지 않음", (await ask("m3")).ok === true);

console.log(fails ? `${fails}개 실패` : "모두 통과");
process.exit(fails ? 1 : 0);
