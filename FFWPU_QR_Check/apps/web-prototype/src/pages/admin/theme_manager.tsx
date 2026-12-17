/**
 * 계절·행사 테마 관리 + 도장 디자인 + 언어 국기.
 * - 테마 색과 일러스트(부품별 켜기·색)를 고르면 이름 글자 영역을 실제로 그려 대비를 잰다
 * - 4.5:1 미만이면 저장을 막고, 대체 배경색 3개와 "글자 뒤 판 깔기"를 제안한다
 * - 버튼·강조 글자·초점 고리 색은 derive_theme_tokens가 자동으로 맞춘다
 */

import { useEffect, useId, useMemo, useRef, useState } from "react";
import {
  DEFAULT_THEME_HEX,
  FLAG_LABELS,
  LOCALE_FLAG_OPTIONS,
  LOCALE_LABELS,
  STAMP_SHAPES,
  STAMP_SHAPE_LABELS,
  SUPPORTED_LOCALES,
  THEME_MIN_RATIO,
  derive_theme_tokens,
  fit_stamp_color,
  format_ratio,
  get_theme_alternative_candidates,
  grade_ratio,
  is_valid_month_day,
  type contrast_grade,
  type seasonal_theme,
  type stamp_design,
} from "@qr-attendance/shared-types";
import { announce } from "../../components/announcer";
import { FlagIcon } from "../../components/flag_icon";
import { StampMark } from "../../components/stamp_mark";
import { Icon, type icon_name } from "../../components/icons";
import { ThemeBand } from "../../components/theme_band";
import { BeforeAfter, PassMock, UsageList } from "../../components/before_after";
import { check_band, type band_check } from "../../lib/band_contrast";
import { ILLUSTRATIONS, default_part_settings, get_illustration, resolve_part_settings } from "../../lib/illustrations";
import { create_id } from "../../lib/utils";
import { get_active_theme, set_seasonal_themes, set_stamp_designs, update_organization, use_app_state } from "../../store/store";
import { Reveal } from "../../components/reveal";

const GRADE_TEXT: Record<contrast_grade, { icon: icon_name; text: string; badge: string }> = {
  great: { icon: "ok", text: "아주 잘 보임 (7:1 이상)", badge: "badge badge_success" },
  pass: { icon: "ok", text: "기준 통과 (4.5:1 이상)", badge: "badge badge_success" },
  fail: { icon: "fail", text: "글자가 잘 안 보임 (4.5:1 미만)", badge: "badge badge_danger" },
};

const MONTHS = Array.from({ length: 12 }, (_, i) => i + 1);
const DAYS = Array.from({ length: 31 }, (_, i) => i + 1);

function format_md(md: string | null): string {
  if (!md) return "";
  const [m, d] = md.split("-").map(Number);
  return `${m}월 ${d}일`;
}

function describe_period(theme: seasonal_theme): string {
  if (theme.is_default) return "기간 없음 (기본)";
  return `${format_md(theme.starts_md)} ~ ${format_md(theme.ends_md)}`;
}

