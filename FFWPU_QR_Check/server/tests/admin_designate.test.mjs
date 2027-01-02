// 식구 명단에서 관리자로 지정·해제, 명단 파일 본인 확인, 첫 소유자 식구 등록 테스트. 실행: npm test (server 폴더)
import { DatabaseSync } from "node:sqlite";
import { readdirSync, readFileSync } from "node:fs";
import { create_admin_session } from "../.test-build/db.mjs";
import { handle_admin } from "../.test-build/admin.mjs";
import { handle_account_routes, handle_login_routes } from "../.test-build/admin_auth.mjs";
import { handle_public_auth } from "../.test-build/public_auth.mjs";

const folder = new URL("../migrations/", import.meta.url);
const time = new Date().toISOString();
let db, env;
function open_db() {
  db = new DatabaseSync(":memory:");
  for (const file of readdirSync(folder).sort()) db.exec(readFileSync(new URL(file, folder), "utf8"));
  const statement = (sql, args = []) => ({
    run_now: () => ({ meta: { changes: Number(db.prepare(sql).run(...args).changes) } }),
    bind: (...values) => statement(sql, values),
    first: async () => db.prepare(sql).get(...args) ?? null,
    all: async () => ({ results: db.prepare(sql).all(...args) }),
    run: async () => ({ meta: { changes: Number(db.prepare(sql).run(...args).changes) } }),
  });
  env = { DB: { prepare: (sql) => statement(sql), batch: async (list) => list.map((item) => item.run_now()) }, RATE_LIMIT_PEPPER: "t", AUDIT_CHAIN_KEY: "t", GOOGLE_CLIENT_ID: "g" };
}
const get = (sql, ...args) => db.prepare(sql).get(...args);
const tokens = {};
let fails = 0;
const check = (name, ok, detail) => { console.log(ok ? "PASS" : "FAIL", name, ok ? "" : JSON.stringify(detail)); if (!ok) fails++; };
async function call(who, method, path, body, handler = handle_account_routes) {
  const request = new Request(`https://api.test${path}`, { method, headers: { "Content-Type": "application/json", ...(who ? { Authorization: `Bearer ${tokens[who] ?? who}` } : {}) }, body: body ? JSON.stringify(body) : undefined });
  try { const r = await handler(request, env, path); return r ? { status: r.status, ...(await r.json()) } : { status: 404 }; }
  catch (error) { return { status: error.status ?? 500, code: error.code, message: error.message }; }
}

// 첫 소유자: 식구 정보와 동의를 함께
open_db();
const setup = (body) => call(null, "POST", "/api/auth/setup", { email: "o@example.com", password: "long enough pw", ...body }, handle_public_auth);
check("이름 없이는 설치 안 됨", (await setup({})).code === "NAME_REQUIRED");
check("생년월일은 꼭 필요", (await setup({ display_name: "김소유", contact_phone: "010-1111-2222" })).code === "BIRTH_DATE_REQUIRED");
check("동의 필요", (await setup({ display_name: "김소유", birth_date: "1970-01-01" })).code === "CONSENT_REQUIRED");
const made = await setup({ display_name: "김소유", birth_date: "1970-01-01", church: "천원궁 천승대교회", consents: ["personal_info", "sensitive_info"] });
const own = get("SELECT v.* FROM visitors v JOIN admin_users a ON a.visitor_id = v.id");
check("첫 소유자는 승인된 식구", made.status === 201 && own.approval_status === "approved" && own.birth_date === "1970-01-01" && JSON.parse(own.profile_data_json).f_church === "천원궁 천승대교회", made);
check("동의 두 가지 기록", get("SELECT count(*) n FROM consents WHERE visitor_id = ?", own.id).n === 2);
tokens.owner = made.token;
const org_id = made.admin.org_id;

const add = (id, name, extra = {}) => { const v = { id, org_id, qr_token: `qr_${id}`, qr_token_issued_at: time, profile_data_json: JSON.stringify({ f_name: name }), approval_status: "approved", created_at: time, updated_at: time, ...extra }; db.prepare(`INSERT INTO visitors (${Object.keys(v).join(",")}) VALUES (${Object.keys(v).map(() => "?").join(",")})`).run(...Object.values(v)); };
add("v1", "박간사", { google_sub: "g1" }); add("v2", "이봉사"); add("v3", "대기", { approval_status: "pending" }); add("v4", "같은구글");
const name_it = (visitor_id, role = "manager", who = "owner") => call(who, "POST", "/api/admin/accounts", { visitor_id, role });

const one = await name_it("v1");
check("소셜 로그인이 있으면 코드 없이", one.status === 201 && one.invite === null && one.ways[0] === "google" && one.account.google_linked && one.account.display_name === "박간사", one);
check("없는 이메일은 빈 값", one.account.email === "");
tokens.manager = (await create_admin_session(env.DB, { id: one.account.id, org_id, role: "manager" })).token;
check("매니저는 지정할 수 없음", (await name_it("v2", "owner", "manager")).status === 403);
check("이미 관리자", (await name_it("v1")).code === "ALREADY_ADMIN");
check("승인 전에는 안 됨", (await name_it("v3")).code === "MEMBER_PENDING");
check("명단에 없으면 안 됨", (await name_it("none")).code === "MEMBER_NOT_FOUND");
check("역할이 틀리면 안 됨", (await name_it("v2", "god")).code === "INVALID_ROLE");
db.prepare("UPDATE admin_users SET google_sub = 'g4' WHERE display_name = '김소유'").run();
db.prepare("UPDATE visitors SET google_sub = 'g4' WHERE id = 'v4'").run();
check("다른 관리자와 같은 소셜 로그인", (await name_it("v4")).code === "ALREADY_ADMIN");
const boot = (who) => call(who, "GET", "/api/admin/bootstrap", null, handle_admin);
check("관리자 표시는 소유자에게만", (await boot("owner")).admin_visitor_ids?.includes("v1") && (await boot("manager")).admin_visitor_ids?.length === 0);

