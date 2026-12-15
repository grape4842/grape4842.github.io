/**
 * 화면 낭독기 알림(role="status")과 눈에 보이는 토스트를 함께 처리.
 * announce("저장했습니다") 한 줄로 어디서든 사용.
 */

import { useEffect, useState } from "react";

type listener = (message: string) => void;
const listeners = new Set<listener>();

export function announce(message: string): void {
  listeners.forEach((l) => l(message));
}

export function Announcer() {
  const [message, set_message] = useState("");
  const [visible, set_visible] = useState(false);

  useEffect(() => {
    let timer = 0;
    const handle: listener = (next) => {
      // 같은 문구 반복 시에도 다시 읽히도록 비웠다가 채운다
      set_message("");
      window.setTimeout(() => {
        set_message(next);
        set_visible(true);
      }, 50);
      window.clearTimeout(timer);
      timer = window.setTimeout(() => set_visible(false), 5000);
    };
    listeners.add(handle);
    // 사용자가 다른 곳으로 포커스를 옮기면 알림 상자를 숨겨 가리지 않게 한다 (WCAG 2.4.11)
    const hide = () => set_visible(false);
    document.addEventListener("keydown", hide);
    return () => {
      listeners.delete(handle);
      window.clearTimeout(timer);
      document.removeEventListener("keydown", hide);
    };
  }, []);

  return (
    <div
      role="status"
      aria-live="polite"
      className="no_print"
      style={{
        position: "fixed",
        left: "1rem",
        right: "1rem",
        bottom: "1rem",
        zIndex: 50,
        display: "flex",
        justifyContent: "center",
        pointerEvents: "none",
      }}
    >
      {visible && message ? (
        <p
          className="card"
          style={{ margin: 0, borderColor: "var(--border_strong)", fontWeight: 700, maxWidth: "36rem", pointerEvents: "auto" }}
        >
          {message}
        </p>
      ) : (
        <span className="a11y_txt">{message}</span>
      )}
    </div>
  );
}
