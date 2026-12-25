// 출석 관리 첫 화면(admin.html): 처리할 일이 있는 항목 옆에 건수를 보여 줍니다.
// 시연은 이 브라우저 데이터에서, 실제 서버는 API에서 셉니다.
(function () {
	var counters = document.querySelectorAll("[data-change-count]");
	if (!counters.length) return;
	function show(count) {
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
