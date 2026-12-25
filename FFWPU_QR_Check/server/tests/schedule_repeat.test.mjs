// 반복 일정 테스트: 매월 반복, 반복 기간, 자정을 넘는 회차, 다음 일정, 예배 시간 외 허용
// 실행: npm test (server 폴더)
import { schedule_occurrence_offset, schedule_runs_on, next_place_qr_schedule, nearest_schedule_today } from "../.test-build/db.mjs";
const kst = (iso) => new Date(new Date(iso + "Z").getTime() - 9 * 3600_000);
const weekly = { id: "w", name: "주일 예배", weekday: 0, start_time: "10:30", end_time: "12:00", repeat_kind: "weekly", month_day: null, starts_on: null, ends_on: null };
const monthly = { ...weekly, id: "m", name: "월례 예배", weekday: 3, repeat_kind: "monthly", month_day: 31 };
const night = { ...monthly, id: "n", month_day: 15, start_time: "22:00", end_time: "01:00", ends_on: "2027-01-15" };
const offset = (row, when) => schedule_occurrence_offset(row, kst(when), 30, 0);
const next = (rows, when) => next_place_qr_schedule(rows, kst(when))?.date ?? null;
const cases = [
  ["매월 31일 예배 중", offset(monthly, "2027-01-31T11:00:00"), 0],
  ["매월 31일 일정은 30일에 열리지 않음", offset(monthly, "2027-01-30T11:00:00"), null],
  ["31일이 없는 2월은 건너뛰고 3월 31일", next([monthly], "2027-02-01T09:00:00"), "2027-03-31"],
  ["자정을 넘은 매월 회차는 전날 회차", offset(night, "2027-01-16T00:30:00"), 1],
  ["종료일이 지난 회차는 없음", next([night], "2027-01-20T09:00:00"), null],
  ["시작일 전 주일에는 열리지 않음", offset({ ...weekly, starts_on: "2027-01-10" }, "2027-01-03T11:00:00"), null],
  ["시작일 당일부터 열림", offset({ ...weekly, starts_on: "2027-01-10" }, "2027-01-10T11:00:00"), 0],
  ["종료일 당일까지 열림", offset({ ...weekly, ends_on: "2027-01-10" }, "2027-01-10T11:00:00"), 0],
  ["새 항목이 없는 예전 일정도 매주로 동작", schedule_runs_on({ weekday: 0 }, { date_key: "2027-01-03", weekday: 0 }), true],
  ["오늘 가장 가까운 예배", nearest_schedule_today([weekly, { ...weekly, id: "e", start_time: "19:00", end_time: "20:00" }], kst("2027-01-03T17:00:00"))?.id, "e"],
  ["오늘 예배가 없으면 없음", nearest_schedule_today([weekly], kst("2027-01-04T10:00:00")), null],
];
let fail = 0;
for (const [name, got, expected] of cases) {
  console.log(got === expected ? "PASS" : "FAIL", name, got === expected ? "" : `기대 ${expected}, 결과 ${got}`);
  if (got !== expected) fail++;
}
if (fail) process.exit(1);
