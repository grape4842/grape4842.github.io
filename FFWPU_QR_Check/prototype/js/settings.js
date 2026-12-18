// 설정 화면 동작. 선택지가 4개 이하인 항목은 라디오 버튼 그룹입니다.
(function () {
	var prefs = load_prefs();
	var reduce_motion = document.getElementById("reduce_motion");
	var strong_focus = document.getElementById("strong_focus");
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
	set_radio("theme", prefs.theme);
	reduce_motion.checked = prefs.reduce_motion;
	strong_focus.checked = prefs.strong_focus;
	function update() {
		prefs = {
			language: get_radio("language"),
			font_scale: get_radio("font_scale"),
			theme: get_radio("theme"),
			reduce_motion: reduce_motion.checked,
			strong_focus: strong_focus.checked
		};
		save_prefs(prefs);
		apply_prefs(prefs);
		set_status(prefs.language === "ja" ? "設定を保存しました。" : "설정을 저장했습니다.");
	}
	document.querySelectorAll('#settings_form input').forEach(function (node) {
		node.addEventListener("change", update);
	});
})();
