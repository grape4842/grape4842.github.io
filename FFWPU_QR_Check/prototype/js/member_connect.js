// 새 휴대폰 연결(실제 서버를 쓸 때): Google·카카오로 찾기, 담당자 확인 요청, 내 계정 연결·끊기.
// find.html(찾기)과 account.html(내 정보·보안)에서 씁니다. 옮기기 코드는 claim.html(js/visitor.js)입니다.
// 이름·생년월일만으로는 연결되지 않습니다. 서버 규칙은 server/src/routes/pass.ts 입니다.
// 카카오는 카카오 화면에 다녀오는 방식이라 돌아오는 주소를 find.html 하나로 씁니다(카카오 앱 설정에 등록).
var link_request_key = "ffwpu_qr_check_link_request_v1";
var kakao_trip_key = "ffwpu_qr_check_kakao_trip";
var social_message_key = "ffwpu_qr_check_social_message";

(function () {
	if (!member_uses_server()) return;
	var find_form = document.getElementById("find_form");
	var social_card = document.getElementById("social_card");
	if (!find_form && !social_card) return;
	var status = document.getElementById(find_form ? "find_status" : "social_status");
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

	/* ---------- 카카오 ---------- */
	function kakao_redirect_uri() { return new URL("find.html", location.href.split(/[?#]/)[0]).href; }
	function start_kakao(mode) {
		var state = Array.from(crypto.getRandomValues(new Uint8Array(16)), function (byte) { return byte.toString(16).padStart(2, "0"); }).join("");
		try { sessionStorage.setItem(kakao_trip_key, JSON.stringify({ state: state, mode: mode })); } catch (error) { status.textContent = t("mb_storage_error"); return; }
		location.href = "https://kauth.kakao.com/oauth/authorize?" + new URLSearchParams({
			response_type: "code", client_id: client_ids.kakao_client_id, redirect_uri: kakao_redirect_uri(), state: state
		}).toString();
	}
	function finish_kakao() {
		var params = new URLSearchParams(location.search);
		if (!params.has("state") || !(params.has("code") || params.has("error"))) return;
		var trip = null;
		try {
			trip = JSON.parse(sessionStorage.getItem(kakao_trip_key) || "null");
			sessionStorage.removeItem(kakao_trip_key);
		} catch (error) {}
		history.replaceState(null, "", location.pathname); /* 한 번 쓰는 코드를 주소에 남기지 않습니다. */
		/* 내가 시작한 로그인이 아니면(state가 다르면) 받지 않습니다. */
		if (!trip || trip.state !== params.get("state")) { status.textContent = t("mb_social_failed"); return; }
		var is_link = trip.mode === "link";
		var back_to_account = function (message) {
			try { sessionStorage.setItem(social_message_key, message); } catch (error) {}
			location.replace("account.html#social_card");
		};
		if (params.has("error")) {
			if (is_link) back_to_account(t("mb_social_failed")); else status.textContent = t("mb_social_failed");
			return;
		}
		var proof = { code: params.get("code"), redirect_uri: kakao_redirect_uri() };
		if (!is_link) { find_with("kakao", proof); return; }
		status.textContent = t("mb_sending");
		member_api("/api/pass/me/kakao", { method: "POST", body: proof }).then(function () {
			back_to_account(t("mb_social_linked", { name: t("mb_kakao") }));
		}, function (error) { back_to_account(error.message); });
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
			if (find_form) { find_with("google", { credential: credential }); return; }
			status.textContent = t("mb_sending");
			member_api("/api/pass/me/google", { method: "POST", body: { credential: credential } }).then(function () {
				return link_changed(t("mb_social_linked", { name: t("mb_google") }));
			}).catch(show_error);
		}, t("mb_google_blocked"));
	}

	document.addEventListener("DOMContentLoaded", function () {
		if (social_card && !member_link()) return;
		document.getElementById("kakao_button").addEventListener("click", function () { start_kakao(find_form ? "find" : "link"); });
		if (find_form) {
			set_i18n("find_lead", "mb_find_lead");
			set_i18n("find_submit", "mb_request_send");
			document.getElementById("find_code_way").hidden = false;
			document.getElementById("find_staff_way").hidden = false;
			document.getElementById("link_cancel").addEventListener("click", function () { save_request(null); render_request(); document.getElementById("find_name").focus(); });
			render_request();
			check_request();
			window.setInterval(check_request, 5000);
			document.addEventListener("visibilitychange", check_request);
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
