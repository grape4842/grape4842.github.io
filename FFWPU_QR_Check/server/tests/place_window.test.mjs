// 장소 QR 출석 시간 테스트: 예배 시작 30분 전부터 끝날 때까지만 인정하는지 확인합니다.
// 실행: npm test (server 폴더)
import { is_schedule_open_for_place_qr, next_place_qr_schedule } from "../.test-build/db.mjs";
// 주일(weekday 0) 10:30~12:00 예배. 시각은 한국 시간(KST = UTC+9)으로 만듭니다.
const sunday = { id: "s1", name: "주일 예배", weekday: 0, start_time: "10:30", end_time: "12:00", grace_before_min: 60, grace_after_min: 60 };
const kst = (iso) => new Date(new Date(iso + "Z").getTime() - 9 * 3600_000);
const cases = [
  ["30분 전 10:00", kst("2026-12-20T10:00:00"), true],
  ["31분 전 09:59", kst("2026-12-20T09:59:00"), false],
  ["예배 중 11:00", kst("2026-12-20T11:00:00"), true],
  ["끝 12:00", kst("2026-12-20T12:00:00"), true],
  ["끝난 뒤 12:01 (봉사자 여유 시간은 장소 QR에 적용 안 함)", kst("2026-12-20T12:01:00"), false],
  ["월요일 10:30", kst("2026-12-21T10:30:00"), false],
];
let fail = 0;
for (const [name, when, expected] of cases) {
  const got = is_schedule_open_for_place_qr(sunday, when);
  console.log(got === expected ? "PASS" : "FAIL", name);
  if (got !== expected) fail++;
}
const wed = { ...sunday, id: "s2", name: "수요 예배", weekday: 3, start_time: "19:30", end_time: "21:00" };
const next_checks = [
  ["월요일 → 수요 예배", kst("2026-12-21T09:00:00"), "s2"],
  ["주일 끝난 뒤 → 수요 예배", kst("2026-12-20T13:00:00"), "s2"],
  ["수요 예배 끝난 뒤 → 주일", kst("2026-12-23T22:00:00"), "s1"],
];
for (const [name, when, id] of next_checks) {
  const got = next_place_qr_schedule([sunday, wed], when);
  const ok = got && got.name === (id === "s1" ? sunday.name : wed.name);
  console.log(ok ? "PASS" : "FAIL", name, JSON.stringify(got));
  if (!ok) fail++;
}
if (next_place_qr_schedule([], new Date()) !== null) { console.log("FAIL 빈 일정"); fail++; } else console.log("PASS 빈 일정 → null");
if (fail) { console.error(fail + "개 실패"); process.exit(1); }
