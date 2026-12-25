// 공통 영역 모음: 건너뛰기 링크, 헤더, 공통 메뉴, 푸터는 이 파일 한 곳에만 있습니다.
// 각 .html 파일에는 자리 표시 요소(<div data-include="header"></div> 등)만 있고,
// 이 파일이 그 자리에 아래 마크업을 넣어 줍니다. fetch를 쓰지 않으므로
// 파일을 더블클릭해 file:// 로 열어도 동작합니다.
//
// 수정 위치 안내
// - 메뉴 이름·순서·링크: 아래 header_html 안의 <nav> 부분만 고치면 전 페이지에 반영됩니다.
// - 메뉴 일본어 문구: js/common.js 의 menu_... 항목을 함께 고치세요.
// - 헤더·메뉴 모양(색상, 크기): css/components/app_header.css 의 .app_header, tab_bar.css 의 .menu_link 에서 바꿉니다.
// - 탭 아이콘: 아래 tab_icon_paths 에 모양을 더하고 menu_items 에서 이름으로 씁니다.
// - 기관 이름: js/config.js 의 organization_name 에서 바꿉니다.
// - 앱 바꾸기 버튼(오른쪽 아래): 아래 app_list 를 고치세요.
// - 푸터 문구: 아래 footer_html 을 고치세요. 일본어는 js/common.js 의 footer 입니다.
// 주의: data-i18n, data-page, data-org-name 속성은 지우지 마세요.
//       data-page 는 현재 페이지 표시(aria-current)에 쓰입니다.

// 틀(iframe) 막기 ------------------------------------------------------------
// 다른 사이트가 이 화면을 투명한 틀 안에 겹쳐 놓고 누르게 하는 속임수(클릭재킹)를 막습니다.
// GitHub Pages는 X-Frame-Options·frame-ancestors 같은 응답 헤더를 바꿀 수 없어 스크립트로 막습니다.
// 다른 사이트의 틀 안이면 화면을 숨기고, 이 페이지를 맨 위 창으로 다시 엽니다. 같은 사이트 안의 틀은 허용합니다.
(function guard_against_framing() {
	if (window.top === window.self) return;
	var same_site = false;
	try { same_site = window.top.location.origin === window.location.origin; } catch (error) { same_site = false; }
	if (same_site) return;
	document.documentElement.style.visibility = "hidden";
	try { window.top.location.replace(window.location.href); } catch (error) { /* 막힌 틀(sandbox)이면 숨긴 채로 둡니다 */ }
})();

