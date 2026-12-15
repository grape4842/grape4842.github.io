/**
 * 실행 환경 연결부. Claude 아티팩트로 게시되면 플랫폼 기능을 쓰고, 그 밖(로컬 실행)에서는 브라우저 기본 기능을 쓴다.
 * - room      : 같은 페이지를 연 다른 기기와 실시간 메시지 (스캐너 폰 → 방문자 폰 환영 화면)
 * - downloads : CSV 파일 저장
 * 실제 서비스에서는 이 파일만 WebSocket·일반 다운로드로 바꾸면 된다.
 */

interface claude_room {
  emit: (topic: string, data: unknown) => void;
  on: (topic: string, fn: (data: unknown) => void) => void;
}

interface claude_downloads {
  save: (file: { filename: string; data: string | Blob }) => Promise<unknown>;
}

interface claude_global {
  use: (name: string) => Promise<unknown>;
}

function get_claude(): claude_global | null {
  const candidate = (window as unknown as { claude?: { use?: unknown } }).claude;
  return candidate && typeof candidate.use === "function" ? (candidate as claude_global) : null;
}

let room_promise: Promise<claude_room | null> | null = null;

export function get_room(): Promise<claude_room | null> {
  if (!room_promise) {
    const claude = get_claude();
    room_promise = claude
      ? claude.use("room").then((r) => (r as claude_room | null) ?? null).catch(() => null)
      : Promise.resolve(null);
  }
  return room_promise;
}

let downloads_promise: Promise<claude_downloads | null> | null = null;

function get_downloads(): Promise<claude_downloads | null> {
  if (!downloads_promise) {
    const claude = get_claude();
    downloads_promise = claude
      ? claude.use("downloads").then((d) => (d as claude_downloads | null) ?? null).catch(() => null)
      : Promise.resolve(null);
  }
  return downloads_promise;
}

/** 아티팩트 안에서 열렸는지 (인쇄·카메라 등 일부 기능이 막혀 있음) */
export function is_embedded_preview(): boolean {
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

/** 파일 저장. 성공 여부를 돌려준다. */
export async function save_text_file(content: string, filename: string, mime = "text/csv;charset=utf-8"): Promise<boolean> {
  const downloads = await get_downloads();
  if (downloads) {
    try {
      await downloads.save({ filename, data: new Blob([content], { type: mime }) });
      return true;
    } catch {
      return false;
    }
  }
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  return true;
}
