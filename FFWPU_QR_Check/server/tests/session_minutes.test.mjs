// 관리자 자동 로그아웃 시간 테스트: 30분 단위, 30분~5시간만 받고 나머지는 기본 1시간으로 씁니다.
// 실행: npm test (server 폴더)
import { is_valid_session_minutes, effective_session_minutes, format_session_minutes, ADMIN_SESSION_MINUTES_DEFAULT } from "../.test-build/db.mjs";
const valid_cases = [
  [30, true], [60, true], [90, true], [300, true],
  [0, false], [15, false], [45, false], [330, false], [-30, false], [60.5, false], ["60", false], [null, false], [NaN, false],
];
const effective_cases = [[120, 120], [null, 60], [undefined, 60], [999, 60], [45, 60]];
const format_cases = [[30, "30분"], [60, "1시간"], [90, "1시간 30분"], [300, "5시간"]];
let fail = 0;
const check = (name, got, expected) => {
  const ok = got === expected;
  console.log(ok ? "PASS" : "FAIL", name, ok ? "" : `→ ${got} (기대 ${expected})`);
  if (!ok) fail++;
};
check("기본값은 1시간", ADMIN_SESSION_MINUTES_DEFAULT, 60);
for (const [value, expected] of valid_cases) check(`허용 ${String(value)}`, is_valid_session_minutes(value), expected);
for (const [value, expected] of effective_cases) check(`적용 ${String(value)}`, effective_session_minutes(value), expected);
for (const [value, expected] of format_cases) check(`표기 ${value}`, format_session_minutes(value), expected);
if (fail) {
  console.error(`${fail}개 실패`);
  process.exit(1);
}
