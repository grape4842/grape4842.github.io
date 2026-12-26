// 새 휴대폰 연결 테스트: 담당자 확인 요청, Google, 카카오, 관리자 카카오 로그인. 실제 SQL을 메모리 SQLite에서 돌립니다.
// 실행: npm test (server 폴더)
import { DatabaseSync } from "node:sqlite";
import { readdirSync, readFileSync } from "node:fs";
import { handle_pass } from "../.test-build/pass.mjs";
import { handle_admin } from "../.test-build/admin.mjs";
import * as admin_auth from "../.test-build/admin_auth.mjs";

const db = new DatabaseSync(":memory:");
const folder = new URL("../migrations/", import.meta.url);
for (const file of readdirSync(folder).sort()) db.exec(readFileSync(new URL(file, folder), "utf8"));
const statement = (sql, args = []) => ({
  bind: (...values) => statement(sql, values),
  first: async () => db.prepare(sql).get(...args) ?? null,
  all: async () => ({ results: db.prepare(sql).all(...args) }),
  run: async () => ({ meta: { changes: Number(db.prepare(sql).run(...args).changes) } }),
});
const DB = { prepare: (sql) => statement(sql), batch: async (list) => { for (const item of list) await item.run(); } };
const env = { DB, GOOGLE_CLIENT_ID: "cid", KAKAO_REST_API_KEY: "kakao_key", KAKAO_CLIENT_SECRET: "test_only", RATE_LIMIT_PEPPER: "test_only", AUDIT_CHAIN_KEY: "test_only" };

