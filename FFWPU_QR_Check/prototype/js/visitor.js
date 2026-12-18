// 방문자 패스 화면 동작. 화면 문구와 모양은 visitor.html 과 css/pages.css 에서 고칩니다.
(function () {
	var select = document.getElementById("pass_select");
	var state = get_state();
	state.visitors.filter(function (v) { return !v.deleted_at; }).forEach(function (visitor) {
		var option = document.createElement("option");
		option.value = visitor.id;
		option.textContent = visitor.name;
		select.appendChild(option);
	});

	function render() {
		var visitor = get_state().visitors.find(function (v) { return v.id === select.value; });
		if (!visitor) return;
		document.getElementById("pass_name").textContent = visitor.name;
		draw_qr(document.getElementById("pass_qr"), visitor.qr_token);
		var ja = load_prefs().language === "ja";
		document.getElementById("pass_meta").textContent = ja
			? "累計出席 " + visitor.attendance_count + "回"
			: "누적 출석 " + visitor.attendance_count + "회";
		var list = document.getElementById("stamp_list");
		list.innerHTML = "";
		var shown = Math.min(visitor.attendance_count, 10);
		for (var i = 0; i < 10; i++) {
			var item = document.createElement("li");
			item.className = "stamp_item" + (i < shown ? "" : " stamp_item_empty");
			item.textContent = i < shown ? (ja ? "出席" : "출석") : "·";
			list.appendChild(item);
		}
	}

	select.addEventListener("change", render);
	render();
})();
