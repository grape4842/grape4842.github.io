/**
 * 행사·출석: 장소와 장소 QR, 반복 일정(요일·시간·장소 → 행사), 일회성 행사, 출석 기록.
 * 스캐너가 어느 행사로 출석을 인정할지는 각 스캐너 단말에서 정한다 (현장 스캐너 → 이 단말 설정).
 */

import { useEffect, useMemo, useState, type FormEvent } from "react";
import {
  DEPARTMENT_FIELD_KEY,
  WEEKDAY_LABELS,
  build_csv,
  build_csv_filename,
  build_place_qr_value,
  describe_schedule,
  get_minute_code,
  is_valid_time,
  parse_time,
  format_cheonryeok,
  to_local_date_key,
  type attendance_log,
  type event_schedule,
  type place,
  type stamp_design,
  type visitor,
} from "@qr-attendance/shared-types";
import { ADULT_ZONES, DEPARTMENTS, ZONE_FIELD_KEY, format_group } from "../../lib/church_fields";
import { announce } from "../../components/announcer";
import { Icon } from "../../components/icons";
import { ModalDialog } from "../../components/modal_dialog";
import { QrCode } from "../../components/qr_code";
import { StampMark } from "../../components/stamp_mark";
import { create_id, format_date_time, to_local_input_value } from "../../lib/utils";
import { navigate } from "../../lib/router";
import { save_text_file } from "../../lib/platform";
import {
  add_event,
  create_place,
  get_visitor_name,
  record_audit,
  reissue_place_qr,
  remove_schedule,
  save_place,
  save_schedule,
  set_event_stamp,
  use_app_state,
} from "../../store/store";
import { set_print_job } from "./print_queue";
import { Reveal } from "../../components/reveal";

const LOG_LIMIT = 100;

export function EventsTab() {
  return (
    <div className="stack">
      <div className="grid">
        <PlacesSection />
        <OneOffSection />
      </div>
      <SchedulesSection />
      <LogsSection />
    </div>
  );
}

/* ---------------- 장소와 장소 QR ---------------- */

function PlacesSection() {
  const places = use_app_state((s) => s.places);
  const [name, set_name] = useState("");
  const [error, set_error] = useState("");
  const [showing, set_showing] = useState<place | null>(null);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      set_error("장소 이름을 입력해 주세요.");
      document.getElementById("place_name")?.focus();
      return;
    }
    set_error("");
    save_place(create_place(name));
    announce(`${name.trim()} 장소를 추가했습니다.`);
    set_name("");
  };

  return (
    <section className="card stack" aria-labelledby="places_heading">
      <h2 id="places_heading">장소와 장소 QR</h2>
      <p className="muted">
        장소 QR을 붙여 두면 방문자가 패스 화면의 "장소 QR 찍기"로 직접 출석합니다. 찍은 시각의 일정에 맞는 행사로 처리됩니다.
      </p>
      <ul className="stack" style={{ listStyle: "none", padding: 0, margin: 0 }}>
        {places.map((p) => (
          <li key={p.id} className="stack list_row">
            <p style={{ margin: 0, fontWeight: 700 }}>{p.name}</p>
            <label className="check switch" style={{ padding: 0 }}>
              <input
                type="checkbox"
                role="switch"
                checked={p.rotating_qr}
                aria-describedby={`rotating_hint_${p.id}`}
                onChange={(e) => {
                  save_place({ ...p, rotating_qr: e.target.checked });
                  announce(`${p.name}: ${e.target.checked ? "화면에 띄운 QR만 인정합니다." : "붙여 둔 QR도 인정합니다."}`);
                }}
              />
              <span>화면에 띄운 QR만 인정 (1분마다 바뀜)</span>
            </label>
            <p id={`rotating_hint_${p.id}`} className="field_hint" style={{ margin: 0 }}>
              붙여 둔 QR 사진으로 집에서 출석하는 것을 막습니다.
            </p>
            <div className="btn_group">
              <button type="button" className="btn btn_small" onClick={() => set_showing(p)}>
                화면에 띄우기<span className="a11y_txt">: {p.name}</span>
              </button>
              <button
                type="button"
                className="btn btn_small"
                onClick={() => {
                  reissue_place_qr(p.id);
                  announce(`${p.name} 장소 QR을 새로 만들었습니다. 붙여 둔 QR은 더 이상 쓸 수 없습니다.`);
                }}
              >
                QR 다시 만들기<span className="a11y_txt">: {p.name}</span>
              </button>
            </div>
          </li>
        ))}
      </ul>
      <button
        type="button"
        className="btn"
        onClick={() => {
          set_print_job({ kind: "places", ids: null });
          navigate("/print");
        }}
      >
        <Icon name="print" /> 장소 QR 인쇄 (A4 한 장에 하나)
      </button>
      <form className="row" onSubmit={submit} noValidate style={{ alignItems: "flex-end" }}>
        <div className="field" style={{ flex: "1 1 12rem" }}>
          <label htmlFor="place_name" className="field_label">
            새 장소 이름
          </label>
          <input
            id="place_name"
            className="input"
            value={name}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? "place_name_error" : undefined}
            onChange={(e) => set_name(e.target.value)}
          />
          {error ? (
            <p id="place_name_error" className="field_error">
              {error}
            </p>
          ) : null}
        </div>
        <button type="submit" className="btn btn_primary">
          장소 추가
        </button>
      </form>
      <LivePlaceQr place={showing} on_close={() => set_showing(null)} />
    </section>
  );
}

