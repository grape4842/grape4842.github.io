import { useEffect } from "react";

/** 화면마다 문서 제목을 바꾼다 (WCAG 2.4.2) */
export function use_page_title(title: string): void {
  useEffect(() => {
    document.title = `${title} | QR 출석 프로토타입`;
  }, [title]);
}

/** 화면 전환 시 h1로 포커스를 옮겨 낭독기 사용자에게 새 화면을 알린다 */
export function focus_main_heading(): void {
  window.requestAnimationFrame(() => {
    const heading = document.querySelector<HTMLElement>("main h1");
    if (heading) {
      heading.setAttribute("tabindex", "-1");
      heading.focus({ preventScroll: false });
    }
  });
}
