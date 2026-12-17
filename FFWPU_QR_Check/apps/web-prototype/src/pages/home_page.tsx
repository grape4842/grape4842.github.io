import { href } from "../lib/router";
import { use_page_title } from "../components/use_page_title";
import { use_app_state } from "../store/store";

export function HomePage() {
  use_page_title("처음");
  const org_name = use_app_state((s) => s.organization.name);
  const member_noun = use_app_state((s) => s.organization.terminology.member_noun);
  const visitor_count = use_app_state((s) => s.visitors.filter((v) => !v.deleted_at).length);

  return (
    <div className="page">
      <h1>QR 출석 플랫폼 웹 프로토타입</h1>
      <p className="muted">
        {org_name} · 등록된 {member_noun} {visitor_count}명 (샘플 데이터). 서버 없이 이 브라우저에 저장됩니다.
      </p>

      <div className="grid_3 grid" style={{ marginTop: "1.5rem" }}>
        <section className="card stack" aria-labelledby="home_pass">
          <h2 id="home_pass">방문자 패스</h2>
          <p>QR 코드를 보여 주는 {member_noun}용 화면입니다. 계절 테마 띠, 출석 달력(도장), 장소 QR 찍기, 휴대폰 지갑 넣기가 있고, 상세 메뉴에서 언어(국기)·글자 크기·화면 모드·편의 설정을 바꿉니다.</p>
          <a className="btn btn_primary btn_block" href={href("/pass")}>
            방문자 패스 열기
          </a>
        </section>
        <section className="card stack" aria-labelledby="home_scanner">
          <h2 id="home_scanner">현장 스캐너</h2>
          <p>카메라로 QR을 자동 인식해 출석을 처리합니다. 단말마다 어느 행사로 출석을 인정할지(자동·고정) 정하고, 처음 온 분은 생년월일까지 한 화면에 한 질문씩 등록합니다.</p>
          <a className="btn btn_primary btn_block" href={href("/scanner")}>
            현장 스캐너 열기
          </a>
        </section>
        <section className="card stack" aria-labelledby="home_admin">
          <h2 id="home_admin">관리자 웹</h2>
          <p>명단(생일·가족), 항목 설정, 계절·행사 테마와 도장, 장소·반복 일정·출석 기록, 엑셀(CSV), 명찰·스티커·장소 QR 인쇄를 합니다.</p>
          <a className="btn btn_primary btn_block" href={href("/admin/visitors")}>
            관리자 웹 열기
          </a>
        </section>
      </div>

      <section className="card" style={{ marginTop: "1.5rem" }} aria-labelledby="home_tip">
        <h2 id="home_tip">출석 흐름 시험하는 법</h2>
        <ol>
          <li>이 페이지를 탭 두 개로 엽니다.</li>
          <li>한 탭에서 <strong>방문자 패스</strong>를 열고 아무 분이나 고릅니다.</li>
          <li>다른 탭에서 <strong>현장 스캐너</strong>를 열고 같은 분을 "데모 스캔"하거나, 휴대폰 카메라로 패스의 QR을 비춥니다.</li>
          <li>패스 탭이 환영 화면으로 바뀌고 음성 안내와 진동(지원 기기)이 나옵니다.</li>
          <li>패스의 <strong>장소 QR 찍기</strong> → "데모"에서 <strong>1층 로비</strong>을 고르면 혼자서도 출석해 볼 수 있습니다 (상시 출석 데모 일정).</li>
        </ol>
        <p className="muted">
          Claude 링크로 열면 휴대폰 두 대(스캐너·방문자)끼리도 환영 화면이 실시간으로 연동됩니다. 단, 명단은 기기마다 따로 저장되므로
          새로 등록한 분은 등록한 기기에만 있습니다. 진짜 기기 간 데이터 공유는 백엔드 단계에서 붙입니다.
        </p>
      </section>
    </div>
  );
}
