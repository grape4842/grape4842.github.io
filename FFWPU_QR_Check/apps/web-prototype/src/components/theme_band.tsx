/**
 * 테마 띠: 테마 색 바탕 + 부품 일러스트 + 이름.
 * 글자색은 흰·검 중 대비가 높은 쪽. text_plate면 글자 뒤에 테마 색 단색 판을 깐다.
 */

import type { ReactNode } from "react";
import { pick_text_color, type seasonal_theme } from "@qr-attendance/shared-types";
import { BAND_HEIGHT, BAND_WIDTH, get_illustration, resolve_part_settings } from "../lib/illustrations";

interface theme_band_props {
  theme: Pick<seasonal_theme, "theme_hex" | "illustration_id" | "parts" | "text_plate">;
  children: ReactNode;
  /** 미리보기처럼 작은 곳에서 쓸 때 */
  compact?: boolean;
}

export function ThemeIllustration({ theme }: { theme: theme_band_props["theme"] }) {
  const item = get_illustration(theme.illustration_id);
  if (!item) return null;
  const parts = resolve_part_settings(item, theme.parts);
  return (
    <svg
      className="theme_band_art"
      viewBox={`0 0 ${BAND_WIDTH} ${BAND_HEIGHT}`}
      preserveAspectRatio="xMaxYMax meet"
      aria-hidden="true"
      focusable="false"
    >
      {item.parts.map((part) => {
        const setting = parts[part.id];
        if (!setting?.visible) return null;
        return (
          <g key={part.id} fill={setting.color_hex}>
            {part.shapes.map((s, index) => {
              const Tag = s.tag;
              return <Tag key={index} {...s.attrs} />;
            })}
          </g>
        );
      })}
    </svg>
  );
}

export function ThemeBand({ theme, children, compact = false }: theme_band_props) {
  const text = pick_text_color(theme.theme_hex);
  return (
    <div
      className={compact ? "theme_band theme_band_compact" : "theme_band"}
      style={{ background: theme.theme_hex, color: text.foreground_hex }}
    >
      <ThemeIllustration theme={theme} />
      <div className="theme_band_text" style={theme.text_plate ? { background: theme.theme_hex } : undefined}>
        {children}
      </div>
    </div>
  );
}
