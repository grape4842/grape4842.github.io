/**
 * 패스 띠 배경 일러스트. 부품(레이어) 단위로 켜고 끄거나 색을 바꿀 수 있다.
 * - 화면에는 React 요소로 그리고(innerHTML 미사용), 대비 검사용으로는 같은 데이터를 SVG 문자열로 만든다.
 * - 좌표계 360×160. 이름 글자는 왼쪽(가로 0~62%, 세로 25~95%)에 놓인다.
 */

import { normalize_hex, type illustration_part_setting } from "@qr-attendance/shared-types";

export const BAND_WIDTH = 360;
export const BAND_HEIGHT = 160;
/** 이름 글자가 놓이는 영역 (대비 검사 범위) */
export const TEXT_AREA = { x: 0, y: 0.25, width: 0.62, height: 0.7 } as const;

type shape_tag = "path" | "rect" | "circle" | "polygon";

export interface shape {
  tag: shape_tag;
  attrs: Record<string, string | number>;
}

export interface illustration_part {
  id: string;
  label: string;
  default_color: string;
  default_visible: boolean;
  shapes: shape[];
}

export interface illustration {
  id: string;
  label: string;
  parts: illustration_part[];
}

const circles = (points: [number, number, number][]): shape[] =>
  points.map(([cx, cy, r]) => ({ tag: "circle", attrs: { cx, cy, r } }));

const star = (cx: number, cy: number, r: number): shape => {
  const points: string[] = [];
  for (let i = 0; i < 10; i += 1) {
    const radius = i % 2 === 0 ? r : r * 0.45;
    const angle = (Math.PI / 5) * i - Math.PI / 2;
    points.push(`${(cx + radius * Math.cos(angle)).toFixed(1)},${(cy + radius * Math.sin(angle)).toFixed(1)}`);
  }
  return { tag: "polygon", attrs: { points: points.join(" ") } };
};

const leaf = (cx: number, cy: number, size: number, rotate: number): shape => ({
  tag: "polygon",
  attrs: {
    points: `${cx},${cy - size} ${cx + size * 0.6},${cy} ${cx},${cy + size} ${cx - size * 0.6},${cy}`,
    transform: `rotate(${rotate} ${cx} ${cy})`,
  },
});

export const ILLUSTRATIONS: illustration[] = [
  {
    id: "hills",
    label: "언덕 위 교회",
    parts: [
      {
        id: "hill_back",
        label: "뒷 언덕",
        default_color: "#9575cd",
        default_visible: true,
        shapes: [{ tag: "path", attrs: { d: "M200 160 C240 100 300 92 360 108 L360 160 Z" } }],
      },
      {
        id: "hill_front",
        label: "앞 언덕",
        default_color: "#4a148c",
        default_visible: true,
        shapes: [{ tag: "path", attrs: { d: "M230 160 C270 126 320 120 360 132 L360 160 Z" } }],
      },
      {
        id: "church",
        label: "교회 건물",
        default_color: "#ffffff",
        default_visible: true,
        shapes: [
          { tag: "rect", attrs: { x: 290, y: 96, width: 36, height: 34 } },
          { tag: "polygon", attrs: { points: "286,98 308,78 330,98" } },
        ],
      },
      {
        id: "tree",
        label: "나무",
        default_color: "#2e7d32",
        default_visible: true,
        shapes: [
          { tag: "circle", attrs: { cx: 256, cy: 112, r: 16 } },
          { tag: "rect", attrs: { x: 253, y: 122, width: 6, height: 20 } },
        ],
      },
      {
        id: "blossom",
        label: "벚꽃 (봄)",
        default_color: "#f8bbd0",
        default_visible: false,
        shapes: circles([
          [242, 24, 4], [262, 40, 3], [288, 20, 4], [318, 34, 3], [344, 18, 4], [252, 98, 3], [270, 104, 3], [338, 60, 3],
        ]),
      },
      {
        id: "leaves",
        label: "단풍잎 (가을)",
        default_color: "#ff8f00",
        default_visible: false,
        shapes: [leaf(244, 30, 6, 20), leaf(276, 48, 5, -30), leaf(330, 26, 6, 45), leaf(350, 70, 5, 10), leaf(262, 92, 5, -15)],
      },
      {
        id: "snow",
        label: "눈송이 (겨울, 오른쪽)",
        default_color: "#ffffff",
        default_visible: false,
        shapes: circles([
          [240, 20, 3], [268, 36, 2.5], [296, 16, 3], [338, 28, 2.5], [352, 52, 3], [276, 70, 2.5], [234, 56, 2.5],
        ]),
      },
      {
        id: "snow_full",
        label: "눈송이 (띠 전체)",
        default_color: "#ffffff",
        default_visible: false,
        shapes: circles([
          [20, 30, 3], [56, 62, 2.5], [92, 40, 3], [130, 86, 2.5], [168, 54, 3], [40, 110, 2.5], [110, 128, 3], [190, 118, 2.5], [150, 22, 2.5],
        ]),
      },
      {
        id: "stars",
        label: "별",
        default_color: "#ffe082",
        default_visible: false,
        shapes: [star(252, 26, 7), star(330, 44, 5), star(354, 16, 4)],
      },
    ],
  },
];

export function get_illustration(id: string | null | undefined): illustration | null {
  return ILLUSTRATIONS.find((item) => item.id === id) ?? null;
}

/** 저장된 설정이 없는 부품은 기본값으로 채운다 */
export function resolve_part_settings(
  item: illustration,
  saved: Record<string, illustration_part_setting>,
): Record<string, illustration_part_setting> {
  const result: Record<string, illustration_part_setting> = {};
  for (const part of item.parts) {
    result[part.id] = saved[part.id] ?? { visible: part.default_visible, color_hex: part.default_color };
  }
  return result;
}

export function default_part_settings(id: string): Record<string, illustration_part_setting> {
  const item = get_illustration(id);
  return item ? resolve_part_settings(item, {}) : {};
}

/** 대비 검사용 SVG 문자열. 값은 모두 내부 데이터·검증된 HEX뿐이다. */
export function build_band_svg(
  background_hex: string,
  illustration_id: string | null,
  saved_parts: Record<string, illustration_part_setting>,
): string {
  const bg = normalize_hex(background_hex);
  const item = get_illustration(illustration_id);
  let body = `<rect x="0" y="0" width="${BAND_WIDTH}" height="${BAND_HEIGHT}" fill="${bg}"/>`;
  if (item) {
    const parts = resolve_part_settings(item, saved_parts);
    for (const part of item.parts) {
      const setting = parts[part.id];
      if (!setting?.visible) continue;
      const color = normalize_hex(setting.color_hex);
      for (const s of part.shapes) {
        const attrs = Object.entries(s.attrs)
          .map(([key, value]) => `${key}="${String(value).replace(/[^0-9a-zA-Z .,()-]/g, "")}"`)
          .join(" ");
        body += `<${s.tag} ${attrs} fill="${color}"/>`;
      }
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${BAND_WIDTH}" height="${BAND_HEIGHT}" viewBox="0 0 ${BAND_WIDTH} ${BAND_HEIGHT}">${body}</svg>`;
}
