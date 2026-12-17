/**
 * 프로토타입 샘플 데이터 (가정연합 천승대교회, 125명). 같은 시드로 항상 같은 데이터가 만들어진다.
 */

import {
  DEPARTMENT_FIELD_KEY,
  DEFAULT_THEME_HEX,
  DEFAULT_WELCOME_TEMPLATE,
  build_occurrence_key,
  derive_theme_tokens,
  fit_stamp_color,
  get_default_locale_flags,
  get_schedule_window,
  type attendance_event,
  type attendance_log,
  type consent_record,
  type event_schedule,
  type field_schema,
  type organization,
  type place,
  type seasonal_theme,
  type visitor,
  type visitor_device,
} from "@qr-attendance/shared-types";
import { default_part_settings } from "../lib/illustrations";
import type { app_state } from "./types";

/** 결정적 난수 (mulberry32) */
function create_random(seed: number) {
  let t = seed;
  return () => {
    t = (t + 0x6d2b79f5) | 0;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

const SURNAMES = ["김", "이", "박", "최", "정", "강", "조", "윤", "장", "임", "한", "오", "서", "신", "권", "황", "안", "송", "류", "홍"];
const GIVEN_NAMES = [
  "민수", "영희", "철수", "순자", "영숙", "정희", "명숙", "경자", "상철", "광수", "옥순", "말순", "영자", "춘자", "종수",
  "성호", "미경", "은주", "지현", "현우", "서연", "준호", "수빈", "동훈", "혜진", "재석", "보람", "하늘", "영철", "복순",
];
import {
  ADULT_ZONES,
  ZONE_FIELD_KEY,
  can_pick_zone,
  BLESSING_FIELD_KEY,
  get_blessing_for_year,
  is_blessing_possible,
  BLESSING_MIN_AGE,
  YEARLY_BLESSING_FROM,
  BLESSING_GUEST,
  BLESSING_NONE,
  BLESSING_PEACE,
  DEPARTMENTS,
  GENDER_FEMALE,
  GENDER_FIELD_KEY,
  GENDER_MALE,
  GENDER_OPTIONS,
  GROUP_OPTIONS,
  RELATION_OBJECT,
  get_default_blessing_list,
} from "../lib/church_fields";

/** 부서별 예시 나이 범위 (샘플 생년월일용. 실제 기준은 교회가 정한다) */
const DEPARTMENT_AGES: Record<(typeof DEPARTMENTS)[number], [number, number]> = {
  청년대학부: [20, 29],
  성화: [14, 19],
  효동: [8, 13],
  유치부: [5, 7],
  유아부: [3, 4],
  영아부: [0, 2],
};

export const CHURCH_FIELD_SCHEMAS: field_schema[] = [
  { key: "f_name", label: "성함", type: "text", required: true, order: 1, active: true },
  { key: GENDER_FIELD_KEY, label: "성별", type: "select", options: [...GENDER_OPTIONS], required: true, order: 2, active: true },
  {
    key: DEPARTMENT_FIELD_KEY,
    label: "소속 (구역·부서)",
    type: "select",
    options: [...GROUP_OPTIONS],
    required: true,
    order: 3,
    active: true,
  },
  // 식구 여부: 축복가정 / 식구(미축복) / 평화대사 / 아직 식구 아님 중에 고르고, 축복가정이면 축복을 목록에서 고른다.
  // options는 축복 목록 (관리자가 항목 설정에서 더할 수 있다)
  { key: BLESSING_FIELD_KEY, label: "식구 여부", type: "text", options: get_default_blessing_list(), required: false, order: 4, active: true },
];
const DEVICE_MODELS = ["SM-S938N", "SM-S928N", "SM-S921N", "iPhone", null];

function pick<T>(random: () => number, list: readonly T[]): T {
  return list[Math.floor(random() * list.length)] as T;
}

function make_token(random: () => number): string {
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
  let token = "";
  for (let i = 0; i < 43; i += 1) token += chars[Math.floor(random() * chars.length)];
  return token;
}

function make_uuid(random: () => number): string {
  const hex = () => Math.floor(random() * 16).toString(16);
  const part = (n: number) => Array.from({ length: n }, hex).join("");
  return `${part(8)}-${part(4)}-4${part(3)}-a${part(3)}-${part(12)}`;
}

export const SAMPLE_ADMIN_ID = "00000000-0000-4000-a000-000000000001";

export function create_sample_state(now = new Date()): app_state {
  const random = create_random(20261213);
  const org_id = "00000000-0000-4000-a000-0000000000aa";
  const theme = derive_theme_tokens(DEFAULT_THEME_HEX);
  const iso_now = now.toISOString();

  const with_parts = (visible: string[]) => {
    const parts = default_part_settings("hills");
    for (const key of ["blossom", "leaves", "snow", "snow_full", "stars"]) {
      const part = parts[key];
      if (part) part.visible = visible.includes(key);
    }
    return parts;
  };
  const seasonal_themes: seasonal_theme[] = [
    { id: "theme_default", name: "기본", theme_hex: DEFAULT_THEME_HEX, illustration_id: "hills", parts: with_parts([]), text_plate: false, starts_md: null, ends_md: null, is_default: true },
    { id: "theme_spring", name: "봄", theme_hex: "#ad1457", illustration_id: "hills", parts: with_parts(["blossom"]), text_plate: false, starts_md: "03-01", ends_md: "05-31", is_default: false },
    { id: "theme_autumn", name: "가을", theme_hex: "#8d3200", illustration_id: "hills", parts: with_parts(["leaves"]), text_plate: false, starts_md: "09-01", ends_md: "11-30", is_default: false },
    { id: "theme_winter", name: "겨울", theme_hex: "#1a3d7c", illustration_id: "hills", parts: with_parts(["snow", "stars"]), text_plate: false, starts_md: "12-01", ends_md: "02-28", is_default: false },
  ];

  const organization_data: organization = {
    id: org_id,
    name: "가정연합 천승대교회",
    logo_url: null,
    theme_hex: theme.theme_bg,
    accessible_bg_hex: theme.theme_bg,
    accessible_fg_hex: theme.on_theme,
    app_icon_preset: "rounded",
    welcome_template: { ...DEFAULT_WELCOME_TEMPLATE },
    field_schemas: CHURCH_FIELD_SCHEMAS.map((f) => ({ ...f, options: f.options ? [...f.options] : [] })),
    terminology: { member_noun: "식구", org_noun: "교회" },
    max_passes_per_device: 4,
    duplicate_scan_minutes: 30,
    seasonal_themes,
    stamp_designs: [
      // 기본 도장: 가정연합 로고 (FFWPU/img/ffwp-logo.svg를 public/stamps로 복사)
      { id: "stamp_logo", name: "가정연합 로고", shape: "seal", color_hex: fit_stamp_color(DEFAULT_THEME_HEX), image_url: `${import.meta.env.BASE_URL}stamps/ffwp_logo.svg` },
      { id: "stamp_seal", name: "동그라미 도장", shape: "seal", color_hex: fit_stamp_color("#c62828") },
      { id: "stamp_sun", name: "주일예배", shape: "sun", color_hex: fit_stamp_color(DEFAULT_THEME_HEX) },
      { id: "stamp_star", name: "훈독회", shape: "star", color_hex: fit_stamp_color("#e6a100") },
      { id: "stamp_dove", name: "청년대학부", shape: "dove", color_hex: fit_stamp_color("#1565c0") },
      { id: "stamp_heart", name: "영아부", shape: "heart", color_hex: fit_stamp_color("#d81b60") },
    ],
    locale_flags: get_default_locale_flags(),
    created_at: iso_now,
    updated_at: iso_now,
  };

  // 장소와 반복 일정 (같은 시간 다른 장소 예: 주일예배 / 청년대학부 예배 / 영아부 예배)
  const places: place[] = [
    { id: "place_main", org_id, name: "본당", place_token: make_token(random), rotating_qr: false },
    { id: "place_edu", org_id, name: "교육관", place_token: make_token(random), rotating_qr: true },
    { id: "place_welfare", org_id, name: "복지관", place_token: make_token(random), rotating_qr: false },
    { id: "place_infant", org_id, name: "영아부실", place_token: make_token(random), rotating_qr: false },
  ];
  const base_schedule = { org_id, open_before_minutes: 30, close_after_minutes: 30, active: true };
  const schedules: event_schedule[] = [
    { ...base_schedule, id: "sch_sun2", name: "주일예배", place_id: "place_main", weekdays: [0], start_time: "11:00", end_time: "12:30", stamp_id: null },
    { ...base_schedule, id: "sch_youth", name: "청년대학부 예배", place_id: "place_edu", weekdays: [0], start_time: "11:00", end_time: "12:30", stamp_id: "stamp_dove" },
    // 부모가 출석하면 같은 가족의 영아부 아기도 함께 출석
    { ...base_schedule, id: "sch_infant", name: "영아부 예배", place_id: "place_infant", weekdays: [0], start_time: "11:00", end_time: "12:00", stamp_id: "stamp_heart", companion_group: "영아부" },
    { ...base_schedule, id: "sch_wed", name: "수요 예배", place_id: "place_main", weekdays: [3], start_time: "19:30", end_time: "21:00", stamp_id: null },
    { ...base_schedule, id: "sch_dawn", name: "새벽 훈독회", place_id: "place_main", weekdays: [1, 2, 3, 4, 5, 6], start_time: "05:30", end_time: "06:30", stamp_id: "stamp_star" },
    { ...base_schedule, id: "sch_demo", name: "상시 출석 (데모)", place_id: "place_welfare", weekdays: [0, 1, 2, 3, 4, 5, 6], start_time: "00:00", end_time: "23:59", open_before_minutes: 0, close_after_minutes: 0, stamp_id: null },
  ];

  // 지난 8주의 일정 회차 (오늘 이전만)
  const events: attendance_event[] = [];
  const start_day = new Date(now);
  start_day.setHours(0, 0, 0, 0);
  for (let back = 56; back >= 1; back -= 1) {
    const day = new Date(start_day);
    day.setDate(day.getDate() - back);
    for (const schedule of schedules) {
      if (schedule.id === "sch_demo" || schedule.id === "sch_dawn" || !schedule.weekdays.includes(day.getDay())) continue;
      const window = get_schedule_window(schedule, day);
      events.push({
        id: build_occurrence_key(schedule.id, day),
        org_id,
        name: schedule.name,
        starts_at: window.starts_at.toISOString(),
        ends_at: window.ends_at.toISOString(),
        place_id: schedule.place_id,
        schedule_id: schedule.id,
      });
    }
  }
  const one_off = new Date(start_day);
  one_off.setDate(one_off.getDate() - 10);
  one_off.setHours(14, 0, 0, 0);
  events.push({ id: make_uuid(random), org_id, name: "구역 연합 모임", starts_at: one_off.toISOString(), ends_at: null, place_id: "place_welfare", schedule_id: null });

  const visitors: visitor[] = [];
  const devices: visitor_device[] = [];
  const consents: consent_record[] = [];
  const logs: attendance_log[] = [];

  for (let i = 0; i < 125; i += 1) {
    const id = make_uuid(random);
    const created = new Date(now.getTime() - Math.floor(random() * 400) * 86_400_000);
    const has_phone = random() < 0.75;
    const has_alt = random() < 0.3;
    // 가족 묶음: 100명까지 4명씩 한 집 (가장·배우자·자녀 둘). 짝수 집의 첫째 자녀는 영아부 아기
    const family_index = i < 100 ? Math.floor(i / 4) : -1;
    const member = i % 4;
    const family_id = family_index >= 0 && family_index % 3 !== 2 ? `family_${family_index}` : null;
    const is_parent = member <= 1;
    let group: string;
    if (!family_id || is_parent) {
      group = i % 9 === 4 ? "청년대학부" : i % 11 === 5 ? "성화" : (ADULT_ZONES[family_index >= 0 ? family_index % 3 : i % 3] as string);
    } else if (member === 2 && family_index % 2 === 0) {
      group = "영아부";
    } else {
      group = DEPARTMENTS[(family_index + member) % 5] as string;
    }
    // 성별: 가장은 남성, 배우자는 여성, 자녀와 그 밖의 분은 번갈아
    const gender = family_id ? (member === 0 ? GENDER_MALE : member === 1 ? GENDER_FEMALE : i % 2 ? GENDER_MALE : GENDER_FEMALE) : random() < 0.55 ? GENDER_FEMALE : GENDER_MALE;
    const family_relation = family_id ? (["가장 (본인)", RELATION_OBJECT][member] ?? (gender === GENDER_MALE ? "아들" : "딸")) : null;
    // 축복: 부부는 같은 축복, 청년·학생은 미축복, 가족 없는 일부 어른은 아직 식구 아님(새로 오신 분). 어린 자녀는 비워 둔다
    const blessing_years = [1992, 1995, 1998, 2000, 2006, 2010, 2015, 2019, 2022, 2025];
    const blessing =
      family_id && is_parent
        ? get_blessing_for_year(blessing_years[family_index % blessing_years.length] as number)
        : group === "청년대학부" || group === "성화"
          ? BLESSING_NONE
          : !family_id && i % 5 === 1
            ? BLESSING_GUEST
            : !family_id && i % 7 === 3
              ? BLESSING_PEACE
            : !family_id
              ? BLESSING_NONE
              : "";
    const profile: Record<string, string> = {
      // 같은 가족의 가장·자녀는 성을 같게 (배우자는 따로)
      f_name: `${family_id && member !== 1 ? SURNAMES[family_index % SURNAMES.length] : pick(random, SURNAMES)}${pick(random, GIVEN_NAMES)}`,
      [GENDER_FIELD_KEY]: gender,
      [DEPARTMENT_FIELD_KEY]: group,
      ...(blessing ? { [BLESSING_FIELD_KEY]: blessing } : {}),
    };
    // 청년대학부·성화는 셋 중 둘 정도만 사는 구역을 덧붙여 골랐다고 둔다
    if (can_pick_zone(group) && i % 3 !== 0) profile[ZONE_FIELD_KEY] = ADULT_ZONES[i % ADULT_ZONES.length] ?? "1구역";
    // 피그마 예시 인물: 정황전 · 3구역 · 2025 천주축복 · 010-1234-5678 (내 정보 찾기 시험용)
    if (i === 0) {
      profile.f_name = "정황전";
      profile[DEPARTMENT_FIELD_KEY] = "3구역";
      profile[BLESSING_FIELD_KEY] = "2025 천주축복";
    }

    const age_range = (DEPARTMENT_AGES as Record<string, [number, number]>)[group] ?? [30, 80];
    const age = age_range[0] + Math.floor(random() * (age_range[1] - age_range[0] + 1));
    const birth_date =
      i % 17 === 0
        ? null
        : `${now.getFullYear() - age - 1}-${String(1 + Math.floor(random() * 12)).padStart(2, "0")}-${String(1 + Math.floor(random() * 28)).padStart(2, "0")}`;

    // 본인 등록 후 승인을 기다리는 분(110: 어른, 111: 만 14세 미만), 삭제를 요청한 분(115)
    if (i === 111) {
      profile.f_name = "김하은";
      profile[DEPARTMENT_FIELD_KEY] = "효동";
      delete profile[BLESSING_FIELD_KEY];
    }
    // 정황전(피그마 예시)은 생년월일로도 찾을 수 있게 1960-03-05
    const sample_birth = i === 0 ? "1960-03-05" : i === 111 ? `${now.getFullYear() - 12}-04-10` : birth_date;
    const approval =
      i === 110
        ? { approval_status: "pending" as const, approval_reason: "self" as const }
        : i === 111
          ? { approval_status: "pending" as const, approval_reason: "minor" as const }
          : {};
    // 축복은 19살 해 이후에만: 태어난 해와 맞지 않으면 19살 해 이후의 축복으로 바꾼다
    const blessing_value = profile[BLESSING_FIELD_KEY] ?? "";
    const birth_year = sample_birth ? Number(sample_birth.slice(0, 4)) : null;
    if (blessing_value && !is_blessing_possible(blessing_value, birth_year) && birth_year) {
      const first = birth_year + BLESSING_MIN_AGE;
      profile[BLESSING_FIELD_KEY] = first <= now.getFullYear() ? get_blessing_for_year(Math.max(first, YEARLY_BLESSING_FROM)) : BLESSING_NONE;
    }
    let deleted_at: string | null = null;
    if (i === 120) deleted_at = new Date(now.getTime() - 3 * 86_400_000).toISOString();
    if (i === 121) deleted_at = new Date(now.getTime() - 27 * 86_400_000).toISOString();

    visitors.push({
      id,
      org_id,
      qr_token: make_token(random),
      profile_data: profile,
      preferred_locale: i % 23 === 5 ? "en" : i % 29 === 3 ? "ja" : "ko",
      attendance_count: 0,
      last_checked_in_at: null,
      contact_phone: i === 0 ? "+821012345678" : has_phone ? `+8210${String(10000000 + Math.floor(random() * 89999999))}` : null,
      contact_phone_alt: has_alt ? `+8210${String(10000000 + Math.floor(random() * 89999999))}` : null,
      contact_note: has_alt ? pick(random, ["딸", "아들", "배우자", "며느리"]) : null,
      birth_date: sample_birth,
      family_id,
      family_relation,
      created_at: created.toISOString(),
      updated_at: created.toISOString(),
      deleted_at,
      ...approval,
      ...(i === 115 ? { deletion_requested_at: new Date(now.getTime() - 86_400_000).toISOString() } : {}),
    });

    consents.push(
      { id: make_uuid(random), visitor_id: id, consent_type: "personal_info", policy_version: "2026-12-01", agreed_at: created.toISOString(), collected_by: SAMPLE_ADMIN_ID, withdrawn_at: null },
      { id: make_uuid(random), visitor_id: id, consent_type: "sensitive_info", policy_version: "2026-12-01", agreed_at: created.toISOString(), collected_by: SAMPLE_ADMIN_ID, withdrawn_at: null },
    );

    const model = pick(random, DEVICE_MODELS);
    if (model && random() < 0.7) {
      devices.push({
        id: make_uuid(random),
        visitor_id: id,
        device_id: make_uuid(random),
        platform: model === "iPhone" ? "ios" : "android",
        device_model: model === "iPhone" ? "iPhone16,2" : model,
        device_name: model === "iPhone" ? "iPhone 15 Pro Max" : model === "SM-S938N" ? "Galaxy S25 Ultra" : model === "SM-S928N" ? "Galaxy S24 Ultra" : "Galaxy S24",
        os_version: model === "iPhone" ? "iOS 26.1" : "Android 16",
        app_version: "1.0.0",
        last_seen_at: new Date(now.getTime() - Math.floor(random() * 20) * 86_400_000).toISOString(),
        push_token: null,
        bound_at: created.toISOString(),
        revoked_at: null,
      });
    }

    // 지난 행사 출석 기록. 청년대학부는 청년대학부 예배, 영아부 아기가 있는 집 배우자는 영아부 예배(아기는 아래에서 함께),
    // 나머지 어른은 주일예배. 영아부 아기 본인 기록은 부모와 함께 만든다.
    const is_youth = group === "청년대학부";
    const infant_parent = !!family_id && member === 1 && family_index % 2 === 0;
    // 영아부 아기는 부모와 함께, 승인 대기 중인 분은 아직 출석 기록이 없다
    if (group === "영아부" || i === 110 || i === 111) continue;
    for (const event of events) {
      if (event.schedule_id === "sch_sun2" && (is_youth || infant_parent)) continue;
      if (event.schedule_id === "sch_youth" && !is_youth) continue;
      if (event.schedule_id === "sch_infant" && !infant_parent) continue;
      const chance = event.schedule_id === "sch_wed" ? 0.3 : event.schedule_id ? 0.62 : 0.4;
      if (random() < chance && new Date(event.starts_at) > created) {
        const checked = new Date(new Date(event.starts_at).getTime() - Math.floor(random() * 30) * 60_000);
        logs.push({
          id: make_uuid(random),
          org_id,
          visitor_id: id,
          event_id: event.id,
          scanned_by: SAMPLE_ADMIN_ID,
          checked_in_at: checked.toISOString(),
          snapshot_data: { event_name: event.name, [DEPARTMENT_FIELD_KEY]: group },
          method: random() < 0.25 ? "place_qr" : "scanner",
        });
      }
    }
  }

  // 영아부 예배: 부모가 출석한 회차에 같은 가족 영아부 아기도 함께 출석
  for (const log of [...logs]) {
    if (!log.event_id?.startsWith("sch_infant@")) continue;
    const parent = visitors.find((v) => v.id === log.visitor_id);
    if (!parent?.family_id) continue;
    for (const baby of visitors.filter((v) => v.family_id === parent.family_id && v.profile_data[DEPARTMENT_FIELD_KEY] === "영아부" && !v.deleted_at)) {
      logs.push({
        ...log,
        id: make_uuid(random),
        visitor_id: baby.id,
        snapshot_data: { event_name: log.snapshot_data.event_name ?? "", [DEPARTMENT_FIELD_KEY]: "영아부", with_family: "가족 동반" },
      });
    }
  }

  // 누적 출석·최근 출석 계산
  for (const log of logs) {
    const target = visitors.find((v) => v.id === log.visitor_id);
    if (!target) continue;
    target.attendance_count += 1;
    if (!target.last_checked_in_at || log.checked_in_at > target.last_checked_in_at) target.last_checked_in_at = log.checked_in_at;
  }

  return {
    version: 1,
    organization: organization_data,
    visitors,
    devices,
    events,
    logs,
    consents,
    audit_logs: [],
    pass_claims: [],
    schedules,
    places,
    current_admin: { id: SAMPLE_ADMIN_ID, display_name: "관리자(데모)", role: "owner" },
  };
}