// Google 공개키와 카카오 응답을 흉내 냅니다.
const key_type = { name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" };
const pair = await crypto.subtle.generateKey(key_type, true, ["sign", "verify"]);
const jwk = { ...(await crypto.subtle.exportKey("jwk", pair.publicKey)), kid: "k1" };
globalThis.fetch = async (url, options) => {
  if (String(url).includes("googleapis")) return Response.json({ keys: [jwk] });
  if (String(url).includes("oauth/token")) {
    const code = options.body.get("code");
    return code.startsWith("ok") ? Response.json({ access_token: code }) : Response.json({ error_description: `not found for code=${code}`, error_code: code === "odd" ? "<b>" : "KOE010" }, { status: 401 });
  }
  return Response.json({ id: Number(options.headers.Authorization.replace(/\D/g, "")) });
};
async function google_token(sub, aud = "cid") {
  const part = (value) => Buffer.from(JSON.stringify(value)).toString("base64url");
  const now = Math.floor(Date.now() / 1000);
  const text = `${part({ alg: "RS256", kid: "k1" })}.${part({ iss: "https://accounts.google.com", aud, sub, iat: now, exp: now + 600 })}`;
  return `${text}.${Buffer.from(await crypto.subtle.sign("RSASSA-PKCS1-v1_5", pair.privateKey, new TextEncoder().encode(text))).toString("base64url")}`;
}

let caller = 0;
async function call(method, path, body, secret, ip = `10.0.0.${++caller}`, handle = handle_pass) {
  const headers = { "Content-Type": "application/json", "CF-Connecting-IP": ip };
  if (secret) headers.Authorization = `Bearer ${secret}`;
  try {
    const response = await handle(new Request(`https://api.test${path}`, { method, headers, body: body ? JSON.stringify(body) : undefined }), env, path);
    return response ? { http: response.status, ...(await response.json()) } : { http: 404 };
  } catch (error) {
    return { http: error.status ?? 500, error: error.code ?? error.message, message: error.message };
  }
}
let fails = 0;
function check(name, ok, detail = "") {
  console.log(ok ? "PASS" : "FAIL", name, ok ? "" : JSON.stringify(detail));
  if (!ok) fails++;
}

const time = new Date().toISOString();
const fill = (table, values) => {
  const given = Object.keys(values);
  db.prepare(`INSERT INTO ${table} (${given.join(",")}) VALUES (${given.map(() => "?").join(",")})`).run(...Object.values(values));
};
if (!db.prepare("SELECT id FROM organizations").get()) {
  const values = { id: "org" };
  for (const column of db.prepare("PRAGMA table_info(organizations)").all()) {
    if (column.notnull && column.dflt_value === null && column.name !== "id") values[column.name] = /INT/.test(column.type) ? 1 : /_at$/.test(column.name) ? time : "시험";
  }
  fill("organizations", values);
}
const org_id = db.prepare("SELECT id FROM organizations").get().id;
const add = (id, name, birth_date) => fill("visitors", { id, org_id, qr_token: `qr_${id}`, qr_token_issued_at: time, profile_data_json: JSON.stringify({ f_name: name }), birth_date, approval_status: "approved", created_at: time, updated_at: time });
add("v1", "김하나", "1990-01-01");
add("v2", "이두리", "1991-02-02");
const request_link = (name, birth_date) => call("POST", "/api/pass/link-request", { name, method: "birth", birth_date, device: { device_id: `d_${name}` } });
const status_of = (item) => call("POST", "/api/pass/link-request/status", { request_secret: item.request_secret });

check("예전 찾기 주소는 없어짐", (await call("POST", "/api/pass/lookup", { name: "김하나", method: "birth", birth_date: "1990-01-01" })).http === 404);
const found = await request_link("김하나", "1990-01-01");
const missing = await request_link("없는분", "1990-01-01");
check("맞는 분이 있든 없든 같은 답", found.http === 201 && String(Object.keys(found)) === String(Object.keys(missing)) && found.status === missing.status, [found, missing]);
check("정보만 맞아서는 연결되지 않음", !found.device_secret && !found.visitor);
check("승인 전에는 대기", (await status_of(found)).status === "pending");
db.prepare("UPDATE link_requests SET status = 'approved' WHERE visitor_id = 'v1'").run();
const [first, second] = await Promise.all([status_of(found), status_of(found)]);
const linked = [first, second].filter((item) => item.device_secret);
check("승인 뒤 동시에 확인해도 한 번만 연결", linked.length === 1, [first, second]);
check("연결 뒤 다시 쓰면 만료", (await status_of(found)).status === "expired");
check("틀린 요청 번호는 만료로 답함", (await status_of({ request_secret: "x" })).status === "expired");
const late = await request_link("이두리", "1991-02-02");
db.prepare("UPDATE link_requests SET status = 'approved', expires_at = '2020-01-01T00:00:00.000Z' WHERE visitor_id = 'v2'").run();
check("하루가 지난 요청은 승인돼도 연결 안 됨", (await status_of(late)).status === "expired");
const mine = linked[0].device_secret;

for (const [provider, proof, other] of [
  ["google", async () => ({ credential: await google_token("g1") }), async () => ({ credential: await google_token("g1", "other") })],
  ["kakao", async () => ({ code: "ok77", redirect_uri: "https://x.test/find.html" }), async () => ({ code: "bad", redirect_uri: "https://x.test/find.html" })],
]) {
  check(`${provider}: 연결 전에는 찾을 수 없음`, (await call("POST", `/api/pass/${provider}`, await proof())).status === "not_linked");
  check(`${provider}: 로그인 없이 계정 연결 불가`, (await call("POST", `/api/pass/me/${provider}`, await proof())).http === 401);
  check(`${provider}: 내 휴대폰에서 계정 연결`, (await call("POST", `/api/pass/me/${provider}`, await proof(), mine)).linked === true);
  const result = await call("POST", `/api/pass/${provider}`, { ...(await proof()), device: { device_id: `new_${provider}` } });
  check(`${provider}: 새 휴대폰에서 찾기`, Boolean(result.device_secret) && result.visitor?.id === "v1", result);
  check(`${provider}: 위조된 로그인 거절`, (await call("POST", `/api/pass/${provider}`, await other())).http === 401);
  const v2_link = await request_link("이두리", "1991-02-02");
  db.prepare("UPDATE link_requests SET status = 'approved' WHERE visitor_id = 'v2' AND status = 'pending'").run();
  const v2 = (await status_of(v2_link)).device_secret;
  check(`${provider}: 다른 분이 쓰는 계정은 연결 불가`, (await call("POST", `/api/pass/me/${provider}`, await proof(), v2)).http === 409);
  check(`${provider}: 연결 끊기`, (await call("DELETE", `/api/pass/me/${provider}`, undefined, mine)).linked === false);
  check(`${provider}: 끊은 뒤에는 찾을 수 없음`, (await call("POST", `/api/pass/${provider}`, await proof())).status === "not_linked");
}
let blocked = 0;
for (let i = 0; i < 12; i++) if ((await call("POST", "/api/pass/google", { credential: "a.b.c" }, undefined, "10.9.9.9")).http === 429) blocked++;
check("계속 틀리면 잠김", blocked >= 1, blocked);
// 관리자 카카오 로그인: 연결해 둔 계정만, 켜 둔 교회에서만
const admin_call = (method, path, body, token) => call(method, path, body, token, undefined, async (...args) => {
  for (const handle of Object.values(admin_auth).filter((item) => typeof item === "function" && /^handle_/.test(item.name))) {
    const response = await handle(...args);
    if (response) return response;
  }
  return null;
});
for (const [id, email] of [["a1", "one@example.test"], ["a2", "two@example.test"]]) {
  fill("admin_users", { id, org_id, email, display_name: id, role: "owner", password_salt: "", password_hash: "", google_sub: `admin_${id}`, created_at: time, updated_at: time });
}
db.prepare("UPDATE organizations SET login_methods_json = '[\"google\",\"kakao\"]'").run();
const proof = { code: "ok88", redirect_uri: "https://x.test/admin_login.html" };
for (const [code, shown] of [["bad", true], ["odd", false]]) {
  const refused = await admin_call("POST", "/api/auth/kakao", { ...proof, code });
  check(`카카오 거절 이유는 정해진 코드만 표시(${code})`, refused.error === "KAKAO_LOGIN_FAILED" && refused.message.includes("(KOE010)") === shown && !/<b>|not found/.test(refused.message));
}
check("관리자: 연결 안 한 카카오 계정은 거절", (await admin_call("POST", "/api/auth/kakao", proof)).error === "KAKAO_NOT_LINKED");
const token = async (id) => (await admin_call("POST", "/api/auth/google", { credential: await google_token(`admin_${id}`) })).token;
const [one, two] = [await token("a1"), await token("a2")];
check("관리자: 로그인 없이 카카오 연결 불가", (await admin_call("POST", "/api/admin/me/kakao", proof)).http === 401);
check("관리자: 내 카카오 연결", (await admin_call("POST", "/api/admin/me/kakao", proof, one)).ok === true);
check("관리자: 다른 관리자가 쓰는 계정은 연결 불가", (await admin_call("POST", "/api/admin/me/kakao", proof, two)).http === 409);
const entered = await admin_call("POST", "/api/auth/kakao", proof);
check("관리자: 카카오로 로그인", Boolean(entered.token) && entered.admin?.id === "a1", entered);
check("식구 계정으로는 관리자 로그인 불가", (await admin_call("POST", "/api/auth/kakao", { ...proof, code: "ok77" })).http === 403);
// 정보 수정 요청: 생년월일·전화번호까지 요청하고, 승인하면 바뀌며 바꾸기 전 값이 남습니다.
const staff = (method, path, body) => call(method, path, body, entered.token, undefined, handle_admin);
const v1_row = () => db.prepare("SELECT * FROM visitors WHERE id = 'v1'").get();
db.prepare("UPDATE visitors SET contact_phone = '+821011112222' WHERE id = 'v1'").run();
const change = (body) => call("POST", "/api/pass/me/change-request", body, mine);
check("수정 요청: 지금과 같으면 보내지 않음", (await change({ birth_date: "1990-01-01", contact_phone: "010-1111-2222", profile_data: { f_name: "김하나" } })).error === "NO_CHANGES");
check("수정 요청: 없는 날짜 거절", (await change({ birth_date: "1990-02-31" })).error === "INVALID_BIRTH_DATE");
check("수정 요청: 앞날 거절", (await change({ birth_date: "2999-01-01" })).error === "INVALID_BIRTH_DATE");
check("수정 요청: 잘못된 전화번호 거절", (await change({ contact_phone: "12" })).error === "INVALID_PHONE");
const asked = await change({ birth_date: "1990-03-04", contact_phone: "010-3333-4444", profile_data: { f_name: "김한나", f_group: "청년부", is_admin: "1" } });
check("수정 요청: 이름·소속·생년월일·전화번호만 받음", String(Object.keys(asked.request.changes).sort()) === "birth_date,contact_phone,f_group,f_name", asked);
check("수정 요청: 본인 화면에는 전화번호를 가려서 보냄", asked.request.changes.contact_phone === "010-****-4444");
const mine_now = await call("GET", "/api/pass/me/change-request", undefined, mine);
check("수정 요청: 지금 값도 가려서 보냄", mine_now.current.birth_date === "1990-01-01" && mine_now.current.contact_phone === "010-****-2222", mine_now);
check("수정 요청: 승인 전에는 그대로", v1_row().birth_date === "1990-01-01" && v1_row().contact_phone === "+821011112222");
const waiting = (await staff("GET", "/api/admin/change-requests")).requests[0];
check("수정 요청: 담당자에게 전·후 값이 보임", waiting.before.birth_date === "1990-01-01" && waiting.changes.birth_date === "1990-03-04" && waiting.before.contact_phone === "+821011112222", waiting);
check("수정 요청: 승인", (await staff("POST", `/api/admin/change-requests/${waiting.id}/approve`, {})).http === 200);
check("수정 요청: 승인하면 모두 반영", v1_row().birth_date === "1990-03-04" && v1_row().contact_phone === "+821033334444" && JSON.parse(v1_row().profile_data_json).f_name === "김한나", v1_row());
const past = (await staff("GET", "/api/admin/change-requests")).history[0];
check("수정 요청: 바꾸기 전 값이 남음", past.before.f_name === "김하나" && past.before.birth_date === "1990-01-01" && past.before.contact_phone === "+821011112222", past);
check("수정 요청: 감사 로그에는 원문이 없음", !/1990-|3333|김하나|김한나/.test(JSON.stringify(db.prepare("SELECT * FROM audit_logs WHERE action LIKE 'visitor.change%'").all())));
await change({ profile_data: { f_group: "" } });
await staff("POST", `/api/admin/change-requests/${(await staff("GET", "/api/admin/change-requests")).requests[0].id}/approve`, {});
check("수정 요청: 다른 항목만 바꾸면 생년월일·전화번호는 유지", v1_row().birth_date === "1990-03-04" && v1_row().contact_phone === "+821033334444" && !JSON.parse(v1_row().profile_data_json).f_group);

db.prepare("UPDATE admin_users SET disabled_at = ? WHERE id = 'a1'").run(time);
check("관리자: 사용 중지된 계정 거절", (await admin_call("POST", "/api/auth/kakao", proof)).http === 403);
db.prepare("UPDATE admin_users SET disabled_at = NULL WHERE id = 'a1'").run();
db.prepare("UPDATE organizations SET login_methods_json = '[\"google\"]'").run();
check("관리자: 교회가 끄면 거절", (await admin_call("POST", "/api/auth/kakao", proof)).error === "LOGIN_METHOD_DISABLED");
env.KAKAO_CLIENT_SECRET = "";
check("비밀 값이 없으면 카카오 꺼짐", (await call("GET", "/api/pass/social")).kakao_client_id === null);
process.exit(fails ? 1 : 0);
