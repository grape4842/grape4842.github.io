// 설정 화면 동작. 선택지가 4개 이하인 항목은 라디오 버튼 그룹입니다.
(function () {
	var prefs = load_prefs();
	var auto_open_pass = document.getElementById("auto_open_pass");
	var boost_brightness = document.getElementById("boost_brightness");
	var vibration = document.getElementById("vibration");
	function set_radio(name, value) {
		var nodes = document.querySelectorAll('input[type="radio"][name="' + name + '"]');
		nodes.forEach(function (node) { node.checked = node.value === String(value); });
	}
	function get_radio(name) {
		var node = document.querySelector('input[type="radio"][name="' + name + '"]:checked');
		return node ? node.value : "";
	}
	set_radio("language", prefs.language);
	set_radio("font_scale", prefs.font_scale);
	set_radio("font_family", prefs.font_family);
	set_radio("theme", prefs.theme);
	auto_open_pass.checked = prefs.auto_open_pass;
	boost_brightness.checked = prefs.boost_brightness;
	vibration.checked = prefs.vibration;
	function update() {
		prefs = {
			language: get_radio("language"),
			font_scale: get_radio("font_scale"),
			font_family: get_radio("font_family"),
			theme: get_radio("theme"),
			auto_open_pass: auto_open_pass.checked,
			boost_brightness: boost_brightness.checked,
			vibration: vibration.checked
		};
		save_prefs(prefs);
		apply_prefs(prefs);
		set_status(prefs.language === "ja" ? "設定を保存しました。" : "설정을 저장했습니다.");
	}
	document.querySelectorAll('#settings_form input').forEach(function (node) {
		node.addEventListener("change", update);
	});
})();