/** 대비 검사 (그리기가 비동기라 결과를 늦게 받는다) */
function use_band_check(theme: Pick<seasonal_theme, "theme_hex" | "illustration_id" | "parts" | "text_plate"> | null) {
  const [result, set_result] = useState<band_check | null>(null);
  const [pending, set_pending] = useState(false);
  const key = theme ? JSON.stringify([theme.theme_hex, theme.illustration_id, theme.parts, theme.text_plate]) : "";
  useEffect(() => {
    if (!theme) return;
    let cancelled = false;
    set_pending(true);
    const timer = window.setTimeout(() => {
      check_band(theme)
        .then((next) => {
          if (!cancelled) set_result(next);
        })
        .finally(() => {
          if (!cancelled) set_pending(false);
        });
    }, 150);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return { result, pending };
}

/* ---------------- 계절·행사 테마 ---------------- */

export function SeasonalThemeSection() {
  const themes = use_app_state((s) => s.organization.seasonal_themes);
  const active_id = use_app_state((s) => get_active_theme(s)?.id ?? null);
  const [draft, set_draft] = useState<seasonal_theme | null>(null);

  const start_new = () =>
    set_draft({
      id: "",
      name: "",
      theme_hex: DEFAULT_THEME_HEX,
      illustration_id: "hills",
      parts: default_part_settings("hills"),
      text_plate: false,
      starts_md: "05-01",
      ends_md: "05-31",
      is_default: false,
    });

  return (
    <section className="card stack" aria-labelledby="season_heading">
      <h2 id="season_heading">계절·행사 테마</h2>
      <p className="muted">
        기간마다 테마 색과 배경 그림을 바꿉니다. 그림 일부만 끄거나 색을 바꿀 수 있고, 이름 글자 대비가 4.5:1이 안 되면 저장되지 않으며 대신 쓸 색을 알려 드립니다.
      </p>
      <UsageList items={["방문자 패스 윗부분의 이름 띠 (배경 그림과 색)", "기간 중 앱 전체의 강조색 (주요 버튼, 고른 선택지, 링크)", "출석 달력에 찍히는 도장 색", "기간이 겹치지 않으면 기본 색(천심원 보라)으로 돌아감"]} />
      <ul className="stack" style={{ listStyle: "none", padding: 0, margin: 0 }}>
        {themes.map((theme) => (
          <li key={theme.id} className="theme_row">
            <ThemeBand theme={theme} compact>
              <p className="theme_band_title">{theme.name}</p>
            </ThemeBand>
            <div className="stack" style={{ gap: "0.25rem" }}>
              <p style={{ margin: 0, fontWeight: 700 }}>
                {theme.name} {theme.id === active_id ? <span className="badge badge_success">지금 적용 중</span> : null}
              </p>
              <p className="muted" style={{ margin: 0 }}>
                {describe_period(theme)} · <code>{theme.theme_hex}</code>
              </p>
              <div className="btn_group">
                <button type="button" className="btn btn_small" onClick={() => set_draft(structuredClone(theme))}>
                  <Icon name="edit" />
                      <span>수정</span>
                      <span className="a11y_txt">: {theme.name}</span>
                </button>
                {theme.is_default ? null : (
                  <button
                    type="button"
                    className="btn btn_small btn_danger"
                    onClick={() => {
                      set_seasonal_themes(
                        themes.filter((t) => t.id !== theme.id),
                        `${theme.name} 삭제`,
                      );
                      announce(`${theme.name} 테마를 삭제했습니다.`);
                    }}
                  >
                    <Icon name="delete" />
                      <span>삭제</span>
                      <span className="a11y_txt">: {theme.name}</span>
                  </button>
                )}
              </div>
            </div>
          </li>
        ))}
      </ul>
      {draft ? null : (
        <button type="button" className="btn" onClick={start_new}>
          <Icon name="add" /> 새 테마 추가
        </button>
      )}
      <Reveal open={Boolean(draft)}>
      {draft ? (
        <ThemeEditor
          key={draft.id || "new"}
          initial={draft}
          on_cancel={() => set_draft(null)}
          on_save={(saved) => {
            const exists = themes.some((t) => t.id === saved.id);
            const next = exists ? themes.map((t) => (t.id === saved.id ? saved : t)) : [...themes, saved];
            set_seasonal_themes(next, `${saved.name} ${exists ? "수정" : "추가"}`);
            announce(`${saved.name} 테마를 저장했습니다.`);
            set_draft(null);
          }}
        />
      ) : null}
      </Reveal>
    </section>
  );
}

interface theme_editor_props {
  initial: seasonal_theme;
  on_cancel: () => void;
  on_save: (theme: seasonal_theme) => void;
}

function ThemeEditor({ initial, on_cancel, on_save }: theme_editor_props) {
  const [draft, set_draft] = useState<seasonal_theme>(initial);
  const [name_error, set_name_error] = useState("");
  const [period_error, set_period_error] = useState("");
  const result_ref = useRef<HTMLDivElement>(null);
  const heading_ref = useRef<HTMLHeadingElement>(null);
  const alt_name = useId();
  const { result, pending } = use_band_check(draft);
  const grade = result ? grade_ratio(result.worst_ratio) : null;
  const illustration = get_illustration(draft.illustration_id);
  const parts = illustration ? resolve_part_settings(illustration, draft.parts) : {};
  const tokens = useMemo(() => derive_theme_tokens(draft.theme_hex), [draft.theme_hex]);
  const org_name = use_app_state((s) => s.organization.name);
  const logo_url = use_app_state((s) => s.organization.logo_url);
  const is_changed = JSON.stringify(initial) !== JSON.stringify(draft);

  useEffect(() => heading_ref.current?.focus(), []);

  // 실패하면 후보를 넉넉히 만들어 그림과 합쳐 실제로 재 보고, 대비가 높은 3개만 보여 준다.
  // 대체 색을 고른 뒤에도 목록이 그대로 있도록 "실패했던 원래 색" 기준으로 계산한다.
  const [failed_source, set_failed_source] = useState<{ hex: string; dominant: string | null } | null>(null);
  useEffect(() => {
    if (grade === "fail") set_failed_source((prev) => prev ?? { hex: draft.theme_hex, dominant: result?.dominant_hex ?? null });
  }, [grade, draft.theme_hex, result?.dominant_hex]);
  const [alternatives, set_alternatives] = useState<{ hex: string; ratio: number }[]>([]);
  useEffect(() => {
    if (!failed_source) {
      set_alternatives([]);
      return;
    }
    let cancelled = false;
    const candidates = get_theme_alternative_candidates(failed_source.hex, failed_source.dominant).filter((hex) => hex !== failed_source.hex);
    void Promise.all(candidates.map((hex) => check_band({ ...draft, theme_hex: hex }).then((r) => ({ hex, ratio: r.worst_ratio })))).then((list) => {
      if (!cancelled) set_alternatives(list.sort((a, b) => b.ratio - a.ratio).slice(0, 3));
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [failed_source, draft.illustration_id, JSON.stringify(draft.parts), draft.text_plate]);
  const show_alternatives = !!failed_source && alternatives.length > 0;

  const patch = (next: Partial<seasonal_theme>) => set_draft((prev) => ({ ...prev, ...next }));

  const set_md = (key: "starts_md" | "ends_md", part: "m" | "d", value: string) => {
    const [m = "01", d = "01"] = (draft[key] ?? "01-01").split("-");
    const next = part === "m" ? `${value.padStart(2, "0")}-${d}` : `${m}-${value.padStart(2, "0")}`;
    patch({ [key]: next });
  };

  const save = () => {
    let ok = true;
    if (!draft.name.trim()) {
      set_name_error("테마 이름을 입력해 주세요.");
      document.getElementById("theme_name")?.focus();
      ok = false;
    } else set_name_error("");
    if (ok && !draft.is_default && !(is_valid_month_day(draft.starts_md ?? "") && is_valid_month_day(draft.ends_md ?? ""))) {
      set_period_error("없는 날짜입니다. 기간을 다시 골라 주세요.");
      document.getElementById("theme_start_m")?.focus();
      ok = false;
    } else set_period_error("");
    if (!ok) return;
    if (pending || !result) {
      announce("대비를 확인하는 중입니다. 잠시 후 다시 눌러 주세요.");
      return;
    }
    if (result.worst_ratio < THEME_MIN_RATIO) {
      announce(`대비 ${format_ratio(result.worst_ratio)}로 4.5:1이 안 되어 저장할 수 없습니다. 대신 쓸 색을 골라 주세요.`);
      result_ref.current?.focus();
      return;
    }
    on_save({ ...draft, id: draft.id || create_id(), name: draft.name.trim() });
  };

  return (
    <div className="stack theme_editor" role="group" aria-labelledby="theme_editor_heading">
      <h3 id="theme_editor_heading" ref={heading_ref} tabIndex={-1}>
        {initial.id ? `테마 수정: ${initial.name}` : "새 테마"}
      </h3>
      <div className="grid">
        <div className="field">
          <label htmlFor="theme_name" className="field_label">
            테마 이름
          </label>
          <input
            id="theme_name"
            className="input"
            value={draft.name}
            aria-invalid={name_error ? true : undefined}
            aria-describedby={name_error ? "theme_name_error" : undefined}
            onChange={(e) => patch({ name: e.target.value })}
          />
          {name_error ? (
            <p id="theme_name_error" className="field_error">
              {name_error}
            </p>
          ) : null}
        </div>
        <div className="field">
          <label htmlFor="theme_color" className="field_label">
            테마 색
          </label>
          <div className="row">
            <input
              id="theme_color"
              type="color"
              className="color_input"
              value={draft.theme_hex}
              onChange={(e) => patch({ theme_hex: e.target.value })}
            />
            <code>{draft.theme_hex}</code>
          </div>
        </div>
      </div>

      {draft.is_default ? (
        <p className="muted">기본 테마는 기간이 없습니다. 기간에 맞는 테마가 없을 때 쓰입니다.</p>
      ) : (
        <fieldset aria-describedby={period_error ? "theme_period_error" : undefined}>
          <legend>적용 기간 (매년 반복)</legend>
          <div className="row">
            {(["starts_md", "ends_md"] as const).map((key) => {
              const [m, d] = (draft[key] ?? "01-01").split("-").map(Number);
              const prefix = key === "starts_md" ? "theme_start" : "theme_end";
              const word = key === "starts_md" ? "시작" : "끝";
              return (
                <div key={key} className="row" style={{ gap: "0.5rem" }}>
                  <label htmlFor={`${prefix}_m`} className="a11y_txt">
                    {word} 월
                  </label>
                  <select id={`${prefix}_m`} className="select" style={{ width: "auto" }} value={m} onChange={(e) => set_md(key, "m", e.target.value)}>
                    {MONTHS.map((v) => (
                      <option key={v} value={v}>
                        {v}월
                      </option>
                    ))}
                  </select>
                  <label htmlFor={`${prefix}_d`} className="a11y_txt">
                    {word} 일
                  </label>
                  <select id={`${prefix}_d`} className="select" style={{ width: "auto" }} value={d} onChange={(e) => set_md(key, "d", e.target.value)}>
                    {DAYS.map((v) => (
                      <option key={v} value={v}>
                        {v}일
                      </option>
                    ))}
                  </select>
                  <span aria-hidden="true">{key === "starts_md" ? "부터" : "까지"}</span>
                </div>
              );
            })}
          </div>
          <p className="field_hint">12월 1일 ~ 1월 6일처럼 해를 넘겨도 됩니다. 기간이 겹치면 더 짧은 테마가 먼저 쓰입니다.</p>
          {period_error ? (
            <p id="theme_period_error" className="field_error">
              {period_error}
            </p>
          ) : null}
        </fieldset>
      )}

      <div className="field">
        <label htmlFor="theme_illustration" className="field_label">
          배경 그림
        </label>
        <select
          id="theme_illustration"
          className="select"
          value={draft.illustration_id ?? ""}
          onChange={(e) => {
            const id = e.target.value || null;
            patch({ illustration_id: id, parts: id ? default_part_settings(id) : {} });
          }}
        >
          <option value="">그림 없음 (단색)</option>
          {ILLUSTRATIONS.map((item) => (
            <option key={item.id} value={item.id}>
              {item.label}
            </option>
          ))}
        </select>
      </div>

      {illustration ? (
        <fieldset>
          <legend>그림 부분별로 바꾸기</legend>
          <ul className="stack part_list">
            {illustration.parts.map((part) => {
              const setting = parts[part.id] ?? { visible: part.default_visible, color_hex: part.default_color };
              const update = (next: Partial<typeof setting>) => patch({ parts: { ...parts, [part.id]: { ...setting, ...next } } });
              return (
                <li key={part.id} className="row part_row">
                  <label className="check" style={{ flex: "1 1 12rem" }}>
                    <input type="checkbox" checked={setting.visible} onChange={(e) => update({ visible: e.target.checked })} />
                    <span>{part.label}</span>
                  </label>
                  <label htmlFor={`part_color_${part.id}`} className="a11y_txt">
                    {part.label} 색
                  </label>
                  <input
                    id={`part_color_${part.id}`}
                    type="color"
                    className="color_input"
                    value={setting.color_hex}
                    disabled={!setting.visible}
                    onChange={(e) => update({ color_hex: e.target.value })}
                  />
                </li>
              );
            })}
          </ul>
        </fieldset>
      ) : null}

      <label className="check switch">
        <input type="checkbox" role="switch" checked={draft.text_plate} onChange={(e) => patch({ text_plate: e.target.checked })} />
        <span>이름 글자 뒤에 테마 색 판 깔기 (그림이 글자와 겹칠 때)</span>
      </label>

      <BeforeAfter
        changed={is_changed}
        summary="왼쪽은 편집을 시작할 때의 패스, 오른쪽은 지금 고친 내용이 적용된 패스입니다."
        before={<PassMock org_name={org_name} logo_url={logo_url} theme={initial} />}
        after={<PassMock org_name={org_name} logo_url={logo_url} theme={draft} />}
      />

      <div className="grid">
        <figure className="preview_frame preview_light">
          <ThemeBand theme={draft}>
            <p className="theme_band_title">{draft.name || "테마 이름"}</p>
            <p style={{ margin: 0 }}>안녕하세요, 김민수님</p>
          </ThemeBand>
          <p style={{ margin: "0.75rem 0 0", color: tokens.accent_text_light, fontWeight: 700 }}>강조 글자 미리보기</p>
          <figcaption className="muted">밝은 화면</figcaption>
        </figure>
        <figure className="preview_frame preview_dark">
          <ThemeBand theme={draft}>
            <p className="theme_band_title">{draft.name || "테마 이름"}</p>
            <p style={{ margin: 0 }}>안녕하세요, 김민수님</p>
          </ThemeBand>
          <p style={{ margin: "0.75rem 0 0", color: tokens.accent_text_dark, fontWeight: 700 }}>강조 글자 미리보기</p>
          <figcaption style={{ color: "#ddd" }}>어두운 화면</figcaption>
        </figure>
      </div>

      <div
        ref={result_ref}
        tabIndex={-1}
        className={grade === "fail" ? "notice notice_danger stack" : "notice stack"}
        role="status"
        aria-live="polite"
      >
        {pending || !result || !grade ? (
          <p style={{ margin: 0 }}>대비 확인 중…</p>
        ) : (
          <>
            <p style={{ margin: 0, fontWeight: 700 }}>
              <Icon name={GRADE_TEXT[grade].icon} size={1.25} /> 이름 글자 대비 {format_ratio(result.worst_ratio)} ·{" "}
              <span className={GRADE_TEXT[grade].badge}>{GRADE_TEXT[grade].text}</span>
            </p>
            <p style={{ margin: 0 }}>
              글자색은 자동으로 {result.foreground_hex === "#ffffff" ? "흰색" : "검은색"}입니다. 버튼·강조 글자·초점 표시 색도 자동으로 맞춥니다.
            </p>
            {grade === "fail" ? <p style={{ margin: 0 }}>이대로는 저장할 수 없습니다. 아래 색 가운데 하나를 고르거나 글자 뒤 판을 깔아 주세요.</p> : null}
          </>
        )}
      </div>

      <Reveal open={Boolean(show_alternatives && failed_source)}>
      {show_alternatives && failed_source ? (
        <fieldset>
          <legend>대신 쓸 배경색 (대비가 높은 순)</legend>
          <div className="stack">
            <label className="choice alt_choice">
              <input type="radio" name={alt_name} checked={draft.theme_hex === failed_source.hex} onChange={() => patch({ theme_hex: failed_source.hex })} />
              <span>
                처음 고른 색 <code>{failed_source.hex}</code> 그대로 (판 깔기와 함께 쓸 때)
              </span>
            </label>
            {alternatives.map(({ hex, ratio }) => {
              const fg = derive_theme_tokens(hex).on_theme;
              return (
                <label key={hex} className="choice alt_choice">
                  <input type="radio" name={alt_name} checked={draft.theme_hex === hex} onChange={() => patch({ theme_hex: hex })} />
                  <ThemeBand theme={{ ...draft, theme_hex: hex }} compact>
                    <p className="theme_band_title">{draft.name || "테마"}</p>
                  </ThemeBand>
                  <span>
                    <code>{hex}</code>
                    {hex === DEFAULT_THEME_HEX ? " 기본 천심원 보라" : ""} · 글자 {fg === "#ffffff" ? "흰색" : "검은색"}
                    <br />
                    대비 {format_ratio(ratio)} {ratio >= THEME_MIN_RATIO ? "· 통과" : "· 그림과 겹쳐 부족"}
                  </span>
                </label>
              );
            })}
            <button type="button" className="btn" aria-pressed={draft.text_plate} onClick={() => patch({ text_plate: true })}>
              글자 뒤에 판 깔기로 해결 (색은 그대로)
            </button>
          </div>
        </fieldset>
      ) : null}
      </Reveal>

      <div className="btn_group">
        <button type="button" className="btn btn_primary" aria-disabled={grade === "fail" || pending ? true : undefined} onClick={save}>
          테마 저장
        </button>
        <button type="button" className="btn" onClick={on_cancel}>
          취소
        </button>
      </div>
    </div>
  );
}

/* ---------------- 도장 디자인 ---------------- */

function read_file_as_data_url(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ""));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

export function StampSection() {
  const stamps = use_app_state((s) => s.organization.stamp_designs);
  const [drafts, set_drafts] = useState<stamp_design[]>(stamps);
  useEffect(() => set_drafts(stamps), [stamps]);
  const [raw_colors, set_raw_colors] = useState<Record<string, string>>({});

  const update = (id: string, next: Partial<stamp_design>) => set_drafts((list) => list.map((s) => (s.id === id ? { ...s, ...next } : s)));
  const changed = JSON.stringify(drafts) !== JSON.stringify(stamps);

  return (
    <section className="card stack" aria-labelledby="stamp_heading">
      <h2 id="stamp_heading">출석 달력 도장</h2>
      <p className="muted">
        출석한 날 방문자 패스의 달력에 찍히는 도장입니다. 식구는 패스의 설정에서 이 중 하나를 고르고, 행사나 반복 일정에 도장을 정해 두면 그 도장이 먼저 찍힙니다.
        그림을 올리면(PNG·SVG·WebP·JPG, 300KB 이하) 모양 대신 그림이 찍힙니다. 첫 번째 도장이 기본입니다.
      </p>
      <ul className="stack" style={{ listStyle: "none", padding: 0, margin: 0 }}>
        {drafts.map((stamp) => {
          const raw = raw_colors[stamp.id];
          return (
            <li key={stamp.id} className="stack list_row">
              <div className="row">
                <span className="stamp_preview stamp_preview_light">
                  <StampMark design={stamp} size={2.5} />
                </span>
                <span className="stamp_preview stamp_preview_dark">
                  <StampMark design={stamp} size={2.5} />
                </span>
                <div className="field" style={{ flex: "1 1 10rem" }}>
                  <label htmlFor={`stamp_name_${stamp.id}`} className="field_label">
                    이름
                  </label>
                  <input id={`stamp_name_${stamp.id}`} className="input" value={stamp.name} onChange={(e) => update(stamp.id, { name: e.target.value })} />
                </div>
              </div>
              <div className="row">
                <label className="btn btn_tonal file_button">
                  <Icon name="image" />
                  <span>{stamp.image_url ? "그림 바꾸기" : "그림 올리기"}</span>
                  <span className="a11y_txt"> ({stamp.name})</span>
                  <input
                    type="file"
                    className="a11y_txt"
                    accept="image/png,image/svg+xml,image/webp,image/jpeg,image/gif"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      e.target.value = "";
                      if (!file) return;
                      if (file.size > 300 * 1024) {
                        announce("그림이 300KB보다 큽니다. 더 작은 그림을 올려 주세요.");
                        return;
                      }
                      if (!/^image\/(png|svg\+xml|webp|jpeg|gif)$/.test(file.type)) {
                        announce("PNG, SVG, WebP, JPG, GIF 그림만 올릴 수 있습니다.");
                        return;
                      }
                      const data_url = await read_file_as_data_url(file);
                      update(stamp.id, { image_url: data_url });
                      announce(`${stamp.name} 도장 그림을 올렸습니다. 도장 저장을 눌러야 반영됩니다.`);
                    }}
                  />
                </label>
                {stamp.image_url ? (
                  <button type="button" className="btn btn_tonal" onClick={() => update(stamp.id, { image_url: null })}>
                    <Icon name="delete" />
                    <span>그림 삭제</span>
                    <span className="a11y_txt"> ({stamp.name})</span>
                  </button>
                ) : null}
                {drafts.length > 1 ? (
                  <button type="button" className="btn btn_tonal btn_danger" onClick={() => set_drafts((list) => list.filter((s) => s.id !== stamp.id))}>
                    <Icon name="delete" />
                    <span>도장 삭제</span>
                    <span className="a11y_txt"> ({stamp.name})</span>
                  </button>
                ) : null}
              </div>
              <div className="row">
                <div className="field">
                  <label htmlFor={`stamp_shape_${stamp.id}`} className="field_label">
                    모양
                  </label>
                  <select
                    id={`stamp_shape_${stamp.id}`}
                    className="select"
                    value={stamp.shape}
                    onChange={(e) => update(stamp.id, { shape: e.target.value as stamp_design["shape"] })}
                  >
                    {STAMP_SHAPES.map((shape) => (
                      <option key={shape} value={shape}>
                        {STAMP_SHAPE_LABELS[shape]}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label htmlFor={`stamp_color_${stamp.id}`} className="field_label">
                    색
                  </label>
                  <input
                    id={`stamp_color_${stamp.id}`}
                    type="color"
                    className="color_input"
                    value={stamp.color_hex}
                    aria-describedby={raw && raw !== stamp.color_hex ? `stamp_color_hint_${stamp.id}` : undefined}
                    onChange={(e) => {
                      set_raw_colors((prev) => ({ ...prev, [stamp.id]: e.target.value }));
                      update(stamp.id, { color_hex: fit_stamp_color(e.target.value) });
                    }}
                  />
                </div>
              </div>
              {raw && raw !== stamp.color_hex ? (
                <p id={`stamp_color_hint_${stamp.id}`} className="field_hint" role="status">
                  고른 색 <code>{raw}</code>은 잘 안 보여서 <code>{stamp.color_hex}</code>로 조정했습니다.
                </p>
              ) : null}
            </li>
          );
        })}
      </ul>
      <div className="btn_group">
        <button
          type="button"
          className="btn"
          onClick={() => set_drafts((list) => [...list, { id: create_id(), name: "새 도장", shape: "heart", color_hex: fit_stamp_color("#c2185b") }])}
        >
          <Icon name="add" /> 도장 추가
        </button>
        <button
          type="button"
          className="btn btn_primary"
          disabled={!changed}
          onClick={() => {
            set_stamp_designs(drafts.map((s) => ({ ...s, name: s.name.trim() || STAMP_SHAPE_LABELS[s.shape] })));
            announce("도장 디자인을 저장했습니다.");
          }}
        >
          도장 저장
        </button>
      </div>
    </section>
  );
}

/* ---------------- 언어 국기 ---------------- */

export function LocaleFlagSection() {
  const flags = use_app_state((s) => s.organization.locale_flags);
  return (
    <section className="card stack" aria-labelledby="flag_heading">
      <h2 id="flag_heading">언어 선택에 보이는 국기</h2>
      <p className="muted">방문자 패스의 언어 목록에서 언어 이름 옆에 보이는 국기입니다. 국기가 여럿인 언어만 고를 수 있습니다.</p>
      {SUPPORTED_LOCALES.map((code) => {
        const options = LOCALE_FLAG_OPTIONS[code];
        if (options.length < 2) {
          return (
            <p key={code} className="row" style={{ margin: 0, gap: "0.5rem" }}>
              <FlagIcon code={flags[code]} />
              <span lang={code}>{LOCALE_LABELS[code]}</span>
              <span className="muted">· {FLAG_LABELS[flags[code]]}</span>
            </p>
          );
        }
        return (
          <fieldset key={code}>
            <legend lang={code}>{LOCALE_LABELS[code]}</legend>
            <div className="choice_list">
              {options.map((flag) => (
                <label key={flag} className="choice">
                  <input
                    type="radio"
                    name={`flag_${code}`}
                    checked={flags[code] === flag}
                    onChange={() => {
                      update_organization({ locale_flags: { ...flags, [code]: flag } }, "locale_flag.update");
                      announce(`${LOCALE_LABELS[code]} 국기를 ${FLAG_LABELS[flag]}(으)로 바꿨습니다.`);
                    }}
                  />
                  <FlagIcon code={flag} />
                  <span>{FLAG_LABELS[flag]}</span>
                </label>
              ))}
            </div>
          </fieldset>
        );
      })}
    </section>
  );
}
