// 화면용 장소 QR: 입구 태블릿이 1분마다 새 QR을 띄우고, 그때의 QR만 출석으로 받습니다.
// 분 번호만 붙이면 누구나 만들 수 있으므로 장소의 비밀값(screen_key)으로 서명합니다.
// 비밀값은 화면 주소(place_screen.html#비밀값)에만 있고 QR에는 넣지 않습니다.
import { live_pass_code } from "./live_pass";

const STEP_MS = 60_000;
/** 찍고 로그인 화면을 지나는 시간까지 봐서 지난 두 번의 QR도 받습니다. */
const PAST_STEPS = 2;

const step_at = (at: number): number => Math.floor(at / STEP_MS);

/** 지금 띄울 확인 값과 다음에 바꿀 때까지 남은 시간 */
export async function place_screen_code(screen_key: string, place_id: string, now = Date.now()): Promise<{ code: string; expires_in_ms: number }> {
  return { code: await live_pass_code(screen_key, place_id, String(step_at(now))), expires_in_ms: STEP_MS - (now % STEP_MS) };
}

export async function is_place_code_fresh(screen_key: string | null, place_id: string, code: string | null, now = Date.now()): Promise<boolean> {
  if (!screen_key || !code) return false;
  const codes = await Promise.all(
    Array.from({ length: PAST_STEPS + 1 }, (_, past) => live_pass_code(screen_key, place_id, String(step_at(now) - past))),
  );
  return codes.includes(code);
}
