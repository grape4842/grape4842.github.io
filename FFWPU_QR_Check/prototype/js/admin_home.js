// 출석 관리 첫 화면(admin.html): 처리할 일이 있는 항목 옆에 건수를 보여 줍니다.
// 시연은 이 브라우저 데이터에서, 실제 서버는 API에서 셉니다.
(function () {
	var counters = document.querySelectorAll("[data-change-count]");
	if (!counters.length) return;
	/* 휴대폰 연결·정보 수정·삭제 요청을 더한 수 */
	function show(count) {
		if (typeof get_state === "function") count += get_state().visitors.filter(function (v) { return !v.deleted_at && v.deletion_requested_at; }).length;
		counters.forEach(function (node) { node.textContent = count ? "승인 대기 " + count + "건" : "대기 없음"; });
	}
	if (typeof admin_session_is_server === "function" && admin_session_is_server()) {
		admin_api("/api/admin/change-requests").then(function (data) { show((data.requests || []).length + (data.link_requests || []).length); }, function () { show(0); });
		return;
	}
	var state = typeof get_state === "function" ? get_state() : null;
	show(state && Array.isArray(state.change_requests)
		? state.change_requests.filter(function (item) { return item.status === "pending"; }).length : 0);
})();

// 신규 등록 확인: 승인을 기다리는 분의 수
(function () {
	var node = document.querySelector("[data-newcomer-count]");
	if (!node || typeof get_state !== "function") return;
	var count = get_state().visitors.filter(function (v) { return !v.deleted_at && v.approval_status !== "approved" && !is_tester(v); }).length;
	node.textContent = count ? "승인 대기 " + count + "명" : "대기 없음";
})();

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
