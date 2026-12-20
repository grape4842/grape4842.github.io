// 관리자 로그인 화면 (admin_login.html)
// 교회가 켜 둔 로그인 방식만 보여 줍니다: Google / 패스키 / 이메일·비밀번호.
// 서버 쪽 처리: server/src/routes/admin_auth.ts
(function () {
	var status_node = document.getElementById("login_status");
	var reason_messages = {
		idle: "30분 동안 사용하지 않아 자동으로 로그아웃했습니다. 다시 로그인해 주세요.",
		expired: "로그인 시간이 끝났습니다. 다시 로그인해 주세요.",
		manual: "로그아웃했습니다.",
		role: "이 계정의 역할로는 그 화면을 열 수 없습니다."
	};

	function set_status(text) {
		status_node.textContent = "";
		window.setTimeout(function () { status_node.textContent = text; }, 30);
	}

	/* 로그인 뒤 갈 화면: 같은 폴더의 .html 파일 이름만 받습니다(다른 사이트로 보내지 않음). */
	function next_page(role) {
		var match = /[?&]next=([A-Za-z0-9_-]+\.html)/.exec(location.search);
		var next = match ? match[1] : "";
		if (role === "scanner") return next && next.indexOf("field") === 0 ? next : "field.html";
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
			set_status(error.message);
		});
	}

	function fail(error) {
		set_status(error.message || "로그인하지 못했습니다.");
	}

	var reason = /[?&]reason=([a-z]+)/.exec(location.search);
	if (reason && reason_messages[reason[1]]) set_status(reason_messages[reason[1]]);

	// 이미 로그인한 탭이면 바로 보냅니다.
	var current = admin_session_get();
	if (current && current.mode === "server" && !reason) {
		location.replace(next_page(current.admin.role));
		return;
	}

	document.getElementById("demo_login_button").addEventListener("click", function () {
		admin_session_start_demo();
		var match = /[?&]next=([A-Za-z0-9_-]+\.html)/.exec(location.search);
		location.replace(match && match[1] !== "admin_login.html" ? match[1] : "admin.html");
	});

	// 비밀번호
	document.getElementById("login_password").addEventListener("submit", function (event) {
		event.preventDefault();
		var email = document.getElementById("login_email");
		var password = document.getElementById("login_password_input");
		if (!email.value.trim() || !password.value) {
			set_status("이메일과 비밀번호를 모두 입력해 주세요.");
			(email.value.trim() ? password : email).focus();
			return;
		}
		admin_api("/api/auth/login", { method: "POST", body: { email: email.value.trim(), password: password.value } })
			.then(after_login, function (error) {
				password.value = "";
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
			set_status("이메일과 일회용 코드를 모두 입력해 주세요.");
			return;
		}
		admin_api("/api/auth/invite", { method: "POST", body: { email: email, code: code } }).then(after_login, fail);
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
		if (methods.indexOf("google") !== -1 && data.google_client_id) {
			document.getElementById("login_google").hidden = false;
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
