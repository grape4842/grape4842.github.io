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
import { BlessingInput } from "../../components/blessing_input";
import {
  BLESSING_FIELD_KEY,
  FAMILY_RELATION_GROUPS,
  FAMILY_RELATION_OPTIONS,
  GENDER_FIELD_KEY,
  RELATION_SPOUSE,
  ZONE_FIELD_KEY,
  can_pick_zone,
  resolve_family_relation,
} from "../../lib/church_fields";
import { ZoneInput } from "../../components/zone_input";
import { DEPARTMENT_FIELD_KEY } from "@qr-attendance/shared-types";
import { ModalDialog } from "../../components/modal_dialog";
import { QrCode } from "../../components/qr_code";
import { BirthDateInput } from "../../components/birth_date_input";
import { AttendanceCalendar } from "../../components/attendance_calendar";
import { format_date_time } from "../../lib/utils";
import { Icon } from "../../components/icons";
import {
  PASS_CLAIM_MINUTES,
  approve_visitor,
  create_pass_claim,
  get_visitor_name,
  is_pending,
  link_family,
  reissue_qr,
  revoke_device,
  set_family_relation,
  unlink_family,
  update_visitor,
  use_app_state,
} from "../../store/store";
import { Reveal } from "../../components/reveal";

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
        <StatusNotices visitor={visitor} />
        {fields.map((field) =>
          field.key === BLESSING_FIELD_KEY ? (
            <BlessingInput
              key={`${visitor.id}_${field.key}`}
              id_prefix="edit_blessing"
              show_legend
              birth_year={birth.year.length === 4 ? Number(birth.year) : null}
              blessing_list={field.options ?? null}
              value={profile[field.key] ?? ""}
              on_change={(value) => set_profile((p) => ({ ...p, [field.key]: value }))}
              error={errors[field.key] ?? null}
            />
          ) : (
            <div key={`${visitor.id}_${field.key}`} className="stack">
              <FieldInput
                field={field}
                value={profile[field.key] ?? ""}
                on_change={(value) =>
                  set_profile((p) => {
                    const next = { ...p, [field.key]: value };
                    if (field.key === DEPARTMENT_FIELD_KEY && !can_pick_zone(value)) next[ZONE_FIELD_KEY] = "";
                    return next;
                  })
                }
                error={errors[field.key] ?? null}
              />
              {field.key === DEPARTMENT_FIELD_KEY && can_pick_zone(profile[DEPARTMENT_FIELD_KEY]) ? (
                <ZoneInput id="edit_zone" value={profile[ZONE_FIELD_KEY] ?? ""} on_change={(value) => set_profile((p) => ({ ...p, [ZONE_FIELD_KEY]: value }))} />
              ) : null}
            </div>
          ),
        )}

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

        <PassTransfer visitor={visitor} />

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
  const visitor_stamp_id = use_app_state((s) => s.visitors.find((v) => v.id === visitor_id)?.stamp_id ?? null);
  const logs = use_app_state((s) => s.logs);
  const events = use_app_state((s) => s.events);
  const schedules = use_app_state((s) => s.schedules);
  const places = use_app_state((s) => s.places);
  const stamps = use_app_state((s) => s.organization.stamp_designs);
  const mine = useMemo(() => logs.filter((l) => l.visitor_id === visitor_id), [logs, visitor_id]);
  return (
    <div className="card">
      <AttendanceCalendar locale="ko" logs={mine} events={events} schedules={schedules} places={places} stamps={stamps} visitor_stamp_id={visitor_stamp_id} heading_tag="h3" />
    </div>
  );
}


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
          이 분의 가족 관계 (가족 대표 기준)
        </label>
        <select
          id="family_relation"
          className="select"
          aria-describedby="family_relation_hint"
          value={visitor.family_relation ?? ""}
          onChange={(e) => {
            const head = members.find((m) => m.id !== visitor.id && (m.family_relation ?? "").startsWith("가장"));
            const next = resolve_family_relation(e.target.value, visitor.profile_data[GENDER_FIELD_KEY], head?.profile_data[GENDER_FIELD_KEY]);
            set_family_relation(visitor.id, next);
            announce(next ? `가족 관계를 ${next}(으)로 저장했습니다.` : "가족 관계를 비웠습니다.");
          }}
        >
          <option value="">정하지 않음</option>
          {visitor.family_relation && !FAMILY_RELATION_OPTIONS.includes(visitor.family_relation) ? (
            <option value={visitor.family_relation}>{visitor.family_relation} (예전 값)</option>
          ) : null}
          <option value={RELATION_SPOUSE}>배우자 (성별에 따라 주체·대상으로 저장)</option>
          {FAMILY_RELATION_GROUPS.map((group) => (
            <optgroup key={group.label} label={group.label}>
              {group.options.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
        <p id="family_relation_hint" className="field_hint">
          배우자를 고르면 이 분이 남성일 때 주체(남편), 여성일 때 대상(아내)으로 저장합니다. 믿음의 부모·자녀도 고를 수 있습니다.
        </p>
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

/* ---------------- 승인 대기·삭제 요청 ---------------- */

function StatusNotices({ visitor }: { visitor: visitor }) {
  const name = get_visitor_name(visitor);
  return (
    <>
      {is_pending(visitor) ? (
        <div className="notice stack">
          <p style={{ margin: 0, fontWeight: 800 }}>
            <Icon name="pending" size={1.25} /> 
            {visitor.approval_reason === "minor" ? "만 14세 미만 본인 등록 · 보호자 또는 담당자 승인 필요" : "본인 등록 · 담당자 확인 필요"}
          </p>
          <p style={{ margin: 0 }}>등록한 정보가 맞는지 확인한 뒤 승인해 주세요. 승인 전에는 출석할 수 없습니다.</p>
          <button
            type="button"
            className="btn btn_primary"
            onClick={() => {
              approve_visitor(visitor.id);
              announce(`${name}님을 승인했습니다.`);
            }}
          >
            <span aria-hidden="true">✓</span>
            <span>승인하기</span>
          </button>
        </div>
      ) : visitor.approved_at ? (
        <p className="muted" style={{ margin: 0 }}>
          {visitor.approved_by?.startsWith("guardian:") ? "보호자" : "담당자"} 승인 · {format_date_time(visitor.approved_at)}
        </p>
      ) : null}
      {visitor.deletion_requested_at ? (
        <p className="notice notice_danger" style={{ margin: 0 }}>
          본인이 {format_date_time(visitor.deletion_requested_at)}에 정보 삭제를 요청했습니다. 확인한 뒤 명단의 삭제 버튼으로 휴지통에 옮겨 주세요.
        </p>
      ) : null}
    </>
  );
}

/* ---------------- 새 휴대폰으로 패스 옮기기 ---------------- */

/**
 * 아이디·비밀번호 없이 패스를 옮긴다: 담당자가 10분짜리 1회용 QR을 띄우고,
 * 어르신은 새 휴대폰 카메라로 찍기만 하면 된다. 주소의 코드는 한 번 쓰면 끝나고 QR 토큰과 다르다.
 */
function PassTransfer({ visitor }: { visitor: visitor }) {
  const [claim, set_claim] = useState<{ code: string; expires_at: string } | null>(null);
  const name = get_visitor_name(visitor);
  const url = claim ? `${window.location.origin}${window.location.pathname}#pass-claim-${claim.code}` : "";

  return (
    <section className="stack" aria-labelledby="transfer_heading" style={{ marginTop: "1rem" }}>
      <h3 id="transfer_heading">새 휴대폰으로 패스 옮기기</h3>
      <p className="muted" style={{ margin: 0 }}>
        휴대폰을 바꾸셨거나 패스가 사라졌을 때 씁니다. 아이디·비밀번호 없이, 새 휴대폰 카메라로 아래 QR을 찍으면 패스가 열립니다.
      </p>
      {claim ? (
        <>
          <div className="qr_box" style={{ width: "min(100%, 12rem)", marginLeft: 0 }}>
            <QrCode value={url} label={`${name}님 패스 옮기기 QR, ${PASS_CLAIM_MINUTES}분 동안 한 번만 쓸 수 있음`} logo_url={null} />
          </div>
          <p role="status" style={{ margin: 0 }}>
            {format_date_time(claim.expires_at)}까지 한 번만 쓸 수 있습니다. 카메라가 없으면 새 휴대폰에서 이 주소를 여세요:{" "}
            <code style={{ overflowWrap: "anywhere" }}>{url}</code>
          </p>
        </>
      ) : null}
      <button
        type="button"
        className="btn"
        onClick={() => {
          const next = create_pass_claim(visitor.id);
          if (!next) return;
          set_claim(next);
          announce(`${name}님 패스 옮기기 QR을 만들었습니다. ${PASS_CLAIM_MINUTES}분 안에 찍어 주세요.`);
        }}
      >
        <Icon name="send_to_phone" />
        <span>{claim ? "QR 새로 만들기" : "패스 옮기기 QR 만들기"}</span>
      </button>
    </section>
  );
}
