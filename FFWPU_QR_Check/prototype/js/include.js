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
// - 앱 바꾸기 버튼(오른쪽 위, 내 계정 옆): 아래 app_list 를 고치세요.
// - 내 계정 메뉴(오른쪽 맨 위): 아래 bind_account_menu 의 render_panel 을 고치세요.
// - 푸터 문구: 아래 footer_html 을 고치세요. 일본어는 js/common.js 의 footer 입니다.
// 주의: data-i18n, data-page, data-org-name 속성은 지우지 마세요.
//       data-page 는 현재 페이지 표시(aria-current)에 쓰입니다.

// 화면 모양 고르기(안드로이드는 One UI)는 js/design.js 에 있습니다.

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
// 서버 연결 상태(.demo_badge)는 시연 안내(demo.html)에서 보여 줍니다.
var header_html = `
		<a class="skip_link" href="#main" data-i18n="skip">본문으로 건너뛰기</a>
		<header class="app_header">
			<div class="content_width header_inner">
				<a class="org_name" href="index.html" data-home-link><img class="org_logo" src="img/logo_church.png" alt="" width="48" height="48"><span data-org-name="short">천원궁 천승대교회</span><span class="app_label" data-app-label hidden></span><span class="visually_hidden" data-i18n="home_link">홈으로</span></a>
			</div>
			<nav class="content_width menu_nav" data-nav-slot aria-label="주 메뉴" data-i18n-aria="menu_label"></nav>
		</header>
`;

