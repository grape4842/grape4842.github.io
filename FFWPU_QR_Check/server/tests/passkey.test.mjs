// 패스키(관리자·식구님 공용 src/passkeys.ts) 테스트. 소프트웨어로 만든 인증기로 실제 서명까지 확인합니다. 실행: npm test (server 폴더)
import { DatabaseSync } from "node:sqlite";
import { readdirSync, readFileSync } from "node:fs";
import { createHash, generateKeyPairSync, randomBytes, sign } from "node:crypto";
import { create_admin_session } from "../.test-build/db.mjs";
import { handle_admin } from "../.test-build/admin.mjs";
import { handle_pass } from "../.test-build/pass.mjs";
import { handle_account_routes, handle_login_routes } from "../.test-build/admin_auth.mjs";

const db = new DatabaseSync(":memory:");
db.exec("PRAGMA foreign_keys = ON");
const folder = new URL("../migrations/", import.meta.url);
for (const file of readdirSync(folder).sort()) db.exec(readFileSync(new URL(file, folder), "utf8"));
const statement = (sql, args = []) => ({
  run_now: () => db.prepare(sql).run(...args),
  bind: (...values) => {
    if (!/\?\d/.test(sql)) return statement(sql, values);
    const ordered = [];
    return statement(sql.replace(/\?(\d+)/g, (_, number) => { ordered.push(values[number - 1]); return "?"; }), ordered);
  },
  first: async () => db.prepare(sql).get(...args) ?? null,
  all: async () => ({ results: db.prepare(sql).all(...args) }),
  run: async () => ({ meta: { changes: Number(db.prepare(sql).run(...args).changes) } }),
});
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
let fails = 0;
function check(name, ok, detail = "") {
  console.log(ok ? "PASS" : "FAIL", name, ok ? "" : JSON.stringify(detail));
  if (!ok) fails++;
}

const origin = "https://church.test";
const tokens = {};
fill("admin_users", { id: "owner", org_id, email: "owner@example.com", display_name: "관리자", role: "owner", password_salt: "", password_hash: "", created_at: time, updated_at: time });
tokens.owner = (await create_admin_session(DB, { id: "owner", org_id, role: "owner" })).token;
const sha = (data) => createHash("sha256").update(data).digest();
for (const [id, birth_date] of [["v1", "1990-01-02"], ["v2", "1991-01-02"]]) {
  fill("visitors", { id, org_id, qr_token: `qr_${id}`, qr_token_issued_at: time, profile_data_json: JSON.stringify({ f_name: `식구${id}` }), birth_date, approval_status: "approved", created_at: time, updated_at: time });
  tokens[id] = sha(id).toString("hex");
  fill("visitor_devices", { id: `d_${id}`, visitor_id: id, org_id, device_id: id, device_token_hash: sha(tokens[id]).toString("hex"), platform: "web", bound_at: time });
}
async function call(who, method, path, body, handler = handle_pass, from = origin) {
  const request = new Request(`https://api.test${path}`, {
    method, headers: { "Content-Type": "application/json", Origin: from, ...(tokens[who] ? { Authorization: `Bearer ${tokens[who]}` } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}),
  });
  try {
    const response = await handler(request, env, path);
    return { http: response.status, ...(await response.json()) };
  } catch (error) { return { http: error.status ?? 500, code: error.code, message: error.message }; }
}

