// 출석 관리 첫 화면(admin.html). 처리할 일의 건수는 js/menu_rows.js 의 새 알림 배지가 보여 줍니다.
// 한 달 넘게 전체 백업을 받지 않았으면 맨 위에 알립니다(소유자만).
(function () {
	var session = typeof admin_session_get === "function" ? admin_session_get() : null;
	var row = document.querySelector('a.settings_item[href="admin_backup.html"]');
	if (!row || !session || session.mode !== "server" || session.admin.role !== "owner") return;
	admin_api("/api/admin/backup/status").then(function (result) {
		if (!result.is_due) return;
		var list = document.createElement("div");
		list.className = "settings_list";
		list.id = "backup_due";
		var copy = row.cloneNode(true);
		copy.querySelector(".settings_item_text > span").textContent = "백업할 때가 됐습니다";
		var value = copy.querySelector(".settings_item_value") || document.createElement("span");
		value.className = "settings_item_value";
		value.textContent = result.last_backup_at ? "마지막 백업 " + new Date(result.last_backup_at).toLocaleDateString("ko-KR") : "아직 받은 적 없음";
		copy.querySelector(".settings_item_text").appendChild(value);
		list.appendChild(copy);
		document.querySelector("main > .field[role='search']").before(list);
	}, function () { /* 알림일 뿐이라 실패해도 화면은 그대로 씁니다 */ });
})();
