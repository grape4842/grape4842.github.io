// 공통 영역 모음: 건너뛰기 링크, 헤더, 공통 메뉴, 푸터는 이 파일 한 곳에만 있습니다.
// 각 .html 파일에는 자리 표시 요소(<div data-include="header"></div> 등)만 있고,
// 이 파일이 그 자리에 아래 마크업을 넣어 줍니다. fetch를 쓰지 않으므로
// 파일을 더블클릭해 file:// 로 열어도 동작합니다.
//
// 수정 위치 안내
// - 메뉴 이름·순서·링크: 아래 header_html 안의 <nav> 부분만 고치면 전 페이지에 반영됩니다.
// - 메뉴 일본어 문구: js/common.js 의 menu_... 항목을 함께 고치세요.
// - 헤더·메뉴 모양(색상, 크기): css/apple.css 의 .app_header, .menu_link 에서 바꿉니다.
// - 탭 아이콘: 아래 tab_icon_paths 에 모양을 더하고 menu_items 에서 이름으로 씁니다.
// - 기관 이름: js/config.js 의 organization_name 에서 바꿉니다.
// - 푸터 문구: 아래 footer_html 을 고치세요. 일본어는 js/common.js 의 footer 입니다.
// 주의: data-i18n, data-page, data-org-name 속성은 지우지 마세요.
//       data-page 는 현재 페이지 표시(aria-current)에 쓰입니다.

// 공통 헤더와 메뉴 ------------------------------------------------------------
// iOS 내비게이션 바처럼 얇은 막대에 기관 이름만 둡니다. 큰 제목은 각 페이지 <h1>입니다.
// 서버 연결 상태(.demo_badge)는 화면이 아니라 설정 > 시연 메뉴(settings.html)와
// 시연 시작 페이지(demo.html)에서 보여 줍니다.
var header_html = `
		<a class="skip_link" href="#main" data-i18n="skip">본문으로 건너뛰기</a>
		<header class="app_header">
			<div class="content_width header_inner">
				<p class="org_name"><img class="org_logo" src="../../FFWPU/img/Cheonwongung_Logo.png" alt="" width="48" height="48"><span data-org-name>세계평화통일가정연합 천원궁 천승대교회</span></p>
			</div>
			<nav class="content_width menu_nav" data-nav-slot aria-label="주 메뉴" data-i18n-aria="menu_label"></nav>
		</header>
`;

// 하단 탭 아이콘 ---------------------------------------------------------------
// SF Symbols는 웹에 올릴 수 없어, 같은 비례(24 격자, 채움형)로 직접 그린 모양입니다.
// 새 탭을 넣을 때는 여기에 모양을 하나 더하고 아래 menu_items에서 이름으로 씁니다.
var tab_icon_paths = {
	qrcode: "M3 3h8v8H3zM5 5v4h4V5zM13 3h8v8h-8zM15 5v4h4V5zM3 13h8v8H3zM5 15v4h4v-4zM13 13h3v3h-3zM18 13h3v3h-3zM13 18h3v3h-3zM18 18h3v3h-3z",
	viewfinder: "M3 8V5a2 2 0 0 1 2-2h3v2H5v3zM16 3h3a2 2 0 0 1 2 2v3h-2V5h-3zM21 16v3a2 2 0 0 1-2 2h-3v-2h3v-3zM8 21H5a2 2 0 0 1-2-2v-3h2v3h3zM7.5 7.5h4v4h-4zM12.5 7.5h4v4h-4zM7.5 12.5h4v4h-4zM12.5 12.5h4v4h-4z",
	calendar: "M7 2h2v2h6V2h2v2h2a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2zM5 9v10h14V9zM7 11h3v3H7zM14 11h3v3h-3zM7 15.5h3v2.5H7z",
	person_card: "M4 4h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zM4 6v12h16V6zM9 8a2.2 2.2 0 1 1 0 4.4A2.2 2.2 0 0 1 9 8zM5.2 16.2c.4-1.9 1.9-3 3.8-3s3.4 1.1 3.8 3zM14 9h4.5v1.8H14zM14 12.6h4.5v1.8H14z",
	wrench: "M21.6 6.4l-3.2 3.2-2.7-.6-.6-2.7 3.2-3.2a5.6 5.6 0 0 0-7.1 7L3.6 17.7a2 2 0 0 0 2.8 2.8l7.6-7.6a5.6 5.6 0 0 0 7.6-6.5z",
	people: "M8.5 11a3.5 3.5 0 1 1 0-7 3.5 3.5 0 0 1 0 7zM16.5 11a3 3 0 1 1 0-6 3 3 0 0 1 0 6zM1.5 19c0-3.3 3.1-6 7-6s7 2.7 7 6v1h-14zM17.5 20v-1c0-2-.8-3.7-2.1-4.9.4-.1.8-.1 1.1-.1 3.3 0 6 2.3 6 5.2V20z",
	gear: "M10.3 2h3.4l.5 2.6c.6.2 1.2.5 1.7.9l2.5-.9 1.7 2.9-2 1.8c.1.6.1 1.2 0 1.8l2 1.8-1.7 2.9-2.5-.9c-.5.4-1.1.7-1.7.9l-.5 2.6h-3.4l-.5-2.6c-.6-.2-1.2-.5-1.7-.9l-2.5.9-1.7-2.9 2-1.8a5.4 5.4 0 0 1 0-1.8l-2-1.8 1.7-2.9 2.5.9c.5-.4 1.1-.7 1.7-.9zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z"
};

