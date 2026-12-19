/** 관리자 웹: 메뉴는 링크(#/admin/…)로 이동해 새로고침·뒤로 가기에도 위치가 유지된다 */

import { href } from "../../lib/router";
import { use_page_title } from "../../components/use_page_title";
import { use_app_state } from "../../store/store";
import { VisitorsTab } from "./visitors_tab";
import { TrashTab } from "./trash_tab";
import { FieldsTab } from "./fields_tab";
import { BrandingTab } from "./branding_tab";
import { EventsTab } from "./events_tab";
import { AuditTab } from "./audit_tab";
import { Icon } from "../../components/icons";

const TABS = [
  { id: "visitors", label: "명단" },
  { id: "trash", label: "휴지통" },
  { id: "fields", label: "항목 설정" },
  { id: "branding", label: "로고·테마" },
  { id: "events", label: "행사·출석" },
  { id: "audit", label: "변경 기록" },
] as const;

export function AdminPage({ tab }: { tab: string }) {
  const active = TABS.find((t) => t.id === tab) ?? TABS[0];
  const member_noun = use_app_state((s) => s.organization.terminology.member_noun);
  const trash_count = use_app_state((s) => s.visitors.filter((v) => v.deleted_at).length);
  use_page_title(`관리자 · ${active.label}`);

  return (
    <div className="page admin_page">
      <h1>
        관리자 웹 <span className="muted" style={{ fontSize: "1.125rem" }}>· {active.label}</span>
      </h1>
      <nav aria-label="관리자 메뉴">
        <ul className="tab_list">
          {TABS.map((t) => (
            <li key={t.id}>
              <a className="btn btn_small" href={href(`/admin/${t.id}`)} aria-current={t.id === active.id ? "page" : undefined}>
                {t.id === "visitors" ? `${member_noun} ${t.label}` : t.label}
                {t.id === "trash" && trash_count ? ` (${trash_count})` : ""}
              </a>
            </li>
          ))}
        </ul>
      </nav>
      <p className="notice" style={{ marginBottom: "1rem" }}>
        <Icon name="lock" size={1.25} /> 앱에서는 관리자 화면을 열 때 지문이나 패턴(기기 잠금)으로 본인을 확인합니다. 웹 시제품에서는 생략합니다.
      </p>
      {active.id === "visitors" ? <VisitorsTab /> : null}
      {active.id === "trash" ? <TrashTab /> : null}
      {active.id === "fields" ? <FieldsTab /> : null}
      {active.id === "branding" ? <BrandingTab /> : null}
      {active.id === "events" ? <EventsTab /> : null}
      {active.id === "audit" ? <AuditTab /> : null}
    </div>
  );
}
