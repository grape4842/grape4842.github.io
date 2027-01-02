// 출석 완료 환영 화면: 입구에서 내 QR이 찍히거나 장소 QR로 출석하면 휴대폰에 뜹니다.
// member_server.js가 새 출석 기록을 받으면 보내는 "member_checked_in" 알림을 받아 엽니다.
// 스캐너 화면에서는 scanner.js가 show_scan_welcome()으로 크게 띄웁니다.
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

var welcome_panel_icons = {
	ok: "M28 51.91C41.05 51.91 51.91 41.08 51.91 28C51.91 14.95 41.03 4.09 27.98 4.09C14.9 4.09 4.09 14.95 4.09 28C4.09 41.08 14.92 51.91 28 51.91ZM24.77 40.02C23.97 40.02 23.36 39.67 22.68 38.88L15.93 30.53C15.58 30.09 15.37 29.52 15.37 29.01C15.37 27.91 16.23 27.06 17.27 27.06C17.95 27.06 18.51 27.32 19.07 28.05L24.67 35.29L35.57 17.83C36.02 17.1 36.62 16.75 37.23 16.75C38.27 16.75 39.27 17.43 39.27 18.55C39.27 19.07 38.97 19.63 38.66 20.1L26.76 38.88C26.24 39.65 25.59 40.02 24.77 40.02Z",
	duplicate: "M28 51.91C41.05 51.91 51.91 41.08 51.91 28C51.91 14.95 41.03 4.09 27.98 4.09C14.9 4.09 4.09 14.95 4.09 28C4.09 41.08 14.92 51.91 28 51.91ZM27.79 19.66C26.08 19.66 24.74 18.3 24.74 16.61C24.74 14.9 26.08 13.54 27.79 13.54C29.5 13.54 30.84 14.9 30.84 16.61C30.84 18.3 29.5 19.66 27.79 19.66ZM23.87 40.89C22.94 40.89 22.19 40.21 22.19 39.25C22.19 38.34 22.94 37.61 23.87 37.61H26.8V26.85H24.27C23.34 26.85 22.59 26.17 22.59 25.21C22.59 24.3 23.34 23.57 24.27 23.57H28.7C29.87 23.57 30.53 24.41 30.53 25.68V37.61H33.44C34.4 37.61 35.15 38.34 35.15 39.25C35.15 40.21 34.4 40.89 33.44 40.89H23.87Z"
};

/* 휴대폰 시트와 스캐너 큰 화면이 함께 쓰는 안쪽: 색종이, 체크, 이름, 안내 줄 */
/* person: 프로필 그림이나 색을 고른 분이면 그 그림을 크게, 체크 표시를 오른쪽 아래에 작게 보여 줍니다. */
function fill_welcome_panel(panel, title_tag, name, count, duplicate, note, person) {
	if (!duplicate) {
		var confetti = document.createElement("div");
		confetti.className = "welcome_confetti";
		confetti.setAttribute("aria-hidden", "true");
		for (var i = 0; i < 28; i++) {
			var piece = document.createElement("span");
			piece.style.left = (i * 37) % 100 + "%";
			piece.style.animationDelay = (i % 7) * 0.12 + "s";
			confetti.appendChild(piece);
		}
		panel.appendChild(confetti);
	}
	var icon = document.createElement("div");
	icon.className = "welcome_check" + (duplicate ? " welcome_check_info" : "");
	icon.setAttribute("aria-hidden", "true");
	icon.innerHTML = '<svg class="ios_symbol" viewBox="0 0 56 56" focusable="false"><path fill-rule="evenodd" d="' + welcome_panel_icons[duplicate ? "duplicate" : "ok"] + '"/></svg>';
	if (person && (person.icon || person.color)) {
		icon.classList.add("welcome_person");
		icon.insertBefore(make_avatar(person), icon.firstChild);
	}
	var title = document.createElement(title_tag);
	title.className = "welcome_panel_title";
	title.textContent = t("wp_welcome", { name: name });
	var text = document.createElement("div");
	text.className = "welcome_panel_text";
	[
		t(duplicate ? "welcome_duplicate" : "welcome_done"),
		count && !duplicate ? t("welcome_count", { count: count }) : "",
		note
	].forEach(function (line_text) {
		if (!line_text) return;
		var line = document.createElement("p");
		line.className = "welcome_panel_line";
		line.textContent = line_text;
		text.appendChild(line);
	});
	panel.append(icon, title, text);
	return { title: title, text: text };
}

/* 스캐너: 화면 전체에 크게 띄웁니다. 창(dialog)이 아니라 덮개라서 뒤에서 카메라가 계속 다음 QR을 읽습니다.
   4초 뒤나 화면을 누르면 닫힙니다. 같은 내용이 뒤의 결과 카드(role=status)에 남아 읽어 주므로 여기는 aria-hidden입니다. */
var scan_welcome_timer = null;
function hide_scan_welcome() {
	window.clearTimeout(scan_welcome_timer);
	document.removeEventListener("keydown", hide_scan_welcome);
	var panel = document.getElementById("scan_welcome");
	if (panel) panel.remove();
}
function show_scan_welcome(name, count, duplicate, note, person) {
	hide_scan_welcome();
	var panel = document.createElement("div");
	panel.id = "scan_welcome";
	panel.className = "scan_welcome";
	panel.setAttribute("aria-hidden", "true");
	fill_welcome_panel(panel, "p", name, count, duplicate, note, person);
	panel.addEventListener("click", hide_scan_welcome);
	document.addEventListener("keydown", hide_scan_welcome);
	document.body.appendChild(panel);
	scan_welcome_timer = window.setTimeout(hide_scan_welcome, 4000);
}

function show_welcome_panel(name, count, person) {
	var old = document.getElementById("welcome_panel");
	if (old) old.remove();
	var dialog = document.createElement("dialog");
	dialog.id = "welcome_panel";
	dialog.className = "welcome_panel";
	dialog.setAttribute("aria-labelledby", "welcome_panel_title");
	dialog.setAttribute("aria-describedby", "welcome_panel_text");
	var parts = fill_welcome_panel(dialog, "h2", name, count, false, "", person);
	parts.title.id = "welcome_panel_title";
	parts.title.tabIndex = -1;
	parts.title.autofocus = true;
	parts.text.id = "welcome_panel_text";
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
	dialog.appendChild(actions);
	dialog.addEventListener("close", function () {
		if ("speechSynthesis" in window) window.speechSynthesis.cancel();
		dialog.remove();
	});
	document.body.appendChild(dialog);
	dialog.showModal();
	speak_welcome(name, count, false, []);
	vibrate_ok();
}

document.addEventListener("member_checked_in", function (event) {
	/* 시계에서는 QR만 보이므로 환영 화면 대신 진동으로만 알립니다. */
	if (document.documentElement.hasAttribute("data-watch")) { vibrate_ok(); return; }
	show_welcome_panel(event.detail.name, event.detail.count, event.detail.person);
});
/* 시연 칸의 「환영 화면 미리 보기」 */
(function () {
	var button = document.getElementById("welcome_preview");
	if (!button) return;
	button.addEventListener("click", function () {
		var select = document.getElementById("pass_select");
		var visitor = get_state().visitors.find(function (item) { return item.id === select.value; });
		if (visitor) show_welcome_panel(visitor.name, visitor.attendance_count, avatar_person(visitor));
	});
})();