// 코드로 처음 들어오기: 이메일은 본인이 정함
const two = await name_it("v2", "scanner");
check("로그인 방법이 없으면 코드", two.invite?.code.length === 10, two);
const enter = (email, code) => call(null, "POST", "/api/auth/invite", { email, code }, handle_login_routes);
check("틀린 코드", (await enter("lee@example.com", "AAAAAAAAAA")).code === "INVITE_INVALID");
check("다른 관리자의 이메일은 안 됨", (await enter("o@example.com", two.invite.code)).code === "EMAIL_TAKEN");
const entered = await enter("lee@example.com", two.invite.code);
check("코드로 들어오며 이메일을 정함", entered.setup_required === true && entered.admin.email === "lee@example.com", entered);
check("코드는 한 번만", (await enter("lee@example.com", two.invite.code)).code === "INVITE_INVALID");
const reset = await call("owner", "POST", `/api/admin/accounts/${two.account.id}/reset-login`, {});
check("이메일이 정해진 뒤에는 이메일도 맞아야 함", (await enter("x@example.com", reset.invite.code)).code === "INVITE_INVALID");

// 이메일 없는 관리자의 비밀번호
const set = (body) => call("manager", "POST", "/api/admin/me/password", { new_password: "another long pw", ...body });
check("비밀번호에는 이메일이 필요", (await set({})).code === "INVALID_EMAIL");
check("이메일과 함께 저장", (await set({ email: "Park@example.com" })).ok === true && get("SELECT email e FROM admin_users WHERE visitor_id = 'v1'").e === "park@example.com");

await create_admin_session(env.DB, { id: one.account.id, org_id, role: "manager" }); // 다른 기기의 로그인
const sessions = () => get("SELECT COUNT(*) n FROM admin_sessions WHERE admin_id = (SELECT id FROM admin_users WHERE visitor_id = 'v1')").n;
const had = sessions();
check("지금 비밀번호가 틀리면 안 바뀌고 로그인도 그대로", (await set({ current_password: "wrong" })).code === "CURRENT_PASSWORD_WRONG" && sessions() === had);
check("비밀번호를 바꾸면 다른 기기만 로그아웃", had > 1 && (await set({ current_password: "another long pw", new_password: "third long pw 1" })).ok === true && sessions() === 1 && (await call("manager", "GET", "/api/admin/me/security")).status === 200);

// 해제와 다시 지정
const off = (id) => call("owner", "PATCH", `/api/admin/accounts/${id}`, { disabled: true });
check("해제", (await off(one.account.id)).ok === true);
check("해제하면 바로 로그아웃", (await call("manager", "GET", "/api/admin/me/security")).status === 401);
check("식구 정보는 그대로", get("SELECT google_sub g, deleted_at d FROM visitors WHERE id = 'v1'").g === "g1");
await off(two.account.id);
check("해제하면 남은 코드도 못 씀", (await enter("lee@example.com", reset.invite.code)).code === "INVITE_INVALID");
const back = await name_it("v1", "scanner");
check("다시 지정하면 같은 계정", back.account?.id === one.account.id && back.account.role === "scanner" && !back.account.disabled && back.invite === null, back);
check("마지막 소유자는 해제 못 함", (await off(made.admin.id)).code === "SELF_CHANGE");

// 헌수생은 스캐너까지만
add("v5", "최헌수", { profile_data_json: JSON.stringify({ f_name: "최헌수", f_position: "헌수생" }) });
check("헌수생은 매니저가 될 수 없음", (await name_it("v5", "manager")).code === "SCANNER_ONLY" && (await name_it("v5", "owner")).code === "SCANNER_ONLY");
const trainee = await name_it("v5", "scanner");
const change_role = (role) => call("owner", "PATCH", `/api/admin/accounts/${trainee.account.id}`, { role });
check("헌수생은 스캐너로 지정", trainee.status === 201 && (await change_role("manager")).code === "SCANNER_ONLY", trainee);
const set_position = (id, f_position) => call("owner", "PATCH", `/api/admin/visitors/${id}`, { profile_data: { f_position } }, handle_admin);
check("직함이 바뀌면 역할도 올릴 수 있음", (await set_position("v5", "간사")).status === 200 && (await change_role("manager")).ok === true);
check("매니저를 헌수생으로 바꾸려면 역할부터", (await set_position("v5", "헌수생")).code === "SCANNER_ONLY");

// 명단 파일
const csv = () => call("owner", "POST", "/api/admin/audit", { action: "csv.export", target_label: "방문자 3명" }, handle_admin);
check("방금 로그인했으면 바로", (await csv()).ok === true);
db.prepare("UPDATE admin_sessions SET created_at = '2020-01-01T00:00:00.000Z', verified_at = NULL").run();
check("명단 파일은 본인 재확인", (await csv()).code === "REAUTH_REQUIRED");
check("인쇄 기록은 그대로", (await call("owner", "POST", "/api/admin/audit", { action: "print.create" }, handle_admin)).ok === true);
process.exit(fails ? 1 : 0);
