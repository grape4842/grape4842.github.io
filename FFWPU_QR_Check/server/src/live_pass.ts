// 30초마다 바뀌는 내 QR: 식구님 기기가 비밀값(pass_key)과 시각으로 만들고 서버가 같은 계산으로 확인합니다.
// 인터넷이 없어도 만들 수 있고, 캡처한 화면은 곧 못 쓰게 됩니다. 화면 쪽은 prototype/js/member_server.js 입니다.
// 형식: QR1:<식구 id>:<30초 번호(36진수)>:<확인 값 10자>
// 모두 58바이트를 넘지 않아야 로고를 얹은 QR(오류 정정 H)에 들어갑니다(prototype/js/qr.js).
const STEP_MS = 30_000;
/** 방금 찍은 QR은 앞뒤 30초까지 받습니다(휴대폰 시계 오차와 전송 시간). */
const LIVE_STEPS = 1;
/** 스캐너가 나중에 보낸 출석은 찍은 시각을 스캐너 시계로 적으므로 앞뒤 2분까지 받습니다. */
const SAVED_STEPS = 4;
const SAVED_MAX_AGE_MS = 24 * 3_600_000;

export async function live_pass_code(pass_key: string, visitor_id: string, step: string): Promise<string> {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", encoder.encode(pass_key), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const signed = new Uint8Array(await crypto.subtle.sign("HMAC", key, encoder.encode(`${visitor_id}:${step}`)));
  return Array.from(signed.slice(0, 5), (b) => b.toString(16).padStart(2, "0")).join("");
}

export function parse_live_pass(text: string): { visitor_id: string; step: string; code: string } | null {
  const match = /^QR1:([A-Za-z0-9_-]{1,64}):([0-9a-z]{1,9}):([0-9a-f]{10})$/.exec(text);
  return match ? { visitor_id: match[1] ?? "", step: match[2] ?? "", code: match[3] ?? "" } : null;
}

/** scanned_at: 스캐너가 인터넷 없이 찍어 두었거나 승인한 뒤 다시 보낼 때의 찍은 시각 */
export async function check_live_pass(
  pass: { visitor_id: string; step: string; code: string },
  pass_key: string | null,
  scanned_at: string | null,
): Promise<"ok" | "expired" | "invalid"> {
  if (!pass_key || (await live_pass_code(pass_key, pass.visitor_id, pass.step)) !== pass.code) return "invalid";
  const now = Date.now();
  const saved = scanned_at ? Date.parse(scanned_at) : NaN;
  const use_saved = now - saved < SAVED_MAX_AGE_MS && saved - now < SAVED_STEPS * STEP_MS;
  const at = use_saved ? saved : now;
  const gap = Math.abs(Math.floor(at / STEP_MS) - parseInt(pass.step, 36));
  return gap <= (use_saved ? SAVED_STEPS : LIVE_STEPS) ? "ok" : "expired";
}
