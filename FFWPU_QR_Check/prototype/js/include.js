// 공통 영역 모음: 건너뛰기 링크, 헤더, 공통 메뉴, 푸터는 이 파일 한 곳에만 있습니다.
// 각 .html 파일에는 자리 표시 요소(<div data-include="header"></div> 등)만 있고,
// 이 파일이 그 자리에 아래 마크업을 넣어 줍니다. fetch를 쓰지 않으므로
// 파일을 더블클릭해 file:// 로 열어도 동작합니다.
//
// 수정 위치 안내
// - 메뉴 이름·순서·링크: 아래 header_html 안의 <nav> 부분만 고치면 전 페이지에 반영됩니다.
// - 메뉴 일본어 문구: js/common.js 의 menu_... 항목을 함께 고치세요.
// - 헤더·메뉴 모양(색상, 크기): css/common.css 의 .app_header, .menu_link 에서 바꿉니다.
// - 기관 이름: js/config.js 의 organization_name 에서 바꿉니다.
// - 푸터 문구: 아래 footer_html 을 고치세요. 일본어는 js/common.js 의 footer 입니다.
// 주의: data-i18n, data-page, data-org-name 속성은 지우지 마세요.
//       data-page 는 현재 페이지 표시(aria-current)에 쓰입니다.

// 공통 헤더와 메뉴 ------------------------------------------------------------
var header_html = `
		<a class="skip_link" href="#main" data-i18n="skip">본문으로 건너뛰기</a>
		<header class="app_header">
			<div class="content_width header_inner">
				<p class="org_name"><img class="org_logo" src="../../FFWPU/img/Cheonwongung_Logo.png" alt="" width="48" height="48"><span data-org-name>세계평화통일가정연합 천원궁 천승대교회</span></p>
				<p class="demo_badge" data-i18n="demo_badge">QR 출석 시제품 · 데모 데이터</p>
			</div>
			<nav class="content_width menu_nav" aria-label="주 메뉴" data-i18n-aria="menu_label">
				<a class="menu_link" href="index.html" data-page="home"><span class="material_symbol" aria-hidden="true">&#xea67;</span><span data-i18n="menu_home">처음</span></a>
				<a class="menu_link" href="visitor.html" data-page="visitor"><span class="material_symbol" aria-hidden="true">&#xe7fd;</span><span data-i18n="menu_visitor">방문자 패스</span></a>
				<a class="menu_link" href="scanner.html" data-page="scanner"><span class="material_symbol" aria-hidden="true">&#xf206;</span><span data-i18n="menu_scanner">현장 스캐너</span></a>
				<a class="menu_link" href="admin.html" data-page="admin"><span class="material_symbol" aria-hidden="true">&#xe7fd;</span><span data-i18n="menu_admin">관리자 명단</span></a>
				<a class="menu_link" href="settings.html" data-page="settings"><span class="material_symbol" aria-hidden="true">&#xe8b8;</span><span data-i18n="menu_settings">설정</span></a>
			</nav>
		</header>
`;

// 공통 푸터 ------------------------------------------------------------------
var footer_html = `
		<footer class="content_width app_footer">
			<p data-i18n="footer">시제품이라 실제 개인정보는 입력하지 마세요.</p>
		</footer>
`;

// 아래부터는 삽입 동작입니다. 디자인 수정 때는 건드리지 않아도 됩니다. --------
// 각 페이지는 <body data-current-page="home"> 처럼 자기 이름을 알려 줍니다.
// 이름이 메뉴 링크의 data-page 와 같은 항목에 aria-current="page"가 붙습니다.
(function insert_common_areas() {
	var templates = {
		header: header_html,
		footer: footer_html
	};
	var slots = document.querySelectorAll("[data-include]");
	for (var i = 0; i < slots.length; i++) {
		var name = slots[i].getAttribute("data-include");
		if (templates[name]) {
			slots[i].outerHTML = templates[name];
		}
	}
	var current_page = document.body.getAttribute("data-current-page");
	if (current_page) {
		var links = document.querySelectorAll(".menu_link[data-page]");
		for (var j = 0; j < links.length; j++) {
			if (links[j].getAttribute("data-page") === current_page) {
				links[j].setAttribute("aria-current", "page");
			}
		}
	}
})();
