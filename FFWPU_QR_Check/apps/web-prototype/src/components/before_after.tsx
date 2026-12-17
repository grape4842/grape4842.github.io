/**
 * 관리자 화면용: 설정이 "어디에 쓰이는지"와 "바꾸기 전·후"를 나란히 보여 준다.
 * 미리보기는 실제 방문자 패스 윗부분을 줄인 모습 (장식이므로 화면 읽기 프로그램에는 글로 알린다).
 */

import type { ReactNode } from "react";
import type { seasonal_theme } from "@qr-attendance/shared-types";
import { ThemeBand } from "./theme_band";
import { QrCode } from "./qr_code";

/** 쓰이는 곳 목록 */
export function UsageList({ title = "쓰이는 곳", items }: { title?: string; items: string[] }) {
  return (
    <div className="usage_box">
      <p className="usage_title">{title}</p>
      <ul className="usage_list">
        {items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </div>
  );
}

interface pass_mock_props {
  org_name: string;
  logo_url: string | null;
  theme: Pick<seasonal_theme, "theme_hex" | "illustration_id" | "parts" | "text_plate" | "name"> | null;
}

/** 방문자 패스 윗부분 축소판: 로고·교회 이름 → 테마 띠(이름) → QR */
export function PassMock({ org_name, logo_url, theme }: pass_mock_props) {
  return (
    <div className="pass_mock" aria-hidden="true">
      <div className="pass_mock_head">
        {logo_url ? <img src={logo_url} alt="" /> : <span className="pass_mock_logo_empty">로고 없음</span>}
        <span>{org_name}</span>
      </div>
      {theme ? (
        <ThemeBand theme={theme} compact>
          <p className="theme_band_title" style={{ margin: 0 }}>
            김민수님
          </p>
        </ThemeBand>
      ) : null}
      <div className="qr_box pass_mock_qr">
        <QrCode value="QR-PREVIEW-0000000000000000" label="" logo_url={logo_url} />
      </div>
    </div>
  );
}

/** 바꾸기 전 / 바꾼 뒤 두 칸 */
export function BeforeAfter({ before, after, summary, changed = true }: { before: ReactNode; after: ReactNode; summary: string; changed?: boolean }) {
  return (
    <figure className="before_after" style={{ margin: 0 }}>
      <div className="before_after_grid">
        <div className="before_after_item">
          <p className="before_after_label">바꾸기 전</p>
          {before}
        </div>
        <div className="before_after_item before_after_item_after">
          <p className="before_after_label">{changed ? "바꾼 뒤" : "바꾼 뒤 (아직 같음)"}</p>
          {after}
        </div>
      </div>
      <figcaption className="field_hint">{summary}</figcaption>
    </figure>
  );
}
