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
		<!-- 개발용 메뉴: 시제품 확인용입니다. 정식 앱에서는 이 바를 빼고
		     식구님용·스캐너·관리용을 각각 따로 배포합니다. 아래 헤더부터가 정식 화면입니다. -->
		<nav class="dev_bar" aria-label="개발용 화면 선택">
			<span class="dev_bar_label">개발용</span>
			<a class="dev_link" href="visitor.html" data-dev-app="member">식구님용·QR 있음</a>
			<a class="dev_link" href="register.html" data-dev-app="member">식구님용·지금 등록</a>
			<a class="dev_link" href="find.html" data-dev-app="member">식구님용·내 QR 찾기</a>
			<a class="dev_link" href="scanner.html" data-dev-app="scanner">스캐너</a>
			<a class="dev_link" href="admin.html" data-dev-app="admin">관리용</a>
		</nav>
		<header class="app_header">
			<div class="content_width header_inner">
				<p class="org_name"><img class="org_logo" src="../../FFWPU/img/Cheonwongung_Logo.png" alt="" width="48" height="48"><span data-org-name>세계평화통일가정연합 천원궁 천승대교회</span></p>
				<p class="demo_badge" data-i18n="demo_badge">QR 출석 시제품 · 데모 데이터</p>
			</div>
			<nav class="content_width menu_nav" data-nav-slot aria-label="주 메뉴" data-i18n-aria="menu_label"></nav>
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
	var menu_items = { member: `<a class="menu_link" href="visitor.html" data-page="visitor"><svg class="material_symbol" viewBox="0 -960 960 960" aria-hidden="true" focusable="false"><path d="M367-527q-47-47-47-113t47-113q47-47 113-47t113 47q47 47 47 113t-47 113q-47 47-113 47t-113-47ZM160-240v-32q0-34 17.5-62.5T224-378q62-31 126-46.5T480-440q66 0 130 15.5T736-378q29 15 46.5 43.5T800-272v32q0 33-23.5 56.5T720-160H240q-33 0-56.5-23.5T160-240Z"/></svg><span data-i18n="menu_visitor">내 출석 QR</span></a><a class="menu_link" href="calendar.html" data-page="calendar"><span data-i18n="visitor_stamps">출석 달력</span></a><a class="menu_link" href="my.html" data-page="my"><span>내 정보</span></a><a class="menu_link" href="settings.html" data-page="settings"><svg class="material_symbol" viewBox="0 -960 960 960" aria-hidden="true" focusable="false"><path d="M433-80q-27 0-46.5-18T363-142l-9-66q-13-5-24.5-12T307-235l-62 26q-25 11-50 2t-39-32l-47-82q-14-23-8-49t27-43l53-40q-1-7-1-13.5v-27q0-6.5 1-13.5l-53-40q-21-17-27-43t8-49l47-82q14-23 39-32t50 2l62 26q11-8 23-15t24-12l9-66q4-26 23.5-44t46.5-18h94q27 0 46.5 18t23.5 44l9 66q13 5 24.5 12t22.5 15l62-26q25-11 50-2t39 32l47 82q14 23 8 49t-27 43l-53 40q1 7 1 13.5v27q0 6.5-2 13.5l53 40q21 17 27 43t-8 49l-48 82q-14 23-39 32t-50-2l-60-26q-11 8-23 15t-24 12l-9 66q-4 26-23.5 44T527-80h-94Zm49-260q58 0 99-41t41-99q0-58-41-99t-99-41q-59 0-99.5 41T342-480q0 58 40.5 99t99.5 41Z"/></svg><span data-i18n="menu_settings">설정</span></a>`, scanner: `<a class="menu_link" href="scanner.html" data-page="scanner"><svg class="material_symbol" viewBox="0 -960 960 960" aria-hidden="true" focusable="false"><path d="M120-680q-17 0-28.5-11.5T80-720v-120q0-17 11.5-28.5T120-880h120q17 0 28.5 11.5T280-840q0 17-11.5 28.5T240-800h-80v80q0 17-11.5 28.5T120-680Zm0 600q-17 0-28.5-11.5T80-120v-120q0-17 11.5-28.5T120-280q17 0 28.5 11.5T160-240v80h80q17 0 28.5 11.5T280-120q0 17-11.5 28.5T240-80H120Zm600 0q-17 0-28.5-11.5T680-120q0-17 11.5-28.5T720-160h80v-80q0-17 11.5-28.5T840-280q17 0 28.5 11.5T880-240v120q0 17-11.5 28.5T840-80H720Zm91.5-611.5Q800-703 800-720v-80h-80q-17 0-28.5-11.5T680-840q0-17 11.5-28.5T720-880h120q17 0 28.5 11.5T880-840v120q0 17-11.5 28.5T840-680q-17 0-28.5-11.5ZM700-200v-60h60v60h-60Zm0-120v-60h60v60h-60Zm-60 60v-60h60v60h-60Zm-60 60v-60h60v60h-60Zm-60-60v-60h60v60h-60Zm120-120v-60h60v60h-60Zm-60 60v-60h60v60h-60Zm-60-60v-60h60v60h-60Zm40-140q-17 0-28.5-11.5T520-560v-160q0-17 11.5-28.5T560-760h160q17 0 28.5 11.5T760-720v160q0 17-11.5 28.5T720-520H560ZM240-200q-17 0-28.5-11.5T200-240v-160q0-17 11.5-28.5T240-440h160q17 0 28.5 11.5T440-400v160q0 17-11.5 28.5T400-200H240Zm0-320q-17 0-28.5-11.5T200-560v-160q0-17 11.5-28.5T240-760h160q17 0 28.5 11.5T440-720v160q0 17-11.5 28.5T400-520H240Zm20 260h120v-120H260v120Zm0-320h120v-120H260v120Zm320 0h120v-120H580v120Z"/></svg><span data-i18n="menu_scanner">QR 스캔</span></a><a class="menu_link" href="field.html" data-page="field"><span>현장 도구</span></a><a class="menu_link" href="settings.html" data-page="settings"><svg class="material_symbol" viewBox="0 -960 960 960" aria-hidden="true" focusable="false"><path d="M433-80q-27 0-46.5-18T363-142l-9-66q-13-5-24.5-12T307-235l-62 26q-25 11-50 2t-39-32l-47-82q-14-23-8-49t27-43l53-40q-1-7-1-13.5v-27q0-6.5 1-13.5l-53-40q-21-17-27-43t8-49l47-82q14-23 39-32t50 2l62 26q11-8 23-15t24-12l9-66q4-26 23.5-44t46.5-18h94q27 0 46.5 18t23.5 44l9 66q13 5 24.5 12t22.5 15l62-26q25-11 50-2t39 32l47 82q14 23 8 49t-27 43l-53 40q1 7 1 13.5v27q0 6.5-2 13.5l53 40q21 17 27 43t-8 49l-48 82q-14 23-39 32t-50-2l-60-26q-11 8-23 15t-24 12l-9 66q-4 26-23.5 44T527-80h-94Zm49-260q58 0 99-41t41-99q0-58-41-99t-99-41q-59 0-99.5 41T342-480q0 58 40.5 99t99.5 41Z"/></svg><span data-i18n="menu_settings">설정</span></a>`, admin: `<a class="menu_link" href="admin.html" data-page="admin"><svg class="material_symbol" viewBox="0 -960 960 960" aria-hidden="true" focusable="false"><path d="M40-272q0-34 17.5-62.5T104-378q62-31 126-46.5T360-440q66 0 130 15.5T616-378q29 15 46.5 43.5T680-272v32q0 33-23.5 56.5T600-160H120q-33 0-56.5-23.5T40-240v-32Zm698 112q11-18 16.5-38.5T760-240v-40q0-44-24.5-84.5T666-434q51 6 96 20.5t84 35.5q36 20 55 44.5t19 53.5v40q0 33-23.5 56.5T840-160H738ZM247-527q-47-47-47-113t47-113q47-47 113-47t113 47q47 47 47 113t-47 113q-47 47-113 47t-113-47Zm466 0q-47 47-113 47-11 0-28-2.5t-28-5.5q27-32 41.5-71t14.5-81q0-42-14.5-81T544-792q14-5 28-6.5t28-1.5q66 0 113 47t47 113q0 66-47 113Z"/></svg><span data-i18n="menu_admin">출석 관리</span></a><a class="menu_link" href="field.html" data-page="field"><span>현장 도구</span></a><a class="menu_link" href="settings.html" data-page="settings"><svg class="material_symbol" viewBox="0 -960 960 960" aria-hidden="true" focusable="false"><path d="M433-80q-27 0-46.5-18T363-142l-9-66q-13-5-24.5-12T307-235l-62 26q-25 11-50 2t-39-32l-47-82q-14-23-8-49t27-43l53-40q-1-7-1-13.5v-27q0-6.5 1-13.5l-53-40q-21-17-27-43t8-49l47-82q14-23 39-32t50 2l62 26q11-8 23-15t24-12l9-66q4-26 23.5-44t46.5-18h94q27 0 46.5 18t23.5 44l9 66q13 5 24.5 12t22.5 15l62-26q25-11 50-2t39 32l47 82q14 23 8 49t-27 43l-53 40q1 7 1 13.5v27q0 6.5-2 13.5l53 40q21 17 27 43t-8 49l-48 82q-14 23-39 32t-50-2l-60-26q-11 8-23 15t-24 12l-9 66q-4 26-23.5 44T527-80h-94Zm49-260q58 0 99-41t41-99q0-58-41-99t-99-41q-59 0-99.5 41T342-480q0 58 40.5 99t99.5 41Z"/></svg><span data-i18n="menu_settings">설정</span></a>` };
	var nav = document.querySelector(".menu_nav[data-nav-slot]");
	if (nav) {
		if (menu_items[app_role]) nav.innerHTML = menu_items[app_role];
		else nav.remove();
	}
	var dev_links = document.querySelectorAll(".dev_link[data-dev-app]");
	for (var d = 0; d < dev_links.length; d++) {
		if (dev_links[d].getAttribute("data-dev-app") === app_role) {
			dev_links[d].setAttribute("aria-current", "true");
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
