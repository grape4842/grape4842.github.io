// 30초마다 바뀌는 내 QR 테스트. 실행: npm test (server 폴더)
import { DatabaseSync } from "node:sqlite";
import { readdirSync, readFileSync } from "node:fs";
import vm from "node:vm";
import { create_admin_session } from "../.test-build/db.mjs";
import { handle_admin } from "../.test-build/admin.mjs";
import { handle_pass } from "../.test-build/pass.mjs";
import { handle_scanner } from "../.test-build/scanner.mjs";

const db = new DatabaseSync(":memory:");
const folder = new URL("../migrations/", import.meta.url);
const time = new Date().toISOString();
for (const file of readdirSync(folder).sort()) {
  if (file.startsWith("0023")) {
    if (!db.prepare("SELECT id FROM organizations").get()) fill("organizations", { id: "org" });
    fill("visitors", { id: "old", org_id: db.prepare("SELECT id FROM organizations").get().id, qr_token: "qr_old", profile_data_json: "{}", approval_status: "approved" });
  }
  db.exec(readFileSync(new URL(file, folder), "utf8"));
}
function fill(table, values) {
  for (const c of db.prepare(`PRAGMA table_info(${table})`).all()) {
    if (c.notnull && c.dflt_value === null && !(c.name in values)) values[c.name] = /INT/.test(c.type) ? 1 : /_at$/.test(c.name) ? time : "시험";
  }
  const names = Object.keys(values);
  db.prepare(`INSERT INTO ${table} (${names.join(",")}) VALUES (${names.map(() => "?").join(",")})`).run(...Object.values(values));
}
const statement = (sql, args = []) => ({
  bind: (...values) => statement(sql, values),
  first: async () => db.prepare(sql).get(...args) ?? null,
  all: async () => ({ results: db.prepare(sql).all(...args) }),
  run: async () => ({ meta: { changes: Number(db.prepare(sql).run(...args).changes) } }),
});
const env = {
  DB: { prepare: (sql) => statement(sql), batch: async (list) => { const out = []; for (const item of list) out.push(await item.run()); return out; } },
  ATTENDANCE_HUB: { idFromName: (name) => name, get: () => ({ notify_check_in: async () => {} }) },
};
const org_id = db.prepare("SELECT id FROM organizations").get().id;
db.prepare("INSERT INTO admin_users (id, org_id, email, display_name, role, password_salt, password_hash, created_at, updated_at) VALUES ('m', ?, 'm@example.com', 'm', 'manager', '', '', ?, ?)").run(org_id, time, time);
const admin = { Authorization: `Bearer ${(await create_admin_session(env.DB, { id: "m", org_id, role: "manager" })).token}` };
async function call(headers, method, path, body, handler) {
  const request = new Request(`https://api.test${path}`, { method, headers: { "Content-Type": "application/json", ...headers }, body: body ? JSON.stringify(body) : undefined });
  try { const r = await handler(request, env, path); return { http: r.status, ...(await r.json()) }; }
  catch (error) { return { http: error.status ?? 500, code: error.code, message: error.message }; }
}
let fails = 0;
function check(name, ok, detail = "") {
  console.log(ok ? "PASS" : "FAIL", name, ok ? "" : JSON.stringify(detail));
  if (!ok) fails++;
}

const self = await call({}, "POST", "/api/pass/register", { profile_data: { f_name: "김하나" }, birth_date: "1990-01-01", consents: ["personal_info", "sensitive_info"], device: { device_id: "d1", platform: "web" } }, handle_pass);
const id = self.visitor?.id;
const key = () => db.prepare("SELECT pass_key k FROM visitors WHERE id = ?").get(id).k;
check("새로 등록하면 비밀값이 생겨 본인 기기에 옴", /^[0-9a-f]{64}$/.test(self.visitor?.pass_key) && self.visitor.pass_key === key(), self);
check("이름표 QR 값은 본인 기기에 안 감", !JSON.stringify(self).includes("qr_token") && !JSON.stringify(await call({ Authorization: `Bearer ${self.device_secret}` }, "GET", "/api/pass/me", null, handle_pass)).includes("qr_token"));
check("전에 등록한 분도 비밀값이 생김", /^[0-9a-f]{64}$/.test(db.prepare("SELECT pass_key k FROM visitors WHERE id = 'old'").get().k));

