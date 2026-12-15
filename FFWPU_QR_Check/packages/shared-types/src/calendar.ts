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
