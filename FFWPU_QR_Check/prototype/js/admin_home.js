// 출석 관리 첫 화면(admin.html). 처리할 일의 건수는 js/menu_rows.js 의 새 알림 배지가 보여 줍니다.
// 소유자에게만 맨 위에 알립니다: 백업할 때가 됐을 때, 비밀번호 로그인을 꺼도 될 때.
(function () {
	var session = typeof admin_session_get === "function" ? admin_session_get() : null;
	if (!session || session.mode !== "server" || session.admin.role !== "owner") return;

	function add_notice(id, href, title, detail) {
		var row = document.querySelector('a.settings_item[href="' + href + '"]');
		if (!row) return;
		var list = document.createElement("div");
		list.className = "settings_list";
		list.id = id;
		var copy = row.cloneNode(true);
		copy.querySelector(".settings_item_text > span").textContent = title;
		var value = copy.querySelector(".settings_item_value") || document.createElement("span");
		value.className = "settings_item_value";
		value.textContent = detail;
		copy.querySelector(".settings_item_text").appendChild(value);
		list.appendChild(copy);
		document.querySelector("main > .field[role='search']").before(list);
	}
	function ignore() { /* 알림일 뿐이라 실패해도 화면은 그대로 씁니다 */ }

	admin_api("/api/admin/backup/status").then(function (result) {
		if (result.is_due) add_notice("backup_due", "admin_backup.html", "백업할 때가 됐습니다",
			result.last_backup_at ? "마지막 백업 " + new Date(result.last_backup_at).toLocaleDateString("ko-KR") : "아직 받은 적 없음");
	}).catch(ignore);

	/* 소유자 두 분 이상이 비밀번호 말고 두 가지 방법으로 들어올 수 있을 때만 권합니다. 끄는 일은 본인이 합니다. */
	Promise.all([admin_api("/api/admin/login-methods"), admin_api("/api/admin/accounts")]).then(function (results) {
		var methods = results[0].methods;
		if (methods.indexOf("password") < 0) return;
		var ready = results[1].accounts.filter(function (account) {
			return account.role === "owner" && !account.disabled && [
				methods.indexOf("passkey") >= 0 && account.passkey_count > 0,
				methods.indexOf("google") >= 0 && results[0].google_configured && account.google_linked,
				methods.indexOf("kakao") >= 0 && results[0].kakao_configured && account.kakao_linked
			].filter(Boolean).length >= 2;
		});
		if (ready.length >= 2) add_notice("password_off_ready", "admin_accounts.html", "비밀번호 로그인을 꺼도 됩니다", "소유자 " + ready.length + "명이 다른 방법을 등록함");
	}).catch(ignore);
})();
