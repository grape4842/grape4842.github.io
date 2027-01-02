// 관리자 계정 (admin_accounts.html, 소유자 전용)
// 로그인 방식 고르기, 식구 명단에서 관리자로 지정, 역할·자동 로그아웃 시간 바꾸기, 해제, 로그인 초기화.
// 시연 모드에서는 서버에 보내지 않고 화면에서만 흉내 냅니다.
(function () {
	var session = admin_session_get();
	if (!session) return;
	var is_demo = session.mode === "demo";
	var accounts = [];
	var current_admin_id = "";
	var google_configured = false;
	var kakao_configured = false;
	var role_options = [["owner", "소유자 (교회장님)"], ["manager", "매니저 (간사님)"], ["scanner", "스캐너 (헌수생·현장 봉사자)"]];
	var method_labels = { password: "비밀번호", passkey: "패스키", google: "Google", kakao: "카카오" };
	var demo_state = {
		methods: ["password", "passkey", "google", "kakao"],
		accounts: [
			{ id: "demo_owner", email: "pastor@example.org", display_name: "교회장", role: "owner", has_password: true, passkey_count: 1, google_linked: false, disabled: false, session_minutes: 60 },
			{ id: "demo_manager", email: "office@example.org", display_name: "김간사", role: "manager", has_password: false, passkey_count: 0, google_linked: true, disabled: false, session_minutes: 120 },
			{ id: "demo_scanner", email: "volunteer@example.org", display_name: "현장 봉사자", role: "scanner", has_password: true, passkey_count: 0, google_linked: false, disabled: false, session_minutes: 30 }
		]
	};

	function el(tag, class_name, text) {
		var node = document.createElement(tag);
		if (class_name) node.className = class_name;
		if (text !== undefined) node.textContent = text;
		return node;
	}

	function show_error(error) { set_status(error.message || "처리하지 못했습니다.", "error"); }

	// 확인 대화상자 (삭제·초기화처럼 되돌리기 어려운 일)
	function ask_confirm(text, ok_label, on_ok) {
		var dialog = document.getElementById("account_confirm_dialog");
		var ok = document.getElementById("account_confirm_ok");
		var cancel = document.getElementById("account_confirm_cancel");
		var opener = document.activeElement;
		document.getElementById("account_confirm_text").textContent = text;
		ok.textContent = ok_label;
		var close = function () {
			dialog.close();
			ok.onclick = null;
			if (opener && opener.focus) opener.focus();
		};
		ok.onclick = function () { close(); on_ok(); };
		cancel.onclick = close;
		dialog.showModal();
		cancel.focus();
	}

	// 로그인 방식 -----------------------------------------------------------
	/* Google·카카오는 「소셜 로그인」 한 칸으로 켜고 끕니다. 서버에는 전처럼 따로 저장하므로,
	   이 칸을 건드리지 않고 저장하면 한쪽만 켜 둔 교회의 설정이 바뀌지 않습니다. */
	var linked_methods = ["google", "kakao"];
	var saved_linked = [];
	function render_methods(methods) {
		saved_linked = linked_methods.filter(function (m) { return methods.indexOf(m) !== -1; });
		document.querySelectorAll('input[name="login_method"]').forEach(function (box) {
			box.checked = box.value === "linked" ? saved_linked.length > 0 : methods.indexOf(box.value) !== -1;
		});
		if (is_demo) return;
		var linked_box = document.getElementById("method_linked");
		var hint = document.getElementById("linked_method_hint");
		if (!google_configured && !kakao_configured) {
			linked_box.disabled = true;
			linked_box.checked = false;
			hint.textContent = "서버에 Google이나 카카오 키를 넣어야 켤 수 있습니다(설정 방법은 서버 안내 문서 참고).";
		} else if (!google_configured || !kakao_configured) {
			hint.textContent = "지금은 " + (google_configured ? "Google" : "카카오") + "만 쓸 수 있습니다. 서버에 " + (google_configured ? "카카오" : "Google") + " 키를 넣으면 함께 나옵니다.";
		} else if (saved_linked.length === 1) {
			hint.textContent = "지금은 " + method_labels[saved_linked[0]] + "만 켜져 있습니다. 껐다가 다시 고르고 저장하면 Google·카카오가 모두 켜집니다.";
		}
	}
	/* 껐다가 다시 고르면 쓸 수 있는 회사를 모두 켭니다. */
	document.getElementById("method_linked").addEventListener("change", function () { saved_linked = []; });
	function chosen_linked() {
		if (saved_linked.length) return saved_linked;
		return linked_methods.filter(function (m) { return is_demo || (m === "google" ? google_configured : kakao_configured); });
	}

	document.getElementById("methods_form").addEventListener("submit", function (event) {
		event.preventDefault();
		var chosen = [];
		document.querySelectorAll('input[name="login_method"]:checked').forEach(function (box) {
			chosen = chosen.concat(box.value === "linked" ? chosen_linked() : [box.value]);
		});
		if (!chosen.length) { set_status("로그인 방식은 한 가지 이상 골라 주세요.", "error"); return; }
		var label = chosen.map(function (m) { return method_labels[m]; }).join(", ");
		if (is_demo) {
			demo_state.methods = chosen;
			set_status("로그인 방식을 " + label + "(으)로 저장했습니다. (시연)");
			return;
		}
		admin_api("/api/admin/login-methods", { method: "PATCH", body: { methods: chosen } }).then(function (data) {
			render_methods(data.methods);
			set_status("로그인 방식을 " + label + "(으)로 저장했습니다.");
		}, function (error) {
			show_error(error);
			load();
		});
	});

	// 계정 목록 -------------------------------------------------------------
	function method_summary(account) {
		var parts = [];
		if (account.has_password) parts.push("비밀번호");
		if (account.passkey_count) parts.push("패스키 " + account.passkey_count + "개");
		if (account.google_linked) parts.push("Google");
		if (account.kakao_linked) parts.push("카카오");
		return parts.length ? parts.join(" · ") : "아직 로그인 방법 없음 (일회용 코드 대기)";
	}

	function render_accounts() {
		var list = document.getElementById("account_list");
		list.innerHTML = "";
		accounts.forEach(function (account) {
			var is_self = account.id === current_admin_id;
			var item = el("li", "admin_list_item account_item" + (account.disabled ? " account_disabled" : ""));
			var title = el("p", "admin_list_title", account.display_name + (is_self ? " (나)" : ""));
			item.appendChild(title);
			if (account.email) item.appendChild(el("p", "admin_hint", account.email));
			item.appendChild(el("p", "admin_hint", admin_role_label(account.role) + " · " + method_summary(account)
				+ " · 자동 로그아웃 " + admin_format_minutes(admin_session_limit_minutes({ admin: account }))
				+ (account.disabled ? " · 해제됨" : "")));
			if (is_self) {
				item.appendChild(el("p", "admin_hint", "내 로그인과 자동 로그아웃 시간은 「내 정보·보안」에서 바꿉니다."));
				list.appendChild(item);
				return;
			}
			var controls = el("div", "account_controls");
			var field = el("div", "field");
			var select_id = "role_" + account.id;
			var label = el("label", "", account.display_name + " 역할");
			label.htmlFor = select_id;
			var select = el("select");
			select.id = select_id;
			role_options.forEach(function (pair) {
				if (pair[0] !== "scanner" && is_scanner_only(account.visitor_id)) return;
				var option = el("option", "", pair[1]);
				option.value = pair[0];
				select.appendChild(option);
			});
			select.value = account.role;
			select.addEventListener("change", function () {
				update_account(account, { role: select.value }, account.display_name + " 님의 역할을 " + admin_role_label(select.value) + "(으)로 바꿨습니다. 열려 있던 로그인은 끊었습니다.");
			});
			field.appendChild(label);
			field.appendChild(select);
			controls.appendChild(field);

			// 자동 로그아웃 시간 (30분 단위, 최대 5시간)
			var minutes_field = el("div", "field");
			var minutes_id = "session_minutes_" + account.id;
			var minutes_label = el("label", "", account.display_name + " 자동 로그아웃 시간");
			minutes_label.htmlFor = minutes_id;
			var minutes_select = el("select");
			minutes_select.id = minutes_id;
			admin_fill_session_select(minutes_select, account.session_minutes);
			minutes_select.addEventListener("change", function () {
				var next_minutes = Number(minutes_select.value);
				var old_minutes = admin_session_limit_minutes({ admin: account });
				update_account(account, { session_minutes: next_minutes },
					account.display_name + " 님의 자동 로그아웃 시간을 " + admin_format_minutes(next_minutes) + "(으)로 바꿨습니다. 감사 로그에 남았습니다.",
					{ action: "admin.session_minutes", detail: admin_format_minutes(old_minutes) + " → " + admin_format_minutes(next_minutes) });
			});
			minutes_field.appendChild(minutes_label);
			minutes_field.appendChild(minutes_select);
			controls.appendChild(minutes_field);

			var row = el("div", "button_row flat_button_row");
			var toggle = el("button", "secondary_button", account.disabled ? "다시 지정" : "관리자 해제");
			toggle.type = "button";
			toggle.setAttribute("aria-label", account.display_name + " " + (account.disabled ? "다시 지정" : "관리자 해제"));
			toggle.addEventListener("click", function () {
				if (account.disabled) {
					update_account(account, { disabled: false }, account.display_name + " 님을 다시 관리자로 지정했습니다.");
					return;
				}
				ask_confirm(account.display_name + " 님을 관리자에서 해제할까요? 바로 로그아웃되고 관리자 권한이 없어집니다. 식구 정보와 출석 기록은 그대로 남습니다.", "해제", function () {
					update_account(account, { disabled: true }, account.display_name + " 님을 관리자에서 해제했습니다.");
				});
			});
			var reset = el("button", "danger_button", "로그인 초기화");
			reset.type = "button";
			reset.setAttribute("aria-label", account.display_name + " 로그인 초기화");
			reset.addEventListener("click", function () {
				ask_confirm(account.display_name + " 님의 비밀번호·패스키·소셜 로그인 연결을 모두 지우고 새 일회용 코드를 만들까요? 휴대폰 분실이나 인수인계 때 씁니다.", "초기화", function () {
					reset_login(account);
				});
			});
			row.appendChild(toggle);
			row.appendChild(reset);
			controls.appendChild(row);
			item.appendChild(controls);
			list.appendChild(item);
		});
	}

	/* audit: 시연 모드에서 감사 로그에 남길 내용 { action, detail } (실제 서버는 서버가 남깁니다) */
	function update_account(account, changes, message, audit) {
		if (is_demo) {
			Object.assign(account, changes);
			if (audit && typeof add_audit === "function") {
				add_audit(audit.action, account.display_name, { detail: audit.detail });
				save_state();
			}
			set_status(message + " (시연)");
			render_accounts();
			return;
		}
		admin_api("/api/admin/accounts/" + account.id, { method: "PATCH", body: changes }).then(function () {
			set_status(message);
			admin_load_server_data().catch(function () {}); /* 식구 명단의 관리자 표시 */
			load();
		}, function (error) {
			show_error(error);
			load();
		});
	}

	function reset_login(account) {
		if (is_demo) {
			account.has_password = false;
			account.passkey_count = 0;
			account.google_linked = false;
			account.kakao_linked = false;
			show_invite(account, { code: "DEMO7K2QXP", expires_at: new Date(Date.now() + 72 * 3600000).toISOString() });
			render_accounts();
			return;
		}
		admin_api("/api/admin/accounts/" + account.id + "/reset-login", { method: "POST", body: {} }).then(function (data) {
			show_invite(account, data.invite);
			load();
		}, show_error);
	}

	// 일회용 코드 보여 주기
	function show_invite(account, invite) {
		var card = document.getElementById("invite_card");
		document.getElementById("invite_for").textContent = account.display_name + (account.email ? " (" + account.email + ")" : "") + " 님께 전해 드릴 코드입니다.";
		var code = invite.code.replace(/(.{5})/, "$1 ");
		document.getElementById("invite_code_text").textContent = code;
		document.getElementById("invite_code_text").setAttribute("aria-label", "코드 " + invite.code.split("").join(" "));
		document.getElementById("invite_expires").textContent = "쓸 수 있는 기한: "
			+ new Date(invite.expires_at).toLocaleString("ko-KR", { dateStyle: "medium", timeStyle: "short" }) + "까지, 한 번만";
		card.hidden = false;
		card.dataset.code = invite.code;
		card.focus();
		set_status(account.display_name + " 님의 일회용 코드를 만들었습니다.");
	}

	document.getElementById("invite_copy_button").addEventListener("click", function () {
		var code = document.getElementById("invite_card").dataset.code || "";
		copy_text(code).then(function () { set_status("코드를 복사했습니다."); },
			function () { set_status("복사하지 못했습니다. 코드를 직접 적어 주세요.", "error"); });
	});

	// 관리자로 지정 ---------------------------------------------------------
	var member_search = document.getElementById("member_search");
	var picked_id = decodeURIComponent((location.hash.match(/^#member=([^&]+)/) || [])[1] || ""); /* 식구 명단의 「관리자로 지정」에서 넘어온 분 */

	function render_members() {
		var query = member_search.value.replace(/\s/g, "").toLowerCase();
		var admin_ids = accounts.filter(function (a) { return !a.disabled; }).map(function (a) { return a.visitor_id; });
		var found = get_state().visitors.filter(function (v) {
			return !v.deleted_at && v.approval_status === "approved" && !is_tester(v) && admin_ids.indexOf(v.id) === -1
				&& (query ? v.name.replace(/\s/g, "").toLowerCase().indexOf(query) !== -1 : v.id === picked_id);
		});
		var options = document.getElementById("member_options");
		options.innerHTML = "";
		found.slice(0, 10).forEach(function (v) {
			var label = el("label", "choice_item");
			var radio = el("input");
			radio.type = "radio";
			radio.name = "member_id";
			radio.value = v.id;
			radio.checked = v.id === picked_id;
			radio.addEventListener("change", function () { picked_id = v.id; });
			var text = el("span", "choice_text", v.name + " ");
			text.appendChild(el("span", "admin_hint", [v.birth_date || "생년월일 없음", visitor_profile_value(v, "f_position") || visitor_profile_value(v, "f_group") || "소속 없음", v.phone ? mask_phone(v.phone) : "전화번호 없음"].join(" · ")));
			label.appendChild(radio);
			label.appendChild(text);
			options.appendChild(label);
		});
		document.getElementById("member_results").hidden = !found.length;
		document.getElementById("member_count").textContent = !query ? "" : !found.length ? "승인된 식구 중에 찾는 분이 없습니다. 이미 관리자인 분은 나오지 않습니다."
			: found.length > 10 ? found.length + "명 중 10명만 보여 줍니다. 이름을 더 적어 주세요." : found.length + "명을 찾았습니다.";
		limit_roles();
	}
	/* 헌수생에게는 스캐너 역할만 줄 수 있습니다. */
	function is_scanner_only(visitor_id) {
		var visitor = visitor_id && get_state().visitors.find(function (v) { return v.id === visitor_id; });
		return Boolean(visitor) && visitor_profile_value(visitor, "f_position") === scanner_only_position;
	}
	function limit_roles() {
		var picked = document.querySelector('input[name="member_id"]:checked');
		var only_scanner = Boolean(picked) && is_scanner_only(picked.value);
		document.querySelectorAll('input[name="account_role"]').forEach(function (radio) {
			radio.disabled = only_scanner && radio.value !== "scanner";
			if (only_scanner) radio.checked = radio.value === "scanner";
		});
		document.getElementById("role_limit").textContent = only_scanner ? "헌수생은 스캐너까지만 지정할 수 있습니다." : "";
	}
	document.getElementById("member_options").addEventListener("change", limit_roles);
	member_search.addEventListener("input", render_members);

	document.getElementById("add_account_form").addEventListener("submit", function (event) {
		event.preventDefault();
		var picked = document.querySelector('input[name="member_id"]:checked');
		var role = document.querySelector('input[name="account_role"]:checked').value;
		if (!picked) { set_status("지정할 분을 이름으로 찾아 골라 주세요.", "error"); member_search.focus(); return; }
		var done = function (account, ways, invite) {
			picked_id = "";
			member_search.value = "";
			history.replaceState(null, "", location.pathname + location.search);
			document.getElementById("invite_card").hidden = true;
			if (invite) { show_invite(account, invite); return; }
			set_status(account.display_name + " 님을 " + admin_role_label(role) + "(으)로 지정했습니다. 관리자 로그인 화면에서 "
				+ ways.map(function (m) { return method_labels[m]; }).join("·") + "(으)로 바로 로그인할 수 있습니다.");
		};
		if (is_demo) {
			var visitor = get_state().visitors.find(function (v) { return v.id === picked.value; });
			var account = accounts.find(function (a) { return a.visitor_id === visitor.id; });
			if (account) Object.assign(account, { disabled: false, role: role });
			else accounts.push(account = { id: "demo_" + Date.now(), visitor_id: visitor.id, email: "", display_name: visitor.name, role: role, has_password: false, passkey_count: 0, google_linked: false, disabled: false });
			done(account, [], { code: "DEMO4M8RTW", expires_at: new Date(Date.now() + 72 * 3600000).toISOString() });
			render_accounts();
			render_members();
			return;
		}
		admin_api("/api/admin/accounts", { method: "POST", body: { visitor_id: picked.value, role: role } }).then(function (data) {
			done(data.account, data.ways, data.invite);
			admin_load_server_data().catch(function () {}); /* 식구 명단의 관리자 표시 */
			load();
		}, show_error);
	});

	// 불러오기 ---------------------------------------------------------------
	function load() {
		if (is_demo) {
			accounts = demo_state.accounts;
			current_admin_id = "demo_owner";
			render_methods(demo_state.methods);
			render_accounts();
			show_picked();
			return;
		}
		Promise.all([admin_api("/api/admin/login-methods"), admin_api("/api/admin/accounts")]).then(function (results) {
			google_configured = results[0].google_configured;
			kakao_configured = results[0].kakao_configured;
			render_methods(results[0].methods);
			accounts = results[1].accounts;
			current_admin_id = results[1].current_admin_id;
			render_accounts();
			show_picked();
		}, show_error);
	}
	/* 명단에서 넘어왔으면 그분을 고른 채로 지정 칸을 보여 줍니다. */
	function show_picked() {
		render_members();
		var picked = document.querySelector('input[name="member_id"]:checked');
		if (!picked || !location.hash) return;
		picked.focus();
		document.getElementById("add_account_title").scrollIntoView({ block: "start" });
	}

	if (is_demo) set_status("시연 모드입니다. 여기서 바꾼 내용은 실제 계정에 저장되지 않습니다.");
	load();
})();