// 하단 탭 아이콘 ---------------------------------------------------------------
// SF Symbols는 웹에 올릴 수 없어, 비슷한 Framework7 Icons(MIT, licenses/framework7_icons.txt)를 씁니다. 56 격자입니다.
// 새 탭을 넣을 때는 여기에 모양을 하나 더하고 아래 menu_items에서 이름으로 씁니다.
var tab_icon_paths = {
	qrcode: "M34.43 26.07H45.1C48.1 26.07 49.57 24.57 49.57 21.47V11C49.57 7.9 48.1 6.43 45.1 6.43H34.43C31.46 6.43 29.96 7.9 29.96 11V21.47C29.96 24.57 31.46 26.07 34.43 26.07ZM10.9 26.07H21.59C24.57 26.07 26.07 24.57 26.07 21.47V11C26.07 7.9 24.57 6.43 21.59 6.43H10.9C7.93 6.43 6.43 7.9 6.43 11V21.47C6.43 24.57 7.93 26.07 10.9 26.07ZM10.95 22.76C10.13 22.76 9.73 22.34 9.73 21.47V11C9.73 10.15 10.13 9.73 10.95 9.73H21.52C22.34 9.73 22.76 10.15 22.76 11V21.47C22.76 22.34 22.34 22.76 21.52 22.76H10.95ZM34.48 22.76C33.66 22.76 33.26 22.34 33.26 21.47V11C33.26 10.15 33.66 9.73 34.48 9.73H45.07C45.87 9.73 46.27 10.15 46.27 11V21.47C46.27 22.34 45.87 22.76 45.07 22.76H34.48ZM14.23 18.71H18.24C18.59 18.71 18.73 18.57 18.73 18.17V14.28C18.73 13.9 18.59 13.76 18.24 13.76H14.23C13.88 13.76 13.79 13.9 13.79 14.28V18.17C13.79 18.57 13.88 18.71 14.23 18.71ZM37.9 18.71H41.89C42.24 18.71 42.38 18.57 42.38 18.17V14.28C42.38 13.9 42.24 13.76 41.89 13.76H37.9C37.55 13.76 37.43 13.9 37.43 14.28V18.17C37.43 18.57 37.55 18.71 37.9 18.71ZM10.9 49.57H21.59C24.57 49.57 26.07 48.1 26.07 45V34.5C26.07 31.43 24.57 29.93 21.59 29.93H10.9C7.93 29.93 6.43 31.43 6.43 34.5V45C6.43 48.1 7.93 49.57 10.9 49.57ZM31.53 36H35.54C35.89 36 36.03 35.86 36.03 35.46V31.57C36.03 31.2 35.89 31.06 35.54 31.06H31.53C31.18 31.06 31.08 31.2 31.08 31.57V35.46C31.08 35.86 31.18 36 31.53 36ZM43.97 36H47.98C48.33 36 48.47 35.86 48.47 35.46V31.57C48.47 31.2 48.33 31.06 47.98 31.06H43.97C43.62 31.06 43.5 31.2 43.5 31.57V35.46C43.5 35.86 43.62 36 43.97 36ZM10.95 46.27C10.13 46.27 9.73 45.85 9.73 45V34.53C9.73 33.66 10.13 33.24 10.95 33.24H21.52C22.34 33.24 22.76 33.66 22.76 34.53V45C22.76 45.85 22.34 46.27 21.52 46.27H10.95ZM14.23 42.24H18.24C18.59 42.24 18.73 42.1 18.73 41.68V37.81C18.73 37.43 18.59 37.29 18.24 37.29H14.23C13.88 37.29 13.79 37.43 13.79 37.81V41.68C13.79 42.1 13.88 42.24 14.23 42.24ZM37.81 42.24H41.82C42.17 42.24 42.31 42.1 42.31 41.68V37.81C42.31 37.43 42.17 37.29 41.82 37.29H37.81C37.46 37.29 37.36 37.43 37.36 37.81V41.68C37.36 42.1 37.46 42.24 37.81 42.24ZM31.53 48.45H35.54C35.89 48.45 36.03 48.31 36.03 47.91V44.02C36.03 43.64 35.89 43.5 35.54 43.5H31.53C31.18 43.5 31.08 43.64 31.08 44.02V47.91C31.08 48.31 31.18 48.45 31.53 48.45ZM43.97 48.45H47.98C48.33 48.45 48.47 48.31 48.47 47.91V44.02C48.47 43.64 48.33 43.5 47.98 43.5H43.97C43.62 43.5 43.5 43.64 43.5 44.02V47.91C43.5 48.31 43.62 48.45 43.97 48.45Z",
	viewfinder: "M47.62 21.4C48.86 21.4 49.52 20.72 49.52 19.48V13.74C49.52 8.91 47.08 6.5 42.16 6.5H36.44C35.2 6.5 34.52 7.18 34.52 8.37C34.52 9.59 35.2 10.27 36.44 10.27H42.11C44.41 10.27 45.74 11.51 45.74 13.95V19.48C45.74 20.72 46.42 21.4 47.62 21.4ZM8.38 21.4C9.6 21.4 10.26 20.72 10.26 19.48V13.95C10.26 11.51 11.57 10.27 13.91 10.27H19.59C20.8 10.27 21.48 9.59 21.48 8.37C21.48 7.18 20.8 6.5 19.59 6.5H13.84C8.97 6.5 6.48 8.91 6.48 13.74V19.48C6.48 20.72 7.16 21.4 8.38 21.4ZM13.84 49.5H19.59C20.8 49.5 21.48 48.82 21.48 47.63C21.48 46.41 20.8 45.73 19.59 45.73H13.91C11.57 45.73 10.26 44.49 10.26 42.05V36.52C10.26 35.28 9.58 34.6 8.38 34.6C7.14 34.6 6.48 35.28 6.48 36.52V42.24C6.48 47.09 8.97 49.5 13.84 49.5ZM36.44 49.5H42.16C47.08 49.5 49.52 47.07 49.52 42.24V36.52C49.52 35.28 48.84 34.6 47.62 34.6C46.4 34.6 45.74 35.28 45.74 36.52V42.05C45.74 44.49 44.41 45.73 42.11 45.73H36.44C35.2 45.73 34.52 46.41 34.52 47.63C34.52 48.82 35.2 49.5 36.44 49.5Z",
	calendar: "M11.99 49.57H44.01C48.91 49.57 51.37 47.14 51.37 42.31V13.69C51.37 8.86 48.91 6.43 44.01 6.43H11.99C7.12 6.43 4.63 8.84 4.63 13.69V42.31C4.63 47.16 7.12 49.57 11.99 49.57ZM11.66 45.8C9.58 45.8 8.41 44.7 8.41 42.52V20.42C8.41 18.26 9.58 17.14 11.66 17.14H44.31C46.4 17.14 47.59 18.26 47.59 20.42V42.52C47.59 44.7 46.4 45.8 44.31 45.8H11.66ZM23.41 25.55H24.79C25.61 25.55 25.89 25.32 25.89 24.5V23.11C25.89 22.29 25.61 22.04 24.79 22.04H23.41C22.59 22.04 22.33 22.29 22.33 23.11V24.5C22.33 25.32 22.59 25.55 23.41 25.55ZM31.21 25.55H32.57C33.41 25.55 33.67 25.32 33.67 24.5V23.11C33.67 22.29 33.41 22.04 32.57 22.04H31.21C30.39 22.04 30.11 22.29 30.11 23.11V24.5C30.11 25.32 30.39 25.55 31.21 25.55ZM38.99 25.55H40.38C41.2 25.55 41.48 25.32 41.48 24.5V23.11C41.48 22.29 41.2 22.04 40.38 22.04H38.99C38.17 22.04 37.89 22.29 37.89 23.11V24.5C37.89 25.32 38.17 25.55 38.99 25.55ZM15.63 33.21H17.01C17.83 33.21 18.11 32.98 18.11 32.16V30.78C18.11 29.96 17.83 29.72 17.01 29.72H15.63C14.8 29.72 14.52 29.96 14.52 30.78V32.16C14.52 32.98 14.8 33.21 15.63 33.21ZM23.41 33.21H24.79C25.61 33.21 25.89 32.98 25.89 32.16V30.78C25.89 29.96 25.61 29.72 24.79 29.72H23.41C22.59 29.72 22.33 29.96 22.33 30.78V32.16C22.33 32.98 22.59 33.21 23.41 33.21ZM31.21 33.21H32.57C33.41 33.21 33.67 32.98 33.67 32.16V30.78C33.67 29.96 33.41 29.72 32.57 29.72H31.21C30.39 29.72 30.11 29.96 30.11 30.78V32.16C30.11 32.98 30.39 33.21 31.21 33.21ZM38.99 33.21H40.38C41.2 33.21 41.48 32.98 41.48 32.16V30.78C41.48 29.96 41.2 29.72 40.38 29.72H38.99C38.17 29.72 37.89 29.96 37.89 30.78V32.16C37.89 32.98 38.17 33.21 38.99 33.21ZM15.63 40.9H17.01C17.83 40.9 18.11 40.64 18.11 39.82V38.44C18.11 37.62 17.83 37.39 17.01 37.39H15.63C14.8 37.39 14.52 37.62 14.52 38.44V39.82C14.52 40.64 14.8 40.9 15.63 40.9ZM23.41 40.9H24.79C25.61 40.9 25.89 40.64 25.89 39.82V38.44C25.89 37.62 25.61 37.39 24.79 37.39H23.41C22.59 37.39 22.33 37.62 22.33 38.44V39.82C22.33 40.64 22.59 40.9 23.41 40.9ZM31.21 40.9H32.57C33.41 40.9 33.67 40.64 33.67 39.82V38.44C33.67 37.62 33.41 37.39 32.57 37.39H31.21C30.39 37.39 30.11 37.62 30.11 38.44V39.82C30.11 40.64 30.39 40.9 31.21 40.9Z",
	person_card: "M7.71 49.57H48.29C53.18 49.57 55.64 47.14 55.64 42.31V13.69C55.64 8.86 53.18 6.43 48.29 6.43H7.71C2.84 6.43 0.36 8.84 0.36 13.69V42.31C0.36 47.16 2.84 49.57 7.71 49.57ZM27.99 32.86C23.79 32.86 20.44 29.3 20.44 24.57C20.44 20.11 23.79 16.5 27.99 16.5C32.21 16.5 35.56 20.11 35.56 24.57C35.56 29.3 32.21 32.86 27.99 32.86ZM28.01 36.54C34.95 36.54 40.62 39.52 43.71 45.8H12.29C15.4 39.52 21.05 36.54 28.01 36.54Z",
	wrench: "M4.71 52.31C8.4 56 13.51 55.8 17.51 51.81C20.71 48.61 27.36 37.31 33.14 31.54C36.99 27.69 41.24 29.72 45.51 27.98L41.71 14.1C41.24 12.38 41.93 10.94 43.92 10.41L52.32 8.17C52.05 7.39 51.31 6.31 50.39 5.37C45.22 0.2 36.67 -0 31.57 4.83C24.14 11.93 29.78 19.43 24.88 24.33C18.72 30.48 9.77 34.83 5.2 39.48C1.2 43.51 0.97 48.57 4.71 52.31ZM32.53 18.38C32.04 18.51 31.64 18.26 31.46 17.73C31.32 17.32 31.61 16.83 32.08 16.7L37.3 15.29C37.72 15.18 38.22 15.44 38.35 15.91C38.48 16.43 38.19 16.88 37.72 17.01L32.53 18.38ZM48 26.9C48.85 26.39 49.74 25.72 50.66 24.84C53.48 22.29 54.94 18.44 54.35 15.71L47.57 17.57C46.81 17.77 46.18 17.82 45.47 17.7L48 26.9ZM33.2 21.04C32.71 21.17 32.29 20.93 32.11 20.39C31.97 19.99 32.26 19.49 32.73 19.38L37.95 17.95C38.37 17.86 38.87 18.11 39 18.58C39.16 19.09 38.84 19.54 38.37 19.67L33.2 21.04ZM33.85 23.7C33.38 23.84 32.91 23.59 32.8 23.08C32.69 22.61 32.96 22.18 33.43 22.05L38.62 20.66C39.11 20.5 39.58 20.79 39.69 21.24C39.78 21.69 39.51 22.18 39.09 22.29L33.85 23.7ZM8.22 48.82C6.7 47.29 6.68 44.74 8.18 43.22C9.7 41.65 12.23 41.72 13.8 43.2C15.41 44.72 15.25 47.23 13.78 48.82C12.37 50.36 9.72 50.31 8.22 48.82Z",
	people: "M38.72 28.55C43.14 28.55 46.94 24.6 46.94 19.47C46.94 14.39 43.12 10.64 38.72 10.64C34.33 10.64 30.51 14.48 30.51 19.51C30.51 24.6 34.31 28.55 38.72 28.55ZM15.08 29.02C18.9 29.02 22.23 25.57 22.23 21.11C22.23 16.7 18.88 13.43 15.08 13.43C11.26 13.43 7.89 16.78 7.91 21.15C7.91 25.57 11.24 29.02 15.08 29.02ZM3.62 47.57H19.23C17.09 44.47 19.7 38.22 24.12 34.81C21.84 33.29 18.9 32.16 15.06 32.16C5.79 32.16 0 39.01 0 44.7C0 46.54 1.03 47.57 3.62 47.57ZM25.8 47.57H51.62C54.85 47.57 56 46.65 56 44.84C56 39.54 49.36 32.23 38.7 32.23C28.06 32.23 21.43 39.54 21.43 44.84C21.43 46.65 22.58 47.57 25.8 47.57Z",
	gear: "M22.79 51.43C20.34 50.89 18.02 49.97 15.91 48.74L16.04 46.31C16.21 43.01 13.65 40.46 10.36 40.63L7.68 40.77C6.42 38.78 5.45 36.58 4.82 34.25L6.93 32.35C9.38 30.13 9.38 26.53 6.93 24.32L4.68 22.29C5.24 20.01 6.12 17.86 7.28 15.88L10.36 16.04C13.66 16.21 16.21 13.65 16.04 10.36L15.88 7.28C17.86 6.12 20.01 5.24 22.29 4.68L24.32 6.93C26.54 9.38 30.14 9.38 32.35 6.93L34.25 4.82C36.58 5.45 38.78 6.42 40.77 7.68L40.63 10.36C40.46 13.66 43.02 16.21 46.31 16.04L48.74 15.91C49.97 18.02 50.89 20.34 51.43 22.79L49.74 24.32C47.29 26.54 47.29 30.14 49.74 32.35L51.3 33.76C50.69 36.26 49.68 38.61 48.35 40.74L46.31 40.63C43.01 40.46 40.46 43.02 40.63 46.31L40.74 48.35C38.61 49.68 36.26 50.69 33.76 51.3L32.35 49.74C30.13 47.29 26.53 47.29 24.32 49.74L22.79 51.43ZM28 38C33.52 38 38 33.52 38 28C38 22.48 33.52 18 28 18C22.48 18 18 22.48 18 28C18 33.52 22.48 38 28 38Z"
};

