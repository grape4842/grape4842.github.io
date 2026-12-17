/**
 * 천승대교회 등록 항목 값. 예시 데이터·등록 화면·관리자 화면이 함께 쓴다.
 */

/**
 * 소속: 어른은 구역, 그 밖에는 부서. 나이 많은 순으로 둔다.
 * 성화 = 중고등학생, 효동 = 초등학생, 유치부 > 유아부 > 영아부 순으로 어리다.
 */
export const ADULT_ZONES = ["1구역", "2구역", "3구역"] as const;
export const DEPARTMENTS = ["청년대학부", "성화", "효동", "유치부", "유아부", "영아부"] as const;
/** 만 14세 미만으로 체크한 경우에만 고를 수 있는 어린이 부서 */
export const CHILD_DEPARTMENTS: readonly string[] = ["효동", "유치부", "유아부", "영아부"];
/** 본인이 잘 모를 때 고르는 값 (담당자가 나중에 고친다) */
export const GROUP_UNKNOWN = "잘 모름 (확인 필요)";
export const GROUP_OPTIONS: string[] = [...ADULT_ZONES, ...DEPARTMENTS, GROUP_UNKNOWN];

/** 소속 선택지를 나이에 맞게 거른다: 어린이 부서는 만 14세 미만일 때만, 14세 미만이면 어른 구역·청년대학부는 뺀다 */
export function filter_group_options(options: readonly string[], is_child: boolean): string[] {
  return options.filter((option) => {
    if (CHILD_DEPARTMENTS.includes(option)) return is_child;
    if (is_child) return !(ADULT_ZONES as readonly string[]).includes(option) && option !== "청년대학부";
    return true;
  });
}

/** 성별 */
export const GENDER_FIELD_KEY = "f_gender";
export const GENDER_MALE = "남성";
export const GENDER_FEMALE = "여성";
export const GENDER_OPTIONS = [GENDER_MALE, GENDER_FEMALE];

/**
 * 식구 여부: 축복가정이면 축복 이름(예: "2025 천주축복"), 아니면 아래 값 중 하나.
 * 저장 항목 키는 예전과 같은 f_blessing을 쓴다.
 */
export const BLESSING_FIELD_KEY = "f_blessing";
export const BLESSING_NONE = "미축복";
export const BLESSING_PEACE = "평화대사";
export const BLESSING_GUEST = "아직 식구 아님";
/** 축복가정인데 축복 이름을 모를 때 */
export const BLESSING_UNNAMED = "축복가정";
/** 축복 목록이 아닌 식구 여부 값 */
export const MEMBER_STATUS_VALUES: readonly string[] = [BLESSING_NONE, BLESSING_PEACE, BLESSING_GUEST, BLESSING_UNNAMED];

export type blessing_choice = "blessed" | "none" | "peace" | "guest" | "";

export function get_blessing_choice(value: string | undefined): blessing_choice {
  const v = (value ?? "").trim();
  if (!v) return "";
  if (v === BLESSING_NONE) return "none";
  if (v === BLESSING_PEACE) return "peace";
  if (v === BLESSING_GUEST) return "guest";
  return "blessed";
}

/**
 * 축복식 목록 (임시). 교회에서 확정한 연표가 오면 이 목록만 바꾸면 된다.
 * 1961~1998년은 가정연합 대사전·문선명 평전에 나오는 축복식 이름과 연도.
 * 360만쌍(1997)·3600만쌍(1998)은 자료마다 연도가 조금씩 달라 교회 확인이 필요하다.
 * 1999년 이후는 해마다 "YYYY 천주축복"으로 둔다 (실제 행사 이름으로 바꿀 것).
 */
