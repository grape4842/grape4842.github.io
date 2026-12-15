/** 변경 기록(감사 로그): 누가 언제 무엇을 바꿨는지. 개인정보 원문은 남기지 않는다. */

import { format_date_time } from "../../lib/utils";
import { use_app_state } from "../../store/store";

const ACTION_LABELS: Record<string, string> = {
  "visitor.create": "등록",
  "visitor.update": "정보 수정",
  "visitor.delete": "휴지통으로 이동",
  "visitor.restore": "되살리기",
  "visitor.purge": "영구 삭제",
  "qr.reissue": "QR 재발급",
  "device.revoke": "기기 연결 해제",
  "csv.export": "CSV 다운로드",
  "theme.update": "테마 색 변경",
  "logo.update": "로고 변경",
  "logo.remove": "로고 삭제",
  "icon.update": "앱 아이콘 변경",
};

export function AuditTab() {
  const entries = use_app_state((s) => s.audit_logs);
  return (
    <section className="card stack" aria-labelledby="audit_heading">
      <h2 id="audit_heading">변경 기록</h2>
      <p className="muted">수정·삭제·되살리기·CSV 다운로드·QR 재발급을 기록합니다. 이름은 일부만 남깁니다.</p>
      {entries.length === 0 ? (
        <p>아직 기록이 없습니다.</p>
      ) : (
        <div className="table_scroll" role="region" aria-label="변경 기록 표" tabIndex={0}>
          <table>
            <caption className="a11y_txt">변경 기록, 최신순</caption>
            <thead>
              <tr>
                <th scope="col">시각</th>
                <th scope="col">담당자</th>
                <th scope="col">작업</th>
                <th scope="col">대상</th>
                <th scope="col">내용</th>
              </tr>
            </thead>
            <tbody>
              {entries.map((entry) => (
                <tr key={entry.id}>
                  <td style={{ whiteSpace: "nowrap" }}>{format_date_time(entry.created_at)}</td>
                  <td>{entry.actor_name}</td>
                  <td>{ACTION_LABELS[entry.action] ?? entry.action}</td>
                  <td>{entry.target_label}</td>
                  <td>{entry.detail || "-"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
