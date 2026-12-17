/**
 * 국기 SVG (24×16 표시, 3:2). 이모지는 윈도우에서 글자로만 보이므로 쓰지 않는다.
 * 장식용: 화면 읽기 프로그램은 옆의 언어 이름만 읽는다.
 */

import type { ReactNode } from "react";
import type { flag_code } from "@qr-attendance/shared-types";

function star_points(cx: number, cy: number, r: number, count = 5, inner = 0.4, rotate = -90): string {
  const points: string[] = [];
  for (let i = 0; i < count * 2; i += 1) {
    const radius = i % 2 === 0 ? r : r * inner;
    const angle = ((Math.PI * 2) / (count * 2)) * i + (rotate * Math.PI) / 180;
    points.push(`${(cx + radius * Math.cos(angle)).toFixed(2)},${(cy + radius * Math.sin(angle)).toFixed(2)}`);
  }
  return points.join(" ");
}

function trigram(x: number, y: number, angle: number): ReactNode {
  return (
    <g transform={`rotate(${angle} ${x} ${y})`} fill="#000">
      <rect x={x - 2.2} y={y - 1.6} width={4.4} height={0.8} />
      <rect x={x - 2.2} y={y - 0.4} width={4.4} height={0.8} />
      <rect x={x - 2.2} y={y + 0.8} width={4.4} height={0.8} />
    </g>
  );
}

const FLAGS: Record<flag_code, ReactNode> = {
  kr: (
    <>
      <rect width="30" height="20" fill="#fff" />
      <circle cx="15" cy="10" r="5" fill="#0047a0" />
      <path d="M10 10 A5 5 0 0 1 20 10 A2.5 2.5 0 0 1 15 10 A2.5 2.5 0 0 0 10 10 Z" fill="#cd2e3a" transform="rotate(-34 15 10)" />
      {trigram(6, 4.5, -56)}
      {trigram(24, 4.5, 56)}
      {trigram(6, 15.5, 56)}
      {trigram(24, 15.5, -56)}
    </>
  ),
  us: (
    <>
      <rect width="30" height="20" fill="#fff" />
      {Array.from({ length: 7 }, (_, i) => (
        <rect key={i} y={(i * 2 * 20) / 13} width="30" height={20 / 13} fill="#b22234" />
      ))}
      <rect width="12" height={(20 / 13) * 7} fill="#3c3b6e" />
      {Array.from({ length: 12 }, (_, i) => (
        <circle key={i} cx={1.5 + (i % 4) * 3} cy={1.6 + Math.floor(i / 4) * 3.4} r="0.55" fill="#fff" />
      ))}
    </>
  ),
  gb: (
    <>
      <rect width="30" height="20" fill="#012169" />
      <path d="M0 0 L30 20 M30 0 L0 20" stroke="#fff" strokeWidth="4" />
      <path d="M0 0 L30 20 M30 0 L0 20" stroke="#c8102e" strokeWidth="1.4" />
      <path d="M15 0 V20 M0 10 H30" stroke="#fff" strokeWidth="6" />
      <path d="M15 0 V20 M0 10 H30" stroke="#c8102e" strokeWidth="3.4" />
    </>
  ),
  jp: (
    <>
      <rect width="30" height="20" fill="#fff" />
      <circle cx="15" cy="10" r="6" fill="#bc002d" />
    </>
  ),
  tw: (
    <>
      <rect width="30" height="20" fill="#fe0000" />
      <rect width="15" height="10" fill="#000095" />
      <polygon points={star_points(7.5, 5, 3.6, 12, 0.55)} fill="#fff" />
      <circle cx="7.5" cy="5" r="1.9" fill="#000095" />
      <circle cx="7.5" cy="5" r="1.5" fill="#fff" />
    </>
  ),
  hk: (
    <>
      <rect width="30" height="20" fill="#de2910" />
      {Array.from({ length: 5 }, (_, i) => (
        <ellipse key={i} cx="15" cy="6.6" rx="2" ry="3.4" fill="#fff" transform={`rotate(${i * 72} 15 10)`} />
      ))}
      <circle cx="15" cy="10" r="0.8" fill="#de2910" />
    </>
  ),
  cn: (
    <>
      <rect width="30" height="20" fill="#de2910" />
      <polygon points={star_points(5, 5, 3)} fill="#ffde00" />
      <polygon points={star_points(10, 2, 1)} fill="#ffde00" />
      <polygon points={star_points(12, 4, 1)} fill="#ffde00" />
      <polygon points={star_points(12, 7, 1)} fill="#ffde00" />
      <polygon points={star_points(10, 9, 1)} fill="#ffde00" />
    </>
  ),
  // 필리핀: 위 파랑, 아래 빨강, 왼쪽 흰 삼각형 안에 해와 별 셋
  ph: (
    <>
      <rect width="30" height="10" fill="#0038a8" />
      <rect y="10" width="30" height="10" fill="#ce1126" />
      <polygon points="0,0 17.3,10 0,20" fill="#fff" />
      <circle cx="6" cy="10" r="2.2" fill="#fcd116" />
      <polygon points={star_points(2, 2.4, 1)} fill="#fcd116" />
      <polygon points={star_points(2, 17.6, 1)} fill="#fcd116" />
      <polygon points={star_points(14, 10, 1)} fill="#fcd116" />
    </>
  ),
};

/**
 * 사이트 공통 국기 그림 (/icon/country_flags/XX.gif). 그 폴더에 없는 대한민국·대만·홍콩은 아래 SVG를 쓴다.
 * 사이트 공통 CSS와 같이 "/"로 시작하는 주소라 개발 서버는 vite.config.ts가 사이트 폴더에서 바로 내준다.
 */
const SITE_FLAG_FILES: Partial<Record<flag_code, string>> = {
  us: "/icon/country_flags/US.gif",
  gb: "/icon/country_flags/GB.gif",
  jp: "/icon/country_flags/JP.gif",
  cn: "/icon/country_flags/CN.gif",
  ph: "/icon/country_flags/PH.gif",
};

export function FlagIcon({ code }: { code: flag_code }) {
  const file = SITE_FLAG_FILES[code];
  if (file) return <img className="flag_icon flag_icon_image" src={file} alt="" aria-hidden="true" width={24} height={16} loading="lazy" decoding="async" />;
  return (
    <svg className="flag_icon" viewBox="0 0 30 20" width="24" height="16" aria-hidden="true" focusable="false">
      {FLAGS[code]}
    </svg>
  );
}
