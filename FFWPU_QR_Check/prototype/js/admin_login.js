// 관리자 로그인 화면 (admin_login.html)
// 교회가 켜 둔 로그인 방식만 보여 줍니다: Google / 카카오 / 패스키 / 이메일·비밀번호.
// 서버 쪽 처리: server/src/routes/admin_auth.ts
(function () {
	var status_node = document.getElementById("login_status");
	var reason_messages = {
		idle: "30분 동안 사용하지 않아 자동으로 로그아웃했습니다. 다시 로그인해 주세요.",
		expired: "로그인 시간이 끝났습니다. 다시 로그인해 주세요.",
		manual: "로그아웃했습니다.",
		role: "이 계정의 역할로는 그 화면을 열 수 없습니다."
	};

	function set_status(text, kind) {
		write_status(status_node, text, kind);
	}

	/* 로그인 뒤 갈 화면: 같은 폴더의 .html 파일 이름(내 계정 화면은 ?app=admin 포함)만 받습니다(다른 사이트로 보내지 않음). */
	function next_page(role) {
		var match = /[?&]next=([A-Za-z0-9_-]+\.html(?:%3Fapp%3Dadmin)?)(?:&|$)/.exec(location.search);
		var next = match ? decodeURIComponent(match[1]) : "";
		if (role === "scanner") return /^(field|scanner)|\?app=admin$/.test(next) ? next : "field.html";
		if (next && next !== "admin_login.html") return next;
		return "admin.html";
	}

	function after_login(result) {
		admin_session_start(result);
		var role = result.admin.role;
		if (result.setup_required || result.admin.must_change_password) {
			location.replace("admin_security.html?setup=1");
			return;
		}
		if (role === "scanner") {
			location.replace(next_page(role));
			return;
		}
		set_status("로그인했습니다. 명단을 불러오는 중입니다…");
		admin_load_server_data().then(function () {
			location.replace(next_page(role));
		}, function (error) {
			set_status(error.message, "error");
		});
	}

	function fail(error) {
		set_status(error.message || "로그인하지 못했습니다.", "error");
	}

	var reason = /[?&]reason=([a-z]+)/.exec(location.search);
	if (reason && reason_messages[reason[1]]) set_status(reason_messages[reason[1]], "error");

	var current = admin_session_get();

	// 카카오에서 돌아온 경우: 로그인하거나, 「소셜 로그인 연결」에서 시작한 계정 연결을 마칩니다.
	var kakao_trip = kakao_take_return();
	if (kakao_trip && kakao_trip.mode === "admin_link" && current && current.mode === "server") {
		var back_to_security = function (text, kind) {
			try { sessionStorage.setItem(social_message_key, JSON.stringify({ text: text, kind: kind })); } catch (error) {}
			location.replace(/^social\.html\?app=admin(&setup=1)?$/.test(kakao_trip.from) ? kakao_trip.from : "social.html?app=admin");
		};
		if (!kakao_trip.proof) { back_to_security("카카오 연결을 마치지 못했습니다. 다시 시도해 주세요.", "error"); return; }
		set_status("카카오 계정을 연결하는 중입니다…");
		admin_api("/api/admin/me/kakao", { method: "POST", body: kakao_trip.proof }).then(function () {
			back_to_security("카카오 계정을 연결했습니다.", "");
		}, function (error) { back_to_security(error.message, "error"); });
		return;
	}

	// 중요한 작업 앞의 본인 확인을 카카오로 마치고 돌아온 경우
	if (kakao_trip && kakao_trip.mode === "admin_reauth" && current && current.mode === "server") {
		set_status("카카오 계정을 확인하는 중입니다…");
		reauth_finish_kakao("admin", kakao_trip);
		return;
	}

	// 이미 로그인한 탭이면 바로 보냅니다.
	if (current && current.mode === "server" && !reason) {
		location.replace(next_page(current.admin.role));
		return;
	}

	if (kakao_trip && kakao_trip.mode === "admin_login" && kakao_trip.proof) {
		set_status("카카오 계정을 확인하는 중입니다…");
		admin_api("/api/auth/kakao", { method: "POST", body: kakao_trip.proof }).then(function (result) {
			/* 로그인 전에 가려던 화면(next)을 되살립니다. */
			history.replaceState(null, "", /^admin_login\.html\?/.test(kakao_trip.from) ? kakao_trip.from : "admin_login.html");
			after_login(result);
		}, fail);
	} else if (kakao_trip) {
		set_status("카카오 로그인을 마치지 못했습니다. 다시 시도해 주세요.", "error");
	}

	document.getElementById("demo_login_button").addEventListener("click", function () {
		admin_session_start_demo();
		var match = /[?&]next=([A-Za-z0-9_-]+\.html)/.exec(location.search);
		location.replace(match && match[1] !== "admin_login.html" ? match[1] : "admin.html");
	});

	// 사람 확인(서버가 켰을 때만 보입니다): 비밀번호·일회용 코드 대입 봇을 막습니다.
	var login_human = human_check_mount(document.getElementById("login_human_check"), "admin_login");
	var invite_human = human_check_mount(document.getElementById("invite_human_check"), "admin_invite");

	// 비밀번호
	document.getElementById("login_password").addEventListener("submit", function (event) {
		event.preventDefault();
		var email = document.getElementById("login_email");
		var password = document.getElementById("login_password_input");
		if (!email.value.trim() || !password.value) {
			set_status("이메일과 비밀번호를 모두 입력해 주세요.", "error");
			(email.value.trim() ? password : email).focus();
			return;
		}
		if (!login_human.ready_for_submit(set_status)) return;
		admin_api("/api/auth/login", { method: "POST", body: { email: email.value.trim(), password: password.value, turnstile_token: login_human.token() } })
			.then(after_login, function (error) {
				password.value = "";
				login_human.reset();
				fail(error);
			});
	});

	// 패스키
	document.getElementById("passkey_login_button").addEventListener("click", function () {
		admin_api("/api/auth/passkey/options", { method: "POST", body: {} }).then(function (data) {
			return navigator.credentials.get({ publicKey: passkey_request_options(data.options) });
		}).then(function (credential) {
			return admin_api("/api/auth/passkey/verify", { method: "POST", body: { response: passkey_to_json(credential) } });
		}).then(after_login, function (error) {
			fail(error && error.status !== undefined ? error : { message: passkey_error_message(error) });
		});
	});

	// 일회용 코드
	document.getElementById("invite_form").addEventListener("submit", function (event) {
		event.preventDefault();
		var email = document.getElementById("invite_email").value.trim();
		var code = document.getElementById("invite_code").value.replace(/\s+/g, "").toUpperCase();
		if (!email || !code) {
			set_status("이메일과 일회용 코드를 모두 입력해 주세요.", "error");
			return;
		}
		if (!invite_human.ready_for_submit(set_status)) return;
		admin_api("/api/auth/invite", { method: "POST", body: { email: email, code: code, turnstile_token: invite_human.token() } })
			.then(after_login, function (error) {
				invite_human.reset();
				fail(error);
			});
	});

	// 교회가 켜 둔 방식만 보여 줍니다.
	function show_methods(data) {
		document.getElementById("login_loading").hidden = true;
		var methods = data.methods || [];
		if (methods.indexOf("password") !== -1) document.getElementById("login_password").hidden = false;
		if (methods.indexOf("passkey") !== -1) {
			var box = document.getElementById("login_passkey");
			box.hidden = false;
			if (!passkey_supported()) {
				var button = document.getElementById("passkey_login_button");
				button.disabled = true;
				var note = document.createElement("p");
				note.className = "admin_hint";
				note.textContent = "이 브라우저는 패스키를 지원하지 않습니다. 다른 방법으로 로그인해 주세요.";
				box.appendChild(note);
			}
		}
		if (methods.indexOf("kakao") !== -1 && data.kakao_client_id) {
			document.getElementById("login_linked").hidden = false;
			document.getElementById("kakao_login_button").hidden = false;
			document.getElementById("kakao_login_button").addEventListener("click", function () {
				if (!kakao_start(data.kakao_client_id, "admin_login.html", "admin_login")) set_status("이 브라우저에서는 카카오 로그인을 쓸 수 없습니다. 비공개 창이면 일반 창에서 열어 주세요.", "error");
			});
		}
		document.getElementById("login_linked_hint").hidden = document.getElementById("kakao_login_button").hidden;
		if (methods.indexOf("google") !== -1 && data.google_client_id) {
			document.getElementById("login_linked").hidden = false;
			document.getElementById("google_button_slot").hidden = false;
			render_google_button(document.getElementById("google_button_slot"), data.google_client_id, function (credential) {
				admin_api("/api/auth/google", { method: "POST", body: { credential: credential } }).then(after_login, fail);
			});
		}
	}

	admin_api("/api/auth/methods").then(show_methods, function (error) {
		document.getElementById("login_loading").textContent =
			"서버에 연결하지 못해 실제 계정으로는 로그인할 수 없습니다. 시연으로 둘러보실 수 있습니다. (" + error.message + ")";
	});
})();
