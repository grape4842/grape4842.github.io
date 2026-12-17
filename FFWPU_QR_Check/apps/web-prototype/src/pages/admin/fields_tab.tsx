/**
 * 항목 설정(노코드 빌더). 바꾸는 즉시 저장되고 등록 마법사·명단·CSV·스캐너에 반영된다.
 * 순서 변경은 드래그 대신 위/아래 버튼 (키보드·화면 낭독기·터치 모두 동작).
 */

import { useMemo, useState } from "react";
import {
  FIELD_INPUT_TYPES,
  FIELD_INPUT_TYPE_LABELS,
  LOCALE_LABELS,
  build_field_question,
  create_field_key,
  find_unmatched_values,
  normalize_input_value,
  reorder_fields,
  validate_field_schemas,
  type field_input_type,
  type field_schema,
  type locale_code,
} from "@qr-attendance/shared-types";
import { announce } from "../../components/announcer";
import { Icon } from "../../components/icons";
import { BLESSING_FIELD_KEY, sort_blessing_list } from "../../lib/church_fields";
import { set_field_schemas, use_app_state } from "../../store/store";

const OTHER_LOCALES: locale_code[] = ["en", "ja", "zh-TW", "zh-CN", "fil"];

/** 축복 목록: 축복가정을 고른 분이 고르는 목록. 연도순으로 정렬해 저장한다 */
function BlessingListEditor({ list, on_change }: { list: string[]; on_change: (list: string[]) => void }) {
  const [name, set_name] = useState("");
  const [error, set_error] = useState("");
  const sorted = sort_blessing_list(list);
  const add = () => {
    const value = normalize_input_value(name);
    if (!value) {
      set_error("더할 축복 이름을 적어 주세요. 예: 2027 천주축복");
      return;
    }
    if (sorted.includes(value)) {
      set_error("이미 목록에 있습니다.");
      return;
    }
    set_error("");
    on_change(sort_blessing_list([...sorted, value]));
    set_name("");
    announce(`${value}을(를) 축복 목록에 더했습니다.`);
  };
  return (
    <div className="stack">
      <p className="field_hint" style={{ margin: 0 }}>
        축복가정을 고른 분이 고르는 목록입니다. 오래된 축복부터 보이고, 이름에 연도(숫자 4자리)가 있으면 태어난 해에 맞춰 19살이 되는 해부터 25년 동안의 축복만 보입니다.
      </p>
      <div className="row" style={{ alignItems: "flex-end" }}>
        <div className="field" style={{ flex: "1 1 14rem" }}>
          <label htmlFor="blessing_add" className="field_label">
            축복 더하기
          </label>
          <input
            id="blessing_add"
            className="input"
            value={name}
            placeholder="예: 2027 천주축복"
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? "blessing_add_error" : undefined}
            onChange={(e) => set_name(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                add();
              }
            }}
          />
        </div>
        <button type="button" className="btn btn_tonal" onClick={add}>
          <Icon name="add" />
          <span>더하기</span>
        </button>
      </div>
      {error ? (
        <p id="blessing_add_error" className="field_error" style={{ margin: 0 }}>
          {error}
        </p>
      ) : null}
      <details>
        <summary>축복 목록 보기 ({sorted.length}개)</summary>
        <ul className="chip_list" style={{ marginTop: "0.75rem" }}>
          {sorted.map((item) => (
            <li key={item} className="chip">
              <span>{item}</span>
              <button
                type="button"
                className="chip_remove"
                aria-label={`${item} 삭제`}
                onClick={() => {
                  on_change(sorted.filter((x) => x !== item));
                  announce(`${item}을(를) 목록에서 뺐습니다. 이미 저장된 분의 값은 그대로 남습니다.`);
                }}
              >
                <Icon name="close" size={1.25} />
              </button>
            </li>
          ))}
        </ul>
      </details>
    </div>
  );
}