// 탭 하나: 아이콘 + 글자. data-page는 현재 페이지 표시(aria-current)에 쓰입니다.
function tab_link(href, page, icon, label, i18n_key) {
	var i18n = i18n_key ? ' data-i18n="' + i18n_key + '"' : "";
	return '<a class="menu_link" href="' + href + '" data-page="' + page + '">'
		+ '<svg class="ios_symbol tab_icon" viewBox="0 0 56 56" aria-hidden="true" focusable="false"><path fill-rule="evenodd" d="' + tab_icon_paths[icon] + '"/></svg>'
		+ '<span' + i18n + '>' + label + '</span></a>';
}

// 앱 바꾸기 버튼 --------------------------------------------------------------
// 식구님 앱·스캐너 앱·관리자 웹은 실제로는 따로 설치하는 별개의 앱입니다.
// 시제품에서는 헤더 오른쪽, 내 계정 옆의 이 버튼 하나로만 서로 오갑니다(iPhone 가로에서는 탭 바 오른쪽 끝).
// 앱을 더하거나 이름·첫 화면을 바꿀 때는 아래 app_list 만 고치면 됩니다.
// (일본어 등 번역: js/common.js 의 app_switch, app_member, app_scanner, app_admin)
var app_list = [
	{ role: "member", href: "visitor.html", icon: "qrcode", label: "식구님 앱", short_label: "식구님", i18n: "app_member", short_i18n: "app_label_member" },
	{ role: "scanner", href: "scanner.html", icon: "viewfinder", label: "스캐너 앱", short_label: "스캐너", i18n: "app_scanner", short_i18n: "app_label_scanner" },
	{ role: "admin", href: "admin.html", icon: "people", label: "관리자 웹", short_label: "관리자", i18n: "app_admin", short_i18n: "app_label_admin" }
];

