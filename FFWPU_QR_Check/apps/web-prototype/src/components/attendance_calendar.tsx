/**
 * 출석 달력: 출석한 날에 도장, 하루 여러 건이면 숫자 배지.
 * 날짜를 누르면 그날 참석한 행사 전체 목록을 대화상자로 보여 준다.
 * - 표 구조(caption·요일 머리칸), 출석한 날만 버튼 → 키보드로 출석한 날만 오간다
 * - 도장 그림만으로 알리지 않고 "12월 14일, 출석 2건"처럼 글자로 읽힌다
 * - 글자 크기가 커서 1열로 바뀌면 목록 보기가 기본
 */

import { useMemo, useState } from "react";
import {
  build_month_weeks,
  format_cheonryeok,
  group_by_local_date,
  shift_month,
  to_local_date_key,
  type attendance_event,
  type attendance_log,
  type event_schedule,
  type locale_code,
  type place,
  type stamp_design,
  pick_stamp,
} from "@qr-attendance/shared-types";
import { translate, type message_key } from "../lib/i18n";
import { ModalDialog } from "./modal_dialog";
import { StampMark } from "./stamp_mark";
import { Icon } from "./icons";

interface attendance_calendar_props {
  locale: locale_code;
  logs: attendance_log[];
  events: attendance_event[];
  schedules: event_schedule[];
  places: place[];
  stamps: stamp_design[];
  /** 본인이 고른 도장 (행사·일정에 도장이 정해져 있지 않을 때 찍는다) */
  visitor_stamp_id?: string | null;
  /** 제목 수준 (패스 화면은 h2, 관리자 대화상자 안은 h3) */
  heading_tag?: "h2" | "h3";
}

interface day_entry {
  log: attendance_log;
  event: attendance_event | null;
  stamp: stamp_design | null;
  place_name: string | null;
}