export function FieldsTab() {
  const schemas = use_app_state((s) => s.organization.field_schemas);
  const visitors = use_app_state((s) => s.visitors);
  const ordered = useMemo(() => [...schemas].sort((a, b) => a.order - b.order), [schemas]);
  const errors = useMemo(() => validate_field_schemas(ordered), [ordered]);
  const [option_drafts, set_option_drafts] = useState<Record<string, string>>({});

  const save = (next: field_schema[]) => set_field_schemas(reorder_fields(next));

  const update_field = (key: string, patch: Partial<field_schema>) => {
    save(ordered.map((f) => (f.key === key ? { ...f, ...patch } : f)));
  };

  const move = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= ordered.length) return;
    const next = [...ordered];
    const [item] = next.splice(index, 1);
    if (!item) return;
    next.splice(target, 0, item);
    save(next);
    announce(`${item.label} 항목을 ${target + 1}번째로 옮겼습니다.`);
    // 같은 버튼에 포커스 유지 (끝에 닿으면 반대 버튼)
    window.requestAnimationFrame(() => {
      const direction = target === 0 ? "down" : target === ordered.length - 1 ? "up" : delta === -1 ? "up" : "down";
      document.getElementById(`move_${direction}_${item.key}`)?.focus();
    });
  };

  const add_field = () => {
    const key = create_field_key(ordered.map((f) => f.key));
    save([...ordered, { key, label: "새 항목", type: "hybrid", options: ["선택 1", "선택 2"], required: false, order: ordered.length + 1, active: true }]);
    announce("새 항목을 맨 아래에 추가했습니다.");
    window.requestAnimationFrame(() => document.getElementById(`label_${key}`)?.focus());
  };

  const remove_field = (field: field_schema) => {
    save(ordered.filter((f) => f.key !== field.key));
    announce(`${field.label} 항목을 삭제했습니다.`);
  };

  return (
    <section className="stack" aria-labelledby="fields_heading">
      <div className="card">
        <h2 id="fields_heading">항목 설정</h2>
        <p className="muted">
          바꾸는 즉시 저장됩니다. 항목 이름을 바꿔도 기존 데이터는 그대로 남습니다. 끄면 등록·명단·CSV에서 숨겨지고 값은 보존됩니다.
        </p>
        {errors.length ? (
          <div className="notice notice_danger" role="alert">
            <p style={{ margin: 0, fontWeight: 700 }}>확인이 필요한 항목 {errors.length}건</p>
            <ul style={{ margin: "0.5rem 0 0" }}>
              {errors.map((e, i) => (
                <li key={i}>
                  {ordered.find((f) => f.key === e.key)?.label || e.key}: {e.message}
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </div>

      <ol className="stack" style={{ listStyle: "none", padding: 0, margin: 0 }}>
        {ordered.map((field, index) => {
          const has_data = visitors.some((v) => v.profile_data[field.key]);
          const unmatched = find_unmatched_values(field, visitors.filter((v) => !v.deleted_at).map((v) => v.profile_data));
          const draft = option_drafts[field.key] ?? (field.options ?? []).join("\n");
          return (
            <li key={field.key} className="card stack">
              <div className="row row_between">
                <h3 id={`field_title_${field.key}`} style={{ margin: 0 }}>
                  {index + 1}. {field.label || "(이름 없음)"} {field.active ? null : <span className="badge">꺼짐</span>}
                </h3>
                <div className="btn_group">
                  <button
                    id={`move_up_${field.key}`}
                    type="button"
                    className="btn btn_small"
                    disabled={index === 0}
                    onClick={() => move(index, -1)}
                  >
                    <span aria-hidden="true">▲</span> 위로<span className="a11y_txt">: {field.label}</span>
                  </button>
                  <button
                    id={`move_down_${field.key}`}
                    type="button"
                    className="btn btn_small"
                    disabled={index === ordered.length - 1}
                    onClick={() => move(index, 1)}
                  >
                    <span aria-hidden="true">▼</span> 아래로<span className="a11y_txt">: {field.label}</span>
                  </button>
                </div>
              </div>

              <div className="grid">
                <div className="field">
                  <label htmlFor={`label_${field.key}`} className="field_label">
                    항목 이름
                  </label>
                  <input
                    id={`label_${field.key}`}
                    className="input"
                    value={field.label}
                    onChange={(e) => update_field(field.key, { label: e.target.value })}
                  />
                  <p className="field_hint">
                    등록 화면 질문: “{build_field_question(field.label || "항목", field.type)}”
                  </p>
                </div>
                <div className="field">
                  <label htmlFor={`type_${field.key}`} className="field_label">
                    입력 방식
                  </label>
                  <select
                    id={`type_${field.key}`}
                    className="select"
                    value={field.type}
                    disabled={field.key === "f_name" || field.key === BLESSING_FIELD_KEY}
                    onChange={(e) => update_field(field.key, { type: e.target.value as field_input_type })}
                  >
                    {FIELD_INPUT_TYPES.map((type) => (
                      <option key={type} value={type}>
                        {FIELD_INPUT_TYPE_LABELS[type]}
                      </option>
                    ))}
                  </select>
                  {field.key === "f_name" ? <p className="field_hint">이름은 직접 입력으로 고정됩니다.</p> : null}
                  {field.key === BLESSING_FIELD_KEY ? <p className="field_hint">식구 여부는 정해진 선택지(축복가정·식구·평화대사·아직 식구 아님)로 고정됩니다.</p> : null}
                </div>
              </div>

              {field.key === BLESSING_FIELD_KEY ? (
                <BlessingListEditor
                  list={field.options ?? []}
                  on_change={(options) => update_field(field.key, { options })}
                />
              ) : field.type !== "text" ? (
                <div className="field">
                  <label htmlFor={`options_${field.key}`} className="field_label">
                    선택 버튼 (한 줄에 하나)
                  </label>
                  <textarea
                    id={`options_${field.key}`}
                    className="textarea"
                    value={draft}
                    aria-describedby={unmatched.length ? `unmatched_${field.key}` : undefined}
                    onChange={(e) => {
                      set_option_drafts((d) => ({ ...d, [field.key]: e.target.value }));
                      const options = [...new Set(e.target.value.split("\n").map(normalize_input_value).filter(Boolean))];
                      update_field(field.key, { options });
                    }}
                  />
                  {unmatched.length ? (
                    <p id={`unmatched_${field.key}`} className="notice">
                      목록에 없는 기존 값 {unmatched.length}개: {unmatched.slice(0, 5).join(", ")}
                      {unmatched.length > 5 ? " 외" : ""}. 데이터는 지워지지 않습니다. 필요하면 위 목록에 추가해 주세요.
                    </p>
                  ) : null}
                </div>
              ) : null}

              <div className="row">
                <label className="check">
                  <input
                    type="checkbox"
                    checked={field.active}
                    disabled={field.key === "f_name"}
                    onChange={(e) => update_field(field.key, { active: e.target.checked })}
                  />
                  <span>사용</span>
                </label>
                <label className="check">
                  <input
                    type="checkbox"
                    checked={field.required}
                    disabled={field.key === "f_name"}
                    onChange={(e) => update_field(field.key, { required: e.target.checked })}
                  />
                  <span>필수 입력</span>
                </label>
              </div>

              <details>
                <summary className="btn btn_small" style={{ listStyle: "none", display: "inline-flex" }}>
                  다른 언어 항목 이름
                </summary>
                <div className="grid" style={{ marginTop: "0.75rem" }}>
                  {OTHER_LOCALES.map((code) => (
                    <div className="field" key={code}>
                      <label htmlFor={`i18n_${field.key}_${code}`} className="field_label">
                        {LOCALE_LABELS[code]}
                      </label>
                      <input
                        id={`i18n_${field.key}_${code}`}
                        className="input"
                        lang={code}
                        value={field.label_i18n?.[code] ?? ""}
                        onChange={(e) => update_field(field.key, { label_i18n: { ...field.label_i18n, [code]: e.target.value } })}
                      />
                    </div>
                  ))}
                </div>
              </details>

              {field.key !== "f_name" ? (
                has_data ? (
                  <p className="field_hint">입력된 데이터가 있어 삭제할 수 없습니다. 숨기려면 “사용”을 끄세요.</p>
                ) : (
                  <button type="button" className="btn btn_small btn_danger" style={{ alignSelf: "flex-start" }} onClick={() => remove_field(field)}>
                    항목 삭제<span className="a11y_txt">: {field.label}</span>
                  </button>
                )
              ) : null}
            </li>
          );
        })}
      </ol>

      <button type="button" className="btn btn_primary btn_block" onClick={add_field}>
        <Icon name="add" /> 새 항목 추가
      </button>
    </section>
  );
}
