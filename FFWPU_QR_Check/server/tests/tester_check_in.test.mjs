// 예시 QR(테스터) 등록 SQL과 출석 처리 테스트. 실행: npm test (server 폴더)
import { DatabaseSync } from "node:sqlite";
import { readdirSync, readFileSync } from "node:fs";
import { perform_check_in } from "../.test-build/db.mjs";

const db = new DatabaseSync(":memory:");
const folder = new URL("../migrations/", import.meta.url);
for (const file of readdirSync(folder).sort()) db.exec(readFileSync(new URL(file, folder), "utf8"));
const time = new Date().toISOString();
if (!db.prepare("SELECT id FROM organizations").get()) {
  const values = { id: "org" };
  for (const column of db.prepare("PRAGMA table_info(organizations)").all()) {
    if (column.notnull && column.dflt_value === null && column.name !== "id") values[column.name] = /INT/.test(column.type) ? 1 : /_at$/.test(column.name) ? time : "시험";
  }
  const names = Object.keys(values);
  db.prepare(`INSERT INTO organizations (${names.join(",")}) VALUES (${names.map(() => "?").join(",")})`).run(...Object.values(values));
}
const tester_sql = readFileSync(new URL("../scripts/tester_visitor.sql", import.meta.url), "utf8");
db.exec(tester_sql);
db.exec(tester_sql);

const statement = (sql, args = []) => ({
  bind: (...values) => statement(sql, values),
  first: async () => db.prepare(sql).get(...args) ?? null,
  all: async () => ({ results: db.prepare(sql).all(...args) }),
  run: async () => ({ meta: { changes: Number(db.prepare(sql).run(...args).changes) } }),
});
const env = {
  DB: { prepare: (sql) => statement(sql), batch: async (list) => { for (const item of list) await item.run(); } },
  ATTENDANCE_HUB: { idFromName: (name) => name, get: () => ({ notify_check_in: async () => {} }) },
};
const org = db.prepare("SELECT * FROM organizations").get();
const scan = (qr_token) => perform_check_in(env, { ...org, duplicate_scan_minutes: 10 }, { qr_token, target: null, method: "scanner", actor_id: null });

let fails = 0;
function check(name, ok, detail = "") {
  console.log(ok ? "PASS" : "FAIL", name, ok ? "" : JSON.stringify(detail));
  if (!ok) fails++;
}
check("테스터는 한 명만 등록됨", db.prepare("SELECT count(*) AS n FROM visitors").get().n === 1);
const first = await scan("demo-token-0001");
check("예시 QR로 출석됨", first.status === "ok" && first.visitor.profile_data.f_name === "테스터" && first.visitor.attendance_count === 1, first);
check("바로 다시 찍으면 중복", (await scan("demo-token-0001")).status === "duplicate");
check("다른 예시 QR은 등록 안 됨", (await scan("demo-token-0002")).status === "not_found");
const row = db.prepare("SELECT birth_date, contact_phone FROM visitors").get();
check("휴대폰 연결에 쓰이는 정보 없음", row.birth_date === null && row.contact_phone === null, row);
process.exit(fails ? 1 : 0);
