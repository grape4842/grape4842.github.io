// 패스키(생체인증) 등록·삭제: 식구님과 관리자가 같이 씁니다. bio.html(관리자는 ?app=admin).
// 서버 주소만 다릅니다: 식구님 /api/pass/me/passkeys, 관리자 /api/admin/me/passkeys. 로그인은 find.html(js/member_connect.js)과 admin_login.html 입니다.
(function () {
	var is_admin = is_admin_account_page();
	if (is_admin && !admin_session_get()) return;
	var is_demo = admin_session_is_demo();
	var api = is_admin ? admin_api : member_api;
	var base = is_admin ? "/api/admin/me/passkeys" : "/api/pass/me/passkeys";
	var passkeys = [];
	var form = document.getElementById("passkey_form");
	var label_input = document.getElementById("passkey_label");
	var add_button = document.getElementById("passkey_add_button");

	function el(tag, class_name, text) {
		var node = document.createElement(tag);
		if (class_name) node.className = class_name;
		if (text !== undefined) node.textContent = text;
		return node;
	}
	function format_date(iso) {
		var date = new Date(iso || "");
		return isNaN(date.getTime()) ? t("pk_never") : date.toLocaleString(tts_language[current_language()] || "ko-KR", { dateStyle: "medium", timeStyle: "short" });
	}
	function render() {
		var list = document.getElementById("passkey_list");
		list.textContent = "";
		if (!passkeys.length) list.appendChild(el("li", "admin_list_item passkey_item", t("pk_empty")));
		passkeys.forEach(function (passkey) {
			var name = passkey.label || t("pk_default");
			var item = el("li", "admin_list_item passkey_item");
			item.appendChild(el("p", "admin_list_title", name));
			item.appendChild(el("p", "admin_hint", t("pk_added_at", { time: format_date(passkey.created_at) }) + " · " + t("pk_used_at", { time: format_date(passkey.last_used_at) })));
			var remove = el("button", "row_button row_button_danger", t("pk_remove"));
			remove.type = "button";
			remove.setAttribute("aria-label", t("pk_remove_aria", { name: name }));
			remove.addEventListener("click", function () { remove_passkey(passkey, name); });
			item.appendChild(el("div", "inline_button_row row_actions")).appendChild(remove);
			list.appendChild(item);
		});
	}
	function fail(error) { set_status(passkey_error(error).message, "error"); }
	function load() {
		if (is_demo) { render(); return Promise.resolve(); }
		return api(is_admin ? "/api/admin/me/security" : base).then(function (data) {
			passkeys = data.passkeys;
			form.hidden = is_admin && data.methods.indexOf("passkey") === -1;
			if (form.hidden && !passkeys.length) set_status(t("pk_church_off"));
			render();
		});
	}
	function register(label) {
		if (is_demo) {
			passkeys.push({ id: "demo_" + Date.now(), label: label, created_at: new Date().toISOString(), last_used_at: null });
			return Promise.resolve();
		}
		return api(base + "/options", { method: "POST", body: {} }).then(function (data) {
			return navigator.credentials.create({ publicKey: passkey_creation_options(data.options) });
		}).then(function (credential) {
			return api(base, { method: "POST", body: { response: passkey_to_json(credential), label: label } });
		});
	}
	function remove_passkey(passkey, name) {
		if (!window.confirm(t("pk_confirm", { name: name }))) return;
		var removing = is_demo ? Promise.resolve(passkeys = passkeys.filter(function (item) { return item !== passkey; }))
			: api(base + "/" + encodeURIComponent(passkey.id), { method: "DELETE" });
		removing.then(load).then(function () {
			set_status(t("pk_removed"));
			document.getElementById("passkey_title").focus();
		}).catch(fail);
	}

	document.addEventListener("DOMContentLoaded", function () {
		/* 로그인하지 않은 식구님 화면은 예시라서 등록할 계정이 없습니다. */
		if (!is_admin && !is_demo && !member_link()) {
			form.hidden = true;
			set_status(t("pk_need_login"));
			render();
			return;
		}
		if (!is_demo && !passkey_supported()) {
			add_button.disabled = true;
			label_input.disabled = true;
			add_button.textContent = t("pk_unsupported_button"); /* 버튼 글자가 두 줄로 꺾이지 않게 짧게 씁니다 */
		}
		form.addEventListener("submit", function (event) {
			event.preventDefault();
			if (add_button.disabled) return;
			var label = label_input.value.trim() || t("pk_default");
			add_button.disabled = true;
			register(label).then(load).then(function () {
				label_input.value = "";
				set_status(t("pk_added", { name: label }) + (is_demo ? " " + t("pk_demo") : ""));
			}).catch(fail).then(function () { add_button.disabled = false; });
		});
		load().catch(fail);
	});
})();