export function AttendanceCalendar({ locale, logs, events, schedules, places, stamps, visitor_stamp_id = null, heading_tag = "h2" }: attendance_calendar_props) {
  const t = (key: message_key, vars?: Record<string, string | number>) => translate(locale, key, vars);
  const today = new Date();
  const [cursor, set_cursor] = useState({ year: today.getFullYear(), month: today.getMonth() });
  const [view, set_view] = useState<"grid" | "list">(() =>
    document.documentElement.classList.contains("reflow") ? "list" : "grid",
  );
  const [open_key, set_open_key] = useState<string | null>(null);
  const Heading = heading_tag;

  const event_map = useMemo(() => new Map(events.map((e) => [e.id, e])), [events]);

  const by_date = useMemo(() => {
    const entries: day_entry[] = logs.map((log) => {
      const event = log.event_id ? event_map.get(log.event_id) ?? null : null;
      const schedule = event?.schedule_id ? schedules.find((s) => s.id === event.schedule_id) : undefined;
      const stamp = pick_stamp(stamps, { event_stamp_id: event?.stamp_id, schedule_stamp_id: schedule?.stamp_id, visitor_stamp_id });
      const place_name = places.find((p) => p.id === event?.place_id)?.name ?? null;
      return { log, event, stamp, place_name };
    });
    return group_by_local_date(entries, (entry) => entry.log.checked_in_at);
  }, [logs, event_map, schedules, stamps, places, visitor_stamp_id]);

  const intl_locale = locale === "zh-TW" ? "zh-TW" : locale === "zh-CN" ? "zh-CN" : locale;
  const month_title = new Date(cursor.year, cursor.month, 1).toLocaleDateString(intl_locale, { year: "numeric", month: "long" });
  const weekday_names = Array.from({ length: 7 }, (_, i) => new Date(2026, 1, 1 + i)); // 2026-02-01은 일요일
  // 한국어 화면은 양력 옆에 천력(음력 기준)을 함께 적는다. 다른 언어는 양력만.
  const show_cheonryeok = locale === "ko";
  const format_day = (date: Date) => {
    const solar = date.toLocaleDateString(intl_locale, { month: "long", day: "numeric", weekday: "short" });
    return show_cheonryeok ? `${solar} (${format_cheonryeok(date, { with_year: false })})` : solar;
  };
  const weeks = build_month_weeks(cursor.year, cursor.month);
  const month_keys = weeks.flat().filter((d): d is Date => !!d).map(to_local_date_key);
  const month_count = month_keys.reduce((sum, key) => sum + (by_date.get(key)?.length ?? 0), 0);
  const attended_days = month_keys.filter((key) => by_date.has(key));

  const open_entries = open_key ? by_date.get(open_key) ?? [] : [];
  const open_date = open_key ? new Date(`${open_key}T00:00:00`) : null;

  const day_button = (date: Date, entries: day_entry[]) => {
    const first = entries[0];
    return (
      <button
        type="button"
        className="cal_day cal_day_attended"
        aria-label={t("calendar_day_label", { date: format_day(date), count: entries.length })}
        onClick={() => set_open_key(to_local_date_key(date))}
      >
        <span aria-hidden="true" className="cal_day_number">
          {date.getDate()}
        </span>
        <StampMark design={first?.stamp} size={1.75} />
        {entries.length > 1 ? (
          <span aria-hidden="true" className="cal_count">
            {entries.length}
          </span>
        ) : null}
      </button>
    );
  };

  return (
    <section className="stack" aria-labelledby="calendar_heading" lang={locale}>
      <div className="row row_between">
        <Heading id="calendar_heading" style={{ margin: 0 }}>
          {t("calendar_open")} · {month_title}
        </Heading>
        <button type="button" className="btn btn_small" onClick={() => set_view(view === "grid" ? "list" : "grid")}>
          {view === "grid" ? t("calendar_view_list") : t("calendar_view_grid")}
        </button>
      </div>
      <p style={{ margin: 0, fontWeight: 700 }} aria-live="polite">
        {t("calendar_summary", { month: month_title, count: month_count })}
      </p>
      {show_cheonryeok ? <p className="muted" style={{ margin: 0 }}>오늘은 {format_cheonryeok(today)}</p> : null}
      <div className="btn_group">
        <button type="button" className="btn btn_small" onClick={() => set_cursor(shift_month(cursor.year, cursor.month, -1))}>
          <Icon name="prev" /> {t("calendar_prev")}
        </button>
        <button type="button" className="btn btn_small" onClick={() => set_cursor({ year: today.getFullYear(), month: today.getMonth() })}>
          {t("calendar_this_month")}
        </button>
        <button type="button" className="btn btn_small" onClick={() => set_cursor(shift_month(cursor.year, cursor.month, 1))}>
          {t("calendar_next")} <Icon name="next" />
        </button>
      </div>

      {view === "grid" ? (
        <table className="cal">
          <caption className="a11y_txt">{t("calendar_summary", { month: month_title, count: month_count })}</caption>
          <thead>
            <tr>
              {weekday_names.map((day) => (
                <th key={day.getDay()} scope="col" abbr={day.toLocaleDateString(intl_locale, { weekday: "long" })}>
                  {day.toLocaleDateString(intl_locale, { weekday: "narrow" })}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {weeks.map((week, row) => (
              <tr key={row}>
                {week.map((date, col) => {
                  if (!date) return <td key={col} className="cal_empty" />;
                  const key = to_local_date_key(date);
                  const entries = by_date.get(key);
                  const is_today = key === to_local_date_key(today);
                  return (
                    <td key={col} aria-current={is_today ? "date" : undefined} className={is_today ? "cal_today" : undefined}>
                      {entries ? (
                        day_button(date, entries)
                      ) : (
                        <span className="cal_day">
                          <span className="cal_day_number">{date.getDate()}</span>
                        </span>
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      ) : attended_days.length ? (
        <ul className="stack cal_list">
          {attended_days.map((key) => {
            const date = new Date(`${key}T00:00:00`);
            const entries = by_date.get(key) ?? [];
            return (
              <li key={key}>
                <button type="button" className="btn btn_block cal_list_item" onClick={() => set_open_key(key)}>
                  <StampMark design={entries[0]?.stamp} size={1.75} />
                  <span>{t("calendar_day_label", { date: format_day(date), count: entries.length })}</span>
                </button>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="muted">{t("calendar_empty")}</p>
      )}

      <ModalDialog
        open={!!open_key}
        title={open_date ? t("calendar_dialog_title", { date: format_day(open_date), count: open_entries.length }) : ""}
        on_close={() => set_open_key(null)}
        close_label={t("close")}
        lang={locale}
      >
        <ul className="stack" style={{ listStyle: "none", padding: 0, margin: 0 }}>
          {open_entries.map((entry) => (
            <li key={entry.log.id} className="row cal_detail">
              <StampMark design={entry.stamp} size={2.5} />
              <div>
                <p style={{ margin: 0, fontWeight: 800, fontSize: "1.125rem" }}>
                  {entry.event?.name ?? entry.log.snapshot_data.event_name ?? t("calendar_no_event")}
                </p>
                <p className="muted" style={{ margin: 0 }}>
                  {[
                    entry.place_name,
                    new Date(entry.log.checked_in_at).toLocaleTimeString(intl_locale, { hour: "2-digit", minute: "2-digit" }),
                    entry.log.method === "place_qr" ? t("calendar_method_place") : t("calendar_method_scanner"),
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              </div>
            </li>
          ))}
        </ul>
      </ModalDialog>
    </section>
  );
}
