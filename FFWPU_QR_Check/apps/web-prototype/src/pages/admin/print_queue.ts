/** 인쇄 대상 (같은 탭 안에서 관리자 화면 → 인쇄 화면으로 전달) */

export type print_kind = "tags" | "stickers" | "places";

export interface print_job {
  kind: print_kind;
  /** null이면 전체 */
  ids: string[] | null;
}

let job: print_job = { kind: "tags", ids: null };

export function set_print_job(next: print_job): void {
  job = next;
}

export function get_print_job(): print_job {
  return job;
}
