// 공통 설정: 서버 연결 지점은 이 파일 한 곳에서만 바꿉니다.
// api_base_url 이 비어 있으면 서버 없이 데모 모드(브라우저 저장)로 동작합니다.
var app_config = {
	api_base_url: "https://ffwpu-qr-check-api.grape4842.workers.dev",
	organization_name: "세계평화통일가정연합 천원궁 천승대교회",
	// 화면과 인쇄물의 제목에 쓰는 이름. 전체 이름(위 organization_name)은 개인정보 처리방침과 서버 기록에만 씁니다.
	organization_short_name: "천원궁 천승대교회",
	duplicate_scan_minutes: 30,
	// 개인정보 삭제·문의를 받는 교회 연락처: 출시 전에 교회가 채웁니다. 비어 있으면 "교회 사무실"로 안내합니다.
	// (privacy.html, delete_request.html 의 data-church-contact 자리에 들어갑니다.)
	church_contact_name: "",
	church_contact_phone: "",
	church_contact_email: "",
	storage_key: "ffwpu_qr_check_proto_v2",
	prefs_key: "ffwpu_qr_check_proto_prefs_v2"
};
