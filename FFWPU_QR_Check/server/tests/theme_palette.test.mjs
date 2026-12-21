// 관리자 테마 색 목록 검증 테스트: 최대 12개, 이름 필수(20자), #RRGGBB, 같은 색 중복 금지.
// 실행: npm test (server 폴더)
import { clean_theme_palette, THEME_PALETTE_MAX } from "../.test-build/security.mjs";
let fail = 0;
const check = (name, ok, detail = "") => {
  console.log(ok ? "PASS" : "FAIL", name, ok ? "" : detail);
  if (!ok) fail++;
};
const rejects = (name, value, code) => {
  try {
    clean_theme_palette(value);
    check(name, false, "→ 오류가 나지 않음");
  } catch (error) {
    check(name, error.code === code, `→ ${error.code} (기대 ${code})`);
  }
};

const ok_list = clean_theme_palette([
  { id: "purple", name: "", name_key: "theme_name_purple", hex: "#b03a9d" },
  { id: "custom_1", name: "  성탄 빨강\u202e ", hex: "#8B1A1A" },
]);
check("기본 색은 이름 키만으로 통과", ok_list[0].name_key === "theme_name_purple" && ok_list[0].hex === "#B03A9D");
check("이름의 방향 제어 문자와 공백 제거", ok_list[1].name === "성탄 빨강");
check("색 코드는 대문자로 저장", ok_list[1].hex === "#8B1A1A");
check("빈 목록 허용(기본 색 사용)", clean_theme_palette([]).length === 0);
const long_name = clean_theme_palette([{ id: "a", name: "가".repeat(40), hex: "#123456" }]);
check("이름은 20자로 자름", long_name[0].name.length === 20);
const bad_id = clean_theme_palette([{ id: "<script>", name: "가", hex: "#123456" }]);
check("이상한 id는 색 코드로 다시 만듦", bad_id[0].id === "color_123456");
const fake_key = clean_theme_palette([{ id: "x", name: "이름", name_key: "x<y", hex: "#123456" }]);
check("허용되지 않은 이름 키는 버림", fake_key[0].name_key === undefined);

rejects("배열이 아니면 거절", { hex: "#123456" }, "INVALID_THEME_PALETTE");
rejects("13개 이상 거절", Array.from({ length: THEME_PALETTE_MAX + 1 }, (_, i) => ({ id: `c${i}`, name: `색${i}`, hex: `#1234${String(i).padStart(2, "0")}` })), "THEME_PALETTE_TOO_MANY");
rejects("세 자리 색 코드 거절", [{ id: "a", name: "가", hex: "#abc" }], "INVALID_THEME_HEX");
rejects("이름 없으면 거절", [{ id: "a", name: "   ", hex: "#123456" }], "THEME_NAME_REQUIRED");
rejects("같은 색 중복 거절(대소문자 무관)", [{ id: "a", name: "가", hex: "#ABCDEF" }, { id: "b", name: "나", hex: "#abcdef" }], "DUPLICATE_THEME_HEX");

if (fail) {
  console.error(`${fail}개 실패`);
  process.exit(1);
}
