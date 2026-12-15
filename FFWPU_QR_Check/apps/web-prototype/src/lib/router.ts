/**
 * 해시 라우터. 주소 형식은 "#admin-visitors"처럼 영문·숫자·하이픈만 쓴다.
 * (Claude 아티팩트 등 일부 호스팅은 "#/경로" 형식을 주소창과 주고받지 않기 때문)
 * 코드에서는 "/admin/visitors"처럼 쓰고, 여기서 "admin-visitors"로 바꾼다.
 * 토큰 같은 값은 주소에 넣지 않는다 (방문 기록·공유 링크에 남음).
 */

import { useSyncExternalStore } from "react";

function to_hash_name(path: string): string {
  return path.replace(/^\/+|\/+$/g, "").replace(/\//g, "-") || "home";
}

function get_hash_name(): string {
  return window.location.hash.replace(/^#\/?/, "").replace(/\//g, "-") || "home";
}

function subscribe(listener: () => void) {
  window.addEventListener("hashchange", listener);
  return () => window.removeEventListener("hashchange", listener);
}

/** "admin-visitors" → ["admin", "visitors"], "home" → [] */
export function use_route(): string[] {
  const name = useSyncExternalStore(subscribe, get_hash_name, () => "home");
  return name === "home" ? [] : name.split("-").filter(Boolean);
}

export function navigate(path: string): void {
  window.location.hash = to_hash_name(path);
}

export function href(path: string): string {
  return `#${to_hash_name(path)}`;
}
