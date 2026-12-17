/**
 * 설정 아이콘 → 설정 레이어. 화면 위에 떠서 열리고(내용을 밀어내지 않음) 펼침·접힘 모션이 있다.
 * - Esc 또는 레이어 바깥을 누르면 닫히고, Esc로 닫으면 설정 버튼으로 초점이 돌아간다
 * - 열리면 레이어 제목으로 초점을 옮겨 화면 읽기 프로그램이 "설정"부터 읽는다
 * 어느 화면이든 설정 아이콘은 하나만 둔다 (방문자 화면은 이 레이어, 그 밖은 머리글 레이어).
 */

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { Icon } from "./icons";
import { Reveal } from "./reveal";

interface settings_layer_props {
  /** 버튼 이름이자 레이어 제목 (예: "설정") */
  label: string;
  children: ReactNode;
  className?: string;
}

export function SettingsLayer({ label, children, className }: settings_layer_props) {
  const [open, set_open] = useState(false);
  const panel_id = useId();
  const title_id = useId();
  const box_ref = useRef<HTMLDivElement>(null);
  const button_ref = useRef<HTMLButtonElement>(null);
  const title_ref = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (!open) return;
    title_ref.current?.focus();
    const on_key = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        set_open(false);
        button_ref.current?.focus();
      }
    };
    const on_pointer = (e: PointerEvent) => {
      if (box_ref.current && !box_ref.current.contains(e.target as Node)) set_open(false);
    };
    document.addEventListener("keydown", on_key);
    document.addEventListener("pointerdown", on_pointer);
    return () => {
      document.removeEventListener("keydown", on_key);
      document.removeEventListener("pointerdown", on_pointer);
    };
  }, [open]);

  return (
    <div className={`settings_layer ${className ?? ""}`} ref={box_ref}>
      <button
        ref={button_ref}
        type="button"
        className="btn btn_icon"
        aria-expanded={open}
        aria-controls={panel_id}
        aria-label={label}
        title={label}
        onClick={() => set_open((v) => !v)}
      >
        <Icon name={open ? "close" : "settings"} size={1.75} />
      </button>
      <Reveal id={panel_id} open={open} className="settings_layer_panel">
        <section className="menu_panel stack" aria-labelledby={title_id}>
          <h2 id={title_id} ref={title_ref} tabIndex={-1} className="settings_layer_title">
            {label}
          </h2>
          {children}
        </section>
      </Reveal>
    </div>
  );
}