// 공통 헤더와 메뉴 ------------------------------------------------------------
// iOS 내비게이션 바처럼 얇은 막대에 기관 이름만 둡니다. 큰 제목은 각 페이지 <h1>입니다.
// 서버 연결 상태(.demo_badge)는 화면이 아니라 설정 > 시연 메뉴(settings.html)와
// 시연 시작 페이지(demo.html)에서 보여 줍니다.
var header_html = `
		<a class="skip_link" href="#main" data-i18n="skip">본문으로 건너뛰기</a>
		<header class="app_header">
			<div class="content_width header_inner">
				<p class="org_name"><img class="org_logo" src="img/logo_church.png" alt="" width="48" height="48"><span data-org-name="short">천원궁 천승대교회</span><span class="app_label" data-app-label hidden></span></p>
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
	/* 톱니: 가운데(12,12) 기준 8개 이빨을 계산해 그린 대칭 모양. 위아래·좌우가 같습니다. */
	gear: "M9.83 5.24 10.41 2.74 13.59 2.74 14.17 5.24 15.25 5.69 17.43 4.32 19.68 6.57 18.31 8.75 18.76 9.83 21.26 10.41 21.26 13.59 18.76 14.17 18.31 15.25 19.68 17.43 17.43 19.68 15.25 18.31 14.17 18.76 13.59 21.26 10.41 21.26 9.83 18.76 8.75 18.31 6.57 19.68 4.32 17.43 5.69 15.25 5.24 14.17 2.74 13.59 2.74 10.41 5.24 9.83 5.69 8.75 4.32 6.57 6.57 4.32 8.75 5.69zM12 8.9a3.1 3.1 0 1 0 0 6.2a3.1 3.1 0 1 0 0 -6.2z"
};

// 탭 하나: 아이콘 + 글자. data-page는 현재 페이지 표시(aria-current)에 쓰입니다.
function tab_link(href, page, icon, label, i18n_key) {
	var i18n = i18n_key ? ' data-i18n="' + i18n_key + '"' : "";
	return '<a class="menu_link" href="' + href + '" data-page="' + page + '">'
		+ '<svg class="ios_symbol tab_icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill-rule="evenodd" d="' + tab_icon_paths[icon] + '"/></svg>'
		+ '<span' + i18n + '>' + label + '</span></a>';
}

// 앱 바꾸기 버튼 --------------------------------------------------------------
// 식구님 앱·스캐너 앱·관리자 웹은 실제로는 따로 설치하는 별개의 앱입니다.
// 시제품에서는 헤더 오른쪽 끝의 이 버튼 하나로만 서로 오갑니다(iPhone 가로에서는 탭 바 오른쪽 끝).
// 앱을 더하거나 이름·첫 화면을 바꿀 때는 아래 app_list 만 고치면 됩니다.
// (일본어 등 번역: js/common.js 의 app_switch, app_member, app_scanner, app_admin)
var app_list = [
	{ role: "member", href: "visitor.html", icon: "qrcode", label: "식구님 앱", short_label: "식구님", i18n: "app_member", short_i18n: "app_label_member" },
	{ role: "scanner", href: "scanner.html", icon: "viewfinder", label: "스캐너 앱", short_label: "스캐너", i18n: "app_scanner", short_i18n: "app_label_scanner" },
	{ role: "admin", href: "admin.html", icon: "people", label: "관리자 웹", short_label: "관리자", i18n: "app_admin", short_i18n: "app_label_admin" }
];

var app_switch_icon = "M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z";
var app_check_icon = "M9.5 16.2 5.3 12l-1.4 1.4 5.6 5.6L20.1 8.4 18.7 7z";

function symbol_svg(class_name, path) {
	return '<svg class="ios_symbol ' + class_name + '" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill-rule="evenodd" d="' + path + '"/></svg>';
}

// 현재 앱(current_role)에는 체크 표시와 aria-current 를 붙입니다.
function app_switch_html(current_role) {
	var items = "";
	for (var i = 0; i < app_list.length; i++) {
		var app = app_list[i];
		var is_current = app.role === current_role;
		items += '<li><a class="app_switch_link" href="' + app.href + '"' + (is_current ? ' aria-current="true"' : "") + '>'
			+ symbol_svg("app_switch_link_icon", tab_icon_paths[app.icon])
			+ '<span data-i18n="' + app.i18n + '">' + app.label + '</span>'
			+ (is_current ? symbol_svg("app_switch_check", app_check_icon) : "")
			+ '</a></li>';
	}
	// 좁은 화면에서는 글자를 가리고 아이콘만 보입니다(.app_switch_text). 이름은 화면 낭독기에 그대로 읽힙니다.
	return '<nav class="app_switch" aria-label="앱 바꾸기" data-i18n-aria="app_switch" data-app-switch>'
		+ '<button type="button" class="app_switch_button" aria-expanded="false" aria-controls="app_switch_menu">'
		+ symbol_svg("app_switch_icon", app_switch_icon)
		+ '<span class="app_switch_text" data-i18n="app_switch">앱 바꾸기</span></button>'
		+ '<ul class="app_switch_menu" id="app_switch_menu" hidden>' + items + '</ul>'
		+ '</nav>';
}

// 버튼을 누르면 목록을 열고 닫습니다. Esc·바깥 누르기·포커스가 벗어나면 닫힙니다.
function bind_app_switch(root) {
	var button = root.querySelector(".app_switch_button");
	var menu = root.querySelector(".app_switch_menu");
	function set_open(is_open, return_focus) {
		menu.hidden = !is_open;
		button.setAttribute("aria-expanded", is_open ? "true" : "false");
		if (!is_open && return_focus) button.focus();
	}
	button.addEventListener("click", function () {
		set_open(menu.hidden, false);
	});
	root.addEventListener("keydown", function (event) {
		if (event.key === "Escape" && !menu.hidden) {
			event.preventDefault();
			set_open(false, true);
		}
	});
	root.addEventListener("focusout", function (event) {
		if (event.relatedTarget && !root.contains(event.relatedTarget)) set_open(false, false);
	});
	document.addEventListener("click", function (event) {
		if (!menu.hidden && !root.contains(event.target)) set_open(false, false);
	});
}

function is_app_role(role) {
	return role === "member" || role === "scanner" || role === "admin";
}

// settings*.html 로 가는 링크에 ?app= 을 붙입니다. 이미 붙어 있으면 그대로 둡니다.
function keep_app_in_links(role) {
	var links = document.querySelectorAll('a[href^="settings"]');
	for (var i = 0; i < links.length; i++) {
		var url = new URL(links[i].getAttribute("href"), location.href);
		if (url.searchParams.has("app")) continue;
		url.searchParams.set("app", role);
		links[i].setAttribute("href", url.pathname.split("/").pop() + url.search + url.hash);
	}
}

function find_app(role) {
	for (var i = 0; i < app_list.length; i++) {
		if (app_list[i].role === role) return app_list[i];
	}
	return null;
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
	// 설정처럼 여러 앱이 함께 쓰는 페이지는 주소의 ?app= 으로 어느 앱의 설정인지 정합니다.
	// (값은 아래 세 가지만 받습니다. 없으면 마지막으로 쓴 앱)
	var app_role = document.body.getAttribute("data-app");
	var is_shared_page = !app_role;
	if (is_app_role(app_role)) {
		try { localStorage.setItem("app_role", app_role); } catch (error) {}
	} else if (app_role !== "start") {
		var url_role = new URLSearchParams(location.search).get("app");
		if (is_app_role(url_role)) {
			app_role = url_role;
		} else {
			try { app_role = localStorage.getItem("app_role") || "member"; } catch (error) { app_role = "member"; }
		}
	}
	// 앱 전용 항목: data-app-only="member" 처럼 표시한 요소는 그 앱일 때만 보입니다(예: 설정의 지문·패스 옮기기).
	var app_only_nodes = document.querySelectorAll("[data-app-only]");
	for (var only_index = 0; only_index < app_only_nodes.length; only_index++) {
		app_only_nodes[only_index].hidden = app_only_nodes[only_index].getAttribute("data-app-only") !== app_role;
	}
	// 하단 바는 이 요소 하나만 돌려씁니다. 역할에 따라 안의 항목만 바꿉니다.
	var menu_items = {
		member: tab_link("visitor.html", "visitor", "qrcode", "내 출석 QR", "menu_visitor")
			+ tab_link("calendar.html", "calendar", "calendar", "출석 달력", "visitor_stamps")
			+ tab_link("settings.html?app=member", "settings", "gear", "설정", "menu_settings"),
		// 스캐너 앱은 스캔만 합니다. 현장 도구는 관리자 웹에만 있습니다.
		scanner: tab_link("scanner.html", "scanner", "viewfinder", "QR 스캔", "menu_scanner")
			+ tab_link("settings.html?app=scanner", "settings", "gear", "설정", "menu_settings"),
		admin: tab_link("admin.html", "admin", "people", "출석 관리", "menu_admin")
			+ tab_link("field.html", "field", "wrench", "현장 도구")
			+ tab_link("settings.html?app=admin", "settings", "gear", "설정", "menu_settings")
	};
	var nav = document.querySelector(".menu_nav[data-nav-slot]");
	if (nav) {
		if (menu_items[app_role]) nav.innerHTML = menu_items[app_role];
		else nav.remove();
	}
	// 함께 쓰는 페이지 안의 설정 링크(설정 목록·뒤로 가기)도 같은 앱을 유지합니다.
	if (is_shared_page && is_app_role(app_role)) keep_app_in_links(app_role);
	// 헤더에 지금 어느 앱인지 짧게 보여 줍니다. 시작 화면에는 없습니다.
	var current_app = find_app(app_role);
	var app_label = document.querySelector("[data-app-label]");
	if (app_label) {
		if (current_app) {
			app_label.textContent = current_app.short_label;
			app_label.setAttribute("data-i18n", current_app.short_i18n);
			app_label.hidden = false;
		} else {
			app_label.remove();
		}
	}
	// 앱 바꾸기 버튼은 헤더 오른쪽 끝에 하나만 둡니다.
	var header_inner = document.querySelector(".app_header .header_inner");
	if (header_inner) header_inner.insertAdjacentHTML("beforeend", app_switch_html(app_role));
	var app_switch = document.querySelector("[data-app-switch]");
	if (app_switch) bind_app_switch(app_switch);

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
