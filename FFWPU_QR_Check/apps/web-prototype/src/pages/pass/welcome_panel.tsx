/**
 * 출석 완료 환영 화면 (방문자 패스·스캐너 공용).
 * 동작 줄이기 설정이면 색종이 대신 정적 체크 + 짧은 페이드 (CSS에서 처리).
 */

import { useEffect, useMemo, useRef } from "react";
import type { locale_code } from "@qr-attendance/shared-types";
import { translate } from "../../lib/i18n";
import { is_speech_supported } from "../../lib/speech";
import { Icon } from "../../components/icons";

interface welcome_panel_props {
  locale: locale_code;
  name: string;
  message: string;
  status: "ok" | "duplicate";
  attendance_count: number;
  on_replay: () => void;
  on_close: () => void;
  /** 스캐너 화면에서는 포커스를 빼앗지 않는다 (연속 스캔) */
  move_focus?: boolean;
  /** 페이지에 이미 h1이 있으면 "h2" */
  heading_tag?: "h1" | "h2" | "h3";
  /** 닫기 버튼 문구 (기본: "처음 화면으로" 번역) */
  close_label?: string;
  /** 함께 출석한 가족 안내 등 덧붙일 문장 */
  note?: string | null;
}

const CONFETTI_COLORS = ["#e11d48", "#f59e0b", "#10b981", "#3b82f6", "#8b5cf6", "#ec4899"];

export function WelcomePanel({ locale, message, status, attendance_count, on_replay, on_close, move_focus = true, heading_tag = "h1", close_label, note }: welcome_panel_props) {
  const heading_ref = useRef<HTMLHeadingElement>(null);
  const Heading = heading_tag;
  const t = (key: Parameters<typeof translate>[1], vars?: Record<string, string | number>) => translate(locale, key, vars);

  useEffect(() => {
    if (move_focus) heading_ref.current?.focus();
  }, [move_focus, message]);

  const pieces = useMemo(
    () =>
      Array.from({ length: 28 }, (_, i) => ({
        left: `${(i * 37) % 100}%`,
        delay: `${(i % 7) * 0.12}s`,
        color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
      })),
    [],
  );

  return (
    <section className="welcome" style={{ marginTop: "1rem" }} aria-labelledby="welcome_heading">
      {status === "ok" ? (
        <div className="confetti" aria-hidden="true">
          {pieces.map((p, i) => (
            <span key={i} style={{ left: p.left, animationDelay: p.delay, background: p.color }} />
          ))}
        </div>
      ) : null}
      <div style={{ position: "relative", zIndex: 1 }}>
      <div className={`welcome_icon${status === "ok" ? "" : " welcome_icon_info"}`} aria-hidden="true">
        {status === "ok" ? "✓" : "i"}
      </div>
      {/* 피그마 순서: 결과 → 환영 인사 → 누적 횟수 */}
      <Heading id="welcome_heading" ref={heading_ref} tabIndex={-1} className={`welcome_result${status === "ok" ? " welcome_result_ok" : ""}`}>
        {status === "ok" ? t("welcome_done") : t("welcome_duplicate")}
      </Heading>
      <p role="status" className="welcome_message">
        {message}
      </p>
      {status === "ok" ? <p className="welcome_count">{t("welcome_count", { count: attendance_count })}</p> : null}
      {note ? (
        <p className="notice" style={{ fontWeight: 700 }}>
          <Icon name="child" size={1.25} /> 
          {note}
        </p>
      ) : null}
      <div className="stack" style={{ marginTop: "1.5rem" }}>
        {is_speech_supported() ? (
          <button type="button" className="btn btn_block" onClick={on_replay}>
            <Icon name="volume" />
            <span>{t("listen_again")}</span>
          </button>
        ) : null}
        <button type="button" className="btn btn_primary btn_block" onClick={on_close}>
          <span aria-hidden="true">⌂</span>
          <span>{close_label ?? t("back_to_pass")}</span>
        </button>
      </div>
      </div>
    </section>
  );
}
