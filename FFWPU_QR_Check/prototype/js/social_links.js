// 소셜 로그인 연결·끊기: 식구님과 관리자가 같이 씁니다. social.html(관리자는 ?app=admin), register.html(등록 완료 안내).
// 서버 주소만 다릅니다: 식구님 /api/pass/me/*, 관리자 /api/admin/me/*. 카카오는 find.html 또는 admin_login.html 로 돌아온 뒤 이 화면으로 옵니다.
(function () {
	var card = document.getElementById("social_card");
	if (!card) return;
	var is_admin = is_admin_account_page();
	var is_demo = is_admin && admin_session_is_demo();
	var is_register = Boolean(document.getElementById("register_done"));
	var info = null; /* { google_client_id, kakao_client_id, google_linked, kakao_linked } */

	function say(text, kind) {
		var node = document.getElementById("social_status");
		if (node) node.textContent = text; else set_status(text, kind);
	}
	function fail(error) { say(error.message, "error"); }
	function request(provider, options) {
		if (is_demo) { info[provider + "_linked"] = options.method === "POST"; return Promise.resolve(); }
		return is_admin ? admin_api("/api/admin/me/" + provider, options) : member_api("/api/pass/me/" + provider, options);
	}
	function load() {
		if (is_demo) { info = info || { google_client_id: "", kakao_client_id: "" }; return Promise.resolve(); }
		var loading = is_admin ? admin_api("/api/admin/me/security")
			: Promise.all([member_api("/api/pass/social"), member_api("/api/pass/me")]).then(function (results) { return Object.assign({}, results[1], results[0]); });
		return loading.then(function (result) { info = result; });
	}
	function render() {
		var rows = 0;
		["google", "kakao"].forEach(function (provider) {
			var linked = Boolean(info[provider + "_linked"]);
			var is_on = is_demo || linked || Boolean(info[provider + "_client_id"]);
			if (is_on) rows += 1;
			document.getElementById(provider + "_row").hidden = !is_on;
			document.getElementById(provider + "_state").textContent = t(linked ? "mb_linked" : "mb_not_linked");
			document.getElementById(provider + "_unlink").hidden = !linked;
			document.getElementById(provider + "_slot").hidden = linked;
		});
		card.hidden = !rows;
		if (!rows && !is_register) say(t("mb_social_off"));
		if (info.google_linked) return;
		var slot = document.getElementById("google_slot");
		if (info.google_client_id) {
			render_google_button(slot, info.google_client_id, function (credential) { link("google", { credential: credential }); }, t("mb_google_blocked"));
		} else if (is_demo && !slot.childElementCount) {
			var button = document.createElement("button");
			button.type = "button";
			button.className = "btn";
			button.textContent = "Google 계정 연결 (시연)";
			button.addEventListener("click", function () { link("google", {}); });
			slot.appendChild(button);
		}
	}
	/* 누른 단추가 사라지므로 초점을 그 줄의 상태 글자로 옮깁니다. */
	function change(provider, options, message_key) {
		say(t("mb_sending"));
		return request(provider, options).then(load).then(function () {
			render();
			say(t(message_key, { name: t("mb_" + provider) }));
			document.getElementById(provider + "_state").focus();
		}).catch(fail);
	}
	function link(provider, proof) { return change(provider, { method: "POST", body: proof }, "mb_social_linked"); }

	document.addEventListener("DOMContentLoaded", function () {
		if (is_register && !/[?&]done=1/.test(location.search)) return;
		if (!is_admin && (!member_uses_server() || !member_link())) return;
		document.getElementById("kakao_button").addEventListener("click", function () {
			if (is_demo) { link("kakao", {}); return; }
			if (!kakao_start(info.kakao_client_id, is_admin ? "admin_login.html" : "find.html", is_admin ? "admin_link" : "link")) say(t("mb_storage_error"), "error");
		});
		["google", "kakao"].forEach(function (provider) {
			document.getElementById(provider + "_unlink").addEventListener("click", function () {
				if (!window.confirm(t("mb_unlink_confirm", { name: t("mb_" + provider) }))) return;
				change(provider, { method: "DELETE" }, "mb_social_unlinked");
			});
		});
		load().then(function () {
			render();
			/* 카카오에 다녀온 결과 */
			var message = null;
			try {
				message = JSON.parse(sessionStorage.getItem(social_message_key) || "null");
				sessionStorage.removeItem(social_message_key);
			} catch (error) {}
			if (message) say(message.text, message.kind || "");
			else if (is_demo) say("시연 모드입니다. 여기서 바꾼 내용은 실제 계정에 저장되지 않습니다.");
		}).catch(fail);
	});
})();