/* 소프트웨어 인증기: 등록(attestation none)과 서명 */
const b64 = (data) => Buffer.from(data).toString("base64url");
function create_key() {
  const pair = generateKeyPairSync("ec", { namedCurve: "P-256" });
  const jwk = pair.publicKey.export({ format: "jwk" });
  return { id: randomBytes(32), private_key: pair.privateKey, x: Buffer.from(jwk.x, "base64url"), y: Buffer.from(jwk.y, "base64url"), counter: 0 };
}
const client_data = (type, challenge, from) => Buffer.from(JSON.stringify({ type, challenge, origin: from, crossOrigin: false }));
const auth_head = (key, flags, from) => {
  const counter = Buffer.alloc(4);
  counter.writeUInt32BE(++key.counter);
  return Buffer.concat([sha(new URL(from).hostname), Buffer.from([flags]), counter]);
};
function attest(key, options, from = origin) {
  const cose = Buffer.concat([Buffer.from("a5010203262001215820", "hex"), key.x, Buffer.from("225820", "hex"), key.y]);
  const auth_data = Buffer.concat([auth_head(key, 0x45, from), Buffer.alloc(16), Buffer.from([0, key.id.length]), key.id, cose]);
  const attestation = Buffer.concat([Buffer.from("a363666d74646e6f6e656761747453746d74a0686175746844617461", "hex"), Buffer.from([0x58, auth_data.length]), auth_data]);
  return { id: b64(key.id), rawId: b64(key.id), type: "public-key", clientExtensionResults: {}, response: { clientDataJSON: b64(client_data("webauthn.create", options.challenge, from)), attestationObject: b64(attestation), transports: ["internal"] } };
}
function assertion(key, options, { from = origin, flags = 0x05 } = {}) {
  const client = client_data("webauthn.get", options.challenge, from);
  const auth_data = auth_head(key, flags, from);
  const signature = sign("sha256", Buffer.concat([auth_data, sha(client)]), key.private_key);
  return { id: b64(key.id), rawId: b64(key.id), type: "public-key", clientExtensionResults: {}, response: { clientDataJSON: b64(client), authenticatorData: b64(auth_data), signature: b64(signature) } };
}
const login_options = async () => (await call("", "POST", "/api/pass/passkey/options", {})).options;
const login = (response) => call("", "POST", "/api/pass/passkey/verify", { response, device: { device_id: "new_phone", platform: "web" } });
const old = new Date(Date.now() - 6 * 60_000).toISOString();
const age = (id) => db.prepare("UPDATE visitor_devices SET bound_at = ?, verified_at = NULL WHERE visitor_id = ?").run(old, id);

// 식구님 등록
const phone = create_key();
age("v1");
check("오래된 로그인은 등록 전에 본인 확인", (await call("v1", "POST", "/api/pass/me/passkeys/options", {})).code === "REAUTH_REQUIRED");
check("생년월일로 본인 확인", (await call("v1", "POST", "/api/pass/me/reauth", { way: "birth", birth_date: "1990-01-02" })).ok);
const made = (await call("v1", "POST", "/api/pass/me/passkeys/options", {})).options;
check("등록 준비", made?.user.name === "식구v1 (식구님)" && made.authenticatorSelection.userVerification === "required", made);
const taken = await call("v2", "POST", "/api/pass/me/passkeys", { response: attest(phone, made) });
check("다른 사람의 챌린지로는 등록 못 함", taken.code === "PASSKEY_NOT_SAVED", taken);
const saved = await call("v1", "POST", "/api/pass/me/passkeys", { response: attest(phone, made), label: "내 휴대폰" });
check("등록", saved.http === 201, saved);
check("같은 챌린지를 두 번 못 씀", (await call("v1", "POST", "/api/pass/me/passkeys", { response: attest(create_key(), made) })).code === "PASSKEY_NOT_SAVED");
const mine = await call("v1", "GET", "/api/pass/me/passkeys");
check("내 목록에만 보임", mine.passkeys?.length === 1 && mine.passkeys[0].label === "내 휴대폰" && !(await call("v2", "GET", "/api/pass/me/passkeys")).passkeys.length, mine);

// 로그인
let options = await login_options();
const first = assertion(phone, options);
let result = await login(first);
check("새 휴대폰에서 로그인", result.status === "found" && result.visitor.id === "v1" && Boolean(result.device_secret), result);
check("같은 응답을 다시 보내면 거절", (await login(first)).status === "not_linked");
check("모르는 패스키는 거절", (await login(assertion(create_key(), await login_options()))).status === "not_linked");
check("다른 사이트에서 만든 응답은 거절", (await login(assertion(phone, await login_options(), { from: "https://fake.test" }))).status === "not_linked");
check("지문·얼굴 확인이 빠지면 거절", (await login(assertion(phone, await login_options(), { flags: 0x01 }))).status === "not_linked");
const forged = assertion(phone, await login_options());
forged.response.signature = assertion({ ...create_key(), id: phone.id }, await login_options()).response.signature;
check("서명이 다르면 거절", (await login(forged)).status === "not_linked");

