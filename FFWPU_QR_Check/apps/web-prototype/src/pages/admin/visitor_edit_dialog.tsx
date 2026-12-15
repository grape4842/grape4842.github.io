/** 방문자 정보 수정 (관리자 전용): 프로필·생년월일·연락처·언어, 가족, 출석 달력, 기기 연결, QR 재발급, 동의 현황 */

import { useEffect, useMemo, useState } from "react";
import {
  LOCALE_LABELS,
  SUPPORTED_LOCALES,
  format_phone_display,
  get_active_fields,
  get_device_label,
  normalize_phone_number,
  split_birth_date,
  validate_birth_date,
  validate_profile,
  type birth_date_error,
  type birth_date_parts,
  type visitor,
  type locale_code,
  type profile_data,
} from "@qr-attendance/shared-types";
import { announce } from "../../components/announcer";
import { FieldInput } from "../../components/field_input";
import { ModalDialog } from "../../components/modal_dialog";
import { QrCode } from "../../components/qr_code";
import { BirthDateInput } from "../../components/birth_date_input";
import { AttendanceCalendar } from "../../components/attendance_calendar";
import { format_date_time } from "../../lib/utils";
import {
  get_visitor_name,
  link_family,
  reissue_qr,
  revoke_device,
  set_family_relation,
  unlink_family,
  update_visitor,
  use_app_state,
} from "../../store/store";

interface visitor_edit_dialog_props {
  visitor_id: string | null;
  on_close: () => void;
}

const CONSENT_LABELS = { personal_info: "개인정보", sensitive_info: "민감정보", guardian: "보호자" } as const;

