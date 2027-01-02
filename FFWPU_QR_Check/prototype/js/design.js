// 이 파일은 <head> 안에서 화면이 그려지기 전에 실행합니다. 그래야 다른 모양이 잠깐 비치지 않습니다.
// 화면 모양 고르기: 안드로이드로 접속하면 One UI(css/components/one_ui.css), 그 밖에는 애플 모양입니다.
// 확인용으로 주소에 ?design=one_ui 또는 ?design=apple 을 붙이면 그 창에서만 바꿔 볼 수 있습니다.
// 갤럭시 탭은 "데스크톱 사이트"로 접속해 주소표에 Android가 빠지므로, 터치되는 리눅스(X11)도 안드로이드로 봅니다.
(function apply_design() {
	var is_android = /Android/i.test(navigator.userAgent) || (/X11; Linux/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
	var design = new URLSearchParams(window.location.search).get("design");
	try {
		if (design) sessionStorage.setItem("ffwpu_design_preview", design);
		design = sessionStorage.getItem("ffwpu_design_preview");
	} catch (error) { /* 저장을 막은 브라우저는 이 화면에서만 적용합니다 */ }
	if (design ? design !== "one_ui" : !is_android) return;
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
// 손목시계 알아보기: 화면 전체가 300px보다 작으면 시계입니다(가장 작은 휴대폰은 320px).
// 가로세로가 같으면 둥근 시계(갤럭시·픽셀 워치), 세로로 길면 네모난 시계(애플 워치)로 봅니다.
// 내 출석 QR 화면은 시계에서 QR만 보입니다(css/components/pass_card.css).
(function mark_watch() {
	var long_side = Math.max(screen.width, screen.height);
	if (!long_side || long_side > 300) return;
	document.documentElement.setAttribute("data-watch", Math.min(screen.width, screen.height) / long_side > 0.95 ? "round" : "square");
})();
