import { describe, expect, it } from "vitest";
import { fit_within, get_trim_bounds, process_logo, remove_edge_background, type rgba_image } from "../src/logo_image";

/** w×h 이미지를 배경색으로 채우고 draw(x, y)가 색을 반환하면 그 색으로 칠한다 */
function make_image(
  width: number,
  height: number,
  background: [number, number, number, number],
  draw: (x: number, y: number) => [number, number, number, number] | null = () => null,
): rgba_image {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      data.set(draw(x, y) ?? background, (y * width + x) * 4);
    }
  }
  return { width, height, data };
}

const alpha_at = (image: rgba_image, x: number, y: number) => image.data[(y * image.width + x) * 4 + 3];

describe("remove_edge_background", () => {
  // 흰 배경 위 파란 링, 링 안쪽은 흰색(로고 내부 흰 영역)
  const ring = make_image(20, 20, [255, 255, 255, 255], (x, y) => {
    const inside_outer = x >= 5 && x <= 14 && y >= 5 && y <= 14;
    const inside_inner = x >= 8 && x <= 11 && y >= 8 && y <= 11;
    return inside_outer && !inside_inner ? [29, 78, 216, 255] : null;
  });

  it("가장자리와 연결된 배경만 투명화하고 로고 안쪽 흰색은 보존", () => {
    const result = remove_edge_background(ring);
    expect(alpha_at(result, 0, 0)).toBe(0);
    expect(alpha_at(result, 4, 10)).toBe(0);
    expect(alpha_at(result, 6, 6)).toBe(255);
    expect(alpha_at(result, 10, 10)).toBe(255);
  });

  it("원본은 수정하지 않는다", () => {
    remove_edge_background(ring);
    expect(alpha_at(ring, 0, 0)).toBe(255);
  });
});

describe("get_trim_bounds", () => {
  it("불투명 영역의 최소 사각형", () => {
    const image = make_image(10, 10, [0, 0, 0, 0], (x, y) => (x >= 3 && x <= 6 && y === 2 ? [0, 0, 0, 255] : null));
    expect(get_trim_bounds(image)).toEqual({ x: 3, y: 2, width: 4, height: 1 });
  });

  it("1픽셀 로고도 잡아낸다", () => {
    const image = make_image(5, 5, [0, 0, 0, 0], (x, y) => (x === 2 && y === 2 ? [0, 0, 0, 255] : null));
    expect(get_trim_bounds(image)).toEqual({ x: 2, y: 2, width: 1, height: 1 });
  });

  it("전부 투명하면 null", () => {
    expect(get_trim_bounds(make_image(4, 4, [0, 0, 0, 0]))).toBeNull();
  });
});

describe("process_logo", () => {
  it("흰 배경 JPG형 로고: 투명화 + 크롭 + 여백", () => {
    const logo = make_image(30, 20, [250, 250, 250, 255], (x, y) => (x >= 10 && x <= 19 && y >= 5 && y <= 9 ? [200, 0, 0, 255] : null));
    const result = process_logo(logo, { padding: 2 });
    expect(result.background_removed).toBe(true);
    expect(result.bounds).toEqual({ x: 10, y: 5, width: 10, height: 5 });
    expect(result.image.width).toBe(14);
    expect(result.image.height).toBe(9);
    expect(alpha_at(result.image, 0, 0)).toBe(0);
    expect(alpha_at(result.image, 2, 2)).toBe(255);
  });

  it("이미 투명한 PNG는 크롭만", () => {
    const png = make_image(10, 10, [0, 0, 0, 0], (x, y) => (x >= 2 && x <= 7 && y >= 2 && y <= 7 ? [255, 255, 255, 255] : null));
    const result = process_logo(png);
    expect(result.background_removed).toBe(false);
    expect(result.image.width).toBe(6);
    // 흰색 로고 자체가 지워지면 안 된다
    expect(alpha_at(result.image, 0, 0)).toBe(255);
  });
});

describe("fit_within", () => {
  it("긴 변 기준 축소, 작은 이미지는 유지", () => {
    expect(fit_within(4000, 2000)).toEqual({ width: 1024, height: 512 });
    expect(fit_within(300, 200)).toEqual({ width: 300, height: 200 });
  });
});
