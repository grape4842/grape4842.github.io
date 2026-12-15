/**
 * QR 코드 SVG (오류 복원 Level H, 흰 배경·검정 모듈 고정, 중앙 로고 선택).
 * 라이브러리는 모듈 행렬만 만들고 그리기는 React가 한다 (innerHTML 미사용).
 */

import { useMemo } from "react";
import QRCode from "qrcode";
import { QR_LOGO_MAX_SIDE_RATIO } from "@qr-attendance/shared-types";

interface qr_code_props {
  value: string;
  label: string;
  logo_url?: string | null;
  /** 로고 한 변 비율 (최대 0.3) */
  logo_ratio?: number;
  quiet_zone?: number;
}

export function QrCode({ value, label, logo_url, logo_ratio = 0.22, quiet_zone = 4 }: qr_code_props) {
  const { size, path } = useMemo(() => {
    const qr = QRCode.create(value, { errorCorrectionLevel: "H" });
    const count = qr.modules.size;
    const data = qr.modules.data;
    let d = "";
    for (let y = 0; y < count; y += 1) {
      for (let x = 0; x < count; x += 1) {
        if (data[y * count + x]) d += `M${x + quiet_zone} ${y + quiet_zone}h1v1h-1z`;
      }
    }
    return { size: count + quiet_zone * 2, path: d };
  }, [value, quiet_zone]);

  const ratio = Math.min(logo_ratio, QR_LOGO_MAX_SIDE_RATIO);
  const logo_side = size * ratio;
  const logo_pos = (size - logo_side) / 2;
  const pad = logo_side * 0.12;

  return (
    <svg viewBox={`0 0 ${size} ${size}`} role="img" aria-label={label} shapeRendering="crispEdges">
      <rect width={size} height={size} fill="#fff" />
      <path d={path} fill="#000" />
      {logo_url ? (
        <g>
          <rect
            x={logo_pos - pad}
            y={logo_pos - pad}
            width={logo_side + pad * 2}
            height={logo_side + pad * 2}
            rx={pad * 1.5}
            fill="#fff"
          />
          <image href={logo_url} x={logo_pos} y={logo_pos} width={logo_side} height={logo_side} preserveAspectRatio="xMidYMid meet" />
        </g>
      ) : null}
    </svg>
  );
}
