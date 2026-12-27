// 내 정보 삭제 요청(delete_request.html): 로그인한 식구님만 단추가 보입니다. 보내기 전에 서버가 본인 확인을 요구합니다(js/reauth.js).
// 요청은 관리자 화면의 「삭제 요청」 목록에 올라가고, 담당자가 처리하기 전까지 스스로 거둘 수 있습니다.
(function () {
	if (!uses_member_data()) return;
	var status = document.getElementById("deletion_status");
	var send = document.getElementById("deletion_send");
	var cancel = document.getElementById("deletion_cancel");
	var dialog = document.getElementById("confirm_dialog");
	function render(requested_at, message) {
		send.hidden = Boolean(requested_at);
		cancel.hidden = !requested_at;
		status.textContent = message || (requested_at ? new Date(requested_at).toLocaleString("ko-KR", { dateStyle: "long", timeStyle: "short" }) + "에 삭제를 요청했습니다. 담당자 확인을 기다리는 중입니다." : "이 휴대폰에 로그인한 분의 정보를 지워 달라고 요청합니다.");
	}
	function run(method, done) {
		send.disabled = cancel.disabled = true;
		member_api("/api/pass/deletion-request", method === "POST" ? { method: method, body: {} } : { method: method }).then(done, function (error) { status.textContent = error.message; }).then(function () {
			send.disabled = cancel.disabled = false;
			status.focus();
		});
	}
	send.addEventListener("click", function () { dialog.showModal(); });
	document.getElementById("deletion_no").addEventListener("click", function () { dialog.close(); });
	document.getElementById("deletion_yes").addEventListener("click", function () {
		dialog.close();
		run("POST", function (result) { render(result.visitor.deletion_requested_at, "삭제를 요청했습니다. 담당자가 확인한 뒤 처리합니다."); });
	});
	cancel.addEventListener("click", function () { run("DELETE", function () { render(null, "삭제 요청을 거두었습니다. 정보는 그대로 남아 있습니다."); }); });
	member_api("/api/pass/me").then(function (me) {
		render(me.visitor.deletion_requested_at);
		document.getElementById("deletion_card").hidden = false;
	}, function () {});
})();
