/**
 * 테마 띠(배경색 + 일러스트)를 실제로 그려 이름 글자 영역의 가장 나쁜 대비를 잰다.
 * 글자 뒤 단색 판을 깔면 글자는 단색 위에 놓이므로 배경색 대비만 본다.
 */

import {
  get_worst_ratio,
  pick_text_color,
  rgb_to_hex,
  type seasonal_theme,
} from "@qr-attendance/shared-types";
import { BAND_HEIGHT, BAND_WIDTH, TEXT_AREA, build_band_svg } from "./illustrations";

export interface band_check {
  foreground_hex: string;
  /** 글자 영역의 가장 나쁜 대비 */
  worst_ratio: number;
  /** 일러스트에서 가장 많이 쓰인 색 (배경색 제외) */
  dominant_hex: string | null;
}

async function render_pixels(svg: string): Promise<ImageData> {
  const image = new Image();
  image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  await image.decode();
  const canvas = document.createElement("canvas");
  canvas.width = BAND_WIDTH;
  canvas.height = BAND_HEIGHT;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) throw new Error("canvas 사용 불가");
  context.drawImage(image, 0, 0);
  return context.getImageData(0, 0, BAND_WIDTH, BAND_HEIGHT);
}

export async function check_band(theme: Pick<seasonal_theme, "theme_hex" | "illustration_id" | "parts" | "text_plate">): Promise<band_check> {
  const text = pick_text_color(theme.theme_hex);
  const pixels = await render_pixels(build_band_svg(theme.theme_hex, theme.illustration_id, theme.parts));
  const background = theme.theme_hex.toLowerCase();

  const counts = new Map<string, number>();
  const text_area_colors = new Set<string>();
  const x0 = Math.floor(TEXT_AREA.x * BAND_WIDTH);
  const x1 = Math.floor((TEXT_AREA.x + TEXT_AREA.width) * BAND_WIDTH);
  const y0 = Math.floor(TEXT_AREA.y * BAND_HEIGHT);
  const y1 = Math.floor((TEXT_AREA.y + TEXT_AREA.height) * BAND_HEIGHT);

  for (let y = 0; y < BAND_HEIGHT; y += 2) {
    for (let x = 0; x < BAND_WIDTH; x += 2) {
      const i = (y * BAND_WIDTH + x) * 4;
      const hex = rgb_to_hex({ r: pixels.data[i] ?? 0, g: pixels.data[i + 1] ?? 0, b: pixels.data[i + 2] ?? 0 });
      if (hex !== background) counts.set(hex, (counts.get(hex) ?? 0) + 1);
      if (x >= x0 && x < x1 && y >= y0 && y < y1) text_area_colors.add(hex);
    }
  }

  const dominant = [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
  const worst_ratio = theme.text_plate ? text.ratio : get_worst_ratio(text.foreground_hex, [...text_area_colors]);
  return { foreground_hex: text.foreground_hex, worst_ratio, dominant_hex: dominant };
}
