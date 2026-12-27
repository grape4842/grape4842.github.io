/**
 * 가족 동반 출석: 출석은 사람마다 따로 기록하지만,
 * 영아부 예배처럼 아이가 스스로 QR을 보여 줄 수 없는 행사는 부모가 출석할 때 함께 처리한다.
 */

import type { profile_data } from "./field_schema";
import type { uuid } from "./models";

/** 구역·부서를 담는 항목 키 */
export const DEPARTMENT_FIELD_KEY = "f_group";

export interface family_member_like {
  id: uuid;
  family_id: uuid | null;
  deleted_at: string | null;
  profile_data: profile_data;
}

/**
 * visitor_id와 같은 가족이면서 소속이 group인 사람들 (본인·삭제된 사람 제외).
 * 가족이 없거나 group이 비었으면 빈 배열.
 */
export function find_family_companions<T extends family_member_like>(
  visitors: readonly T[],
  visitor_id: uuid,
  group: string | null | undefined,
  field_key: string = DEPARTMENT_FIELD_KEY,
): T[] {
  const target_group = group?.trim();
  if (!target_group) return [];
  const self = visitors.find((v) => v.id === visitor_id);
  if (!self?.family_id) return [];
  return visitors.filter(
    (v) => v.id !== self.id && !v.deleted_at && v.family_id === self.family_id && (v.profile_data[field_key] ?? "").trim() === target_group,
  );
}
