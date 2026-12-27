import { describe, expect, it } from "vitest";
import {
  format_phone_display,
  get_device_label,
  mask_phone_display,
  normalize_phone_number,
} from "../src/contact";

describe("normalize_phone_number", () => {
  it.each([
    ["010-1234-5678", "+821012345678"],
    ["010 1234 5678", "+821012345678"],
    ["01012345678", "+821012345678"],
    ["０１０-１２３４-５６７８", "+821012345678"],
    ["02-123-4567", "+8221234567"],
    ["+81 90-1234-5678", "+819012345678"],
    ["0081-90-1234-5678", "+819012345678"],
  ])("%s → %s", (input, expected) => {
    expect(normalize_phone_number(input)).toBe(expected);
  });

  it("해석할 수 없으면 null", () => {
    expect(normalize_phone_number("")).toBeNull();
    expect(normalize_phone_number("연락처 없음")).toBeNull();
    expect(normalize_phone_number("123")).toBeNull();
  });
});

describe("format_phone_display / mask_phone_display", () => {
  it("국내 형식", () => {
    expect(format_phone_display("+821012345678")).toBe("010-1234-5678");
    expect(format_phone_display("+8221234567")).toBe("02-123-4567");
    expect(format_phone_display("+82212345678")).toBe("02-1234-5678");
    expect(format_phone_display("+819012345678")).toBe("+819012345678");
    expect(format_phone_display(null)).toBe("");
  });

  it("목록용 가림", () => {
    expect(mask_phone_display("+821012345678")).toBe("010-****-5678");
    expect(mask_phone_display("+819012345678")).toBe("*********5678");
  });
});

describe("get_device_label", () => {
  it("이름과 모델을 함께, 없으면 대체", () => {
    expect(get_device_label({ device_name: "Galaxy S25 Ultra", device_model: "SM-S938N", platform: "android" })).toBe("Galaxy S25 Ultra (SM-S938N)");
    expect(get_device_label({ device_name: null, device_model: "iPhone16,2", platform: "ios" })).toBe("iPhone16,2");
    expect(get_device_label({ device_name: null, device_model: null, platform: "web" })).toBe("웹 브라우저");
  });
});
