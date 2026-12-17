/** 출석 달력: 월 단위 칸 만들기와 날짜별 묶기 (현지 날짜 기준) */

export function to_local_date_key(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

/**
 * 일요일 시작 주 단위 칸. month는 0~11.
 * 그달이 아닌 칸은 null.
 */
export function build_month_weeks(year: number, month: number): (Date | null)[][] {
  const first = new Date(year, month, 1);
  const days = new Date(year, month + 1, 0).getDate();
  const cells: (Date | null)[] = Array.from({ length: first.getDay() }, () => null);
  for (let day = 1; day <= days; day += 1) cells.push(new Date(year, month, day));
  while (cells.length % 7) cells.push(null);
  const weeks: (Date | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  return weeks;
}

/** 항목을 현지 날짜 키별로 묶는다 (시각 오름차순) */
export function group_by_local_date<T>(items: readonly T[], get_iso: (item: T) => string): Map<string, T[]> {
  const map = new Map<string, T[]>();
  const sorted = [...items].sort((a, b) => get_iso(a).localeCompare(get_iso(b)));
  for (const item of sorted) {
    const key = to_local_date_key(new Date(get_iso(item)));
    const list = map.get(key);
    if (list) list.push(item);
    else map.set(key, [item]);
  }
  return map;
}

/** 이전·다음 달 이동 */
export function shift_month(year: number, month: number, delta: number): { year: number; month: number } {
  const date = new Date(year, month + delta, 1);
  return { year: date.getFullYear(), month: date.getMonth() };
}

/* ---------------- 천력 ---------------- */

/**
 * 천력: 음력(한국 음력, 단기 달력)과 같은 날짜 기준에 천일국 연호를 붙인다.
 * 음력 2013년이 천력 1년이므로, 2026년(음력 설 이후)은 천력 14년이다.
 */
export const CHEONRYEOK_BASE_YEAR = 2012;

export interface cheonryeok_date {
  /** 천력 연도 (예: 14) */
  year: number;
  month: number;
  day: number;
  /** 윤달이면 true */
  leap: boolean;
}

/** 양력 날짜 → 천력. 브라우저에 한국 음력(dangi) 달력이 없으면 null */
export function to_cheonryeok(date: Date): cheonryeok_date | null {
  try {
    const parts = new Intl.DateTimeFormat("en-u-ca-dangi", { year: "numeric", month: "numeric", day: "numeric" }).formatToParts(date);
    const get = (type: string) => parts.find((part) => part.type === type)?.value ?? "";
    const related = Number(get("relatedYear") || get("year"));
    const month_text = get("month");
    const month = Number.parseInt(month_text, 10);
    const day = Number.parseInt(get("day"), 10);
    if (!related || !month || !day) return null;
    return { year: related - CHEONRYEOK_BASE_YEAR, month, day, leap: /bis|L/i.test(month_text) };
  } catch {
    return null;
  }
}

/** "천력 14년 11월 9일" / 윤달은 "천력 13년 윤6월 1일". 계산할 수 없으면 빈 글자 */
export function format_cheonryeok(date: Date, options: { with_year?: boolean } = {}): string {
  const value = to_cheonryeok(date);
  if (!value) return "";
  const month = `${value.leap ? "윤" : ""}${value.month}월 ${value.day}일`;
  return options.with_year === false ? `천력 ${month}` : `천력 ${value.year}년 ${month}`;
}
