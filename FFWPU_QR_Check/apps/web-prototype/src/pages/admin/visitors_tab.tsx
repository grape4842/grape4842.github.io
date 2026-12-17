/** 명단: 검색·항목별 필터·가족 필터·정렬·페이지, 수정·삭제(휴지통), CSV, 명찰·스티커 인쇄 */

import { useMemo, useState } from "react";
import { BLESSING_FIELD_KEY, format_group } from "../../lib/church_fields";
import {
  append_josa,
  build_csv_filename,
  build_profile_csv,
  format_birth_date_full,
  format_birthday_md,
  format_phone_display,
  get_active_fields,
  mask_phone_display,
  type visitor,
} from "@qr-attendance/shared-types";
import { announce } from "../../components/announcer";
import { Icon } from "../../components/icons";
import { ModalDialog } from "../../components/modal_dialog";
import { navigate } from "../../lib/router";
import { format_date_time } from "../../lib/utils";
import { save_text_file } from "../../lib/platform";
import { get_visitor_name, is_pending, record_audit, soft_delete_visitor, use_app_state } from "../../store/store";
import { set_print_job, type print_kind } from "./print_queue";
import { VisitorEditDialog } from "./visitor_edit_dialog";

type sort_key = "name" | "attendance_count" | "last_checked_in_at" | "created_at";
type sort_direction = "asc" | "desc";

const PAGE_SIZE = 20;