var app_switch_icon = "M34.43 26.07H45.1C48.1 26.07 49.57 24.57 49.57 21.47V11C49.57 7.9 48.1 6.43 45.1 6.43H34.43C31.46 6.43 29.96 7.9 29.96 11V21.47C29.96 24.57 31.46 26.07 34.43 26.07ZM10.9 26.07H21.59C24.57 26.07 26.07 24.57 26.07 21.47V11C26.07 7.9 24.57 6.43 21.59 6.43H10.9C7.93 6.43 6.43 7.9 6.43 11V21.47C6.43 24.57 7.93 26.07 10.9 26.07ZM10.9 49.57H21.59C24.57 49.57 26.07 48.1 26.07 45V34.5C26.07 31.43 24.57 29.93 21.59 29.93H10.9C7.93 29.93 6.43 31.43 6.43 34.5V45C6.43 48.1 7.93 49.57 10.9 49.57ZM34.43 49.57H45.1C48.1 49.57 49.57 48.1 49.57 45V34.5C49.57 31.43 48.1 29.93 45.1 29.93H34.43C31.46 29.93 29.96 31.43 29.96 34.5V45C29.96 48.1 31.46 49.57 34.43 49.57Z";
var app_demo_icon = "M7.71 49.57H48.29C53.18 49.57 55.64 47.14 55.64 42.31V13.69C55.64 8.86 53.18 6.43 48.29 6.43H7.71C2.84 6.43 0.36 8.84 0.36 13.69V42.31C0.36 47.16 2.84 49.57 7.71 49.57ZM7.79 45.8C5.44 45.8 4.13 44.56 4.13 42.12V13.88C4.13 11.44 5.44 10.2 7.79 10.2H48.21C50.53 10.2 51.87 11.44 51.87 13.88V42.12C51.87 44.56 50.53 45.8 48.21 45.8H7.79ZM20.98 35.65C20.98 36.73 22.18 37.2 23.21 36.59L35.75 29.18C36.66 28.62 36.64 27.33 35.75 26.82L23.21 19.36C22.25 18.8 20.98 19.25 20.98 20.3V35.65Z";
var app_check_icon = "M45.65 14.65 46.35 15.35C47.13 16.13 47.13 17.4 46.35 18.18L23.41 41.12C22.63 41.9 21.37 41.9 20.59 41.12L10.65 31.18C9.87 30.4 9.87 29.13 10.65 28.35L11.35 27.65C12.13 26.87 13.4 26.87 14.18 27.65L20.59 34.05C21.37 34.83 22.63 34.83 23.41 34.05L42.82 14.65C43.6 13.87 44.87 13.87 45.65 14.65Z";

