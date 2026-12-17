/**
 * 열고 닫히는(접히고 펼쳐지는) 영역 공통 모션.
 * - 열릴 때: 높이 0 → 내용 높이로 펼치며 서서히 보임 / 닫힐 때: 거꾸로 접힌 뒤에 빠진다
 * - 닫히는 동안 내용은 마지막 모습 그대로 두고, inert로 포커스·클릭을 막는다
 * - prefers-reduced-motion: reduce면 CSS가 전환을 끄고, 타이머가 바로 정리한다
 * details·dialog는 사이트 공통 root.css가 같은 방식으로 맡는다.
 */

import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";

const DURATION_MS = 260;

interface reveal_props {
  open: boolean;
  children: ReactNode;
  id?: string;
  className?: string;
}

export function Reveal({ open, children, id, className }: reveal_props) {
  const [mounted, set_mounted] = useState(open);
  const [shown, set_shown] = useState(open);
  const [settled, set_settled] = useState(open);
  const last_children = useRef<ReactNode>(children);
  const box_ref = useRef<HTMLDivElement>(null);
  if (open) last_children.current = children;

  useEffect(() => {
    let open_timer = 0;
    let timer = 0;
    if (open) {
      set_mounted(true);
      set_settled(false);
      // 열림 상태는 아래 layout effect가 준다. 혹시 그 경로를 못 타도 열리도록 안전 타이머
      open_timer = window.setTimeout(() => set_shown(true), 50);
      timer = window.setTimeout(() => set_settled(true), DURATION_MS + 60);
    } else {
      set_shown(false);
      set_settled(false);
      timer = window.setTimeout(() => set_mounted(false), DURATION_MS + 60);
    }
    return () => {
      clearTimeout(open_timer);
      clearTimeout(timer);
    };
  }, [open]);

  // 닫힌 모습(높이 0)의 스타일을 강제로 한 번 계산한 뒤 열림 상태를 줘야 전환이 시작된다
  useLayoutEffect(() => {
    if (open && mounted && !shown && box_ref.current) {
      void box_ref.current.getBoundingClientRect();
      set_shown(true);
    }
  }, [open, mounted, shown]);

  if (!mounted) return null;
  const classes = ["reveal", shown ? "reveal_open" : "", settled ? "reveal_settled" : "", className ?? ""].filter(Boolean).join(" ");
  return (
    <div ref={box_ref} id={id} className={classes} inert={!open}>
      <div className="reveal_inner">{open ? children : last_children.current}</div>
    </div>
  );
}