// 화면 코드(prototype/js/member_server.js)를 그대로 돌려 서버와 같은 계산인지 봅니다.
const source = readFileSync(new URL("../../prototype/js/member_server.js", import.meta.url), "utf8");
const live_source = source.slice(source.indexOf("var live_pass_step_ms"), source.indexOf("/* 저장해 둔 서버 응답을"));
async function screen_qr(at, pass_key = key(), clock_offset = 0) {
  const link = { device_secret: "s", clock_offset, data: { visitor: { id, pass_key } } };
  class FakeDate extends Date { static now() { return at; } }
  const box = vm.createContext({ crypto, TextEncoder, Uint8Array, Date: FakeDate, member_link: () => link });
  vm.runInContext(live_source, box);
  return box.live_pass_text();
}
const scan = (qr_token, extra = {}) => call(admin, "POST", "/api/scanner/check-in", { qr_token, ...extra }, handle_scanner);
const now = Date.now();
check("승인 전에는 승인 대기", (await scan(await screen_qr(now))).status === "pending");
db.prepare("UPDATE visitors SET approval_status = 'approved' WHERE id = ?").run(id);
check("2분 지난 캡처는 안 됨", (await scan(await screen_qr(now - 120_000))).status === "expired");
check("앞날 QR도 안 됨", (await scan(await screen_qr(now + 120_000))).status === "expired");
check("확인 값을 바꾸면 안 됨", (await scan((await screen_qr(now)).replace(/.{10}$/, "0000000000"))).status === "not_found");
check("로고 QR에 들어가는 길이", new TextEncoder().encode(await screen_qr(Date.UTC(2040, 0))).length <= 58);
const ok = await scan(await screen_qr(now));
check("지금 QR은 출석됨", ok.status === "ok" && ok.is_badge === false, ok);
check("스캐너에 비밀값·이름표 QR을 보내지 않음", !/pass_key|qr_token/.test(JSON.stringify(ok)));
check("30초 전 QR까지 받음", (await scan(await screen_qr(now - 30_000))).status === "duplicate");
check("휴대폰 시계가 1시간 틀려도 됨", (await scan(await screen_qr(now - 3_600_000, key(), 3_600_000))).status === "duplicate");
const hour_ago = now - 3_600_000;
check("인터넷 없이 찍은 출석은 찍은 시각으로 확인", (await scan(await screen_qr(hour_ago), { scanned_at: new Date(hour_ago).toISOString() })).status === "duplicate");
check("찍은 때 이미 지난 캡처였으면 안 됨", (await scan(await screen_qr(hour_ago - 600_000), { scanned_at: new Date(hour_ago).toISOString() })).status === "expired");
check("하루가 넘은 시각은 믿지 않음", (await scan(await screen_qr(now - 90_000_000), { scanned_at: new Date(now - 90_000_000).toISOString() })).status === "expired");
const badge = await scan(db.prepare("SELECT qr_token t FROM visitors WHERE id = ?").get(id).t);
check("이름표 QR은 되고 이름표라고 알림", badge.status === "duplicate" && badge.is_badge === true, badge);
const list = await call(admin, "GET", "/api/admin/bootstrap", null, handle_admin);
check("관리자 화면에도 비밀값은 안 감", list.visitors?.length >= 1 && !JSON.stringify(list).includes("pass_key"));
const before = await screen_qr(now);
await call(admin, "POST", `/api/admin/visitors/${id}/reissue-qr`, {}, handle_admin);
check("새로 발급하면 잃어버린 휴대폰의 QR은 못 씀", (await scan(before)).status === "not_found");
check("새 비밀값으로는 됨", (await scan(await screen_qr(now))).status === "duplicate");
process.exit(fails ? 1 : 0);
