import { describe, expect, it } from "vitest";
import { append_josa, build_field_question, pick_josa } from "../src/josa";

describe("append_josa", () => {
  it("받침 유무로 을/를을 고른다", () => {
    expect(append_josa("지구")).toBe("지구를");
    expect(append_josa("시설명")).toBe("시설명을");
    expect(append_josa("성함")).toBe("성함을");
    expect(append_josa("소속")).toBe("소속을");
  });

  it("이/가, 은/는, 과/와", () => {
    expect(append_josa("구역", "이/가")).toBe("구역이");
    expect(append_josa("지구", "이/가")).toBe("지구가");
    expect(append_josa("행사명", "은/는")).toBe("행사명은");
    expect(append_josa("교회", "과/와")).toBe("교회와");
  });

  it("으로/로: ㄹ 받침은 '로'", () => {
    expect(append_josa("본관", "으로/로")).toBe("본관으로");
    expect(append_josa("교육관", "으로/로")).toBe("교육관으로");
    expect(append_josa("시설", "으로/로")).toBe("시설로");
    expect(append_josa("교회", "으로/로")).toBe("교회로");
  });

  it("숫자는 한국어 읽기 기준", () => {
    expect(append_josa("구역 1")).toBe("구역 1을");
    expect(append_josa("2")).toBe("2를");
    expect(append_josa("7", "으로/로")).toBe("7로");
    expect(append_josa("3", "으로/로")).toBe("3으로");
  });

  it("영문은 끝 글자 읽기 근사", () => {
    expect(append_josa("QR")).toBe("QR을");
    expect(append_josa("ID")).toBe("ID를");
    expect(append_josa("Email")).toBe("Email을");
  });

  it("끝의 괄호 설명과 공백은 무시", () => {
    expect(append_josa("지구(선택) ")).toBe("지구(선택) 를");
    expect(pick_josa("시설명 (필수)", "을/를")).toBe("을");
  });

  it("판별 불가면 병기", () => {
    expect(append_josa("★")).toBe("★을(를)");
    expect(append_josa("")).toBe("을(를)");
  });
});

describe("build_field_question", () => {
  it("입력 방식에 따라 동사를 바꾼다", () => {
    expect(build_field_question("지구", "hybrid")).toBe("지구를 선택해 주세요");
    expect(build_field_question("시설명", "text")).toBe("시설명을 입력해 주세요");
  });
});
