// 직함과 관리자 역할의 관계: 헌수생은 스캐너까지만 들어올 수 있습니다.
import { ApiError, SCANNER_ONLY_POSITION } from "./types";

/** 이분에게 줄 수 있는 역할인지 봅니다. */
export function assert_role_allowed(role: string, profile_data_json: string): void {
  const { f_position } = JSON.parse(profile_data_json) as Record<string, string>;
  if (f_position === SCANNER_ONLY_POSITION && role !== "scanner") {
    throw new ApiError(400, "SCANNER_ONLY", "헌수생은 스캐너까지만 지정할 수 있습니다.");
  }
}

/** 소유자나 매니저인 분의 직함을 헌수생으로 바꾸면 권한이 어긋나므로, 역할을 먼저 낮추게 합니다. */
export async function assert_position_fits_account(db: D1Database, position: string | undefined, visitor_ids: [string, ...string[]]): Promise<void> {
  if (position !== SCANNER_ONLY_POSITION) return;
  const marks = visitor_ids.map(() => "?").join(", ");
  const account = await db
    .prepare(`SELECT id FROM admin_users WHERE visitor_id IN (${marks}) AND disabled_at IS NULL AND role <> 'scanner'`)
    .bind(...visitor_ids)
    .first();
  if (account) throw new ApiError(409, "SCANNER_ONLY", "이분은 지금 소유자나 매니저입니다. 관리자 계정 화면에서 역할을 스캐너로 먼저 바꿔 주세요.");
}
