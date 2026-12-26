// 출석 완료 환영 화면: 입구에서 내 QR이 찍히거나 장소 QR로 출석하면 휴대폰에 뜹니다.
// member_server.js가 새 출석 기록을 받으면 보내는 "member_checked_in" 알림을 받아 엽니다.
// 모양은 css/components/welcome_panel.css. 동작 줄이기 설정이면 색종이 없이 체크 표시만 짧게 나타납니다.
var welcome_panel_i18n = {
	ko: { wp_welcome: "{name}님, 환영합니다!", wp_open_qr: "확인" },
	en: { wp_welcome: "Welcome, {name}!", wp_open_qr: "Done" },
	ja: { wp_welcome: "{name}様、ようこそ！", wp_open_qr: "完了" },
	"zh-TW": { wp_welcome: "{name}，歡迎您！", wp_open_qr: "完成" },
	"zh-CN": { wp_welcome: "{name}，欢迎您！", wp_open_qr: "完成" },
	fil: { wp_welcome: "Maligayang pagdating, {name}!", wp_open_qr: "Tapos na" }
};
Object.keys(welcome_panel_i18n).forEach(function (language) {
	if (i18n[language]) Object.assign(i18n[language], welcome_panel_i18n[language]);
});

function show_welcome_panel(name, count) {
	var old = document.getElementById("welcome_panel");
	if (old) old.remove();
	var dialog = document.createElement("dialog");
	dialog.id = "welcome_panel";
	dialog.className = "welcome_panel";
	dialog.setAttribute("aria-labelledby", "welcome_panel_title");
	dialog.setAttribute("aria-describedby", "welcome_panel_text");

	var confetti = document.createElement("div");
	confetti.className = "welcome_confetti";
	confetti.setAttribute("aria-hidden", "true");
	for (var i = 0; i < 28; i++) {
		var piece = document.createElement("span");
		piece.style.left = (i * 37) % 100 + "%";
		piece.style.animationDelay = (i % 7) * 0.12 + "s";
		confetti.appendChild(piece);
	}
	var icon = document.createElement("div");
	icon.className = "welcome_check";
	icon.setAttribute("aria-hidden", "true");
	icon.innerHTML = '<svg class="ios_symbol" viewBox="0 0 56 56" focusable="false"><path fill-rule="evenodd" d="M28 51.91C41.05 51.91 51.91 41.08 51.91 28C51.91 14.95 41.03 4.09 27.98 4.09C14.9 4.09 4.09 14.95 4.09 28C4.09 41.08 14.92 51.91 28 51.91ZM24.77 40.02C23.97 40.02 23.36 39.67 22.68 38.88L15.93 30.53C15.58 30.09 15.37 29.52 15.37 29.01C15.37 27.91 16.23 27.06 17.27 27.06C17.95 27.06 18.51 27.32 19.07 28.05L24.67 35.29L35.57 17.83C36.02 17.1 36.62 16.75 37.23 16.75C38.27 16.75 39.27 17.43 39.27 18.55C39.27 19.07 38.97 19.63 38.66 20.1L26.76 38.88C26.24 39.65 25.59 40.02 24.77 40.02Z"/></svg>';
	var title = document.createElement("h2");
	title.id = "welcome_panel_title";
	title.className = "welcome_panel_title";
	title.tabIndex = -1;
	title.autofocus = true;
	title.textContent = t("wp_welcome", { name: name });
	var text = document.createElement("div");
	text.id = "welcome_panel_text";
	["welcome_done", count ? "welcome_count" : ""].forEach(function (key) {
		if (!key) return;
		var line = document.createElement("p");
		line.className = "welcome_panel_line";
		line.textContent = t(key, { count: count });
		text.appendChild(line);
	});
	var actions = document.createElement("div");
	actions.className = "welcome_panel_actions";
	function add_button(class_name, key, run) {
		var button = document.createElement("button");
		button.type = "button";
		button.className = class_name;
		button.textContent = t(key);
		button.addEventListener("click", run);
		actions.appendChild(button);
	}
	add_button("primary_button", "wp_open_qr", function () { dialog.close(); });
	/* iPhone은 화면을 누르기 전에는 소리를 막으므로 다시 듣기 버튼을 늘 둡니다. */
	if ("speechSynthesis" in window) add_button("secondary_button", "listen_again", function () { speak_welcome(name, count, false, []); });
	dialog.append(confetti, icon, title, text, actions);
	dialog.addEventListener("close", function () {
		if ("speechSynthesis" in window) window.speechSynthesis.cancel();
		dialog.remove();
	});
	document.body.appendChild(dialog);
	dialog.showModal();
	speak_welcome(name, count, false, []);
	if (load_prefs().vibration !== false && navigator.vibrate) navigator.vibrate([60, 40, 60]);
}

document.addEventListener("member_checked_in", function (event) {
	show_welcome_panel(event.detail.name, event.detail.count);
});
/* 시연 칸의 「환영 화면 미리 보기」 */
(function () {
	var button = document.getElementById("welcome_preview");
	if (!button) return;
	button.addEventListener("click", function () {
		var select = document.getElementById("pass_select");
		var visitor = get_state().visitors.find(function (item) { return item.id === select.value; });
		if (visitor) show_welcome_panel(visitor.name, visitor.attendance_count);
	});
})();
