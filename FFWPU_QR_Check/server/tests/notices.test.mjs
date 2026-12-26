// 승인 알림 테스트. 실행: npm test (server 폴더)
import { DatabaseSync } from "node:sqlite";
import { readdirSync, readFileSync } from "node:fs";
import { create_admin_session } from "../.test-build/db.mjs";
import { handle_admin } from "../.test-build/admin.mjs";
import { handle_pass } from "../.test-build/pass.mjs";
import { handle_scanner } from "../.test-build/scanner.mjs";
import { handle_public_auth } from "../.test-build/public_auth.mjs";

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
    const response = await handler(request, env, path);
    return { status: response.status, ...(await response.json()) };
  } catch (error) { return { status: error.status ?? 500, code: error.code, message: error.message }; }
}
const pass = (who, method, path, body) => call(who, method, path, body, handle_pass);
const b64 = (bytes) => Buffer.from(bytes).toString("base64url");
// 받는 브라우저 흉내: 열쇠를 만들고, 도착한 알림을 규격(RFC 8291)대로 풀어 봅니다.
async function browser(name, host = "fcm.googleapis.com") {
  const pair = await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]);
  const pub = new Uint8Array(await crypto.subtle.exportKey("raw", pair.publicKey)), auth = crypto.getRandomValues(new Uint8Array(16));
  const hkdf = async (key, salt, info, size) => new Uint8Array(await crypto.subtle.deriveBits({ name: "HKDF", hash: "SHA-256", salt, info }, await crypto.subtle.importKey("raw", key, "HKDF", false, ["deriveBits"]), size * 8));
  return {
    endpoint: `https://${host}/fcm/send/${name}`, p256dh: b64(pub), auth: b64(auth),
    async open(data) {
      const salt = data.slice(0, 16), sender = data.slice(21, 21 + data[20]), text = (value) => new TextEncoder().encode(value);
      const key = await crypto.subtle.importKey("raw", sender, { name: "ECDH", namedCurve: "P-256" }, false, []);
      const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: "ECDH", public: key }, pair.privateKey, 256));
      const secret = await hkdf(shared, auth, Buffer.concat([text("WebPush: info\0"), pub, sender]), 32);
      const aes = await crypto.subtle.importKey("raw", await hkdf(secret, salt, text("Content-Encoding: aes128gcm\0"), 16), "AES-GCM", false, ["decrypt"]);
      const plain = Buffer.from(await crypto.subtle.decrypt({ name: "AES-GCM", iv: await hkdf(secret, salt, text("Content-Encoding: nonce\0"), 12) }, aes, data.slice(21 + data[20])));
      return JSON.parse(plain.subarray(0, -1).toString());
    },
  };
}
let sent = [], answer = 201;
globalThis.fetch = async (url, options) => { sent.push({ url: String(url), headers: options.headers, body: new Uint8Array(options.body) }); return new Response(null, { status: answer }); };
const member = "/api/pass/me/notice", admin = "/api/admin/notice";
const on = (box, locale = "ko") => ({ endpoint: box.endpoint, p256dh: box.p256dh, auth: box.auth, locale });

await add_visitor("v1", "김하나", { approval_status: "pending", approval_reason: "self" });
await add_visitor("v2", "이둘", { approval_status: "pending", approval_reason: "self" });
const phone = await browser("v1"), phone2 = await browser("v2"), desk = await browser("owner", "web.push.apple.com");
const setting = await pass("v1", "GET", member);
check("공개 키를 줌", Buffer.from(setting.public_key, "base64url").length === 65 && setting.endpoints.length === 0, setting);
check("개인 키는 안 줌", !JSON.stringify(setting).includes('"d"'));
check("키는 한 번만 만듦", (await call("owner", "GET", admin)).public_key === setting.public_key);
check("로그인하지 않으면 거절", (await pass("none", "GET", member)).status === 401);
check("스캐너 역할은 거절", (await call("scanner", "PUT", admin, on(desk))).status === 403);
for (const bad of ["http://fcm.googleapis.com/x", "https://example.com/x", "https://fcm.googleapis.com.evil.com/x", "https://fcm.googleapis.com:8443/x", "https://127.0.0.1/x"])
  check("엉뚱한 주소 거절 " + bad, (await pass("v1", "PUT", member, { ...on(phone), endpoint: bad })).code === "INVALID_SUBSCRIPTION");
