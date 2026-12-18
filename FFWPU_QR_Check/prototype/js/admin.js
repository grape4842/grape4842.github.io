// 관리자 명단 화면 동작. 화면 문구와 모양은 admin.html 과 css/pages.css 에서 고칩니다.
(function () {
	var tbody = document.getElementById("visitor_rows");

	function render() {
		var ja = load_prefs().language === "ja";
		tbody.innerHTML = "";
		get_state().visitors.filter(function (v) { return !v.deleted_at; }).forEach(function (visitor) {
			var row = document.createElement("tr");
			var cells = [
				visitor.name,
				visitor.birth_date || "-",
				mask_phone(visitor.phone),
				visitor.approval_status === "approved" ? (ja ? "承認" : "승인") : (ja ? "承認待ち" : "승인 대기"),
				String(visitor.attendance_count)
			];
			cells.forEach(function (text) {
				var cell = document.createElement("td");
				cell.textContent = text;
				row.appendChild(cell);
			});
			tbody.appendChild(row);
		});
	}

	document.getElementById("register_form").addEventListener("submit", function (event) {
		event.preventDefault();
		var data = new FormData(event.target);
		register_visitor({
			name: data.get("name"),
			birth_date: data.get("birth_date"),
			phone: data.get("phone")
		});
		event.target.reset();
		render();
		set_status(load_prefs().language === "ja" ? "登録しました。" : "등록했습니다.");
	});

	document.getElementById("csv_button").addEventListener("click", function () {
		var blob = new Blob([export_visitors_csv()], { type: "text/csv;charset=utf-8" });
		var link = document.createElement("a");
		link.href = URL.createObjectURL(blob);
		link.download = "visitors.csv";
		link.click();
		URL.revokeObjectURL(link.href);
	});

	document.getElementById("reset_button").addEventListener("click", function () {
		reset_demo();
		render();
		set_status(load_prefs().language === "ja" ? "デモデータを初期化しました。" : "데모 데이터를 초기화했습니다.");
	});

	render();
})();
