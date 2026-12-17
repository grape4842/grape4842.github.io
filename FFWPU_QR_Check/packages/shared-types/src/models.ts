/**
 * DB 엔터티 타입 (backend/db/schema.sql 과 동일한 이름 사용).
 * 날짜는 API 경계에서 ISO 8601 문자열로 주고받는다.
 */

import type { field_schema, profile_data, terminology } from "./field_schema";
import type { locale_code, welcome_template } from "./locale";
import type { seasonal_theme, stamp_design } from "./theme";

export type uuid = string;
export type iso_datetime = string;

export interface organization {
  id: uuid;
  name: string;
  logo_url: string | null;
  theme_hex: string;
  accessible_bg_hex: string;
  accessible_fg_hex: string;
  app_icon_preset: string;
  welcome_template: welcome_template;
  field_schemas: field_schema[];
  terminology: terminology;
  /** 한 기기에 보관할 수 있는 패스 수 (가족 공용 폰 대응, 1이면 1인 1기기) */
  max_passes_per_device: number;
  /** 같은 사람 재스캔을 '이미 출석'으로 처리하는 시간(분) */
  duplicate_scan_minutes: number;
  /** 계절·행사 테마 (기간에 맞는 테마가 theme_hex를 대신한다) */
  seasonal_themes: seasonal_theme[];
  /** 출석 달력 도장 (첫 번째가 기본) */
  stamp_designs: stamp_design[];
  created_at: iso_datetime;
  updated_at: iso_datetime;
}

export const ADMIN_ROLES = ["owner", "manager", "scanner"] as const;
export type admin_role = (typeof ADMIN_ROLES)[number];

export interface admin_user {
  id: uuid;
  org_id: uuid;
  email: string;
  display_name: string;
  role: admin_role;
  created_at: iso_datetime;
}

export interface visitor {
  id: uuid;
  org_id: uuid;
  qr_token: string;
  profile_data: profile_data;
  preferred_locale: locale_code;
  attendance_count: number;
  last_checked_in_at: iso_datetime | null;
  /** E.164 형식. 관리자 화면 전용 (QR·스캔 화면·출석 스냅샷에 넣지 않음) */
  contact_phone: string | null;
  /** 보호자·가족 연락처 */
  contact_phone_alt: string | null;
  /** 보조 연락처 관계 메모 (예: "딸") */
  contact_note: string | null;
  /** "YYYY-MM-DD". 명단에는 월·일만 표시 */
  birth_date: string | null;
  /** 같은 가족끼리 같은 값. 출석은 사람마다 따로 한다 */
  family_id: uuid | null;
  /** 가족 안에서의 관계 (가족 대표 기준, 예: "대상 (아내)", "믿음의 자녀") */
  family_relation: string | null;
  /** 출석 달력에 찍을 도장 (본인이 관리자가 올린 도장 중에 고른다). 없으면 기본 도장 */
  stamp_id?: string | null;
  created_at: iso_datetime;
  updated_at: iso_datetime;
  /** Soft Delete. 30일 경과 시 파기 배치가 영구 삭제 */
  deleted_at: iso_datetime | null;
  /**
   * 본인 등록은 담당자(14세 미만은 보호자 또는 담당자)가 확인하기 전까지 pending.
   * 값이 없으면 approved로 본다 (현장 등록·기존 명단).
   */
  approval_status?: visitor_approval_status;
  /** pending인 까닭: self(본인 등록) · minor(14세 미만, 보호자·담당자 승인 필요) */
  approval_reason?: visitor_approval_reason | null;
  /** 승인한 사람: "admin:<id>" 또는 "guardian:<visitor id>" */
  approved_by?: string | null;
  approved_at?: iso_datetime | null;
  /** 본인이 패스에서 "내 정보 삭제"를 요청한 시각. 담당자가 처리한다 */
  deletion_requested_at?: iso_datetime | null;
}

export type visitor_approval_status = "approved" | "pending";
export type visitor_approval_reason = "self" | "minor";

/** 만 나이 (생일이 지나야 한 살 더함). 생년월일이 없으면 null */
export function get_age(birth_date: string | null | undefined, now: Date = new Date()): number | null {
  const match = birth_date ? /^(\d{4})-(\d{2})-(\d{2})$/.exec(birth_date) : null;
  if (!match) return null;
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  let age = now.getFullYear() - year;
  if (now.getMonth() + 1 < month || (now.getMonth() + 1 === month && now.getDate() < day)) age -= 1;
  return age;
}

/** 개인정보보호법: 만 14세 미만은 법정대리인(보호자) 동의가 필요하다 */
export const GUARDIAN_CONSENT_AGE = 14;

export interface visitor_device {
  id: uuid;
  visitor_id: uuid;
  device_id: string;
  platform: "android" | "ios" | "web";
  /** 앱이 보고한 모델 식별자 (예: "SM-S938N", "iPhone16,2") */
  device_model: string | null;
  /** 사람이 읽는 기기 이름 (예: "Galaxy S25 Ultra") */
  device_name: string | null;
  os_version: string | null;
  app_version: string | null;
  last_seen_at: iso_datetime | null;
  push_token: string | null;
  bound_at: iso_datetime;
  revoked_at: iso_datetime | null;
}

export interface attendance_event {
  id: uuid;
  org_id: uuid;
  name: string;
  starts_at: iso_datetime;
  ends_at: iso_datetime | null;
  /** 열린 장소 (장소 QR·단말별 행사 판정에 사용) */
  place_id?: uuid | null;
  /** 반복 일정에서 만들어진 회차면 그 일정 id */
  schedule_id?: uuid | null;
  /** 이 행사 출석에 찍을 도장 (관리자가 고른다). 없으면 일정·본인 도장 */
  stamp_id?: string | null;
}

export interface attendance_log {
  id: uuid;
  org_id: uuid;
  visitor_id: uuid;
  event_id: uuid | null;
  scanned_by: uuid;
  checked_in_at: iso_datetime;
  /** 관리자가 방문자 QR을 찍었는지, 방문자가 장소 QR을 찍었는지 */
  method?: "scanner" | "place_qr";
  snapshot_data: profile_data;
}

export const CONSENT_TYPES = ["personal_info", "sensitive_info", "guardian"] as const;
export type consent_type = (typeof CONSENT_TYPES)[number];

export interface consent_record {
  id: uuid;
  visitor_id: uuid;
  consent_type: consent_type;
  policy_version: string;
  agreed_at: iso_datetime;
  collected_by: uuid | null;
  withdrawn_at: iso_datetime | null;
}

/** 휴지통 보관 기간 */
export const TRASH_RETENTION_DAYS = 30;

export function get_purge_date(deleted_at: iso_datetime, retention_days = TRASH_RETENTION_DAYS): Date {
  const date = new Date(deleted_at);
  date.setUTCDate(date.getUTCDate() + retention_days);
  return date;
}

/** 휴지통 남은 일수 (0 이하이면 파기 대상) */
export function get_days_until_purge(deleted_at: iso_datetime, now = new Date()): number {
  const ms = get_purge_date(deleted_at).getTime() - now.getTime();
  return Math.ceil(ms / 86_400_000);
}

/** 스캔 → 방문자 앱/스캐너 앱으로 보내는 실시간 이벤트 */
export interface check_in_event {
  type: "check_in";
  visitor_id: uuid;
  event_id: uuid | null;
  checked_in_at: iso_datetime;
  attendance_count: number;
  /** 중복 스캔이면 true → "이미 출석하셨어요" 안내 */
  is_duplicate: boolean;
}