// 본인 재확인
const ways = await call("v1", "GET", "/api/pass/me/reauth");
check("재확인 방법: 패스키와 생년월일", ways.ways?.join() === "passkey,birth", ways);
age("v1");
const own_options = (await call("v1", "POST", "/api/pass/me/reauth/passkey", {})).options;
check("재확인은 내 패스키만 받음", own_options?.allowCredentials.length === 1, own_options);
check("재확인용 챌린지로 로그인 못 함", (await login(assertion(phone, own_options))).status === "not_linked");
result = await call("v1", "POST", "/api/pass/me/reauth", { way: "passkey", response: assertion(phone, own_options) });
check("패스키로 재확인", result.ok === true, result);

// 관리자와 섞이지 않음
const admin_options = (await call("", "POST", "/api/auth/passkey/options", {}, handle_login_routes)).options;
check("식구 패스키로 관리자 로그인 못 함", (await call("", "POST", "/api/auth/passkey/verify", { response: assertion(phone, admin_options) }, handle_login_routes)).http === 401);
const key = create_key();
const admin_made = (await call("owner", "POST", "/api/admin/me/passkeys/options", {}, handle_account_routes)).options;
result = await call("owner", "POST", "/api/admin/me/passkeys", { response: attest(key, admin_made), label: "사무실" }, handle_account_routes);
check("관리자 등록", result.http === 201, result);
result = await call("", "POST", "/api/auth/passkey/verify", { response: assertion(key, (await call("", "POST", "/api/auth/passkey/options", {}, handle_login_routes)).options) }, handle_login_routes);
check("관리자 로그인", Boolean(result.token), result);
check("관리자 패스키로 식구 로그인 못 함", (await login(assertion(key, await login_options()))).status === "not_linked");
const reauth_made = (await call("owner", "POST", "/api/auth/reauth/passkey", {}, handle_login_routes)).options;
check("관리자 재확인", (await call("owner", "POST", "/api/auth/reauth", { way: "passkey", response: assertion(key, reauth_made) }, handle_login_routes)).ok === true);
const security = await call("owner", "GET", "/api/admin/me/security", undefined, handle_account_routes);
check("관리자 목록", security.passkeys?.[0]?.label === "사무실", security);
result = await call("owner", "DELETE", `/api/admin/me/passkeys/${b64(key.id)}`, undefined, handle_account_routes);
check("관리자 삭제", result.ok === true, result);

// 삭제·휴지통·QR 재발급·합치기
check("남의 패스키는 못 지움", (await call("v2", "DELETE", `/api/pass/me/passkeys/${b64(phone.id)}`)).http === 404);
db.prepare("UPDATE visitors SET deleted_at = ? WHERE id = 'v1'").run(time);
check("휴지통에 있는 분은 로그인 못 함", (await login(assertion(phone, await login_options()))).status === "not_linked");
db.prepare("UPDATE visitors SET deleted_at = NULL WHERE id = 'v1'").run();
db.prepare("UPDATE visitors SET profile_data_json = (SELECT profile_data_json FROM visitors WHERE id = 'v1'), birth_date = '1990-01-02' WHERE id = 'v2'").run();
result = await call("owner", "POST", "/api/admin/visitors/v2/merge", { from_id: "v1" }, handle_admin);
const owner_of = () => db.prepare("SELECT visitor_id FROM visitor_passkeys WHERE id = ?").get(b64(phone.id))?.visitor_id;
check("합치면 패스키도 옮김", owner_of() === "v2", result);
db.prepare("DELETE FROM rate_limits").run();
result = await login(assertion(phone, await login_options()));
check("합친 뒤 남은 등록으로 로그인", result.visitor?.id === "v2", result);
result = await call("owner", "POST", "/api/admin/visitors/v2/reissue-qr", {}, handle_admin);
check("QR 재발급이면 패스키도 지움", result.ok && !owner_of(), result);

if (fails) { console.error(`${fails}개 실패`); process.exit(1); }
console.log("패스키 테스트 통과");
