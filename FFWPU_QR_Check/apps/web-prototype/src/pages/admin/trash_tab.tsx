/** 휴지통: 30일 보관 후 자동 영구 삭제. 되살리기·즉시 삭제 */

import { useState } from "react";
import { TRASH_RETENTION_DAYS, get_days_until_purge, type visitor } from "@qr-attendance/shared-types";
import { announce } from "../../components/announcer";
import { Icon } from "../../components/icons";
import { ModalDialog } from "../../components/modal_dialog";
import { format_date_time } from "../../lib/utils";
import { get_visitor_name, purge_visitor, restore_visitor, use_app_state } from "../../store/store";

export function TrashTab() {
  const trashed = use_app_state((s) => s.visitors.filter((v) => v.deleted_at));
  const [purging, set_purging] = useState<visitor | null>(null);
  const sorted = [...trashed].sort((a, b) => (a.deleted_at ?? "").localeCompare(b.deleted_at ?? ""));

  return (
    <section className="card stack" aria-labelledby="trash_heading">
      <h2 id="trash_heading">휴지통</h2>
      <p className="muted">삭제한 정보는 {TRASH_RETENTION_DAYS}일 동안 보관된 뒤 출석 기록과 함께 자동으로 영구 삭제됩니다.</p>
      {sorted.length === 0 ? (
        <p>휴지통이 비어 있습니다.</p>
      ) : (
        <div className="table_scroll" role="region" aria-label="휴지통 표" tabIndex={0}>
          <table>
            <caption className="a11y_txt">휴지통 목록, 영구 삭제가 가까운 순</caption>
            <thead>
              <tr>
                <th scope="col">이름</th>
                <th scope="col">삭제한 날</th>
                <th scope="col">영구 삭제까지</th>
                <th scope="col">관리</th>
              </tr>
            </thead>
            <tbody>
              {sorted.map((v) => {
                const name = get_visitor_name(v);
                const days = get_days_until_purge(v.deleted_at ?? new Date().toISOString());
                return (
                  <tr key={v.id}>
                    <th scope="row" style={{ background: "transparent" }}>
                      {name}
                    </th>
                    <td>{format_date_time(v.deleted_at)}</td>
                    <td>
                      <span className={days <= 3 ? "badge badge_danger" : "badge"}>{days}일 남음</span>
                    </td>
                    <td>
                      <div className="row" style={{ flexWrap: "nowrap" }}>
                        <button
                          type="button"
                          className="btn btn_small"
                          onClick={() => {
                            restore_visitor(v.id);
                            announce(`${name}님을 명단으로 되살렸습니다.`);
                          }}
                        >
                          <Icon name="restore" />
                          <span>되살리기</span><span className="a11y_txt">: {name}</span>
                        </button>
                        <button type="button" className="btn btn_small btn_danger" onClick={() => set_purging(v)}>
                          지금 영구 삭제<span className="a11y_txt">: {name}</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <ModalDialog
        open={!!purging}
        title="영구 삭제할까요?"
        on_close={() => set_purging(null)}
        actions={
          <button
            type="button"
            className="btn btn_danger"
            onClick={() => {
              if (!purging) return;
              purge_visitor(purging.id);
              announce(`${get_visitor_name(purging)}님의 정보를 영구 삭제했습니다.`);
              set_purging(null);
            }}
          >
            <Icon name="delete" />
            <span>영구 삭제</span>
          </button>
        }
      >
        <p>
          <strong>{get_visitor_name(purging)}</strong>님의 정보와 출석 기록, 동의 기록이 모두 지워지며 되돌릴 수 없습니다.
        </p>
      </ModalDialog>
    </section>
  );
}