// 탭 하나: 아이콘 + 글자. data-page는 현재 페이지 표시(aria-current)에 쓰입니다.
function tab_link(href, page, icon, label, i18n_key) {
	var i18n = i18n_key ? ' data-i18n="' + i18n_key + '"' : "";
	return '<a class="menu_link" href="' + href + '" data-page="' + page + '">'
		+ '<svg class="material_symbol tab_icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill-rule="evenodd" d="' + tab_icon_paths[icon] + '"/></svg>'
		+ '<span' + i18n + '>' + label + '</span></a>';
}

// 공통 푸터 ------------------------------------------------------------------
var footer_html = `
		<footer class="content_width app_footer">
			<p data-i18n="footer">시제품이라 실제 개인정보는 입력하지 마세요.</p>
		</footer>
`;

// 아래부터는 삽입 동작입니다. 디자인 수정 때는 건드리지 않아도 됩니다. --------
// 각 페이지는 <body data-current-page="home"> 처럼 자기 이름을 알려 줍니다.
// 이름이 메뉴 링크의 data-page 와 같은 항목에 aria-current="page"가 붙습니다.
// 시연 안내 투어(js/demo_tour.js)를 모든 페이지에 불러옵니다. 실제 앱에는 없는 기능입니다.
function load_demo_tour() {
	var script = document.createElement("script");
	script.src = "js/demo_tour.js";
	document.body.appendChild(script);
}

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
	// 식구·스캐너·관리자 화면은 나눠서 드리므로 메뉴도 섞지 않습니다.
	// data-app="member|scanner|admin"인 페이지는 그쪽 메뉴만, 시작 화면(start)은 메뉴 없이 선택지만,
	// 설정처럼 공통인 페이지는 마지막으로 쓴 쪽 메뉴를 보여 줍니다.
	var app_role = document.body.getAttribute("data-app");
	if (app_role === "member" || app_role === "scanner" || app_role === "admin") {
		try { localStorage.setItem("app_role", app_role); } catch (error) {}
	} else if (app_role !== "start") {
		try { app_role = localStorage.getItem("app_role") || "member"; } catch (error) { app_role = "member"; }
	}
	// 하단 바는 이 요소 하나만 돌려씁니다. 역할에 따라 안의 항목만 바꿉니다.
	var menu_items = {
		member: tab_link("visitor.html", "visitor", "qrcode", "내 출석 QR", "menu_visitor")
			+ tab_link("calendar.html", "calendar", "calendar", "출석 달력", "visitor_stamps")
			+ tab_link("my.html", "my", "person_card", "내 정보")
			+ tab_link("settings.html", "settings", "gear", "설정", "menu_settings"),
		scanner: tab_link("scanner.html", "scanner", "viewfinder", "QR 스캔", "menu_scanner")
			+ tab_link("field.html", "field", "wrench", "현장 도구")
			+ tab_link("settings.html", "settings", "gear", "설정", "menu_settings"),
		admin: tab_link("admin.html", "admin", "people", "출석 관리", "menu_admin")
			+ tab_link("field.html", "field", "wrench", "현장 도구")
			+ tab_link("settings.html", "settings", "gear", "설정", "menu_settings")
	};
	var nav = document.querySelector(".menu_nav[data-nav-slot]");
	if (nav) {
		if (menu_items[app_role]) nav.innerHTML = menu_items[app_role];
		else nav.remove();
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

load_demo_tour();
