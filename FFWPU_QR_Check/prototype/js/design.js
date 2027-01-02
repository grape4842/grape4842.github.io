// 이 파일은 <head> 안에서 화면이 그려지기 전에 실행합니다. 그래야 다른 모양이 잠깐 비치지 않습니다.
// 화면 모양 고르기: 안드로이드로 접속하면 One UI(css/components/one_ui.css), 마우스로 쓰는 PC는 맥(css/components/mac.css),
// 그 밖(아이폰·아이패드)은 iOS 모양입니다. 윈도와 갤럭시 북도 맥 모양입니다(브라우저는 갤럭시 북인지 알 수 없습니다).
// 확인용으로 주소에 ?design=one_ui, ?design=mac, ?design=apple(iOS) 을 붙이면 그 창에서만 바꿔 볼 수 있습니다.
// 갤럭시 탭은 "데스크톱 사이트"로 접속해 주소표에 Android가 빠지므로, 터치되는 리눅스(X11)도 안드로이드로 봅니다.
(function apply_design() {
	var is_android = /Android/i.test(navigator.userAgent) || (/X11; Linux/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
	var design = new URLSearchParams(window.location.search).get("design");
	try {
		if (design) sessionStorage.setItem("ffwpu_design_preview", design);
		design = sessionStorage.getItem("ffwpu_design_preview");
	} catch (error) { /* 저장을 막은 브라우저는 이 화면에서만 적용합니다 */ }
	if (!design) design = is_android ? "one_ui" : window.matchMedia("(pointer: fine) and (hover: hover)").matches ? "mac" : "apple";
	if (design === "mac") document.documentElement.setAttribute("data-design", "mac");
	if (design !== "one_ui") return;
	document.documentElement.setAttribute("data-design", "one_ui");
	/* 화면을 내리면 뒤로·계정 단추를 알약에 담습니다(One UI 8.5부터의 모양). */
	function mark_scroll() { document.documentElement.toggleAttribute("data-scrolled", window.scrollY > 8); }
	window.addEventListener("scroll", mark_scroll, { passive: true });
	mark_scroll();
	/* 아이콘 그림은 안드로이드에서만 받습니다. blocking: 다 받은 뒤 그려서 그림이 바뀌는 것이 보이지 않게 합니다. */
	var icon_css = document.createElement("link");
	icon_css.rel = "stylesheet";
	icon_css.href = "css/components/one_ui_icon.css";
	icon_css.setAttribute("blocking", "render");
	document.head.append(icon_css);
})();
// 메뉴 자리 고르기: html[data-nav_layout] = sidebar(옆 메뉴) | rail(좁은 옆 메뉴) | bar(아래·위 탭 바). 모양은 css/components/side_menu.css.
// 근거: 삼성 큰 화면 지침(600부터 레일, 840부터 서랍), 애플 HIG Sidebars(맥은 사이드바, 좁아지면 숨김). 아이패드는 위쪽 탭 바를 씁니다.
// data-side_toggle 이 있으면 여닫기 단추가 보입니다. 접으면 One UI는 레일, 맥은 위쪽 탭 바가 됩니다.
function side_menu_is_closed() {
	try { return localStorage.getItem("side_menu_closed") === "1"; } catch (error) { return false; }
}
function apply_nav_layout() {
	var root = document.documentElement;
	var design = root.getAttribute("data-design");
	var width = window.innerWidth;
	var can_open = window.innerHeight >= 600 && ((design === "one_ui" && width >= 960) || (design === "mac" && width >= 1024));
	var has_rail = design === "one_ui" && window.innerHeight >= 600 && width >= 600;
	root.setAttribute("data-nav_layout", can_open && !side_menu_is_closed() ? "sidebar" : has_rail ? "rail" : "bar");
	root.toggleAttribute("data-side_toggle", can_open);
}
apply_nav_layout();
window.addEventListener("resize", apply_nav_layout);
// 손목시계 알아보기: 화면 전체가 300px보다 작으면 시계입니다(가장 작은 휴대폰은 320px).
// 가로세로가 같으면 둥근 시계(갤럭시·픽셀 워치), 세로로 길면 네모난 시계(애플 워치)로 봅니다.
// 내 출석 QR 화면은 시계에서 QR만 보입니다(css/components/pass_card.css).
(function mark_watch() {
	var long_side = Math.max(screen.width, screen.height);
	if (!long_side || long_side > 300) return;
	document.documentElement.setAttribute("data-watch", Math.min(screen.width, screen.height) / long_side > 0.95 ? "round" : "square");
})();