export function VisitorEditDialog({ visitor_id, on_close }: visitor_edit_dialog_props) {
  const visitor = use_app_state((s) => s.visitors.find((v) => v.id === visitor_id) ?? null);
  const org = use_app_state((s) => s.organization);
  const devices = use_app_state((s) => s.devices.filter((d) => d.visitor_id === visitor_id && !d.revoked_at));
  const consents = use_app_state((s) => s.consents.filter((c) => c.visitor_id === visitor_id && !c.withdrawn_at));
  const fields = get_active_fields(org.field_schemas);

  const [profile, set_profile] = useState<profile_data>({});
  const [contact, set_contact] = useState({ phone: "", alt: "", note: "" });
  const [locale, set_locale] = useState<locale_code>("ko");
  const [errors, set_errors] = useState<Record<string, string>>({});
  const [confirm_reissue, set_confirm_reissue] = useState(false);
  const [birth, set_birth] = useState<birth_date_parts>({ year: "", month: "", day: "" });
  const [birth_errors, set_birth_errors] = useState<birth_date_error[]>([]);
  const [show_calendar, set_show_calendar] = useState(false);

  // 대화상자를 열 때마다 현재 값으로 채운다
  useEffect(() => {
    if (!visitor) return;
    set_profile({ ...visitor.profile_data });
    set_contact({
      phone: format_phone_display(visitor.contact_phone),
      alt: format_phone_display(visitor.contact_phone_alt),
      note: visitor.contact_note ?? "",
    });
    set_locale(visitor.preferred_locale);
    set_birth(split_birth_date(visitor.birth_date));
    set_birth_errors([]);
    set_show_calendar(false);
    set_errors({});
    set_confirm_reissue(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visitor_id]);

  if (!visitor) return <ModalDialog open={false} title="" on_close={on_close}>{null}</ModalDialog>;
  const name = get_visitor_name(visitor);

  const save = () => {
    const next_errors: Record<string, string> = {};
    for (const error of validate_profile(org.field_schemas, profile)) next_errors[error.key] = error.message;
    if (contact.phone.trim() && !normalize_phone_number(contact.phone)) next_errors.contact_phone = "연락처 형식을 확인해 주세요. 예: 010-1234-5678";
    if (contact.alt.trim() && !normalize_phone_number(contact.alt)) next_errors.contact_phone_alt = "보호자 연락처 형식을 확인해 주세요.";
    const birth_result = validate_birth_date(birth, false);
    set_birth_errors(birth_result.errors);
    if (birth_result.errors[0]) next_errors.birth_date = birth_result.errors[0].message;
    set_errors(next_errors);
    const count = Object.keys(next_errors).length;
    if (count) {
      announce(`입력 오류 ${count}건이 있습니다. ${Object.values(next_errors)[0]}`);
      return;
    }
    update_visitor(visitor.id, {
      profile_data: profile,
      contact_phone: contact.phone,
      contact_phone_alt: contact.alt,
      contact_note: contact.note,
      preferred_locale: locale,
      birth_date: birth_result.value,
    });
    announce(`${profile.f_name ?? name}님의 정보를 저장했습니다.`);
    on_close();
  };

  return (
    <ModalDialog
      open={!!visitor_id}
      title={`${name}님 정보 수정`}
      on_close={on_close}
      actions={
        <button type="button" className="btn btn_primary" onClick={save}>
          저장
        </button>
      }
    >
      <div className="stack">
        {fields.map((field) => (
          <FieldInput
            key={`${visitor.id}_${field.key}`}
            field={field}
            value={profile[field.key] ?? ""}
            on_change={(value) => set_profile((p) => ({ ...p, [field.key]: value }))}
            error={errors[field.key] ?? null}
          />
        ))}

        <BirthDateInput id_prefix="edit_birth" value={birth} on_change={set_birth} errors={birth_errors} legend="생년월일 (모르면 비워 두세요)" />

        <FamilySection visitor={visitor} />

        <h3 style={{ marginTop: "1rem" }}>연락처</h3>
        <PhoneField id="edit_phone" label="본인 연락처" value={contact.phone} error={errors.contact_phone} on_change={(phone) => set_contact({ ...contact, phone })} />
        <PhoneField id="edit_alt" label="보호자·가족 연락처" value={contact.alt} error={errors.contact_phone_alt} on_change={(alt) => set_contact({ ...contact, alt })} />
        <div className="field">
          <label htmlFor="edit_note" className="field_label">
            보호자와의 관계
          </label>
          <input id="edit_note" className="input" value={contact.note} onChange={(e) => set_contact({ ...contact, note: e.target.value })} />
        </div>

        <div className="field">
          <label htmlFor="edit_locale" className="field_label">
            안내 언어 (환영 음성)
          </label>
          <select id="edit_locale" className="select" value={locale} onChange={(e) => set_locale(e.target.value as locale_code)}>
            {SUPPORTED_LOCALES.map((code) => (
              <option key={code} value={code}>
                {LOCALE_LABELS[code]}
              </option>
            ))}
          </select>
        </div>

        <h3 style={{ marginTop: "1rem" }}>출석 달력</h3>
        {show_calendar ? (
          <VisitorCalendar visitor_id={visitor.id} />
        ) : (
          <button type="button" className="btn" onClick={() => set_show_calendar(true)}>
            출석 달력 보기 (누적 {visitor.attendance_count}회)
          </button>
        )}

        <h3 style={{ marginTop: "1rem" }}>동의 현황</h3>
        <p>
          {consents.length
            ? consents.map((c) => `${CONSENT_LABELS[c.consent_type]} (${format_date_time(c.agreed_at)})`).join(", ")
            : "동의 기록 없음 — 다음 방문 때 동의를 받아 주세요."}
        </p>

        <h3 style={{ marginTop: "1rem" }}>연결된 기기</h3>
        {devices.length === 0 ? (
          <p className="muted">연결된 기기가 없습니다.</p>
        ) : (
          <ul className="stack" style={{ listStyle: "none", padding: 0, margin: 0 }}>
            {devices.map((device) => (
              <li key={device.id} className="row row_between" style={{ borderBottom: "1px solid var(--border_soft)", paddingBottom: "0.5rem" }}>
                <div>
                  <p style={{ margin: 0, fontWeight: 700 }}>{get_device_label(device)}</p>
                  <p className="muted" style={{ margin: 0 }}>
                    {[device.os_version, device.app_version && `앱 ${device.app_version}`, `최근 사용 ${format_date_time(device.last_seen_at)}`]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                </div>
                <button
                  type="button"
                  className="btn btn_small btn_danger"
                  onClick={() => {
                    revoke_device(device.id);
                    announce(`${get_device_label(device)} 연결을 해제했습니다.`);
                  }}
                >
                  연결 해제<span className="a11y_txt">: {get_device_label(device)}</span>
                </button>
              </li>
            ))}
          </ul>
        )}

        <h3 style={{ marginTop: "1rem" }}>QR 코드</h3>
        <div className="qr_box" style={{ width: "min(100%, 12rem)", marginLeft: 0 }}>
          <QrCode value={visitor.qr_token} label={`${name}님의 현재 QR 코드`} logo_url={org.logo_url} />
        </div>
        {confirm_reissue ? (
          <div className="notice notice_danger stack">
            <p style={{ margin: 0 }}>다시 발급하면 기존 QR과 명찰, 연결된 기기가 모두 사용할 수 없게 됩니다.</p>
            <div className="btn_group">
              <button
                type="button"
                className="btn btn_danger"
                onClick={() => {
                  reissue_qr(visitor.id);
                  set_confirm_reissue(false);
                  announce("QR 코드를 다시 발급했습니다. 새 명찰을 인쇄해 주세요.");
                }}
              >
                다시 발급하기
              </button>
              <button type="button" className="btn" onClick={() => set_confirm_reissue(false)}>
                취소
              </button>
            </div>
          </div>
        ) : (
          <button type="button" className="btn" onClick={() => set_confirm_reissue(true)}>
            QR 다시 발급 (휴대폰 분실·교체 시)
          </button>
        )}
      </div>
    </ModalDialog>
  );
}

function PhoneField({ id, label, value, error, on_change }: { id: string; label: string; value: string; error: string | undefined; on_change: (v: string) => void }) {
  return (
    <div className="field">
      <label htmlFor={id} className="field_label">
        {label}
      </label>
      <input
        id={id}
        className="input"
        type="tel"
        inputMode="tel"
        value={value}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}_error` : undefined}
        onChange={(e) => on_change(e.target.value)}
      />
      {error ? (
        <p id={`${id}_error`} className="field_error">
          {error}
        </p>
      ) : null}
    </div>
  );
}

function VisitorCalendar({ visitor_id }: { visitor_id: string }) {
  const logs = use_app_state((s) => s.logs);
  const events = use_app_state((s) => s.events);
  const schedules = use_app_state((s) => s.schedules);
  const places = use_app_state((s) => s.places);
  const stamps = use_app_state((s) => s.organization.stamp_designs);
  const mine = useMemo(() => logs.filter((l) => l.visitor_id === visitor_id), [logs, visitor_id]);
  return (
    <div className="card">
      <AttendanceCalendar locale="ko" logs={mine} events={events} schedules={schedules} places={places} stamps={stamps} heading_tag="h3" />
    </div>
  );
}

const RELATION_SUGGESTIONS = ["가장", "배우자", "자녀", "부모", "형제자매", "조부모", "손자녀"];

/** 가족 묶기: 출석은 사람마다 따로, 가족은 명단에서 묶어 보는 연결일 뿐 */
function FamilySection({ visitor }: { visitor: visitor }) {
  const visitors = use_app_state((s) => s.visitors);
  const [query, set_query] = useState("");
  const members = visitor.family_id ? visitors.filter((v) => v.family_id === visitor.family_id && !v.deleted_at) : [];
  const q = query.trim();
  const candidates = q
    ? visitors.filter((v) => !v.deleted_at && v.id !== visitor.id && (!visitor.family_id || v.family_id !== visitor.family_id) && get_visitor_name(v).includes(q)).slice(0, 6)
    : [];

  return (
    <section className="stack" aria-labelledby="family_heading" style={{ marginTop: "1rem" }}>
      <h3 id="family_heading">가족</h3>
      <p className="muted" style={{ margin: 0 }}>
        출석은 한 분씩 따로 기록됩니다. 가족으로 묶으면 명단에서 함께 볼 수 있습니다.
      </p>
      <div className="field">
        <label htmlFor="family_relation" className="field_label">
          이 분의 가족 관계
        </label>
        <input
          id="family_relation"
          className="input"
          list="family_relation_options"
          value={visitor.family_relation ?? ""}
          onChange={(e) => set_family_relation(visitor.id, e.target.value)}
        />
        <datalist id="family_relation_options">
          {RELATION_SUGGESTIONS.map((r) => (
            <option key={r} value={r} />
          ))}
        </datalist>
      </div>
      {members.length > 1 ? (
        <ul className="stack" style={{ listStyle: "none", padding: 0, margin: 0 }}>
          {members.map((m) => (
            <li key={m.id} className="row row_between list_row">
              <span>
                <strong>{get_visitor_name(m)}</strong> {m.family_relation ? `· ${m.family_relation}` : ""}
                {m.id === visitor.id ? " (이 분)" : ""}
              </span>
              <button
                type="button"
                className="btn btn_small"
                onClick={() => {
                  unlink_family(m.id);
                  announce(`${get_visitor_name(m)}님을 가족 묶음에서 뺐습니다.`);
                }}
              >
                묶음에서 빼기<span className="a11y_txt">: {get_visitor_name(m)}</span>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p style={{ margin: 0 }}>아직 가족으로 묶인 분이 없습니다.</p>
      )}
      <div className="field">
        <label htmlFor="family_search" className="field_label">
          가족으로 묶을 분 이름 검색
        </label>
        <input id="family_search" type="search" className="input" value={query} onChange={(e) => set_query(e.target.value)} />
      </div>
      {q ? (
        candidates.length ? (
          <ul className="stack" style={{ listStyle: "none", padding: 0, margin: 0 }} aria-label="검색 결과">
            {candidates.map((c) => (
              <li key={c.id}>
                <button
                  type="button"
                  className="btn btn_block"
                  onClick={() => {
                    link_family(visitor.id, c.id);
                    set_query("");
                    announce(`${get_visitor_name(c)}님을 가족으로 묶었습니다.`);
                  }}
                >
                  {get_visitor_name(c)}
                  {c.profile_data.f_group ? ` · ${c.profile_data.f_group}` : ""} 가족으로 묶기
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="muted" role="status">
            검색 결과가 없습니다.
          </p>
        )
      ) : null}
    </section>
  );
}