/** 화면에 띄우는 장소 QR (1분마다 바뀌는 코드 포함) */
function LivePlaceQr({ place: target, on_close }: { place: place | null; on_close: () => void }) {
  const [minute, set_minute] = useState(() => get_minute_code(new Date()));
  useEffect(() => {
    if (!target) return;
    const timer = window.setInterval(() => set_minute(get_minute_code(new Date())), 5_000);
    return () => window.clearInterval(timer);
  }, [target]);
  if (!target) return <ModalDialog open={false} title="" on_close={on_close}>{null}</ModalDialog>;
  const value = build_place_qr_value(target.place_token, target.rotating_qr ? minute : undefined);
  return (
    <ModalDialog open={!!target} title={`${target.name} 출석 QR`} on_close={on_close}>
      <div className="stack center">
        <p style={{ fontSize: "1.25rem", fontWeight: 700 }}>휴대폰 패스의 "장소 QR 찍기"로 이 QR을 찍으면 출석됩니다.</p>
        <div className="qr_box">
          <QrCode value={value} label={`${target.name} 장소 출석 QR 코드`} />
        </div>
        <p className="muted">{target.rotating_qr ? "1분마다 새 QR로 바뀝니다." : "붙여 두는 QR과 같습니다."}</p>
      </div>
    </ModalDialog>
  );
}

/* ---------------- 반복 일정 ---------------- */

const EMPTY_SCHEDULE = (org_id: string): event_schedule => ({
  id: "",
  org_id,
  name: "",
  place_id: null,
  weekdays: [0],
  start_time: "11:00",
  end_time: "12:30",
  open_before_minutes: 30,
  close_after_minutes: 30,
  stamp_id: null,
  active: true,
  companion_group: null,
});

