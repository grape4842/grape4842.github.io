/**
 * 동적 프로필 항목(field_schemas) 타입과 순수 함수.
 * organizations.field_schemas(JSONB)와 1:1로 대응한다.
 *
 * 규칙
 * - key는 불변 식별자. label을 바꿔도 visitors.profile_data는 그대로 유지된다.
 * - 화면·CSV는 active === true 인 항목만 order 오름차순으로 사용한다.
 */

import type { locale_code } from "./locale";

export const FIELD_INPUT_TYPES = ["text", "select", "hybrid"] as const;
export type field_input_type = (typeof FIELD_INPUT_TYPES)[number];

/** 입력 방식의 관리자용 표시 이름 */
export const FIELD_INPUT_TYPE_LABELS: Record<field_input_type, string> = {
  text: "직접 입력",
  select: "버튼 선택",
  hybrid: "버튼 선택 + 직접 쓰기",
};

export interface field_schema {
  key: string;
  label: string;
  /** 언어별 항목명. 없으면 label(한국어)을 그대로 쓴다. */
  label_i18n?: Partial<Record<locale_code, string>>;
  type: field_input_type;
  /** select / hybrid 에서만 사용 */
  options?: string[];
  required: boolean;
  order: number;
  active: boolean;
}

/** visitors.profile_data: field_schema.key → 값 */
export type profile_data = Record<string, string>;

export const FIELD_KEY_PATTERN = /^f_[a-z0-9_]+$/;

/** 활성 항목을 order → key 순으로 정렬해 반환 (원본 배열은 바꾸지 않음) */
export function get_active_fields(schemas: readonly field_schema[]): field_schema[] {
  return schemas
    .filter((field) => field.active)
    .slice()
    .sort((a, b) => a.order - b.order || a.key.localeCompare(b.key));
}

/** 표시 언어에 맞는 항목명 */
export function get_field_label(field: field_schema, locale: locale_code): string {
  return field.label_i18n?.[locale]?.trim() || field.label;
}

/** 배열 위치 기준으로 order를 1부터 다시 매긴다 (드래그 정렬 후 사용) */
export function reorder_fields(schemas: readonly field_schema[]): field_schema[] {
  return schemas.map((field, index) => ({ ...field, order: index + 1 }));
}

/** 기존 key와 겹치지 않는 새 key 생성 */
export function create_field_key(existing_keys: readonly string[], seed = Date.now()): string {
  const used = new Set(existing_keys);
  let candidate = `f_custom_${seed.toString(36)}`;
  let suffix = 1;
  while (used.has(candidate)) {
    candidate = `f_custom_${seed.toString(36)}_${suffix}`;
    suffix += 1;
  }
  return candidate;
}

/** 직접 쓰기 값 정규화: 앞뒤 공백 제거 + 연속 공백 1칸 */
export function normalize_input_value(value: string): string {
  return value.normalize("NFC").replace(/\s+/g, " ").trim();
}

export interface schema_error {
  key: string;
  message: string;
}

/** 저장 전 스키마 검증. 문제 없으면 빈 배열. */
export function validate_field_schemas(schemas: readonly field_schema[]): schema_error[] {
  const errors: schema_error[] = [];
  const seen_keys = new Set<string>();

  for (const field of schemas) {
    if (!FIELD_KEY_PATTERN.test(field.key)) {
      errors.push({ key: field.key, message: "항목 키 형식이 올바르지 않습니다." });
    }
    if (seen_keys.has(field.key)) {
      errors.push({ key: field.key, message: "항목 키가 중복되었습니다." });
    }
    seen_keys.add(field.key);

    if (!field.label.trim()) {
      errors.push({ key: field.key, message: "항목 이름을 입력해 주세요." });
    }
    if (field.type !== "text") {
      const options = (field.options ?? []).map(normalize_input_value).filter(Boolean);
      if (options.length === 0) {
        errors.push({ key: field.key, message: "선택 버튼을 1개 이상 추가해 주세요." });
      }
      if (new Set(options).size !== options.length) {
        errors.push({ key: field.key, message: "선택 버튼 이름이 중복되었습니다." });
      }
    }
  }
  return errors;
}

/**
 * 입력 방식 변경·옵션 삭제 시, 기존 데이터 중 현재 옵션에 없는 값을 찾는다.
 * (데이터는 지우지 않고 관리자에게 병합 여부를 묻기 위한 용도)
 */
export function find_unmatched_values(
  field: field_schema,
  profiles: readonly profile_data[],
): string[] {
  if (field.type !== "select") return [];
  const allowed = new Set((field.options ?? []).map(normalize_input_value));
  const unmatched = new Set<string>();
  for (const profile of profiles) {
    const value = profile[field.key];
    if (value && !allowed.has(normalize_input_value(value))) unmatched.add(value);
  }
  return [...unmatched];
}

/** 프로필 값 검증 (등록 마법사·관리자 수정 공용) */
export function validate_profile(
  schemas: readonly field_schema[],
  profile: profile_data,
): schema_error[] {
  const errors: schema_error[] = [];
  for (const field of get_active_fields(schemas)) {
    const value = normalize_input_value(profile[field.key] ?? "");
    if (field.required && !value) {
      errors.push({ key: field.key, message: `${field.label} 항목은 필수입니다.` });
      continue;
    }
    if (value && field.type === "select" && !(field.options ?? []).includes(value)) {
      errors.push({ key: field.key, message: `${field.label}: 목록에 있는 값을 선택해 주세요.` });
    }
  }
  return errors;
}

/** 교회 등 기관별 호칭 사전 (UI·환영 문구 공용) */
export interface terminology {
  member_noun: string;
  org_noun: string;
}

export const DEFAULT_TERMINOLOGY: terminology = {
  member_noun: "방문자",
  org_noun: "기관",
};

/** CLAUDE.md 예시와 같은 기본 스키마 */
export const DEFAULT_FIELD_SCHEMAS: field_schema[] = [
  { key: "f_name", label: "성함", type: "text", required: true, order: 1, active: true },
  { key: "f_event", label: "참석 행사명", type: "hybrid", options: ["주일모임", "건강교실"], required: true, order: 2, active: true },
  { key: "f_org", label: "소속", type: "text", required: false, order: 3, active: true },
  { key: "f_district", label: "지구", type: "hybrid", options: ["1지구", "2지구", "3지구"], required: true, order: 4, active: true },
  { key: "f_zone", label: "구역", type: "hybrid", options: ["1구역", "2구역"], required: true, order: 5, active: true },
  { key: "f_facility", label: "시설명", type: "select", options: ["본관", "복지관", "교육관"], required: true, order: 6, active: true },
];
