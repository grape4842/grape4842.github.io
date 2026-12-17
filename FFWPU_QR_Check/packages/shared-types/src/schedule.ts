/**
 * 반복 행사 일정과 장소 QR.
 * - 일정: "매주 일요일 11:00~12:30 = 주일예배 / 3층 대성전"
 * - 출석 인정 시간: 시작 open_before_minutes 전부터 끝난 뒤 close_after_minutes까지
 * - 장소 QR 값: "place:<token>" 또는 1분마다 바뀌는 "place:<token>:<분 코드>"
 * 시간 계산은 기기의 현지 시각 기준이다.
 */

import type { attendance_event, uuid } from "./models";

export interface event_schedule {
  id: uuid;
  org_id: uuid;
  name: string;
  place_id: uuid | null;
  /** 0 = 일요일 … 6 = 토요일 */
  weekdays: number[];
  /** "HH:MM" */
  start_time: string;
  end_time: string;
  open_before_minutes: number;
  close_after_minutes: number;
  /** 이 행사에 찍을 도장 (없으면 기본 도장) */
  stamp_id: string | null;
  active: boolean;
  /**
   * 이 행사에 출석하면 같은 가족 중 이 소속(부서)인 사람도 함께 출석 처리 (예: "영아부").
   * 부모가 영아부 예배에 출석하면 아기도 출석. 없으면 null.
   */
  companion_group?: string | null;
}

export interface place {
  id: uuid;
  org_id: uuid;
  name: string;
  /** 장소 QR에 담는 난수 토큰 (장소 이름은 담지 않는다) */
  place_token: string;
  /** true면 화면에 띄우는 QR만 인정 (1분마다 바뀜) */
  rotating_qr: boolean;
}

export const WEEKDAY_LABELS = ["일", "월", "화", "수", "목", "금", "토"] as const;

/** 일회성 행사의 기본 출석 인정 시간 */
export const ONE_OFF_OPEN_BEFORE_MINUTES = 30;
export const ONE_OFF_DEFAULT_LENGTH_MINUTES = 180;

const TIME_PATTERN = /^([01]\d|2[0-3]):([0-5]\d)$/;

export function is_valid_time(value: string): boolean {
  return TIME_PATTERN.test(value);
}

/** "11:30" → 690 */
export function parse_time(value: string): number {
  const match = TIME_PATTERN.exec(value);
  if (!match) throw new Error(`올바르지 않은 시각: ${value}`);
  return Number(match[1]) * 60 + Number(match[2]);
}

function at_minutes(date: Date, minutes: number): Date {
  const result = new Date(date);
  result.setHours(0, 0, 0, 0);
  result.setMinutes(minutes);
  return result;
}

export interface schedule_window {
  opens_at: Date;
  starts_at: Date;
  ends_at: Date;
  closes_at: Date;
}

/** 그날(date의 현지 날짜) 이 일정의 시간 범위 */
export function get_schedule_window(schedule: event_schedule, date: Date): schedule_window {
  const start = parse_time(schedule.start_time);
  const end = Math.max(start, parse_time(schedule.end_time));
  const starts_at = at_minutes(date, start);
  const ends_at = at_minutes(date, end);
  return {
    opens_at: new Date(starts_at.getTime() - schedule.open_before_minutes * 60_000),
    starts_at,
    ends_at,
    closes_at: new Date(ends_at.getTime() + schedule.close_after_minutes * 60_000),
  };
}

export function is_schedule_open(schedule: event_schedule, now: Date): boolean {
  if (!schedule.active || !schedule.weekdays.includes(now.getDay())) return false;
  const window = get_schedule_window(schedule, now);
  return now >= window.opens_at && now <= window.closes_at;
}

/** 지금 출석을 받는 일정 (place_id를 주면 그 장소만), 시작 시각 순 */
export function find_open_schedules(schedules: readonly event_schedule[], now: Date, place_id?: uuid | null): event_schedule[] {
  return schedules
    .filter((s) => is_schedule_open(s, now) && (place_id === undefined || place_id === null || s.place_id === place_id))
    .sort((a, b) => parse_time(a.start_time) - parse_time(b.start_time));
}

/** 일회성 행사가 지금 출석을 받는지 */
export function is_event_open(event: attendance_event, now: Date): boolean {
  const starts = new Date(event.starts_at).getTime();
  const ends = event.ends_at ? new Date(event.ends_at).getTime() : starts + ONE_OFF_DEFAULT_LENGTH_MINUTES * 60_000;
  const margin = ONE_OFF_OPEN_BEFORE_MINUTES * 60_000;
  return now.getTime() >= starts - margin && now.getTime() <= ends + margin;
}

/** 일정의 그날 회차를 가리키는 키: "<schedule_id>@2026-12-13" */
export function build_occurrence_key(schedule_id: uuid, date: Date): string {
  const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
  return `${schedule_id}@${key}`;
}

export function describe_schedule(schedule: event_schedule): string {
  const days = [...schedule.weekdays].sort().map((d) => WEEKDAY_LABELS[d] ?? "").join("·");
  return `매주 ${days}요일 ${schedule.start_time}~${schedule.end_time}`;
}

/* ---------------- 장소 QR ---------------- */

export const PLACE_QR_PREFIX = "place:";

/** 1분 단위 코드 */
export function get_minute_code(now: Date): number {
  return Math.floor(now.getTime() / 60_000);
}

export function build_place_qr_value(place_token: string, minute_code?: number): string {
  return minute_code === undefined ? `${PLACE_QR_PREFIX}${place_token}` : `${PLACE_QR_PREFIX}${place_token}:${minute_code}`;
}

export interface parsed_place_qr {
  place_token: string;
  minute_code: number | null;
}

/** 장소 QR이 아니면 null (방문자 QR 토큰은 "place:"로 시작하지 않는다) */
export function parse_place_qr_value(value: string): parsed_place_qr | null {
  const text = value.trim();
  if (!text.startsWith(PLACE_QR_PREFIX)) return null;
  const [place_token, code] = text.slice(PLACE_QR_PREFIX.length).split(":");
  if (!place_token) return null;
  if (code === undefined) return { place_token, minute_code: null };
  return /^\d+$/.test(code) ? { place_token, minute_code: Number(code) } : null;
}

/** 화면용 장소 QR은 지금 분 또는 바로 전 분 코드만 인정 (화면을 찍은 사진은 곧 무효) */
export function is_place_code_fresh(minute_code: number | null, now: Date): boolean {
  if (minute_code === null) return false;
  const current = get_minute_code(now);
  return minute_code === current || minute_code === current - 1;
}