export const BLESSING_HISTORY: { label: string; year: number }[] = [
  { label: "36가정", year: 1961 },
  { label: "72가정", year: 1962 },
  { label: "124가정", year: 1963 },
  { label: "430가정", year: 1968 },
  { label: "777가정", year: 1970 },
  { label: "1800가정", year: 1975 },
  { label: "6000가정", year: 1982 },
  { label: "6500가정", year: 1988 },
  { label: "3만쌍", year: 1992 },
  { label: "36만쌍", year: 1995 },
  { label: "360만쌍", year: 1997 },
  { label: "3600만쌍", year: 1998 },
];
export const YEARLY_BLESSING_FROM = 1999;

export const format_history_blessing = (item: { label: string; year: number }) => `${item.label} (${item.year})`;
export const format_yearly_blessing = (year: number) => `${year} 천주축복`;

/** 축복 목록은 19살이 되는 해부터 25년 동안만 보인다 (연도로만 비교: 축복 연도 - 태어난 해 >= 19) */
export const BLESSING_MIN_AGE = 19;
export const BLESSING_SPAN_YEARS = 25;

/** 이 사람이 받을 수 있는 가장 이른 축복 연도. 태어난 해를 모르면 null (제한 없음) */
export const get_first_blessing_year = (birth_year: number | null | undefined) => (birth_year ? birth_year + BLESSING_MIN_AGE : null);

/** 목록에 보이는 마지막 축복 연도 (19살 해부터 25년째). 태어난 해를 모르면 null (제한 없음) */
export const get_last_blessing_year = (birth_year: number | null | undefined) => {
  const first = get_first_blessing_year(birth_year);
  return first === null ? null : first + BLESSING_SPAN_YEARS - 1;
};

/** 축복 이름에서 연도를 읽는다 ("36가정 (1961)" → 1961, "2025 천주축복" → 2025). 없으면 null */
export function get_blessing_year(value: string): number | null {
  // "3600만쌍 (1998)"의 3600처럼 연도가 아닌 네 자리 숫자는 건너뛴다 (1900~2099만 연도로 본다)
  const match = /(?:^|\D)((?:19|20)\d{2})(?!\d)/.exec(value);
  return match ? Number(match[1]) : null;
}

/** 태어난 해로 보아 받을 수 있는 축복인지. 연도를 알 수 없는 값(잘 모름 등)은 막지 않는다 */
export function is_blessing_possible(value: string, birth_year: number | null | undefined): boolean {
  const first = get_first_blessing_year(birth_year);
  const year = get_blessing_year(value);
  return !first || !year || year >= first;
}

/**
 * 기본 축복 목록 (관리자가 항목 설정에서 더하거나 뺄 수 있다).
 * 오래된 축복부터: 역대 축복 → 1999년부터 올해까지 천주축복
 */
export function get_default_blessing_list(now = new Date()): string[] {
  const list = BLESSING_HISTORY.map(format_history_blessing);
  for (let year = YEARLY_BLESSING_FROM; year <= now.getFullYear(); year += 1) list.push(format_yearly_blessing(year));
  return list;
}

/** 축복 목록을 연도순(오래된 것부터)으로. 연도가 없는 항목은 뒤로, 같은 연도는 원래 순서대로 */
export function sort_blessing_list(list: readonly string[]): string[] {
  return list
    .map((value, index) => ({ value, index, year: get_blessing_year(value) ?? Infinity }))
    .sort((a, b) => a.year - b.year || a.index - b.index)
    .map((item) => item.value);
}

/**
 * 고를 수 있는 축복 이름 (오래된 것부터). 태어난 해를 주면 19살 해부터 25년 동안 것만.
 * list는 관리자가 정한 축복 목록 (없으면 기본 목록). 연도를 알 수 없는 항목은 항상 보인다.
 */
export function get_blessing_options(list: readonly string[] | null | undefined, now = new Date(), birth_year: number | null = null): string[] {
  const source = list && list.length ? list : get_default_blessing_list(now);
  const first = get_first_blessing_year(birth_year) ?? 0;
  const last = Math.min(get_last_blessing_year(birth_year) ?? Infinity, now.getFullYear());
  return sort_blessing_list(source.filter((value) => !MEMBER_STATUS_VALUES.includes(value))).filter((value) => {
    const year = get_blessing_year(value);
    return year === null || (year >= first && year <= last);
  });
}