export function VisitorsTab() {
  const visitors = use_app_state((s) => s.visitors);
  const field_schemas = use_app_state((s) => s.organization.field_schemas);
  const member_noun = use_app_state((s) => s.organization.terminology.member_noun);
  const active_fields = useMemo(() => get_active_fields(field_schemas), [field_schemas]);
  const filter_fields = useMemo(() => active_fields.filter((f) => f.type !== "text" || f.key === BLESSING_FIELD_KEY), [active_fields]);

  const [query, set_query] = useState("");
  const [filters, set_filters] = useState<Record<string, string>>({});
  const [sort, set_sort] = useState<{ key: sort_key; direction: sort_direction }>({ key: "name", direction: "asc" });
  const [page, set_page] = useState(1);
  const [editing_id, set_editing_id] = useState<string | null>(null);
  const [deleting, set_deleting] = useState<visitor | null>(null);
  const [include_contact, set_include_contact] = useState(false);
  const [family_filter, set_family_filter] = useState<"" | "linked" | "single">("");
  const [status_filter, set_status_filter] = useState<"" | "pending" | "deletion">("");

  const live_visitors = useMemo(() => visitors.filter((v) => !v.deleted_at), [visitors]);

  // 필터 선택지 = 설정된 버튼 목록 + 실제 입력된 값(직접 쓰기 포함)
  const filter_options = useMemo(() => {
    const map: Record<string, string[]> = {};
    for (const field of filter_fields) {
      const values = new Set(field.options ?? []);
      for (const v of live_visitors) if (v.profile_data[field.key]) values.add(v.profile_data[field.key] ?? "");
      map[field.key] = [...values].filter(Boolean).sort((a, b) => a.localeCompare(b, "ko"));
    }
    return map;
  }, [filter_fields, live_visitors]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const q_digits = q.replace(/\D/g, "");
    const result = live_visitors.filter((v) => {
      for (const [key, value] of Object.entries(filters)) if (value && v.profile_data[key] !== value) return false;
      if (family_filter === "linked" && !v.family_id) return false;
      if (family_filter === "single" && v.family_id) return false;
      if (status_filter === "pending" && !is_pending(v)) return false;
      if (status_filter === "deletion" && !v.deletion_requested_at) return false;
      if (!q) return true;
      const in_profile = active_fields.some((f) => (v.profile_data[f.key] ?? "").toLowerCase().includes(q));
      const in_phone =
        q_digits.length >= 3 &&
        [v.contact_phone, v.contact_phone_alt].some((p) => p && format_phone_display(p).replace(/\D/g, "").includes(q_digits));
      return in_profile || in_phone;
    });
    const factor = sort.direction === "asc" ? 1 : -1;
    return result.sort((a, b) => {
      if (sort.key === "name") return get_visitor_name(a).localeCompare(get_visitor_name(b), "ko") * factor;
      if (sort.key === "attendance_count") return (a.attendance_count - b.attendance_count) * factor;
      return String(a[sort.key] ?? "").localeCompare(String(b[sort.key] ?? "")) * factor;
    });
  }, [live_visitors, filters, family_filter, status_filter, query, active_fields, sort]);
  const pending_count = useMemo(() => live_visitors.filter((v) => is_pending(v)).length, [live_visitors]);
  const deletion_count = useMemo(() => live_visitors.filter((v) => v.deletion_requested_at).length, [live_visitors]);

  // 가족 묶음별 인원 (배지에 "가족 3명")
  const family_sizes = useMemo(() => {
    const map = new Map<string, number>();
    for (const v of live_visitors) if (v.family_id) map.set(v.family_id, (map.get(v.family_id) ?? 0) + 1);
    return map;
  }, [live_visitors]);

  const page_count = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const current_page = Math.min(page, page_count);
  const page_rows = filtered.slice((current_page - 1) * PAGE_SIZE, current_page * PAGE_SIZE);
  const has_filter = !!query.trim() || Object.values(filters).some(Boolean) || !!family_filter || !!status_filter;
  const go_print = (kind: print_kind) => {
    set_print_job({ kind, ids: filtered.map((v) => v.id) });
    navigate("/print");
  };

  const toggle_sort = (key: sort_key) => {
    set_sort((s) => ({ key, direction: s.key === key && s.direction === "asc" ? "desc" : "asc" }));
  };
  const aria_sort = (key: sort_key) => (sort.key === key ? (sort.direction === "asc" ? "ascending" : "descending") : undefined);

  const download_csv = async () => {
    const csv = build_profile_csv(
      field_schemas,
      filtered,
      {
        after: [
          ...(include_contact
            ? [
                { header: "연락처", get_value: (v: visitor) => format_phone_display(v.contact_phone) },
                { header: "보호자 연락처", get_value: (v: visitor) => format_phone_display(v.contact_phone_alt) },
                { header: "보호자 관계", get_value: (v: visitor) => v.contact_note ?? "" },
              ]
            : []),
          { header: "생년월일", get_value: (v: visitor) => format_birth_date_full(v.birth_date) },
          { header: "가족 관계", get_value: (v: visitor) => v.family_relation ?? "" },
          { header: "누적 출석", get_value: (v: visitor) => v.attendance_count },
          { header: "최근 출석", get_value: (v: visitor) => format_date_time(v.last_checked_in_at) },
          { header: "등록일", get_value: (v: visitor) => format_date_time(v.created_at) },
        ],
      },
    );
    const saved = await save_text_file(csv, build_csv_filename(`${member_noun}명단`));
    if (!saved) {
      announce("파일 저장이 취소되었거나 이 화면에서는 저장할 수 없습니다.");
      return;
    }
    record_audit("csv.export", `${member_noun} 명단 ${filtered.length}명`, include_contact ? "연락처 포함" : "연락처 제외");
    announce(`${filtered.length}명 명단을 CSV로 내려받았습니다.`);
  };

  return (
    <section aria-labelledby="visitors_heading" className="stack">
      <h2 id="visitors_heading" className="a11y_txt">
        {member_noun} 명단
      </h2>

      <div className="card stack">
        <div className="grid grid_3">
          <div className="field">
            <label htmlFor="visitor_search" className="field_label">
              검색 (이름·항목·연락처)
            </label>
            <input
              id="visitor_search"
              type="search"
              className="input"
              value={query}
              onChange={(e) => {
                set_query(e.target.value);
                set_page(1);
              }}
            />
          </div>
          {filter_fields.map((field) => (
            <div className="field" key={field.key}>
              <label htmlFor={`filter_${field.key}`} className="field_label">
                {field.label}
              </label>
              <select
                id={`filter_${field.key}`}
                className="select"
                value={filters[field.key] ?? ""}
                onChange={(e) => {
                  set_filters((f) => ({ ...f, [field.key]: e.target.value }));
                  set_page(1);
                }}
              >
                <option value="">전체</option>
                {(filter_options[field.key] ?? []).map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </select>
            </div>
          ))}
          <div className="field">
            <label htmlFor="filter_family" className="field_label">
              가족
            </label>
            <select
              id="filter_family"
              className="select"
              value={family_filter}
              onChange={(e) => {
                set_family_filter(e.target.value as typeof family_filter);
                set_page(1);
              }}
            >
              <option value="">전체</option>
              <option value="linked">가족으로 묶인 분</option>
              <option value="single">묶이지 않은 분</option>
            </select>
          </div>
          <div className="field">
            <label htmlFor="filter_status" className="field_label">
              확인할 일
            </label>
            <select
              id="filter_status"
              className="select"
              value={status_filter}
              onChange={(e) => {
                set_status_filter(e.target.value as typeof status_filter);
                set_page(1);
              }}
            >
              <option value="">전체</option>
              <option value="pending">승인 대기 ({pending_count}명)</option>
              <option value="deletion">삭제 요청 ({deletion_count}명)</option>
            </select>
          </div>
        </div>
        <div className="row row_between">
          <p style={{ margin: 0, fontWeight: 700 }} aria-live="polite">
            {has_filter ? `검색 결과 ${filtered.length}명 / 전체 ${live_visitors.length}명` : `전체 ${live_visitors.length}명`}
          </p>
          {has_filter ? (
            <button
              type="button"
              className="btn btn_small"
              onClick={() => {
                set_query("");
                set_filters({});
                set_family_filter("");
                set_status_filter("");
                set_page(1);
              }}
            >
              검색·필터 초기화
            </button>
          ) : null}
        </div>
      </div>

      <div className="card stack">
        <div className="row row_between">
          <label className="check" style={{ padding: 0 }}>
            <input type="checkbox" checked={include_contact} onChange={(e) => set_include_contact(e.target.checked)} />
            <span>CSV에 연락처 포함 (다운로드 기록이 남습니다)</span>
          </label>
          <div className="btn_group">
            <button type="button" className="btn" onClick={() => void download_csv()}>
              <Icon name="download" />
              <span>보이는 {filtered.length}명 CSV 다운로드</span>
            </button>
            <button type="button" className="btn" onClick={() => go_print("tags")}>
              <Icon name="print" />
              <span>보이는 {filtered.length}명 QR 명찰 인쇄</span>
            </button>
            <button type="button" className="btn" onClick={() => go_print("stickers")}>
              <Icon name="badge" />
              <span>보이는 {filtered.length}명 QR 스티커 인쇄</span>
            </button>
          </div>
        </div>

        <div className="table_scroll" role="region" aria-label={`${member_noun} 명단 표 (가로로 스크롤할 수 있습니다)`} tabIndex={0}>
          <table>
            <caption className="a11y_txt">
              {member_noun} 명단, {current_page}/{page_count}쪽. 열 제목 버튼으로 정렬할 수 있습니다.
            </caption>
            <thead>
              <tr>
                {active_fields.map((field) =>
                  field.key === "f_name" ? (
                    <th key={field.key} scope="col" aria-sort={aria_sort("name")}>
                      <button type="button" className="th_sort" onClick={() => toggle_sort("name")}>
                        {field.label}
                        <SortMark active={sort.key === "name"} direction={sort.direction} />
                      </button>
                    </th>
                  ) : (
                    <th key={field.key} scope="col">
                      {field.label}
                    </th>
                  ),
                )}
                <th scope="col">생일</th>
                <th scope="col">가족</th>
                <th scope="col">연락처</th>
                <th scope="col" aria-sort={aria_sort("attendance_count")}>
                  <button type="button" className="th_sort" onClick={() => toggle_sort("attendance_count")}>
                    누적 출석
                    <SortMark active={sort.key === "attendance_count"} direction={sort.direction} />
                  </button>
                </th>
                <th scope="col" aria-sort={aria_sort("last_checked_in_at")}>
                  <button type="button" className="th_sort" onClick={() => toggle_sort("last_checked_in_at")}>
                    최근 출석
                    <SortMark active={sort.key === "last_checked_in_at"} direction={sort.direction} />
                  </button>
                </th>
                <th scope="col">관리</th>
              </tr>
            </thead>
            <tbody>
              {page_rows.length === 0 ? (
                <tr>
                  <td colSpan={active_fields.length + 6}>조건에 맞는 {append_josa(member_noun, "이/가")} 없습니다.</td>
                </tr>
              ) : (
                page_rows.map((v) => {
                  const name = get_visitor_name(v);
                  return (
                    <tr key={v.id}>
                      {active_fields.map((field) =>
                        field.key === "f_name" ? (
                          <th key={field.key} scope="row" style={{ background: "transparent" }}>
                            {name}
                            {is_pending(v) ? <span className="badge badge_wait">승인 대기</span> : null}
                            {v.deletion_requested_at ? <span className="badge badge_danger">삭제 요청</span> : null}
                          </th>
                        ) : (
                          <td key={field.key}>{(field.key === "f_group" ? format_group(v.profile_data) : v.profile_data[field.key]) || "-"}</td>
                        ),
                      )}
                      <td style={{ whiteSpace: "nowrap" }}>{format_birthday_md(v.birth_date) || "-"}</td>
                      <td>
                        {v.family_id ? (
                          <span className="badge">
                            {v.family_relation ?? "가족"} · {family_sizes.get(v.family_id) ?? 1}명
                          </span>
                        ) : (
                          "-"
                        )}
                      </td>
                      <td style={{ whiteSpace: "nowrap" }}>{mask_phone_display(v.contact_phone) || "-"}</td>
                      <td>{v.attendance_count}회</td>
                      <td style={{ whiteSpace: "nowrap" }}>{format_date_time(v.last_checked_in_at)}</td>
                      <td>
                        <div className="row" style={{ flexWrap: "nowrap" }}>
                          <button type="button" className="btn btn_small" onClick={() => set_editing_id(v.id)}>
                            <Icon name="edit" />
                            <span>수정</span>
                            <span className="a11y_txt">: {name}</span>
                          </button>
                          <button type="button" className="btn btn_small btn_danger" onClick={() => set_deleting(v)}>
                            <Icon name="delete" />
                            <span>삭제</span>
                            <span className="a11y_txt">: {name}</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <nav aria-label="명단 쪽 이동" className="row" style={{ justifyContent: "center" }}>
          <button type="button" className="btn btn_small" disabled={current_page <= 1} onClick={() => set_page(current_page - 1)}>
            이전 쪽
          </button>
          <p style={{ margin: 0, fontWeight: 700 }} aria-live="polite">
            {current_page} / {page_count}쪽
          </p>
          <button type="button" className="btn btn_small" disabled={current_page >= page_count} onClick={() => set_page(current_page + 1)}>
            다음 쪽
          </button>
        </nav>
      </div>

      <VisitorEditDialog visitor_id={editing_id} on_close={() => set_editing_id(null)} />

      <ModalDialog
        open={!!deleting}
        title="휴지통으로 옮길까요?"
        on_close={() => set_deleting(null)}
        actions={
          <button
            type="button"
            className="btn btn_danger"
            onClick={() => {
              if (!deleting) return;
              soft_delete_visitor(deleting.id);
              announce(`${get_visitor_name(deleting)}님을 휴지통으로 옮겼습니다. 30일 안에 되살릴 수 있습니다.`);
              set_deleting(null);
            }}
          >
            휴지통으로 옮기기
          </button>
        }
      >
        <p>
          <strong>{get_visitor_name(deleting)}</strong>님의 정보를 휴지통으로 옮깁니다.
        </p>
        <p>30일 동안은 휴지통에서 되살릴 수 있고, 그 뒤에는 출석 기록과 함께 영구 삭제됩니다.</p>
      </ModalDialog>
    </section>
  );
}

function SortMark({ active, direction }: { active: boolean; direction: sort_direction }) {
  return <Icon name={active ? (direction === "asc" ? "sort_up" : "sort_down") : "sort"} size={1.25} />;
}
