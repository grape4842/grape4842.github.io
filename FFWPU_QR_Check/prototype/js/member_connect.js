// 새 휴대폰 연결(실제 서버를 쓸 때): Google·카카오로 찾기, 담당자 확인 요청, 내 계정 연결·끊기.
// find.html(로그인), account_find.html(계정 찾기), register.html(등록 완료), social.html(간편 로그인 연결), account.html(목록의 간편 로그인 줄)에서 씁니다. 옮기기 코드는 claim.html(js/visitor.js)입니다.
// 이름·생년월일만으로는 연결되지 않습니다. 서버 규칙은 server/src/routes/pass.ts 입니다.
// 카카오는 카카오 화면에 다녀오는 방식이라 돌아오는 주소를 find.html 하나로 씁니다(카카오 앱 설정에 등록).
var link_request_key = "ffwpu_qr_check_link_request_v1";
var social_message_key = "ffwpu_qr_check_social_message";

(function () {
	if (!member_uses_server()) return;
	var find_form = document.getElementById("find_form");
	var login_page = document.getElementById("find_social_way");
	var social_card = document.getElementById("social_card");
	/* 내 정보·보안 목록: 이 휴대폰에 내 정보가 연결되어 있고 서버가 켰을 때만 「간편 로그인 연결」 줄을 보여 줍니다. */
	var link_row = document.getElementById("social_link_row");
	if (link_row && member_link()) {
		document.addEventListener("DOMContentLoaded", function () {
			var again = document.getElementById("login_again");
			again.setAttribute("data-i18n", "mb_login_again");
			again.textContent = t("mb_login_again");
			member_api("/api/pass/social").then(function (ids) { link_row.hidden = !ids.google_client_id && !ids.kakao_client_id; }, function () {});
		});
	}
	if (!find_form && !login_page && !social_card) return;
	var status = document.getElementById(find_form || login_page ? "find_status" : "social_status");
	var client_ids = null;

	function open_pass(result) {
		member_link_start(result);
		save_request(null);
		location.replace("visitor.html");
	}
	function show_error(error) { status.textContent = error.message; }
	function set_i18n(id, key) {
		var node = document.getElementById(id);
		node.setAttribute("data-i18n", key);
		node.textContent = t(key);
	}

	/* ---------- 카카오 (왕복은 js/admin_session.js) ---------- */
	function start_kakao(mode) {
		if (!kakao_start(client_ids.kakao_client_id, "find.html", mode)) status.textContent = t("mb_storage_error");
	}
	function finish_kakao() {
		var trip = kakao_take_return();
		if (!trip) return;
		if (trip.mode === "reauth") { status.textContent = t("mb_sending"); reauth_finish_kakao("member", trip); return; }
		if (trip.mode !== "link") {
			if (trip.proof) find_with("kakao", trip.proof); else status.textContent = t("mb_social_failed");
			return;
		}
		/* 계정 연결은 눌렀던 화면(내 정보·보안 또는 등록 완료)으로 돌아가 결과를 알립니다. */
		var go_back = function (message) {
			try { sessionStorage.setItem(social_message_key, message); } catch (error) {}
			location.replace(/^register\.html/.test(trip.from) ? "register.html?done=1" : "social.html");
		};
		if (!trip.proof) { go_back(t("mb_social_failed")); return; }
		status.textContent = t("mb_sending");
		member_api("/api/pass/me/kakao", { method: "POST", body: trip.proof }).then(function () {
			go_back(t("mb_social_linked", { name: t("mb_kakao") }));
		}, function (error) { go_back(error.message); });
	}

	/* ---------- 찾기 ---------- */
	function find_with(provider, proof) {
		status.textContent = t("mb_sending");
		proof.device = member_device();
		member_api("/api/pass/" + provider, { method: "POST", body: proof }).then(function (result) {
			if (result.device_secret) open_pass(result);
			else status.textContent = t("mb_social_not_linked", { name: t("mb_" + provider) });
		}).catch(show_error);
	}

	/* ---------- 담당자 확인 요청 ---------- */
	function load_request() {
		try {
			var item = JSON.parse(localStorage.getItem(link_request_key) || "null");
			return item && item.request_secret && Date.parse(item.expires_at) > Date.now() ? item : null;
		} catch (error) { return null; }
	}
	function save_request(item) {
		try {
			if (item) localStorage.setItem(link_request_key, JSON.stringify(item));
			else localStorage.removeItem(link_request_key);
		} catch (error) {}
	}
	function render_request() {
		var item = load_request();
		document.getElementById("link_wait").hidden = !item;
		document.getElementById("find_options").hidden = Boolean(item);
		if (item) document.getElementById("link_code").textContent = item.confirm_code;
	}
	var is_checking = false;
	function check_request() {
		var item = load_request();
		if (!item || is_checking || document.hidden) return;
		is_checking = true;
		member_api("/api/pass/link-request/status", { method: "POST", body: { request_secret: item.request_secret } }).then(function (result) {
			if (result.device_secret) { open_pass(result); return; }
			if (result.status !== "rejected" && result.status !== "expired") return;
			save_request(null);
			render_request();
			status.textContent = t("mb_request_" + result.status);
		}).catch(show_error).then(function () { is_checking = false; });
	}
	/* 찾기 양식(js/visitor.js)이 부릅니다. */
	window.member_link_requested = function (result) {
		save_request(result);
		status.textContent = "";
		render_request();
		document.getElementById("link_wait_title").focus();
		return "";
	};

	/* ---------- 내 정보·보안 ---------- */
	function render_links() {
		return member_api("/api/pass/me").then(function (me) {
			["google", "kakao"].forEach(function (provider) {
				var row = document.getElementById(provider + "_row");
				var linked = me[provider + "_linked"];
				row.hidden = !client_ids[provider + "_client_id"] && !linked;
				document.getElementById(provider + "_state").textContent = t(linked ? "mb_linked" : "mb_not_linked");
				document.getElementById(provider + "_unlink").hidden = !linked;
				document.getElementById(provider + "_slot").hidden = linked;
			});
			if (client_ids.google_client_id && !me.google_linked) draw_google();
		});
	}
	function link_changed(message) {
		return render_links().then(function () { status.textContent = message; });
	}
	function draw_google() {
		render_google_button(document.getElementById("google_slot"), client_ids.google_client_id, function (credential) {
			if (login_page) { find_with("google", { credential: credential }); return; }
			status.textContent = t("mb_sending");
			member_api("/api/pass/me/google", { method: "POST", body: { credential: credential } }).then(function () {
				return link_changed(t("mb_social_linked", { name: t("mb_google") }));
			}).catch(show_error);
		}, t("mb_google_blocked"));
	}

	document.addEventListener("DOMContentLoaded", function () {
		if (social_card && !member_link()) return;
		var done = document.getElementById("register_done");
		if (done) {
			/* 등록 화면: 방금 등록을 마쳤을 때만(?done=1) 양식 대신 완료 안내를 보여 줍니다. */
			if (!/[?&]done=1/.test(location.search)) return;
			document.querySelectorAll("[data-register-form]").forEach(function (node) { node.hidden = true; });
			done.hidden = false;
			document.getElementById("register_done_title").focus();
		}
		if (find_form) {
			set_i18n("find_submit", "mb_request_send");
			document.getElementById("link_cancel").addEventListener("click", function () { save_request(null); render_request(); document.getElementById("find_name").focus(); });
			render_request();
			check_request();
			window.setInterval(check_request, 5000);
			document.addEventListener("visibilitychange", check_request);
			return;
		}
		document.getElementById("kakao_button").addEventListener("click", function () { start_kakao(login_page ? "find" : "link"); });
		if (login_page) {
			/* 이미 로그인한 휴대폰에서 「다시 로그인」으로 왔으면 내 정보·보안으로 돌아갑니다. */
			if (member_link()) {
				document.getElementById("login_back").href = "account.html";
				set_i18n("login_back", "account_title");
			}
			/* 담당자 확인을 기다리는 중이면 계정 찾기 대신 확인 번호로 안내합니다. */
			if (load_request()) {
				set_i18n("find_account_title", "mb_wait_title");
				document.getElementById("find_account_text").hidden = true;
				set_i18n("find_account_link", "mb_wait_open");
			}
			finish_kakao();
		} else {
			["google", "kakao"].forEach(function (provider) {
				document.getElementById(provider + "_unlink").addEventListener("click", function () {
					status.textContent = t("mb_sending");
					member_api("/api/pass/me/" + provider, { method: "DELETE" }).then(function () {
						return link_changed(t("mb_social_unlinked", { name: t("mb_" + provider) }));
					}).then(function () { status.focus(); }).catch(show_error);
				});
			});
		}
		member_api("/api/pass/social").then(function (ids) {
			client_ids = ids;
			if (!ids.google_client_id && !ids.kakao_client_id) return;
			if (social_card) {
				social_card.hidden = false;
				return render_links().then(function () {
					var message = sessionStorage.getItem(social_message_key);
					sessionStorage.removeItem(social_message_key);
					if (message) { status.textContent = message; status.focus(); }
				});
			}
			document.getElementById("find_social_way").hidden = false;
			document.getElementById("kakao_button").hidden = !ids.kakao_client_id;
			document.getElementById("google_slot").hidden = !ids.google_client_id;
			if (ids.google_client_id) draw_google();
		}).catch(show_error);
	});
})();