function SchedulesSection() {
  const org_id = use_app_state((s) => s.organization.id);
  const schedules = use_app_state((s) => s.schedules);
  const places = use_app_state((s) => s.places);
  const stamps = use_app_state((s) => s.organization.stamp_designs);
  const group_options = use_app_state((s) => s.organization.field_schemas.find((f) => f.key === DEPARTMENT_FIELD_KEY)?.options ?? []);
  const [draft, set_draft] = useState<event_schedule>(() => EMPTY_SCHEDULE(org_id));
  const [errors, set_errors] = useState<Record<string, string>>({});

  const place_name = (id: string | null) => places.find((p) => p.id === id)?.name ?? "장소 없음";
  const editing = !!draft.id;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const next: Record<string, string> = {};
    if (!draft.name.trim()) next.name = "행사 이름을 입력해 주세요.";
    if (draft.weekdays.length === 0) next.weekdays = "요일을 하나 이상 골라 주세요.";
    if (!is_valid_time(draft.start_time)) next.start_time = "시작 시각을 확인해 주세요.";
    if (!is_valid_time(draft.end_time)) next.end_time = "끝나는 시각을 확인해 주세요.";
    else if (is_valid_time(draft.start_time) && parse_time(draft.end_time) <= parse_time(draft.start_time)) next.end_time = "끝나는 시각은 시작보다 뒤여야 합니다.";
    set_errors(next);
    const first = Object.keys(next)[0];
    if (first) {
      document.getElementById(`sch_${first}`)?.focus();
      announce(`입력 오류 ${Object.keys(next).length}건. ${next[first]}`);
      return;
    }
    save_schedule({ ...draft, id: draft.id || create_id(), name: draft.name.trim() });
    announce(`${draft.name.trim()} 일정을 ${editing ? "고쳤습니다" : "추가했습니다"}.`);
    set_draft(EMPTY_SCHEDULE(org_id));
  };

  const error_props = (key: string) =>
    errors[key] ? { "aria-invalid": true as const, "aria-describedby": `sch_${key}_error` } : {};
  const error_text = (key: string) =>
    errors[key] ? (
      <p id={`sch_${key}_error`} className="field_error">
        {errors[key]}
      </p>
    ) : null;

  return (
    <section className="card stack" aria-labelledby="schedules_heading">
      <h2 id="schedules_heading">반복 일정</h2>
      <p className="muted">
        정해 둔 요일·시간에는 스캐너와 장소 QR이 자동으로 이 행사로 출석을 받습니다. 같은 시간에 장소가 다르면 행사를 여러 개 둘 수 있습니다.
      </p>
      <div className="table_scroll" role="region" aria-label="반복 일정 표" tabIndex={0}>
        <table>
          <thead>
            <tr>
              <th scope="col">행사</th>
              <th scope="col">일정</th>
              <th scope="col">장소</th>
              <th scope="col">출석 인정</th>
              <th scope="col">도장</th>
              <th scope="col">가족 동반 출석</th>
              <th scope="col">관리</th>
            </tr>
          </thead>
          <tbody>
            {schedules.map((s) => (
              <tr key={s.id}>
                <th scope="row" style={{ background: "transparent" }}>
                  {s.name} {s.active ? null : <span className="badge">쉬는 중</span>}
                </th>
                <td>{describe_schedule(s)}</td>
                <td>{place_name(s.place_id)}</td>
                <td>
                  {s.open_before_minutes}분 전 ~ 끝나고 {s.close_after_minutes}분
                </td>
                <td>
                  <span className="row" style={{ gap: "0.5rem", flexWrap: "nowrap" }}>
                    <StampMark design={stamps.find((x) => x.id === s.stamp_id)} size={1.75} />
                    {stamps.find((x) => x.id === s.stamp_id)?.name ?? "식구가 고른 도장"}
                  </span>
                </td>
                <td>{s.companion_group ? `가족 중 ${s.companion_group}` : "-"}</td>
                <td>
                  <div className="row" style={{ flexWrap: "nowrap" }}>
                    <button
                      type="button"
                      className="btn btn_small"
                      onClick={() => {
                        set_draft({ ...s });
                        set_errors({});
                        document.getElementById("sch_name")?.focus();
                      }}
                    >
                      <Icon name="edit" />
                      <span>수정</span>
                      <span className="a11y_txt">: {s.name}</span>
                    </button>
                    <button
                      type="button"
                      className="btn btn_small btn_danger"
                      onClick={() => {
                        remove_schedule(s.id);
                        announce(`${s.name} 일정을 삭제했습니다. 지난 출석 기록은 남아 있습니다.`);
                      }}
                    >
                      <Icon name="delete" />
                      <span>삭제</span>
                      <span className="a11y_txt">: {s.name}</span>
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <form className="stack" onSubmit={submit} noValidate aria-labelledby="schedule_form_heading">
        <h3 id="schedule_form_heading">{editing ? `일정 수정: ${draft.name}` : "새 반복 일정"}</h3>
        <div className="grid grid_3">
          <div className="field">
            <label htmlFor="sch_name" className="field_label">
              행사 이름
            </label>
            <input id="sch_name" className="input" value={draft.name} onChange={(e) => set_draft({ ...draft, name: e.target.value })} {...error_props("name")} />
            {error_text("name")}
          </div>
          <div className="field">
            <label htmlFor="sch_place" className="field_label">
              장소
            </label>
            <select id="sch_place" className="select" value={draft.place_id ?? ""} onChange={(e) => set_draft({ ...draft, place_id: e.target.value || null })}>
              <option value="">장소 없음</option>
              {places.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="sch_stamp" className="field_label">
              달력 도장
            </label>
            <select id="sch_stamp" className="select" value={draft.stamp_id ?? ""} onChange={(e) => set_draft({ ...draft, stamp_id: e.target.value || null })}>
              <option value="">정하지 않음 (식구가 고른 도장)</option>
              {stamps.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div className="field">
          <label htmlFor="sch_companion" className="field_label">
            가족 동반 출석
          </label>
          <select
            id="sch_companion"
            className="select"
            value={draft.companion_group ?? ""}
            aria-describedby="sch_companion_hint"
            onChange={(e) => set_draft({ ...draft, companion_group: e.target.value || null })}
          >
            <option value="">쓰지 않음</option>
            {group_options.map((g) => (
              <option key={g} value={g}>
                가족 중 {g}도 함께 출석
              </option>
            ))}
          </select>
          <p id="sch_companion_hint" className="field_hint">
            예: 영아부 예배에서 부모가 출석하면, 가족으로 묶인 영아부 아기도 함께 출석 처리됩니다. 가족 묶기는 명단의 수정 화면에서 합니다.
          </p>
        </div>
        <fieldset aria-describedby={errors.weekdays ? "sch_weekdays_error" : undefined}>
          <legend>요일</legend>
          <div className="row" id="sch_weekdays" tabIndex={-1}>
            {WEEKDAY_LABELS.map((label, day) => (
              <label key={label} className="choice" style={{ minWidth: "5rem" }}>
                <input
                  type="checkbox"
                  checked={draft.weekdays.includes(day)}
                  onChange={(e) =>
                    set_draft({
                      ...draft,
                      weekdays: e.target.checked ? [...draft.weekdays, day].sort() : draft.weekdays.filter((d) => d !== day),
                    })
                  }
                />
                <span>{label}요일</span>
              </label>
            ))}
          </div>
          {error_text("weekdays")}
        </fieldset>
        <div className="grid grid_3">
          <div className="field">
            <label htmlFor="sch_start_time" className="field_label">
              시작 시각
            </label>
            <input id="sch_start_time" className="input" type="time" value={draft.start_time} onChange={(e) => set_draft({ ...draft, start_time: e.target.value })} {...error_props("start_time")} />
            {error_text("start_time")}
          </div>
          <div className="field">
            <label htmlFor="sch_end_time" className="field_label">
              끝나는 시각
            </label>
            <input id="sch_end_time" className="input" type="time" value={draft.end_time} onChange={(e) => set_draft({ ...draft, end_time: e.target.value })} {...error_props("end_time")} />
            {error_text("end_time")}
          </div>
          <div className="field">
            <label htmlFor="sch_before" className="field_label">
              시작 몇 분 전부터 출석 인정
            </label>
            <input
              id="sch_before"
              className="input input_number input_digits_3"
              type="number"
              inputMode="numeric"
              min={0}
              max={180}
              value={draft.open_before_minutes}
              onChange={(e) => set_draft({ ...draft, open_before_minutes: Math.max(0, Math.min(180, Number(e.target.value) || 0)) })}
            />
          </div>
          <div className="field">
            <label htmlFor="sch_after" className="field_label">
              끝나고 몇 분까지 출석 인정
            </label>
            <input
              id="sch_after"
              className="input input_number input_digits_3"
              type="number"
              inputMode="numeric"
              min={0}
              max={180}
              value={draft.close_after_minutes}
              onChange={(e) => set_draft({ ...draft, close_after_minutes: Math.max(0, Math.min(180, Number(e.target.value) || 0)) })}
            />
          </div>
        </div>
        <label className="check switch">
          <input type="checkbox" role="switch" checked={draft.active} onChange={(e) => set_draft({ ...draft, active: e.target.checked })} />
          <span>이 일정 사용하기 (끄면 자동 선택에서 빠짐)</span>
        </label>
        <div className="btn_group">
          <button type="submit" className="btn btn_primary">
            {editing ? "고친 내용 저장" : "일정 추가"}
          </button>
          <Reveal open={Boolean(editing)}>
          {editing ? (
            <button
              type="button"
              className="btn"
              onClick={() => {
                set_draft(EMPTY_SCHEDULE(org_id));
                set_errors({});
              }}
            >
              수정 취소
            </button>
          ) : null}
          </Reveal>
        </div>
      </form>
    </section>
  );
}

/* ---------------- 일회성 행사 ---------------- */

function OneOffSection() {
  const events = use_app_state((s) => s.events);
  const logs = use_app_state((s) => s.logs);
  const places = use_app_state((s) => s.places);
  const stamps = use_app_state((s) => s.organization.stamp_designs);
  const [stamp_id, set_stamp_id] = useState("");
  const [name, set_name] = useState("");
  const [starts_at, set_starts_at] = useState(() => to_local_input_value(new Date().toISOString()));
  const [ends_at, set_ends_at] = useState("");
  const [place_id, set_place_id] = useState("");
  const [name_error, set_name_error] = useState("");

  const counts = useMemo(() => {
    const map = new Map<string, number>();
    for (const log of logs) if (log.event_id) map.set(log.event_id, (map.get(log.event_id) ?? 0) + 1);
    return map;
  }, [logs]);
  const one_off = [...events].filter((e) => !e.schedule_id).sort((a, b) => b.starts_at.localeCompare(a.starts_at));

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      set_name_error("행사 이름을 입력해 주세요.");
      document.getElementById("event_name")?.focus();
      return;
    }
    set_name_error("");
    add_event(name, new Date(starts_at).toISOString(), ends_at ? new Date(ends_at).toISOString() : null, place_id || null, stamp_id || null);
    announce(`${name.trim()} 행사를 만들었습니다. 스캐너 단말에서 이 행사로 고정하거나, 시간·장소가 맞으면 자동으로 선택됩니다.`);
    set_name("");
  };

  return (
    <section className="card stack" aria-labelledby="event_form_heading">
      <h2 id="event_form_heading">일회성 행사</h2>
      <form className="stack" onSubmit={submit} noValidate>
        <div className="field">
          <label htmlFor="event_name" className="field_label">
            행사 이름
          </label>
          <input
            id="event_name"
            className="input"
            value={name}
            aria-invalid={name_error ? true : undefined}
            aria-describedby={name_error ? "event_name_error" : undefined}
            onChange={(e) => set_name(e.target.value)}
          />
          {name_error ? (
            <p id="event_name_error" className="field_error">
              {name_error}
            </p>
          ) : null}
        </div>
        <div className="field">
          <label htmlFor="event_start" className="field_label">
            시작 시각
          </label>
          <input id="event_start" className="input" type="datetime-local" value={starts_at} onChange={(e) => set_starts_at(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="event_end" className="field_label">
            끝나는 시각 (비우면 시작 후 3시간)
          </label>
          <input id="event_end" className="input" type="datetime-local" value={ends_at} onChange={(e) => set_ends_at(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="event_place" className="field_label">
            장소
          </label>
          <select id="event_place" className="select" value={place_id} onChange={(e) => set_place_id(e.target.value)}>
            <option value="">장소 없음</option>
            {places.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </div>
        <StampSelect id="event_stamp" stamps={stamps} value={stamp_id} on_change={set_stamp_id} />
        <button type="submit" className="btn btn_primary">
          행사 만들기
        </button>
      </form>
      <h3>최근 일회성 행사</h3>
      <ul className="stack" style={{ listStyle: "none", padding: 0, margin: 0 }}>
        {one_off.slice(0, 6).map((event) => (
          <li key={event.id} className="list_row stack">
            <div>
              <p style={{ margin: 0, fontWeight: 700 }}>{event.name}</p>
              <p className="muted" style={{ margin: 0 }}>
                {format_date_time(event.starts_at)} · {format_cheonryeok(new Date(event.starts_at), { with_year: false })} · {places.find((p) => p.id === event.place_id)?.name ?? "장소 없음"} · 출석 {counts.get(event.id) ?? 0}명
              </p>
            </div>
            <StampSelect
              id={`event_stamp_${event.id}`}
              label={`${event.name} 도장`}
              stamps={stamps}
              value={event.stamp_id ?? ""}
              on_change={(next) => {
                set_event_stamp(event.id, next || null);
                announce(`${event.name} 행사 도장을 바꿨습니다.`);
              }}
            />
          </li>
        ))}
      </ul>
    </section>
  );
}

/* ---------------- 행사 도장 고르기 ---------------- */

function StampSelect({ id, label = "출석 도장", stamps, value, on_change }: { id: string; label?: string; stamps: stamp_design[]; value: string; on_change: (value: string) => void }) {
  const picked = stamps.find((s) => s.id === value) ?? null;
  return (
    <div className="field">
      <label htmlFor={id} className="field_label">
        {label}
      </label>
      <div className="row" style={{ flexWrap: "nowrap" }}>
        <span className="stamp_preview stamp_preview_light" aria-hidden="true">
          {picked ? <StampMark design={picked} size={2} /> : <span className="muted">본인</span>}
        </span>
        <select id={id} className="select" value={value} onChange={(e) => on_change(e.target.value)}>
          <option value="">정하지 않음 (식구가 고른 도장)</option>
          {stamps.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}

/* ---------------- 출석 기록 ---------------- */

type log_view = "all" | "zone" | "dept" | "person" | "date" | "event";

const LOG_VIEWS: { value: log_view; label: string }[] = [
  { value: "all", label: "전체" },
  { value: "zone", label: "구역별" },
  { value: "dept", label: "부서별" },
  { value: "person", label: "개인별" },
  { value: "date", label: "일자별" },
  { value: "event", label: "행사별" },
];

/** 구역: 어른은 소속 구역, 청년대학부·성화는 고른 사는 구역, 없으면 "구역 없음" */
function get_zone_of(v: visitor | undefined): string {
  if (!v) return "알 수 없음";
  const group = v.profile_data[DEPARTMENT_FIELD_KEY] ?? "";
  if ((ADULT_ZONES as readonly string[]).includes(group)) return group;
  return v.profile_data[ZONE_FIELD_KEY] || "구역 없음";
}

/** 부서: 청년대학부·성화·어린이 부서는 그 부서, 구역에 속한 어른은 "장년 (구역)" */
function get_dept_of(v: visitor | undefined): string {
  if (!v) return "알 수 없음";
  const group = v.profile_data[DEPARTMENT_FIELD_KEY] ?? "";
  if ((DEPARTMENTS as readonly string[]).includes(group)) return group;
  if ((ADULT_ZONES as readonly string[]).includes(group)) return "장년 (구역)";
  return group || "소속 없음";
}

/** 구역·부서를 정해진 순서(나이 많은 순)로 */
const GROUP_ORDER = ["1구역", "2구역", "3구역", "장년 (구역)", ...DEPARTMENTS, "구역 없음", "소속 없음", "알 수 없음"];
const group_rank = (key: string) => {
  const index = GROUP_ORDER.indexOf(key);
  return index < 0 ? GROUP_ORDER.length : index;
};

function LogsSection() {
  const events = use_app_state((s) => s.events);
  const logs = use_app_state((s) => s.logs);
  const visitors = use_app_state((s) => s.visitors);
  const places = use_app_state((s) => s.places);
  const [view, set_view] = useState<log_view>("all");
  const [from, set_from] = useState(() => to_local_date_key(new Date(Date.now() - 30 * 86_400_000)));
  const [to, set_to] = useState(() => to_local_date_key(new Date()));
  const [day, set_day] = useState(() => to_local_date_key(new Date()));
  const [filter_event_id, set_filter_event_id] = useState("");
  const [focus_key, set_focus_key] = useState("");

  const visitor_map = useMemo(() => new Map(visitors.map((v) => [v.id, v])), [visitors]);
  const event_map = useMemo(() => new Map(events.map((e) => [e.id, e])), [events]);
  const sorted_events = useMemo(() => [...events].sort((a, b) => b.starts_at.localeCompare(a.starts_at)), [events]);
  const sorted_logs = useMemo(() => [...logs].sort((a, b) => b.checked_in_at.localeCompare(a.checked_in_at)), [logs]);
  const uses_range = view === "all" || view === "zone" || view === "dept" || view === "person";
  const range_error = uses_range && from && to && from > to ? "시작 날짜가 끝 날짜보다 늦습니다." : "";

  const key_of = (log: attendance_log): string => {
    const v = visitor_map.get(log.visitor_id);
    if (view === "zone") return get_zone_of(v);
    if (view === "dept") return get_dept_of(v);
    if (view === "person") return log.visitor_id;
    return "";
  };

  // 기간·일자·행사로 거른 기록
  const scoped_logs = useMemo(() => {
    return sorted_logs.filter((log) => {
      const date_key = to_local_date_key(new Date(log.checked_in_at));
      if (view === "date") return date_key === day;
      if (view === "event") return !!filter_event_id && log.event_id === filter_event_id;
      if (range_error) return false;
      return (!from || date_key >= from) && (!to || date_key <= to);
    });
  }, [sorted_logs, view, day, filter_event_id, from, to, range_error]);

  // 구역·부서·개인별 묶음 (출석 건수 많은 순, 구역·부서는 정한 순서)
  const summary = useMemo(() => {
    if (view !== "zone" && view !== "dept" && view !== "person") return [];
    const map = new Map<string, { key: string; count: number; people: Set<string>; last: string }>();
    for (const log of scoped_logs) {
      const key = key_of(log);
      const row = map.get(key) ?? { key, count: 0, people: new Set<string>(), last: log.checked_in_at };
      row.count += 1;
      row.people.add(log.visitor_id);
      if (log.checked_in_at > row.last) row.last = log.checked_in_at;
      map.set(key, row);
    }
    const rows = [...map.values()];
    return view === "person" ? rows.sort((a, b) => b.count - a.count || a.key.localeCompare(b.key)) : rows.sort((a, b) => group_rank(a.key) - group_rank(b.key));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scoped_logs, view, visitor_map]);

  const label_of_key = (key: string) => (view === "person" ? get_visitor_name(visitor_map.get(key)) || "알 수 없음" : key);
  const detail_logs = useMemo(() => {
    if (view === "zone" || view === "dept" || view === "person") return focus_key ? scoped_logs.filter((log) => key_of(log) === focus_key) : [];
    return scoped_logs;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scoped_logs, view, focus_key, visitor_map]);

  // 일자별: 그날 행사별 인원
  const day_events = useMemo(() => {
    if (view !== "date") return [];
    const map = new Map<string, number>();
    for (const log of scoped_logs) map.set(log.event_id ?? "", (map.get(log.event_id ?? "") ?? 0) + 1);
    return [...map.entries()].map(([event_id, count]) => ({ name: event_map.get(event_id)?.name ?? "행사 없음", count }));
  }, [view, scoped_logs, event_map]);

  const method_label = (method: string | undefined) => (method === "place_qr" ? "장소 QR" : "담당자 스캔");
  const view_label = LOG_VIEWS.find((v) => v.value === view)?.label ?? "";

  const download_logs = async () => {
    const show_summary = summary.length > 0 && !focus_key;
    const rows = show_summary
      ? [[view === "person" ? "이름" : view_label.replace("별", ""), "출석 건수", "출석한 사람", "마지막 출석"], ...summary.map((row) => [label_of_key(row.key), String(row.count), String(row.people.size), format_date_time(row.last)])]
      : [
          ["출석 시각", "천력", "이름", "구역", "부서", "행사", "장소", "방법"],
          ...detail_logs.map((log) => {
            const event = log.event_id ? event_map.get(log.event_id) : undefined;
            const v = visitor_map.get(log.visitor_id);
            return [
              format_date_time(log.checked_in_at),
              format_cheonryeok(new Date(log.checked_in_at)),
              get_visitor_name(v),
              get_zone_of(v),
              get_dept_of(v),
              event?.name ?? "-",
              places.find((p) => p.id === event?.place_id)?.name ?? "-",
              method_label(log.method),
            ];
          }),
        ];
    const saved = await save_text_file(build_csv(rows), build_csv_filename(`출석기록_${view_label}`));
    if (!saved) {
      announce("파일 저장이 취소되었거나 이 화면에서는 저장할 수 없습니다.");
      return;
    }
    record_audit("csv.export", `출석 기록(${view_label}) ${rows.length - 1}줄`);
    announce(`출석 기록 ${rows.length - 1}줄을 CSV로 내려받았습니다.`);
  };

  const day_date = day ? new Date(`${day}T12:00:00`) : null;

  return (
    <section className="card stack" aria-labelledby="log_heading">
      <h2 id="log_heading">출석 기록</h2>
      <fieldset>
        <legend>보는 방법</legend>
        <div className="segmented">
          {LOG_VIEWS.map((option) => (
            <label key={option.value} className="segmented_item">
              <input
                type="radio"
                name="log_view"
                checked={view === option.value}
                onChange={() => {
                  set_view(option.value);
                  set_focus_key("");
                }}
              />
              <span>{option.label}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <div className="row" style={{ alignItems: "flex-end" }}>
        <Reveal open={Boolean(uses_range)}>
        {uses_range ? (
          <fieldset className="date_range" aria-describedby={range_error ? "log_range_error" : undefined}>
            <legend>기간</legend>
            <div className="row">
              <div className="field">
                <label htmlFor="log_from" className="field_label">
                  시작 날짜
                </label>
                <input id="log_from" className="input" type="date" value={from} max={to || undefined} onChange={(e) => set_from(e.target.value)} />
              </div>
              <div className="field">
                <label htmlFor="log_to" className="field_label">
                  끝 날짜
                </label>
                <input id="log_to" className="input" type="date" value={to} min={from || undefined} onChange={(e) => set_to(e.target.value)} />
              </div>
              <div className="btn_group">
                {[7, 30, 90].map((days) => (
                  <button
                    key={days}
                    type="button"
                    className="btn btn_small btn_tonal"
                    onClick={() => {
                      set_from(to_local_date_key(new Date(Date.now() - (days - 1) * 86_400_000)));
                      set_to(to_local_date_key(new Date()));
                    }}
                  >
                    최근 {days}일
                  </button>
                ))}
              </div>
            </div>
            {range_error ? (
              <p id="log_range_error" className="field_error">
                {range_error}
              </p>
            ) : null}
          </fieldset>
        ) : null}
        </Reveal>
        {view === "date" ? (
          <div className="field">
            <label htmlFor="log_day" className="field_label">
              날짜
            </label>
            <input id="log_day" className="input" type="date" value={day} aria-describedby="log_day_cheon" onChange={(e) => set_day(e.target.value)} />
            <p id="log_day_cheon" className="field_hint">
              {day_date ? format_cheonryeok(day_date) : ""}
            </p>
          </div>
        ) : null}
        {view === "event" ? (
          <div className="field" style={{ minWidth: "min(100%, 20rem)" }}>
            <label htmlFor="log_event_filter" className="field_label">
              행사 선택
            </label>
            <select id="log_event_filter" className="select" value={filter_event_id} onChange={(e) => set_filter_event_id(e.target.value)}>
              <option value="">행사를 고르세요</option>
              {sorted_events.slice(0, 80).map((event) => (
                <option key={event.id} value={event.id}>
                  {event.name} · {format_date_time(event.starts_at)}
                </option>
              ))}
            </select>
          </div>
        ) : null}
        <button type="button" className="btn btn_tonal" onClick={() => void download_logs()} disabled={!scoped_logs.length}>
          <Icon name="download" /> CSV로 받기
        </button>
      </div>

      <p className="muted" role="status" style={{ margin: 0 }}>
        {view_label} · 출석 {scoped_logs.length}건 · {new Set(scoped_logs.map((l) => l.visitor_id)).size}명
        {view === "event" && !filter_event_id ? " (행사를 고르면 기록이 보입니다)" : ""}
      </p>

      {view === "date" && day_events.length ? (
        <ul className="chip_list" aria-label="이날 행사별 인원">
          {day_events.map((item) => (
            <li key={item.name} className="chip">
              {item.name} <strong>{item.count}명</strong>
            </li>
          ))}
        </ul>
      ) : null}

      {summary.length ? (
        <div className="table_scroll" role="region" aria-label={`${view_label} 출석 요약 표`} tabIndex={0}>
          <table>
            <caption className="a11y_txt">{view_label} 출석 요약</caption>
            <thead>
              <tr>
                <th scope="col">{view === "person" ? "이름" : view === "zone" ? "구역" : "부서"}</th>
                <th scope="col">출석 건수</th>
                <th scope="col">출석한 사람</th>
                <th scope="col">마지막 출석</th>
                <th scope="col">기록</th>
              </tr>
            </thead>
            <tbody>
              {summary.slice(0, view === "person" ? 200 : undefined).map((row) => (
                <tr key={row.key} aria-current={focus_key === row.key ? "true" : undefined}>
                  <th scope="row">{label_of_key(row.key)}</th>
                  <td>{row.count}건</td>
                  <td>{row.people.size}명</td>
                  <td style={{ whiteSpace: "nowrap" }}>{format_date_time(row.last)}</td>
                  <td>
                    <button type="button" className="btn btn_small btn_tonal" aria-pressed={focus_key === row.key} onClick={() => set_focus_key(focus_key === row.key ? "" : row.key)}>
                      {focus_key === row.key ? "닫기" : "기록 보기"}
                      <span className="a11y_txt"> ({label_of_key(row.key)})</span>
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}

      {detail_logs.length ? (
        <>
          {focus_key ? <h3>{label_of_key(focus_key)} 출석 기록</h3> : null}
          <div className="table_scroll" role="region" aria-label="출석 기록 표" tabIndex={0}>
            <table>
              <caption className="a11y_txt">출석 기록 {Math.min(LOG_LIMIT, detail_logs.length)}건</caption>
              <thead>
                <tr>
                  <th scope="col">출석 시각</th>
                  <th scope="col">이름</th>
                  <th scope="col">구역·부서</th>
                  <th scope="col">행사</th>
                  <th scope="col">방법</th>
                </tr>
              </thead>
              <tbody>
                {detail_logs.slice(0, LOG_LIMIT).map((log) => {
                  const v = visitor_map.get(log.visitor_id);
                  return (
                    <tr key={log.id}>
                      <td style={{ whiteSpace: "nowrap" }}>
                        {format_date_time(log.checked_in_at)}
                        <br />
                        <span className="muted">{format_cheonryeok(new Date(log.checked_in_at))}</span>
                      </td>
                      <td>{get_visitor_name(v)}</td>
                      <td>{v ? format_group(v.profile_data) || "-" : "-"}</td>
                      <td>{(log.event_id && event_map.get(log.event_id)?.name) || "-"}</td>
                      <td>{method_label(log.method)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {detail_logs.length > LOG_LIMIT ? <p className="muted">화면에는 최근 {LOG_LIMIT}건만 보입니다. 전체는 CSV로 받으세요.</p> : null}
        </>
      ) : scoped_logs.length === 0 && !(view === "event" && !filter_event_id) ? (
        <p className="muted">이 조건에 맞는 출석 기록이 없습니다.</p>
      ) : null}
    </section>
  );
}
