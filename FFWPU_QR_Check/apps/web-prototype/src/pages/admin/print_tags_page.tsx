/**
 * 인쇄: QR 명찰(A4 8개) · 종이 QR 스티커 라벨(A4 24칸) · 장소 QR(A4 한 장에 하나).
 * 브라우저 인쇄에서 "PDF로 저장"도 가능.
 */

import { useEffect, useMemo, useState } from "react";
import { build_place_qr_value, get_active_fields } from "@qr-attendance/shared-types";
import { QrCode } from "../../components/qr_code";
import { use_page_title } from "../../components/use_page_title";
import { href } from "../../lib/router";
import { get_visitor_name, use_app_state } from "../../store/store";
import { get_print_job, type print_kind } from "./print_queue";
import { is_embedded_preview } from "../../lib/platform";
import { Icon } from "../../components/icons";

const KIND_LABELS: Record<print_kind, { title: string; hint: string }> = {
  tags: { title: "QR 명찰", hint: "A4 한 장에 8개(90×64mm)씩 인쇄됩니다." },
  stickers: {
    title: "QR 스티커 라벨",
    hint: "A4 한 장에 24칸(64×34mm) 라벨지에 맞춰 인쇄됩니다. 휴대폰이 없는 분의 성경책·교적 카드에 붙여 쓰세요.",
  },
  places: { title: "장소 QR", hint: "A4 한 장에 장소 하나씩 크게 인쇄됩니다. 입구나 대성전·강당 문 앞에 붙여 두세요." },
};

export function PrintTagsPage() {
  const job = get_print_job();
  const [kind, set_kind] = useState<print_kind>(job.kind);
  use_page_title(`${KIND_LABELS[kind].title} 인쇄`);
  const visitors = use_app_state((s) => s.visitors);
  const places = use_app_state((s) => s.places);
  const org = use_app_state((s) => s.organization);
  const meta_fields = useMemo(
    () => get_active_fields(org.field_schemas).filter((f) => f.key !== "f_name" && f.type !== "text").slice(0, 2),
    [org.field_schemas],
  );

  const targets = useMemo(() => {
    const live = visitors.filter((v) => !v.deleted_at);
    if (!job.ids || job.kind === "places") return live;
    const order = new Map(job.ids.map((id, index) => [id, index] as const));
    return live.filter((v) => order.has(v.id)).sort((a, b) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0));
  }, [visitors, job]);

  useEffect(() => {
    document.documentElement.lang = "ko";
  }, []);

  const count = kind === "places" ? `${places.length}곳` : `${targets.length}명`;

  return (
    <main className="page" id="main" tabIndex={-1}>
      <div className="no_print stack" style={{ marginBottom: "1.5rem" }}>
        <h1>
          {KIND_LABELS[kind].title} 인쇄 · {count}
        </h1>
        <fieldset>
          <legend>인쇄할 것</legend>
          <div className="choice_list">
            {(Object.keys(KIND_LABELS) as print_kind[]).map((key) => (
              <label key={key} className="choice">
                <input type="radio" name="print_kind" checked={kind === key} onChange={() => set_kind(key)} />
                <span>{KIND_LABELS[key].title}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <p className="muted">{KIND_LABELS[kind].hint} 인쇄 창에서 대상 프린터를 "PDF로 저장"으로 고르면 PDF 파일이 됩니다.</p>
        {is_embedded_preview() ? (
          <p className="notice">
            Claude 앱 미리보기에서는 인쇄 창이 열리지 않습니다. PC에서 프로토타입을 실행하거나, 페이지를 새 창으로 열어 인쇄해 주세요.
          </p>
        ) : null}
        <div className="btn_group">
          <button type="button" className="btn btn_primary" onClick={() => window.print()}>
            <Icon name="print" /> 인쇄하기
          </button>
          <a className="btn" href={href(kind === "places" ? "/admin/events" : "/admin/visitors")}>
            관리 화면으로 돌아가기
          </a>
        </div>
      </div>

      {kind === "tags" ? (
        <div className="tag_sheet">
          {targets.map((v) => {
            const name = get_visitor_name(v);
            return (
              <article key={v.id} className="name_tag" aria-label={`${name} 명찰`}>
                <div>
                  <p className="name_tag_org" style={{ margin: 0 }}>
                    {org.logo_url ? <img src={org.logo_url} alt="" /> : null}
                    {org.name}
                  </p>
                  <p className="name_tag_name" style={{ margin: "2mm 0" }}>
                    {name}
                  </p>
                  <p className="name_tag_meta" style={{ margin: 0 }}>
                    {meta_fields.map((f) => v.profile_data[f.key]).filter(Boolean).join(" · ")}
                  </p>
                </div>
                <QrCode value={v.qr_token} label={`${name}님의 출석 QR 코드`} logo_url={org.logo_url} quiet_zone={2} />
              </article>
            );
          })}
        </div>
      ) : null}

      {kind === "stickers" ? (
        <div className="sticker_sheet">
          {targets.map((v) => {
            const name = get_visitor_name(v);
            return (
              <article key={v.id} className="sticker" aria-label={`${name} 스티커 라벨`}>
                <QrCode value={v.qr_token} label={`${name}님의 출석 QR 코드`} quiet_zone={2} />
                <div>
                  <p className="sticker_name">{name}</p>
                  <p className="sticker_org">{org.name}</p>
                </div>
              </article>
            );
          })}
        </div>
      ) : null}

      {kind === "places" ? (
        <div className="place_sheet">
          {places.map((p) => (
            <article key={p.id} className="place_poster" aria-label={`${p.name} 장소 QR`}>
              <p className="place_poster_org">{org.name}</p>
              <h2 className="place_poster_name">{p.name} 출석</h2>
              <div className="place_poster_qr">
                <QrCode value={build_place_qr_value(p.place_token)} label={`${p.name} 장소 출석 QR 코드`} />
              </div>
              <p className="place_poster_hint">휴대폰 패스에서 "장소 QR 찍기"를 누르고 이 QR을 비춰 주세요.</p>
              {p.rotating_qr ? (
                <p className="place_poster_hint no_print notice notice_danger">
                  이 장소는 "화면에 띄운 QR만 인정"이 켜져 있어 인쇄한 QR로는 출석되지 않습니다.
                </p>
              ) : null}
            </article>
          ))}
        </div>
      ) : null}
    </main>
  );
}
