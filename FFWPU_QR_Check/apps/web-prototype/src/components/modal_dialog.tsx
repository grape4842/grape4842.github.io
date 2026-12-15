/**
 * 네이티브 <dialog> 기반 모달.
 * - showModal()로 포커스 가두기·Esc 닫기·배경 비활성은 브라우저가 처리
 * - 닫힐 때 열기 전 포커스 위치로 되돌린다
 */

import { useEffect, useId, useRef, type ReactNode } from "react";

interface modal_dialog_props {
  open: boolean;
  title: string;
  on_close: () => void;
  children: ReactNode;
  actions?: ReactNode;
  /** 열릴 때 처음 포커스를 줄 요소 선택자 (없으면 제목) */
  initial_focus?: string;
  /** 닫기 버튼 문구 (방문자 화면은 방문자 언어로) */
  close_label?: string;
  /** 대화상자 안 글자의 언어 */
  lang?: string;
}

export function ModalDialog({ open, title, on_close, children, actions, initial_focus, close_label = "닫기", lang }: modal_dialog_props) {
  const dialog_ref = useRef<HTMLDialogElement>(null);
  const return_focus_ref = useRef<HTMLElement | null>(null);
  const title_id = useId();

  useEffect(() => {
    const dialog = dialog_ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      return_focus_ref.current = document.activeElement as HTMLElement | null;
      dialog.showModal();
      const target = (initial_focus && dialog.querySelector<HTMLElement>(initial_focus)) || dialog.querySelector<HTMLElement>("h2");
      target?.focus();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open, initial_focus]);

  useEffect(() => {
    const dialog = dialog_ref.current;
    if (!dialog) return;
    const handle_close = () => {
      on_close();
      return_focus_ref.current?.focus?.();
    };
    dialog.addEventListener("close", handle_close);
    return () => dialog.removeEventListener("close", handle_close);
  }, [on_close]);

  return (
    <dialog ref={dialog_ref} aria-labelledby={title_id} lang={lang}>
      <div className="dialog_body">
        <h2 id={title_id} tabIndex={-1}>
          {title}
        </h2>
        {children}
      </div>
      <div className="dialog_actions">
        {actions}
        <button type="button" className="btn" onClick={() => dialog_ref.current?.close()}>
          {close_label}
        </button>
      </div>
    </dialog>
  );
}
