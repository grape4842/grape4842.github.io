/** 출석 도장 그림 (장식: 출석 여부는 항상 글자로도 알린다) */

import type { ReactElement } from "react";
import type { stamp_design, stamp_shape } from "@qr-attendance/shared-types";

const SHAPES: Record<stamp_shape, (color: string) => ReactElement> = {
  seal: (color) => (
    <g fill="none" stroke={color} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="20" cy="20" r="16" />
      <circle cx="20" cy="20" r="12" strokeWidth="1.5" />
      <path d="M13 20.5 L18 25.5 L27.5 15" />
    </g>
  ),
  sun: (color) => (
    <g fill={color}>
      <circle cx="20" cy="20" r="9" />
      {Array.from({ length: 12 }, (_, i) => (
        <rect key={i} x="18.5" y="2" width="3" height="7" rx="1.5" transform={`rotate(${i * 30} 20 20)`} />
      ))}
    </g>
  ),
  heart: (color) => <path d="M20 34 C8 25 4 19 4 13 C4 8 8 5 12.5 5 C16 5 18.5 7 20 9.5 C21.5 7 24 5 27.5 5 C32 5 36 8 36 13 C36 19 32 25 20 34 Z" fill={color} />,
  star: (color) => (
    <polygon points="20,3 24.7,14.5 37,15.3 27.5,23.2 30.5,35.3 20,28.7 9.5,35.3 12.5,23.2 3,15.3 15.3,14.5" fill={color} />
  ),
  dove: (color) => (
    <path
      d="M5 22 C10 22 13 19 15 15 C16 10 20 7 24 8 C26 6 29 6 31 8 L35 9 L31 11 C31 17 28 24 20 27 L24 33 L19 30 L16 34 L15 28 C10 28 7 26 5 22 Z"
      fill={color}
    />
  ),
};

interface stamp_mark_props {
  design: stamp_design | null | undefined;
  /** rem 단위 크기 */
  size?: number;
}

export function StampMark({ design, size = 2 }: stamp_mark_props) {
  if (!design) return null;
  // 관리자가 올린 그림: img로만 그린다 (SVG라도 img 안에서는 스크립트가 돌지 않는다)
  if (design.image_url) {
    return (
      <img
        className="stamp_mark stamp_mark_image"
        src={design.image_url}
        alt=""
        aria-hidden="true"
        draggable={false}
        style={{ width: `${size}rem`, height: `${size}rem` }}
      />
    );
  }
  return (
    <svg
      className="stamp_mark"
      viewBox="0 0 40 40"
      style={{ width: `${size}rem`, height: `${size}rem` }}
      aria-hidden="true"
      focusable="false"
    >
      <g transform="rotate(-8 20 20)">{SHAPES[design.shape](design.color_hex)}</g>
    </svg>
  );
}
