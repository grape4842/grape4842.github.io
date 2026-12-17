/**
 * 천승대교회 등록 항목 값. 예시 데이터·등록 화면·관리자 화면이 함께 쓴다.
 */

/** 소속: 어른은 구역, 그 밖에는 부서 */
export const ADULT_ZONES = ["1구역", "2구역", "3구역"] as const;
export const DEPARTMENTS = ["청년대학부", "성화", "효동", "유아부", "유치부", "영아부"] as const;
/** 본인이 잘 모를 때 고르는 값 (담당자가 나중에 고친다) */
export const GROUP_UNKNOWN = "잘 모름 (확인 필요)";
export const GROUP_OPTIONS: string[] = [...ADULT_ZONES, ...DEPARTMENTS, GROUP_UNKNOWN];

/** 축복: 축복가정이면 축복 이름(예: "2025 천주축복"), 아니면 아래 두 값 중 하나 */
export const BLESSING_FIELD_KEY = "f_blessing";
export const BLESSING_NONE = "미축복";
export const BLESSING_GUEST = "아직 식구 아님";
/** 축복가정인데 축복 이름을 모를 때 */
export const BLESSING_UNNAMED = "축복가정";

export type blessing_choice = "blessed" | "none" | "guest" | "";

export function get_blessing_choice(value: string | undefined): blessing_choice {
  const v = (value ?? "").trim();
  if (!v) return "";
  if (v === BLESSING_NONE) return "none";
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
  const match = /(\d{4})/.exec(value);
  return match ? Number(match[1]) : null;
}

/** 태어난 해로 보아 받을 수 있는 축복인지. 연도를 알 수 없는 값(잘 모름 등)은 막지 않는다 */
export function is_blessing_possible(value: string, birth_year: number | null | undefined): boolean {
  const first = get_first_blessing_year(birth_year);
  const year = get_blessing_year(value);
  return !first || !year || year >= first;
}

/** 고를 수 있는 축복 이름: 최근 천주축복(새 해부터)과 역대 축복. 태어난 해를 주면 19살 해부터 25년 동안 것만 */
export function get_blessing_groups(now = new Date(), birth_year: number | null = null): { label: string; options: string[] }[] {
  const first = get_first_blessing_year(birth_year) ?? 0;
  const last = Math.min(get_last_blessing_year(birth_year) ?? Infinity, now.getFullYear());
  const yearly: string[] = [];
  for (let year = last; year >= Math.max(YEARLY_BLESSING_FROM, first); year -= 1) yearly.push(format_yearly_blessing(year));
  const history = BLESSING_HISTORY.filter((item) => item.year >= first && item.year <= last).map(format_history_blessing).reverse();
  return [
    { label: `천주축복 (${YEARLY_BLESSING_FROM}년 이후)`, options: yearly },
    { label: "역대 축복 (1961~1998년)", options: history },
  ].filter((group) => group.options.length > 0);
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
