// 전체 백업과 되살리기 테스트. 실행: npm test (server 폴더)
import { DatabaseSync } from "node:sqlite";
import { readdirSync, readFileSync } from "node:fs";
import { create_admin_session } from "../.test-build/db.mjs";
import { BACKUP_SKIPPED_TABLES, BACKUP_TABLES } from "../.test-build/backup.mjs";
import { backup_to_sql } from "../scripts/restore_backup.mjs";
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


const all_tables = db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite%'").all().map((row) => row.name).sort();
check("모든 표가 백업할 표나 뺄 표에 들어 있음", all_tables.join() === [...BACKUP_TABLES, ...BACKUP_SKIPPED_TABLES].sort().join(), all_tables);

for (const [role, code] of [["manager", "FORBIDDEN"], ["scanner", "FORBIDDEN"], ["none", "UNAUTHORIZED"]]) {
  check(`${role} 계정은 백업 불가`, (await call(role, "GET", "/api/admin/backup/status")).code === code);
}

// 1,000줄씩 나눠 받는지 보려고 식구 2,100명, 따옴표·줄바꿈이 든 글과 긴 로고를 넣습니다.
db.exec("BEGIN");
for (let i = 0; i < 2100; i++) add_visitor(`v${i}`, i ? `식구${i}` : "O'Brien\n줄바꿈;--", i === 1 ? { deleted_at: time } : {});
db.exec("COMMIT");
db.prepare("UPDATE organizations SET logo_url = ?").run("data:image/png;base64," + "가'A".repeat(20_000));
db.prepare("UPDATE admin_users SET password_hash = 'secret_hash', password_salt = 'secret_salt', visitor_id = 'v5' WHERE id = 'owner'").run();
fill("consents", { id: "c1", visitor_id: "v0", consent_type: "personal_info", policy_version: "1", agreed_at: time });
fill("visitor_devices", { id: "d1", visitor_id: "v0", org_id, device_id: "dev", device_token_hash: "h", platform: "web", bound_at: time });
fill("attendance_events", { id: "e1", org_id, name: "예배", starts_at: time });
fill("attendance_logs", { id: "l1", org_id, visitor_id: "v0", event_id: "e1", checked_in_at: time, method: "scanner", snapshot_data_json: "{}" });

async function read_page(table, after) {
  const request = new Request(`https://api.test/api/admin/backup/rows?table=${encodeURIComponent(table)}&after=${after}`, { headers: { Authorization: `Bearer ${tokens.owner}` } });
  try { return await (await handle_admin(request, env, "/api/admin/backup/rows")).json(); } catch (error) { return { code: error.code }; }
}
check("목록에 없는 표는 거절", (await read_page("admin_sessions", 0)).code === "INVALID_TABLE" && (await read_page("visitors; DROP TABLE visitors", 0)).code === "INVALID_TABLE");
const before = await call("owner", "GET", "/api/admin/backup/status");
check("받은 적 없으면 알림", before.is_due === true && before.last_backup_at === null, before);

const tables = {};
let pages = 0;
for (const table of [...before.tables].reverse()) {
  let after = 0;
  tables[table] = [];
  while (after !== null) {
    const page = await read_page(table, after);
    tables[table].push(...page.rows);
    after = page.next;
    if (table === "visitors") pages++;
  }
}
check("나눠 받아도 빠지거나 겹치지 않음", pages === 3 && new Set(tables.visitors.map((v) => v.id)).size === 2100 && tables.visitors.length === 2100, pages);
check("관리자 비밀번호 값은 담지 않음", !JSON.stringify(tables).includes("secret_"));
check("명단을 읽은 기록이 남음", get("SELECT count(*) AS n FROM audit_logs WHERE action = 'backup.read'").n === 1);

const locked = await globalThis.backup_file.lock({ created_at: time, is_demo: false, tables }, "교회 백업 비밀번호 1");
check("파일에 이름이 그대로 보이지 않음", !locked.includes("식구") && !locked.includes("O'Brien"));
const refuse = async (text, password) => { try { await globalThis.backup_file.unlock(text, password); return ""; } catch (error) { return error.message; } };
check("다른 비밀번호는 열리지 않음", (await refuse(locked, "다른 비밀번호 12345")).startsWith("비밀번호가 다르거나"));
const broken = JSON.parse(locked); broken.data = (broken.data[0] === "A" ? "B" : "A") + broken.data.slice(1);
check("고쳐진 파일은 열리지 않음", (await refuse(JSON.stringify(broken), "교회 백업 비밀번호 1")).startsWith("비밀번호가 다르거나"));
check("다른 파일은 알려 줌", (await refuse("{}", "x")).startsWith("이 앱의 백업 파일이 아닙니다"));

const sql = backup_to_sql(await globalThis.backup_file.unlock(locked, "교회 백업 비밀번호 1"));
check("한 문장이 D1 한도(100KB) 안", sql.split(/;\n/).every((line) => Buffer.byteLength(line) < 100_000));
const restored = new DatabaseSync(":memory:");
for (const file of readdirSync(folder).sort()) restored.exec(readFileSync(new URL(file, folder), "utf8"));
restored.exec("PRAGMA foreign_keys = ON; BEGIN;" + sql + "COMMIT;");
const dump = (source, table) => JSON.stringify(source.prepare(`SELECT * FROM ${table} ORDER BY rowid`).all());
const different = BACKUP_TABLES.filter((table) => table !== "admin_users" && table !== "audit_logs" && dump(db, table) !== dump(restored, table));
check("빈 DB에 되살리면 모든 표가 같음", different.length === 0 && restored.prepare("SELECT count(*) AS n FROM admin_users").get().n === 3, different);

const done = await call("owner", "POST", "/api/admin/backup/done", {});
const after_done = await call("owner", "GET", "/api/admin/backup/status");
check("받은 뒤에는 알림이 꺼짐", done.status === 200 && after_done.is_due === false && after_done.last_backup_at === done.last_backup_at, after_done);
db.prepare("UPDATE organizations SET last_backup_at = ?").run(new Date(Date.now() - 31 * 86_400_000).toISOString());
check("31일이 지나면 다시 알림", (await call("owner", "GET", "/api/admin/backup/status")).is_due === true);

console.log(fails ? `${fails}개 실패` : "모두 통과");
process.exit(fails ? 1 : 0);