check("잘못된 열쇠 거절", (await pass("v1", "PUT", member, { ...on(phone), p256dh: "AAAA" })).code === "INVALID_SUBSCRIPTION");
check("식구 켜기", (await pass("v1", "PUT", member, on(phone, "en"))).status === 200);
check("둘째 식구 켜기", (await pass("v2", "PUT", member, on(phone2))).status === 200);
check("관리자 켜기", (await call("owner", "PUT", admin, on(desk))).status === 200);
check("켠 상태가 보임", (await pass("v1", "GET", member)).endpoints[0] === phone.endpoint);

sent = [];
await call("owner", "POST", "/api/admin/visitors/v1/approve");
check("승인하면 그분께만 감", sent.length === 1 && sent[0].url === phone.endpoint, sent.map((item) => item.url));
const first = await phone.open(sent[0].body);
check("고른 언어의 문구", first.title === "Registration approved" && first.page === "visitor.html", first);
check("이름이 들어가지 않음", !JSON.stringify(first).includes("김하나"));
const [, token, key] = /^vapid t=(.+), k=(.+)$/.exec(sent[0].headers.Authorization);
const [head, claims, sign] = token.split(".");
const verify_key = await crypto.subtle.importKey("raw", Buffer.from(key, "base64url"), { name: "ECDSA", namedCurve: "P-256" }, false, ["verify"]);
check("서버 서명이 맞음", await crypto.subtle.verify({ name: "ECDSA", hash: "SHA-256" }, verify_key, Buffer.from(sign, "base64url"), new TextEncoder().encode(`${head}.${claims}`)));
check("서명의 받는 곳", JSON.parse(Buffer.from(claims, "base64url")).aud === "https://fcm.googleapis.com");
sent = [];
await call("owner", "POST", "/api/admin/visitors/v1/approve");
check("이미 승인된 분은 다시 안 보냄", sent.length === 0);

const change = await pass("v1", "POST", "/api/pass/me/change-request", { profile_data: { f_name: "김새롬" }, f_name: "김새롬" });
check("수정 요청하면 관리자께만 감", sent.length === 1 && sent[0].url === desk.endpoint && (await desk.open(sent[0].body)).page === "admin_approval.html", { change, n: sent.length });
sent = [];
await call("owner", "POST", `/api/admin/change-requests/${change.request?.id}/approve`);
check("수정 승인 알림", sent.length === 1 && (await phone.open(sent[0].body)).tag === "changed", sent.length);

sent = []; answer = 410;
await call("owner", "POST", "/api/scanner/approve", { visitor_id: "v2" }, handle_scanner);
check("현장 승인도 감", sent.length === 1 && sent[0].url === phone2.endpoint, sent.length);
check("사라진 기기는 지움", !get("SELECT id FROM push_subscriptions WHERE endpoint = ?", phone2.endpoint));
answer = 201;

globalThis.fetch = async () => { throw new Error("끊김"); };
const again = await pass("v1", "POST", "/api/pass/me/change-request", { profile_data: { f_name: "김다시" }, f_name: "김다시" });
check("알림이 실패해도 요청은 됨", again.status === 201, again);

check("다른 분 것은 못 끔", (await pass("v2", "DELETE", member, { endpoint: phone.endpoint })).status === 200 && Boolean(get("SELECT id FROM push_subscriptions WHERE endpoint = ?", phone.endpoint)));
await pass("v2", "PUT", member, on(phone));
check("같은 기기는 나중에 켠 분 것", get("SELECT device_row_id AS d FROM push_subscriptions WHERE endpoint = ?", phone.endpoint).d === "d_v2");
await pass("v2", "DELETE", member, { endpoint: phone.endpoint });
check("끄기", !get("SELECT id FROM push_subscriptions WHERE endpoint = ?", phone.endpoint));
for (let i = 0; i < 12; i++) await call("owner", "PUT", admin, on(await browser("many" + i)));
check("관리자 기기는 10대까지", get("SELECT COUNT(*) AS n FROM push_subscriptions WHERE audience = 'admin'").n === 10);

console.log(fails ? `${fails}개 실패` : "모두 통과");
process.exit(fails ? 1 : 0);
