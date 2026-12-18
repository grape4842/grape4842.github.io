// 설정 동작: 앱 설정 방식입니다. settings.html 목록에서 항목을 누르면
// 항목별 페이지(settings_*.html)로 이동해 바꾸고, 이 파일이 모든 페이지에서 동작합니다.
(function () {
	var prefs = load_prefs();

	function save_and_apply() {
		save_prefs(prefs);
		apply_prefs(prefs);
		set_status(prefs.language === "ja" ? "設定を保存しました。" : "설정을 저장했습니다.");
	}

	/* 설정 목록: 항목마다 현재 값을 보여 줍니다. */
	var language_names = { ko: "한국어", en: "English", ja: "日本語", "zh-TW": "繁體中文(台灣)", "zh-CN": "简体中文", fil: "Filipino" };
	var theme_names = {
		ko: { system: "기기 설정 따르기", light: "밝게", dark: "어둡게" },
		ja: { system: "端末の設定に従う", light: "明るく", dark: "暗く" }
	};
	function current_value(key) {
		var ja = prefs.language === "ja";
		if (key === "language") return language_names[prefs.language] || prefs.language;
		if (key === "font_size") {
			if (prefs.font_scale === "system") return ja ? "端末に合わせる" : "기기에 맞춤";
			return normalize_font_percent(prefs.font_scale_manual) + "%";
		}
		if (key === "font_family") return prefs.font_family === "pretendard" ? "Pretendard" : (ja ? "KoddiUD オンゴシック" : "KoddiUD 온고딕");
		if (key === "theme") return (ja ? theme_names.ja : theme_names.ko)[prefs.theme] || prefs.theme;
		if (key === "access") {
			var on = [prefs.auto_open_pass, prefs.boost_brightness, prefs.vibration].filter(Boolean).length;
			return ja ? "3項目中" + on + "個オン" : "3개 중 " + on + "개 켜짐";
		}
		return "";
	}
	document.querySelectorAll("[data-settings-value]").forEach(function (node) {
		node.textContent = current_value(node.getAttribute("data-settings-value"));
	});

	/* 라디오 항목(언어, 글꼴, 화면 모드): 고르면 바로 저장합니다.
	   선택 상태는 색만 바뀌고 행 높이와 배치는 고정이라 흔들리지 않습니다. */
	["language", "font_family", "theme"].forEach(function (name) {
		var nodes = document.querySelectorAll('input[type="radio"][name="' + name + '"]');
		nodes.forEach(function (node) {
			node.checked = node.value === String(prefs[name]);
			node.addEventListener("change", function () {
				if (!node.checked) return;
				prefs[name] = node.value;
				save_and_apply();
			});
		});
	});

	/* 편의 스위치 */
	["auto_open_pass", "boost_brightness", "vibration"].forEach(function (name) {
		var node = document.getElementById(name);
		if (!node) return;
		node.checked = Boolean(prefs[name]);
		node.addEventListener("change", function () {
			prefs[name] = node.checked;
			save_and_apply();
		});
	});

	/* 글자 크기: 기기에 맞춤 스위치와 슬라이더, 초기화 버튼.
	   100~175%, 5% 단위. 기기에 맞춤을 켜면 슬라이더는 비활성화됩니다. */
	var font_system = document.getElementById("font_system");
	var font_slider = document.getElementById("font_percent_slider");
	var font_value = document.getElementById("font_percent_value");
	var font_reset = document.getElementById("font_reset");
	if (font_system && font_slider) {
		function render_font_size() {
			var system = prefs.font_scale === "system";
			var percent = normalize_font_percent(prefs.font_scale_manual);
			font_system.checked = system;
			font_slider.value = percent;
			font_slider.disabled = system;
			if (font_value) font_value.textContent = percent + "%";
			if (font_reset) font_reset.disabled = system && percent === 100;
		}
		function set_percent(percent) {
			prefs.font_scale = "manual";
			prefs.font_scale_manual = normalize_font_percent(percent);
			save_and_apply();
			render_font_size();
		}
		font_system.addEventListener("change", function () {
			prefs.font_scale = font_system.checked ? "system" : "manual";
			save_and_apply();
			render_font_size();
		});
		font_slider.addEventListener("input", function () { set_percent(font_slider.value); });
		if (font_reset) font_reset.addEventListener("click", function () { set_percent(100); });
		render_font_size();
	}
})();
