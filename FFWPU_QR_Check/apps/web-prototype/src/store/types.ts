import type {
  admin_role,
  attendance_event,
  attendance_log,
  consent_record,
  event_schedule,
  organization,
  place,
  visitor,
  visitor_device,
} from "@qr-attendance/shared-types";

export interface audit_entry {
  id: string;
  actor_name: string;
  action: string;
  target_label: string;
  detail: string;
  created_at: string;
}

export interface app_state {
  version: 1;
  organization: organization;
  visitors: visitor[];
  devices: visitor_device[];
  events: attendance_event[];
  logs: attendance_log[];
  consents: consent_record[];
  audit_logs: audit_entry[];
  /** 반복 행사 일정 (요일·시간·장소 → 행사) */
  schedules: event_schedule[];
  /** 장소와 장소 QR */
  places: place[];
  /** 새 휴대폰으로 패스를 옮기는 1회용 코드 (담당자가 만들어 QR로 보여 준다) */
  pass_claims: pass_claim[];
  current_admin: { id: string; display_name: string; role: admin_role };
}

/** pending: 본인 등록 후 담당자 확인 전 (출석으로 세지 않고 스캐너에서 바로 승인할 수 있다) */
export type check_in_status = "ok" | "duplicate" | "not_found" | "pending";

export interface pass_claim {
  code: string;
  visitor_id: string;
  expires_at: string;
  used_at: string | null;
}

/** 이 단말이 출석으로 인정할 대상 */
export type check_in_target =
  | { kind: "schedule"; schedule_id: string }
  | { kind: "event"; event_id: string }
  | null;

/** 방문자가 장소 QR을 찍은 결과 */
export type place_check_in_status = "ok" | "duplicate" | "unknown_place" | "closed" | "stale" | "unknown_visitor" | "pending";

export interface place_check_in_result {
  status: place_check_in_status;
  event_name: string | null;
  place_name: string | null;
  /** 함께 출석 처리된 가족 이름 (영아부 등) */
  companion_names?: string[];
}

export interface check_in_result {
  status: check_in_status;
  visitor: visitor | null;
  checked_in_at: string;
  /** duplicate일 때 처음 출석한 시각 */
  first_checked_in_at?: string;
  /** 출석 처리된 행사 이름 */
  event_name?: string | null;
  /** 함께 출석 처리된 가족 (영아부 예배의 아기 등) */
  companions?: visitor[];
}

/** 탭·화면 사이로 전달되는 실시간 이벤트 */
export interface broadcast_check_in {
  type: "check_in";
  visitor_id: string;
  status: check_in_status;
  checked_in_at: string;
  attendance_count: number;
  /** 함께 출석 처리된 가족 id */
  companion_ids?: string[];
}
