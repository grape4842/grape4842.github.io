/**
 * 엑셀 호환 UTF-8 BOM CSV 생성기.
 * - 모든 셀을 큰따옴표로 감싸고 내부 따옴표는 "" 로 이스케이프
 * - 줄바꿈은 CRLF
 * - =, +, -, @, 탭, CR 로 시작하는 문자열은 앞에 ' 를 붙여 수식 실행(CSV Injection) 방지
 */

import { get_active_fields, type field_schema, type profile_data } from "./field_schema";

export type csv_cell = string | number | boolean | null | undefined;

export const UTF8_BOM = "﻿";
const FORMULA_PREFIX = /^[=+\-@\t\r]/;

export interface csv_options {
  include_bom?: boolean;
  guard_formula?: boolean;
}

export function escape_csv_cell(value: csv_cell, guard_formula = true): string {
  if (value === null || value === undefined) return '""';
  let text = String(value);
  if (guard_formula && typeof value === "string" && text.length > 1 && FORMULA_PREFIX.test(text)) {
    text = `'${text}`;
  }
  return `"${text.replace(/"/g, '""')}"`;
}

export function build_csv(rows: readonly (readonly csv_cell[])[], options: csv_options = {}): string {
  const { include_bom = true, guard_formula = true } = options;
  const body = rows
    .map((row) => row.map((cell) => escape_csv_cell(cell, guard_formula)).join(","))
    .join("\r\n");
  return (include_bom ? UTF8_BOM : "") + body + "\r\n";
}

export interface extra_csv_column<T> {
  header: string;
  get_value: (row: T) => csv_cell;
}

/**
 * 방문자 명단 CSV: 현재 활성 항목만 order 순으로 열을 만들고,
 * 앞/뒤에 고정 열(예: 등록일, 누적 출석)을 붙일 수 있다.
 */
export function build_profile_csv<T extends { profile_data: profile_data }>(
  schemas: readonly field_schema[],
  rows: readonly T[],
  columns: { before?: extra_csv_column<T>[]; after?: extra_csv_column<T>[] } = {},
  options: csv_options = {},
): string {
  const fields = get_active_fields(schemas);
  const before = columns.before ?? [];
  const after = columns.after ?? [];

  const header = [...before.map((c) => c.header), ...fields.map((f) => f.label), ...after.map((c) => c.header)];
  const body = rows.map((row) => [
    ...before.map((c) => c.get_value(row)),
    ...fields.map((f) => row.profile_data[f.key] ?? ""),
    ...after.map((c) => c.get_value(row)),
  ]);
  return build_csv([header, ...body], options);
}

/** 파일명에 쓸 수 없는 문자를 제거하고 날짜를 붙인다: 방문자명단_2026-12-13.csv */
export function build_csv_filename(prefix: string, date = new Date()): string {
  const safe = prefix.replace(/[\\/:*?"<>|]/g, "").trim() || "export";
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  const dd = String(date.getDate()).padStart(2, "0");
  return `${safe}_${yyyy}-${mm}-${dd}.csv`;
}