/** 예전 이름 호환: 축복 목록을 한 묶음으로 돌려준다 */
export function get_blessing_groups(now = new Date(), birth_year: number | null = null, list: readonly string[] | null = null): { label: string; options: string[] }[] {
  const options = get_blessing_options(list, now, birth_year);
  return options.length ? [{ label: "축복", options }] : [];
}

/** 그 해의 축복 이름 (예시 데이터용) */
export function get_blessing_for_year(year: number): string {
  const history = BLESSING_HISTORY.find((item) => item.year === year);
  return history ? format_history_blessing(history) : format_yearly_blessing(year);
}

/** 연령층 부서(청년대학부·성화)는 구역과 따로 정하지만, 사는 구역을 덧붙여 고를 수 있다 (선택) */
export const ZONE_FIELD_KEY = "f_zone";
export const AGE_GROUPS_WITH_ZONE: readonly string[] = ["청년대학부", "성화"];
export const can_pick_zone = (group: string | undefined) => AGE_GROUPS_WITH_ZONE.includes((group ?? "").trim());

/** 소속을 한 줄로: "청년대학부 · 2구역", 구역을 안 골랐으면 "청년대학부" */
export function format_group(profile: Record<string, string | undefined>, group_key = "f_group"): string {
  const group = (profile[group_key] ?? "").trim();
  const zone = (profile[ZONE_FIELD_KEY] ?? "").trim();
  if (!group) return "";
  return can_pick_zone(group) && zone ? `${group} · ${zone}` : group;
}

/* ---------------- 가족 관계 ---------------- */

/** 배우자를 고르면 그 사람의 성별로 저장값을 정한다: 아내는 "대상", 남편은 "주체" */
export const RELATION_SPOUSE = "배우자";
export const RELATION_OBJECT = "대상 (아내)";
export const RELATION_SUBJECT = "주체 (남편)";

/** 가족 관계 선택지 (국가 목록처럼 묶음으로 고른다). 가족 대표(가장)를 기준으로 본 관계 */
export const FAMILY_RELATION_GROUPS: { label: string; options: string[] }[] = [
  { label: "본인·부부", options: ["가장 (본인)", RELATION_SUBJECT, RELATION_OBJECT] },
  { label: "자녀", options: ["아들", "딸", "자녀", "며느리", "사위", "손자", "손녀"] },
  { label: "부모·조부모", options: ["아버지", "어머니", "시아버지", "시어머니", "장인", "장모", "할아버지", "할머니"] },
  { label: "형제·친척", options: ["형제", "자매", "남매", "조카", "삼촌", "이모", "고모", "기타 친척"] },
  { label: "신앙 관계", options: ["믿음의 부모", "믿음의 자녀"] },
  { label: "그 밖", options: ["보호자", "함께 사는 분"] },
];
export const FAMILY_RELATION_OPTIONS: string[] = FAMILY_RELATION_GROUPS.flatMap((group) => group.options);

/**
 * 고른 관계를 저장값으로. "배우자"는 그 사람의 성별로 정한다.
 * 남성이면 "주체 (남편)", 여성이면 "대상 (아내)". 성별을 모르면 가장의 성별 반대로, 그것도 모르면 "배우자" 그대로.
 */
export function resolve_family_relation(relation: string, member_gender?: string, head_gender?: string): string {
  if (relation !== RELATION_SPOUSE) return relation;
  const gender = member_gender || (head_gender === GENDER_MALE ? GENDER_FEMALE : head_gender === GENDER_FEMALE ? GENDER_MALE : "");
  if (gender === GENDER_MALE) return RELATION_SUBJECT;
  if (gender === GENDER_FEMALE) return RELATION_OBJECT;
  return RELATION_SPOUSE;
}
