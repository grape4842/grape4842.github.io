// 관리자 이름·비밀번호·자동 로그아웃 (admin_security.html). ?setup=1 은 처음 들어온 관리자가 로그인 방법을 등록하는 화면입니다.
// 식구님과 겹치는 기능은 같이 쓰는 화면에 있습니다: 소셜 로그인 js/social_links.js, 패스키 js/passkeys.js, 프로필 그림 js/avatar_page.js
// 시연 모드에서는 서버에 보내지 않고 화면에서만 흉내 냅니다.
(function () {
	var session = admin_session_get();
	if (!session) return;
	var is_demo = session.mode === "demo";
	var is_setup = /[?&]setup=1/.test(location.search);
	var status_node = document.getElementById("security_status");
	var info = null;
	var demo_info = {
		admin: { email: "owner@example.org", display_name: "시연 관리자", role: "owner" },
		methods: ["password", "passkey", "google", "kakao"],
		google_client_id: null,
		kakao_client_id: null,
		has_password: true,
		must_change_password: false,
		google_linked: false,
		kakao_linked: false,
		session_minutes: admin_session_limit_minutes(session),
		passkeys: []
	};

	function set_status(text, kind) {
		write_status(status_node, text, kind);
	}

	function el(tag, class_name, text) {
		var node = document.createElement(tag);
		if (class_name) node.className = class_name;
		if (text !== undefined) node.textContent = text;
		return node;
	}

	function has_any_method() {
		return info.has_password || info.passkeys.length > 0 || info.google_linked || info.kakao_linked;
	}

	function render() {
		var summary = document.getElementById("my_account_summary");
		summary.innerHTML = "";
		[["이름", info.admin.display_name], ["이메일", info.admin.email || "없음"], ["역할", admin_role_label(info.admin.role)]].forEach(function (pair) {
			summary.appendChild(el("dt", "", pair[0]));
			summary.appendChild(el("dd", "", pair[1]));
		});
		document.getElementById("password_username").value = info.admin.email || "";
		var name_input = document.getElementById("admin_display_name");
		if (name_input && document.activeElement !== name_input) name_input.value = info.admin.display_name || "";
		var minutes_select = document.getElementById("session_minutes_select");
		if (minutes_select && document.activeElement !== minutes_select) admin_fill_session_select(minutes_select, info.session_minutes);

		if (is_setup) {
			document.getElementById("security_title").textContent = "로그인 방법 등록";
			document.getElementById("other_methods").hidden = false;
			document.getElementById("setup_passkey_link").hidden = info.methods.indexOf("passkey") === -1;
			document.getElementById("setup_social_link").hidden = info.methods.indexOf("google") === -1 && info.methods.indexOf("kakao") === -1;
			document.getElementById("security_lead").textContent = has_any_method()
				? "등록했습니다. 필요하면 다른 방법도 더 등록하고 「다 했어요, 계속하기」를 눌러 주세요."
				: "처음 들어오셨습니다. 앞으로 쓰실 로그인 방법을 아래에서 하나 이상 등록해 주세요. 등록하지 않으면 다음에 들어올 수 없습니다.";
			var done_row = document.getElementById("security_done_row");
			done_row.hidden = !has_any_method() || info.must_change_password;
			document.getElementById("security_done_link").href = info.admin.role === "scanner" ? "field.html" : "admin.html";
		}

		// 비밀번호
		var password_on = info.methods.indexOf("password") !== -1;
		document.getElementById("password_section").hidden = !password_on;
		if (password_on) {
			document.getElementById("password_email_field").hidden = Boolean(info.admin.email);
			var need_current = info.has_password && !info.must_change_password;
			document.getElementById("current_password_field").hidden = !need_current;
			document.getElementById("password_state").textContent = info.must_change_password
				? "임시 비밀번호입니다. 새 비밀번호로 바꿔 주세요."
				: info.has_password ? "비밀번호가 등록되어 있습니다. 바꾸려면 아래에 입력하세요." : "아직 비밀번호가 없습니다.";
			document.getElementById("password_submit").textContent = info.has_password ? "비밀번호 바꾸기" : "비밀번호 등록";
		}
	}

	function reload() {
		if (is_demo) { render(); return Promise.resolve(); }
		return admin_api("/api/admin/me/security").then(function (data) {
			info = data;
			render();
		}, function (error) { set_status(error.message, "error"); });
	}

	// 표시 이름 바꾸기: 세션 이름도 함께 바꾸고, 감사 로그에 "이전 → 새 이름"을 남깁니다.
	document.getElementById("rename_form").addEventListener("submit", function (event) {
		event.preventDefault();
		var input = document.getElementById("admin_display_name");
		var next_name = input.value.replace(/\s+/g, " ").trim().slice(0, 40);
		var old_name = info.admin.display_name || "";
		if (!next_name) { set_status("이름을 입력해 주세요.", "error"); input.focus(); return; }
		if (next_name === old_name) { set_status("이름이 그대로입니다."); return; }
		var done = function () {
			info.admin.display_name = next_name;
			var current = admin_session_get();
			if (current) { current.admin.display_name = next_name; admin_session_save(current); }
			set_status("이름을 「" + next_name + "」(으)로 바꿨습니다. 감사 로그에 남았습니다.");
			render();
		};
		if (is_demo) {
			if (typeof add_audit === "function") { add_audit("admin.rename", next_name, { actor_name: old_name, detail: old_name + " → " + next_name }); save_state(); }
			done();
			return;
		}
		admin_api("/api/admin/me/profile", { method: "PATCH", body: { display_name: next_name } })
			.then(done, function (error) { set_status(error.message, "error"); });
	});

	// 자동 로그아웃 시간 저장: 이 탭의 로그인에도 바로 적용하고, 감사 로그에 "이전 → 새 시간"을 남깁니다.
	document.getElementById("session_minutes_form").addEventListener("submit", function (event) {
		event.preventDefault();
		var next_minutes = Number(document.getElementById("session_minutes_select").value);
		var old_minutes = admin_is_valid_session_minutes(info.session_minutes) ? info.session_minutes : admin_session_minutes_default;
		if (!admin_is_valid_session_minutes(next_minutes)) { set_status("30분부터 5시간 사이에서 골라 주세요.", "error"); return; }
		if (next_minutes === old_minutes) { set_status("자동 로그아웃 시간이 그대로입니다."); return; }
		var done = function () {
			info.session_minutes = next_minutes;
			admin_session_set_minutes(next_minutes);
			set_status("자동 로그아웃 시간을 " + admin_format_minutes(next_minutes) + "(으)로 바꿨습니다. 감사 로그에 남았습니다.");
			render();
		};
		if (is_demo) {
			if (typeof add_audit === "function") {
				add_audit("admin.session_minutes", info.admin.display_name, { actor_name: info.admin.display_name, detail: admin_format_minutes(old_minutes) + " → " + admin_format_minutes(next_minutes) });
				save_state();
			}
			done();
			return;
		}
		admin_api("/api/admin/me/session", { method: "PATCH", body: { session_minutes: next_minutes } })
			.then(done, function (error) { set_status(error.message, "error"); });
	});

	// 비밀번호 저장
	document.getElementById("password_form").addEventListener("submit", function (event) {
		event.preventDefault();
		var current = document.getElementById("current_password");
		var next = document.getElementById("new_password");
		var again = document.getElementById("new_password_again");
		var email = document.getElementById("password_email");
		if (!info.admin.email && !email.value.trim()) { set_status("로그인에 쓸 이메일을 입력해 주세요.", "error"); email.focus(); return; }
		if (next.value.length < 10) { set_status("새 비밀번호는 10자 이상으로 정해 주세요.", "error"); next.focus(); return; }
		if (next.value !== again.value) { set_status("새 비밀번호 두 칸이 서로 다릅니다.", "error"); again.focus(); return; }
		var done = function () {
			current.value = ""; next.value = ""; again.value = "";
			set_status("비밀번호를 저장했습니다.");
			if (is_demo) { info.has_password = true; info.must_change_password = false; render(); }
			else reload();
		};
		if (is_demo) { done(); return; }
		admin_api("/api/admin/me/password", { method: "POST", body: { email: email.value.trim(), current_password: current.value, new_password: next.value } })
			.then(done, function (error) { set_status(error.message, "error"); });
	});

	document.getElementById("security_done_link").addEventListener("click", function (event) {
		if (is_demo || info.admin.role === "scanner") return;
		// 실제 데이터로 넘어가기 전에 명단을 받아 둡니다.
		event.preventDefault();
		var href = event.currentTarget.getAttribute("href");
		admin_load_server_data().then(function () { location.href = href; }, function (error) { set_status(error.message, "error"); });
	});

	if (is_demo) {
		info = demo_info;
		info.admin.display_name = session.admin.display_name;
		set_status("시연 모드입니다. 여기서 바꾼 내용은 실제 계정에 저장되지 않습니다.");
	}
	reload();
})();