function symbol_svg(class_name, path) {
	return '<svg class="ios_symbol ' + class_name + '" viewBox="0 0 56 56" aria-hidden="true" focusable="false"><path fill-rule="evenodd" d="' + path + '"/></svg>';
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
	// 시연 안내도 개발·시연용이라 이 메뉴에만 둡니다.
	var is_demo_page = document.body.getAttribute("data-current-page") === "demo";
	items += '<li class="app_switch_demo"><a class="app_switch_link" href="demo.html"' + (is_demo_page ? ' aria-current="page"' : "") + '>'
		+ symbol_svg("app_switch_link_icon", app_demo_icon)
		+ '<span data-i18n="app_demo">시연 안내</span>'
		+ (is_demo_page ? symbol_svg("app_switch_check", app_check_icon) : "")
		+ '</a></li>';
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

// 헤더 제목을 누르면 홈으로 갑니다 ----------------------------------------------
// 로그인하지 않았으면 소개 화면, 로그인했으면 내 QR. 관리자·스캐너 앱에서는 그 앱의 첫 화면입니다.
function home_page(app_role) {
	var session = admin_session_get();
	if (app_role === "admin" || app_role === "scanner") return session ? app_role + ".html" : "index.html";
	return session || has_member_login() ? "visitor.html" : "index.html";
}
function bind_home_link(link, app_role) {
	function update() { link.href = home_page(app_role); }
	update();
	/* 화면을 연 채로 로그인 상태가 바뀔 수 있어 누르기 직전에도 다시 정합니다. */
	["pointerdown", "focus", "click"].forEach(function (name) { link.addEventListener(name, update); });
}

// 내 계정 메뉴 ----------------------------------------------------------------
// 헤더 맨 오른쪽 버튼입니다. 식구님 앱은 이 기기에 연결된 내 패스, 관리자·스캐너는 관리자 로그인을 보여 줍니다.
// 내용은 열 때마다 새로 만듭니다. 문구: js/common.js 의 am_... 항목
var account_icon_paths = {
	person: "M28 51.91C41.05 51.91 51.91 41.08 51.91 28C51.91 14.95 41.03 4.09 27.98 4.09C14.9 4.09 4.09 14.95 4.09 28C4.09 41.08 14.92 51.91 28 51.91ZM28 35.99C20.95 35.99 15.51 38.5 13.14 41.31C10 37.8 8.1 33.13 8.1 28C8.1 16.96 16.91 8.08 27.98 8.08C39.02 8.08 47.9 16.96 47.92 28C47.92 33.16 46.02 37.82 42.86 41.34C40.49 38.52 35.05 35.99 28 35.99ZM28 32.01C32.5 32.05 36.04 28.21 36.04 23.17C36.04 18.44 32.48 14.5 28 14.5C23.5 14.5 19.91 18.44 19.96 23.17C19.98 28.21 23.48 31.96 28 32.01Z",
	info: "M28.01 27.37C33.05 27.37 37.39 22.87 37.39 17.01C37.39 11.22 33.03 6.93 28.01 6.93C23 6.93 18.64 11.31 18.64 17.05C18.64 22.87 23 27.37 28.01 27.37ZM13.29 49.07H42.73C46.41 49.07 47.72 48.02 47.72 45.95C47.72 39.91 40.15 31.56 28.01 31.56C15.85 31.56 8.28 39.91 8.28 45.95C8.28 48.02 9.59 49.07 13.29 49.07Z",
	key: "M28 4.26C21.46 4.26 15.48 8.92 15.48 18.51V24.13C12.95 24.44 11.71 25.96 11.71 28.96V46.84C11.71 50.22 13.26 51.74 16.38 51.74H39.62C42.74 51.74 44.29 50.22 44.29 46.84V28.94C44.29 25.94 43.05 24.34 40.52 24.06V18.51C40.52 8.92 34.54 4.26 28 4.26ZM19.26 17.99C19.26 11.45 23.15 7.87 28 7.87C32.85 7.87 36.74 11.45 36.74 17.99V24.04L19.26 24.06V17.99Z",
	out: "M37.89 27.99C37.89 28.48 37.73 28.88 37.26 29.35L29.62 37.27C29.27 37.62 28.89 37.83 28.38 37.83C27.41 37.83 26.73 37.13 26.73 36.14C26.73 35.68 26.92 35.18 27.3 34.86L31.07 31.29L32.73 29.7L29.24 29.86H4.52C3.53 29.86 2.71 29 2.71 27.99C2.71 26.98 3.53 26.14 4.52 26.14H29.24L32.73 26.28L31.07 24.68L27.3 21.14C26.92 20.82 26.73 20.32 26.73 19.88C26.73 18.89 27.41 18.17 28.38 18.17C28.89 18.17 29.27 18.36 29.62 18.71L37.26 26.63C37.73 27.1 37.89 27.52 37.89 27.99ZM53.29 41.44C53.29 46.32 50.88 48.8 46.02 48.8H21.84C17.01 48.8 14.57 46.32 14.57 41.44V34.67H18.34V41.37C18.34 43.71 19.61 45.03 22.05 45.03H45.84C48.27 45.03 49.52 43.71 49.52 41.37V14.61C49.52 12.31 48.27 10.97 45.84 10.97H22.05C19.61 10.97 18.34 12.31 18.34 14.61V21.31H14.57V14.56C14.57 9.64 17.01 7.2 21.84 7.2H46.02C50.85 7.2 53.29 9.64 53.29 14.56V41.44Z",
	add: "M34.07 23.15C39.11 23.15 43.45 18.65 43.45 12.79C43.45 7 39.09 2.71 34.07 2.71C29.08 2.71 24.7 7.09 24.72 12.84C24.72 18.65 29.05 23.15 34.07 23.15ZM34.07 27.34C30.06 27.34 26.57 28.28 23.73 29.73C27.11 32.5 29.27 36.7 29.27 41.38C29.27 42.55 29.12 43.75 28.84 44.85H48.79C52.47 44.85 53.78 43.8 53.78 41.73C53.78 35.69 46.21 27.34 34.07 27.34ZM14.12 53.29C20.59 53.29 26.03 47.88 26.03 41.38C26.03 34.84 20.66 29.48 14.12 29.48C7.61 29.48 2.22 34.84 2.22 41.38C2.22 47.92 7.61 53.29 14.12 53.29ZM14.15 49.12C13.33 49.12 12.6 48.55 12.6 47.66V42.81H8.12C7.33 42.81 6.67 42.16 6.67 41.38C6.67 40.59 7.33 39.93 8.12 39.93H12.6V35.08C12.6 34.19 13.33 33.65 14.15 33.65C14.95 33.65 15.67 34.19 15.67 35.08V39.93H20.15C20.95 39.93 21.58 40.59 21.58 41.38C21.58 42.16 20.95 42.81 20.15 42.81H15.67V47.66C15.67 48.55 14.95 49.12 14.15 49.12Z"
};

function account_menu_html() {
	return '<nav class="app_switch account_menu" aria-label="내 계정" data-i18n-aria="am_title" data-account-menu>'
		+ '<button type="button" class="app_switch_button account_button" aria-expanded="false" aria-controls="account_menu_list"></button>'
		+ '<div class="app_switch_menu" id="account_menu_list" hidden></div>'
		+ '</nav>';
}

/* 지금 로그인한 사람: { kind: "member|admin|demo|none", name, hint } */
function account_info(app_role) {
	var session = admin_session_get();
	if (session && session.mode === "demo") return { kind: "demo", name: t("am_demo"), hint: t("am_demo_hint") };
	if (app_role !== "member") {
		return session ? { kind: "admin", name: session.admin.display_name || "", hint: admin_role_label(session.admin.role), avatar: Object.assign({}, session.avatar, { name: session.admin.display_name || "" }) } : { kind: "none", name: t("am_none"), hint: "" };
	}
	var link = null;
	try { link = JSON.parse(localStorage.getItem("ffwpu_qr_check_member_v1") || "null"); } catch (error) {}
	var visitor = link && link.device_secret && link.data && link.data.visitor;
	return visitor ? { kind: "member", name: (visitor.profile_data || {}).f_name || "", hint: t("am_member_hint"), avatar: avatar_person(visitor, link.data.avatar_images) } : { kind: "none", name: t("am_none"), hint: t("am_none_hint") };
}

function bind_account_menu(root, app_role) {
	var button = root.querySelector(".account_button");
	var panel = root.querySelector(".app_switch_menu");
	function avatar(info) {
		var node = document.createElement("span");
		node.setAttribute("aria-hidden", "true");
		if (info.name && (info.kind === "member" || info.kind === "admin")) {
			node.className = "account_button_avatar";
			fill_avatar(node, info.avatar);
		} else {
			node.className = "account_button_empty";
			node.innerHTML = symbol_svg("app_switch_icon", account_icon_paths.person);
		}
		return node;
	}
	function render_button() {
		var info = account_info(app_role);
		button.textContent = "";
		button.appendChild(avatar(info));
		button.setAttribute("aria-label", t("am_title") + ": " + info.name);
	}
	function render_panel() {
		var info = account_info(app_role);
		panel.textContent = "";
		var head = document.createElement("div");
		head.className = "account_menu_head";
		var texts = document.createElement("div");
		[["account_menu_name", info.name], ["account_menu_hint", info.hint]].forEach(function (item) {
			if (!item[1]) return;
			var line = document.createElement("p");
			line.className = item[0];
			line.textContent = item[1];
			texts.appendChild(line);
		});
		head.append(avatar(info), texts);
		var list = document.createElement("ul");
		list.className = "account_menu_items";
		function add(icon, key, target) {
			var node = document.createElement(typeof target === "string" ? "a" : "button");
			node.className = "app_switch_link";
			if (typeof target === "string") node.href = target;
			else {
				node.type = "button";
				node.addEventListener("click", target);
			}
			node.innerHTML = symbol_svg("app_switch_link_icon", account_icon_paths[icon]);
			var label = document.createElement("span");
			label.textContent = t(key);
			node.appendChild(label);
			var item = document.createElement("li");
			item.appendChild(node);
			list.appendChild(item);
		}
		if (info.kind === "member") {
			add("info", "account_title", "account.html");
			add("key", "am_social", "social.html");
			add("out", "am_logout", confirm_member_logout);
		} else if (info.kind === "admin") {
			add("info", "account_title", "account.html?app=admin");
			add("key", "am_social", "social.html?app=admin");
			add("out", "am_logout", function () { admin_logout(); });
		} else if (info.kind === "demo") {
			add("out", "am_demo_end", function () {
				if (app_role !== "member") { admin_logout(); return; }
				admin_session_clear();
				location.reload();
			});
		} else if (app_role === "member") {
			add("out", "am_login", "find.html");
			add("add", "am_register", "register.html");
		} else {
			add("out", "am_admin_login", "admin_login.html");
		}
		panel.append(head, list);
	}
	/* 여닫기보다 먼저 내용을 채웁니다(누르는 동작은 bind_app_switch 가 맡습니다). */
	button.addEventListener("click", render_panel);
	bind_app_switch(root);
	document.addEventListener("DOMContentLoaded", render_button);
	document.addEventListener("member_updated", render_button);
	document.addEventListener("admin_avatar_updated", render_button);
	document.addEventListener("DOMContentLoaded", refresh_admin_avatar);
	/* 언어를 바꾸면 버튼 이름도 바꿉니다. */
	new MutationObserver(render_button).observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
}

/* 관리자 계정 버튼의 그림은 식구님 앱에서 고른 것을 씁니다. 5분에 한 번만 서버에 묻습니다. */
function refresh_admin_avatar() {
	var session = admin_session_get();
	if (!session || session.mode !== "server" || Date.now() - (session.avatar_at || 0) < 300000) return;
	admin_api("/api/auth/me", { allow_401: true }).then(function (result) {
		var now = admin_session_get();
		if (!now || now.token !== session.token) return;
		now.avatar = result.avatar || null;
		now.avatar_at = Date.now();
		admin_session_save(now);
		document.dispatchEvent(new CustomEvent("admin_avatar_updated"));
	}).catch(function () {});
}

/* 식구님 로그아웃: 이 기기에서 내 QR이 사라지므로 한 번 확인합니다. */
function confirm_member_logout() {
	var dialog = document.createElement("dialog");
	dialog.className = "idle_dialog";
	dialog.setAttribute("role", "alertdialog");
	dialog.setAttribute("aria-labelledby", "logout_title");
	dialog.setAttribute("aria-describedby", "logout_text");
	var title = document.createElement("h2");
	title.id = "logout_title";
	title.textContent = t("am_logout_title");
	var text = document.createElement("p");
	text.id = "logout_text";
	text.textContent = t("am_logout_body");
	var row = document.createElement("div");
	row.className = "button_row";
	[["secondary_button", "am_cancel", function () { dialog.close(); }], ["danger_button", "am_logout", member_logout]].forEach(function (item) {
		var node = document.createElement("button");
		node.type = "button";
		node.className = item[0];
		node.textContent = t(item[1]);
		node.addEventListener("click", item[2]);
		row.appendChild(node);
	});
	dialog.append(title, text, row);
	dialog.addEventListener("close", function () {
		dialog.remove();
		var button = document.querySelector(".account_button");
		if (button) button.focus();
	});
	document.body.appendChild(dialog);
	dialog.showModal();
}

/* 서버에서 이 기기의 연결을 끊고 저장해 둔 내 정보를 지웁니다. 인터넷이 없어도 이 기기에서는 지웁니다. */
function member_logout() {
	try {
		var link = JSON.parse(localStorage.getItem("ffwpu_qr_check_member_v1") || "null");
		if (link && link.device_secret && app_config.api_base_url) {
			fetch(app_config.api_base_url + "/api/pass/me/logout", {
				method: "POST",
				headers: { "Authorization": "Bearer " + link.device_secret },
				keepalive: true
			}).catch(function () {});
		}
		localStorage.removeItem("ffwpu_qr_check_member_v1");
		localStorage.removeItem("my_pass_id");
	} catch (error) {}
	location.replace("index.html");
}

function is_app_role(role) {
	return role === "member" || role === "scanner" || role === "admin";
}

// settings*.html 과 내 계정 화면으로 가는 링크에 ?app= 을 붙입니다. 이미 붙어 있으면 그대로 둡니다.
function keep_app_in_links(role) {
	var links = document.querySelectorAll("a[href]");
	for (var i = 0; i < links.length; i++) {
		var url = new URL(links[i].getAttribute("href"), location.href);
		var file = url.pathname.split("/").pop();
		/* 내 계정 화면은 ?app= 이 없으면 식구님 정보이므로 관리자일 때만 붙입니다. */
		if (url.origin !== location.origin || !(/^settings/.test(file) || (role === "admin" && account_page_pattern.test(file)))) continue;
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

// 현장 도구 목록 --------------------------------------------------------------
// field.html 과 출석 관리의 기능 검색(admin.html)이 이 목록 하나를 같이 씁니다. 도구를 더하거나 뺄 때 여기만 고칩니다.
var field_tools = [
	{ href: "field_place.html", label: "고정 장소 QR", icon: "M34.43 26.07H45.1C48.1 26.07 49.57 24.57 49.57 21.47V11C49.57 7.9 48.1 6.43 45.1 6.43H34.43C31.46 6.43 29.96 7.9 29.96 11V21.47C29.96 24.57 31.46 26.07 34.43 26.07ZM10.9 26.07H21.59C24.57 26.07 26.07 24.57 26.07 21.47V11C26.07 7.9 24.57 6.43 21.59 6.43H10.9C7.93 6.43 6.43 7.9 6.43 11V21.47C6.43 24.57 7.93 26.07 10.9 26.07ZM10.95 22.76C10.13 22.76 9.73 22.34 9.73 21.47V11C9.73 10.15 10.13 9.73 10.95 9.73H21.52C22.34 9.73 22.76 10.15 22.76 11V21.47C22.76 22.34 22.34 22.76 21.52 22.76H10.95ZM34.48 22.76C33.66 22.76 33.26 22.34 33.26 21.47V11C33.26 10.15 33.66 9.73 34.48 9.73H45.07C45.87 9.73 46.27 10.15 46.27 11V21.47C46.27 22.34 45.87 22.76 45.07 22.76H34.48ZM14.23 18.71H18.24C18.59 18.71 18.73 18.57 18.73 18.17V14.28C18.73 13.9 18.59 13.76 18.24 13.76H14.23C13.88 13.76 13.79 13.9 13.79 14.28V18.17C13.79 18.57 13.88 18.71 14.23 18.71ZM37.9 18.71H41.89C42.24 18.71 42.38 18.57 42.38 18.17V14.28C42.38 13.9 42.24 13.76 41.89 13.76H37.9C37.55 13.76 37.43 13.9 37.43 14.28V18.17C37.43 18.57 37.55 18.71 37.9 18.71ZM10.9 49.57H21.59C24.57 49.57 26.07 48.1 26.07 45V34.5C26.07 31.43 24.57 29.93 21.59 29.93H10.9C7.93 29.93 6.43 31.43 6.43 34.5V45C6.43 48.1 7.93 49.57 10.9 49.57ZM31.53 36H35.54C35.89 36 36.03 35.86 36.03 35.46V31.57C36.03 31.2 35.89 31.06 35.54 31.06H31.53C31.18 31.06 31.08 31.2 31.08 31.57V35.46C31.08 35.86 31.18 36 31.53 36ZM43.97 36H47.98C48.33 36 48.47 35.86 48.47 35.46V31.57C48.47 31.2 48.33 31.06 47.98 31.06H43.97C43.62 31.06 43.5 31.2 43.5 31.57V35.46C43.5 35.86 43.62 36 43.97 36ZM10.95 46.27C10.13 46.27 9.73 45.85 9.73 45V34.53C9.73 33.66 10.13 33.24 10.95 33.24H21.52C22.34 33.24 22.76 33.66 22.76 34.53V45C22.76 45.85 22.34 46.27 21.52 46.27H10.95ZM14.23 42.24H18.24C18.59 42.24 18.73 42.1 18.73 41.68V37.81C18.73 37.43 18.59 37.29 18.24 37.29H14.23C13.88 37.29 13.79 37.43 13.79 37.81V41.68C13.79 42.1 13.88 42.24 14.23 42.24ZM37.81 42.24H41.82C42.17 42.24 42.31 42.1 42.31 41.68V37.81C42.31 37.43 42.17 37.29 41.82 37.29H37.81C37.46 37.29 37.36 37.43 37.36 37.81V41.68C37.36 42.1 37.46 42.24 37.81 42.24ZM31.53 48.45H35.54C35.89 48.45 36.03 48.31 36.03 47.91V44.02C36.03 43.64 35.89 43.5 35.54 43.5H31.53C31.18 43.5 31.08 43.64 31.08 44.02V47.91C31.08 48.31 31.18 48.45 31.53 48.45ZM43.97 48.45H47.98C48.33 48.45 48.47 48.31 48.47 47.91V44.02C48.47 43.64 48.33 43.5 47.98 43.5H43.97C43.62 43.5 43.5 43.64 43.5 44.02V47.91C43.5 48.31 43.62 48.45 43.97 48.45Z" },
	{ href: "field_register.html", label: "새 식구 등록 링크·QR", icon: "M27.71 37.66 30.82 34.49C27.73 34.26 25.71 33.32 24.19 31.8C20.09 27.7 20.11 21.88 24.17 17.83L31.81 10.19C35.91 6.11 41.68 6.09 45.75 10.19C49.88 14.29 49.83 20.08 45.78 24.13L41.18 28.73C41.84 30.23 41.98 31.96 41.75 33.48L48.61 26.62C54.24 20.99 54.29 13.05 48.59 7.35C42.89 1.66 34.95 1.7 29.32 7.33L21.33 15.34C15.71 20.97 15.66 28.94 21.36 34.61C22.83 36.09 24.71 37.14 27.71 37.66ZM28.29 18.34 25.18 21.51C28.27 21.77 30.29 22.68 31.81 24.2C35.91 28.3 35.89 34.12 31.83 38.17L24.17 45.81C20.09 49.89 14.3 49.91 10.22 45.84C6.12 41.71 6.14 35.95 10.22 31.87L14.82 27.27C14.16 25.8 14 24.04 14.23 22.52L7.36 29.38C1.76 35.01 1.71 42.98 7.39 48.65C13.08 54.34 21.05 54.3 26.65 48.7L34.67 40.66C40.29 35.03 40.34 27.06 34.64 21.39C33.17 19.91 31.29 18.86 28.29 18.34Z" },
	{ href: "field_guardian.html", label: "어린이 보호자 확인", icon: "M28 51.91C41.05 51.91 51.91 41.08 51.91 28C51.91 14.95 41.03 4.09 27.98 4.09C14.9 4.09 4.09 14.95 4.09 28C4.09 41.08 14.92 51.91 28 51.91ZM28 14.5C32.48 14.5 36.04 18.44 36.04 23.17C36.04 28.21 32.5 32.05 28 32.01C23.48 31.96 19.96 28.21 19.96 23.17C19.91 18.44 23.5 14.5 28 14.5ZM42.25 41.88 42.32 42.18C38.71 46.02 33.37 48.23 28 48.23C22.61 48.23 17.27 46.02 13.66 42.18L13.73 41.88C15.77 39.06 20.78 35.99 28 35.99C35.2 35.99 40.23 39.06 42.25 41.88Z" },
	{ href: "scanner.html?screen=queue", label: "오프라인 대기열", icon: "M53.95 26.3H50.86C49.62 14.83 39.75 5.71 27.99 5.71C21.14 5.71 14.92 8.82 10.68 13.71C9.83 14.68 9.96 15.87 10.84 16.5C11.74 17.13 12.8 16.93 13.54 16.09C17.04 12.08 22.22 9.54 27.99 9.54C37.81 9.54 45.81 16.82 46.99 26.3H43.63C42.03 26.3 41.6 27.38 42.48 28.62L47.5 35.81C48.23 36.85 49.31 36.87 50.05 35.81L55.1 28.65C56 27.38 55.57 26.3 53.95 26.3ZM2.05 31.1H5.14C6.38 42.57 16.25 51.68 27.99 51.68C34.88 51.68 41.1 48.55 45.34 43.68C46.15 42.71 46.04 41.49 45.18 40.86C44.28 40.23 43.22 40.46 42.48 41.29C39.01 45.32 33.83 47.85 27.99 47.85C18.19 47.85 10.19 40.59 9.01 31.1H12.37C13.97 31.1 14.4 30 13.52 28.78L8.47 21.59C7.75 20.56 6.69 20.53 5.95 21.59L0.9 28.76C0 30 0.43 31.1 2.05 31.1Z" },
	{ href: "field_voice.html", label: "음성·진동 안내", icon: "M26 49.45C27.58 49.45 28.72 48.29 28.72 46.73V9.64C28.72 8.08 27.58 6.78 25.95 6.78C24.81 6.78 24.05 7.29 22.81 8.45L12.56 18.15C12.4 18.29 12.19 18.36 11.95 18.36H5.05C1.77 18.36 0 20.15 0 23.64V32.66C0 36.15 1.77 37.94 5.05 37.94H11.95C12.19 37.94 12.4 38.01 12.56 38.15L22.81 47.94C23.93 48.99 24.86 49.45 26 49.45ZM48.49 44.71C49.4 45.31 50.51 45.08 51.16 44.15C54.23 39.87 56 34.17 56 28.22C56 22.24 54.26 16.54 51.16 12.26C50.49 11.36 49.4 11.13 48.49 11.73C47.6 12.33 47.47 13.47 48.16 14.47C50.7 18.2 52.26 23.08 52.26 28.22C52.26 33.36 50.74 38.29 48.14 41.96C47.49 42.96 47.6 44.1 48.49 44.71ZM39.21 38.43C40 38.99 41.14 38.8 41.81 37.89C43.63 35.45 44.72 31.87 44.72 28.22C44.72 24.57 43.6 21.01 41.81 18.52C41.14 17.61 40.02 17.43 39.21 17.99C38.19 18.66 38.07 19.85 38.81 20.87C40.16 22.68 40.98 25.45 40.98 28.22C40.98 30.99 40.12 33.75 38.79 35.59C38.09 36.59 38.21 37.73 39.21 38.43Z" }
];
var field_tools_html = field_tools.map(function (tool) {
	return '<a class="settings_item" href="' + tool.href + '"><span class="settings_item_icon">' + symbol_svg("", tool.icon) + "</span>"
		+ '<span class="settings_item_text"><span>' + tool.label + '</span></span><span class="settings_chevron" aria-hidden="true">›</span></a>';
}).join("");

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
	document.querySelectorAll("[data-field-tools]").forEach(function (list) { list.innerHTML = field_tools_html; });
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
	if ((is_shared_page || account_page_pattern.test(admin_current_file())) && is_app_role(app_role)) keep_app_in_links(app_role);
	// 헤더에 지금 어느 앱인지 짧게 보여 줍니다. 시작 화면에는 없습니다.
	/* 처음 들어온 관리자가 로그인 방법을 등록하는 중이면 그 화면으로 돌아갑니다. */
	if (is_admin_account_page() && /[?&]setup=1/.test(location.search)) {
		var setup_back = document.querySelector(".settings_back");
		setup_back.href = "admin_security.html?setup=1";
		setup_back.removeAttribute("data-i18n");
		setup_back.textContent = "로그인 방법 등록";
	}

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
	// 헤더 오른쪽: 앱 바꾸기(개발·시연용) 다음 맨 끝에 내 계정. 시작 화면에는 계정이 없습니다.
	var header_inner = document.querySelector(".app_header .header_inner");
	if (header_inner) {
		header_inner.insertAdjacentHTML("beforeend", '<div class="header_actions">' + app_switch_html(app_role)
			+ (is_app_role(app_role) ? account_menu_html() : "") + "</div>");
	}
	var home_link = document.querySelector("[data-home-link]");
	if (home_link) bind_home_link(home_link, app_role);
	var app_switch = document.querySelector("[data-app-switch]");
	if (app_switch) bind_app_switch(app_switch);
	var account_menu = document.querySelector("[data-account-menu]");
	if (account_menu) bind_account_menu(account_menu, app_role);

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
