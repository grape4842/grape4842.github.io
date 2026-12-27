// 백업 파일을 되살릴 SQL로 바꿉니다. 비어 있는 새 DB에만 넣습니다(있는 자료를 지우거나 덮어쓰지 않습니다).
// 순서: docs/backup_restore.md
// 사용: BACKUP_PASSWORD=비밀번호 node scripts/restore_backup.mjs 백업.json 되살리기.sql
import { readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import "../../prototype/js/backup_file.js";

const PART = 16_000; // D1은 한 문장이 100KB까지라 로고 그림 같은 긴 글은 나눠 넣습니다.
const quote = (text) => `'${text.replaceAll("'", "''")}'`;
const literal = (value) => (value === null ? "NULL" : typeof value === "number" ? String(value) : quote(String(value)));

export function backup_to_sql(content) {
  if (content.is_demo) throw new Error("시연 자료로 만든 백업이라 되살릴 수 없습니다.");
  const lines = ["PRAGMA defer_foreign_keys = ON;"];
  const names = Object.keys(content.tables).reverse(); // 화면은 거꾸로 받아 저장합니다.
  for (const table of names) {
    for (const row of content.tables[table]) {
      const columns = Object.keys(row);
      if (![table, ...columns].every((name) => /^[a-z0-9_]+$/.test(name))) throw new Error("표나 칸 이름이 이상합니다.");
      const long = columns.filter((name) => typeof row[name] === "string" && row[name].length > PART);
      lines.push(`INSERT INTO ${table} (${columns.join(", ")}) VALUES (${columns.map((name) => literal(long.includes(name) ? "" : row[name])).join(", ")});`);
      for (const name of long) {
        for (let start = 0; start < row[name].length; start += PART) {
          lines.push(`UPDATE ${table} SET ${name} = ${name} || ${quote(row[name].slice(start, start + PART))} WHERE id = ${literal(row.id)};`);
        }
      }
    }
  }
  return lines.join("\n") + "\n";
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [source, target] = process.argv.slice(2);
  if (!source || !target || !process.env.BACKUP_PASSWORD) {
    console.error("사용: BACKUP_PASSWORD=비밀번호 node scripts/restore_backup.mjs 백업.json 되살리기.sql");
    process.exit(1);
  }
  const content = await globalThis.backup_file.unlock(readFileSync(source, "utf8"), process.env.BACKUP_PASSWORD);
  writeFileSync(target, backup_to_sql(content), { flag: "wx", mode: 0o600 });
  console.log(`${content.created_at} 백업을 바꿨습니다. ${target} 은 암호화되지 않은 파일이니 다 쓰면 지우세요.`);
}
