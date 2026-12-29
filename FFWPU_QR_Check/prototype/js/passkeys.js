// 관리자 패스키 등록·삭제 (bio.html?app=admin). 식구님 생체인증은 js/visitor.js 입니다.
// 둘은 같은 화면을 쓰지만 하는 일이 다릅니다: 식구님은 이 휴대폰의 패스를 다시 열 때, 관리자는 서버에 로그인할 때 씁니다.
(function () {
	if (!is_admin_account_page() || !admin_session_get()) return;
	var is_demo = admin_session_is_demo();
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
		return isNaN(date.getTime()) ? "없음" : date.toLocaleString("ko-KR", { dateStyle: "medium", timeStyle: "short" });
	}
	function render() {
		var list = document.getElementById("passkey_list");
		list.textContent = "";
		if (!passkeys.length) list.appendChild(el("li", "admin_list_item passkey_item", "등록된 패스키가 없습니다."));
		passkeys.forEach(function (passkey) {
			var item = el("li", "admin_list_item passkey_item");
			item.appendChild(el("p", "admin_list_title", passkey.label || "패스키"));
			item.appendChild(el("p", "admin_hint", "등록 " + format_date(passkey.created_at) + " · 마지막 사용 " + format_date(passkey.last_used_at)));
			var remove = el("button", "row_button row_button_danger", "삭제");
			remove.type = "button";
			remove.setAttribute("aria-label", (passkey.label || "패스키") + " 삭제");
			remove.addEventListener("click", function () { remove_passkey(passkey); });
			item.appendChild(el("div", "inline_button_row row_actions")).appendChild(remove);
			list.appendChild(item);
		});
	}
	function fail(error) { set_status(error && error.status !== undefined ? error.message : passkey_error_message(error), "error"); }
	function load() {
		if (is_demo) { render(); return Promise.resolve(); }
		return admin_api("/api/admin/me/security").then(function (data) {
			passkeys = data.passkeys;
			form.hidden = data.methods.indexOf("passkey") === -1;
			if (form.hidden && !passkeys.length) set_status("교회에서 패스키 로그인을 쓰지 않습니다. 소유자가 「관리자 계정」에서 켤 수 있습니다.");
			render();
		});
	}
	form.addEventListener("submit", function (event) {
		event.preventDefault();
		var label = label_input.value.trim() || "패스키";
		if (is_demo) {
			passkeys.push({ id: "demo_" + Date.now(), label: label, created_at: new Date().toISOString(), last_used_at: null });
			render();
			set_status("「" + label + "」 패스키를 등록했습니다. (시연: 실제로 저장하지 않습니다)");
			return;
		}
		admin_api("/api/admin/me/passkeys/options", { method: "POST", body: {} }).then(function (data) {
			return navigator.credentials.create({ publicKey: passkey_creation_options(data.options) });
		}).then(function (credential) {
			return admin_api("/api/admin/me/passkeys", { method: "POST", body: { response: passkey_to_json(credential), label: label } });
		}).then(load).then(function () {
			label_input.value = "";
			set_status("「" + label + "」 패스키를 등록했습니다. 다음부터 「패스키로 로그인」을 누르세요.");
		}).catch(fail);
	});
	function remove_passkey(passkey) {
		if (!window.confirm("「" + (passkey.label || "패스키") + "」를 삭제할까요? 그 기기로는 패스키 로그인을 할 수 없게 됩니다.")) return;
		var removing = is_demo ? Promise.resolve(passkeys = passkeys.filter(function (item) { return item !== passkey; }))
			: admin_api("/api/admin/me/passkeys/" + encodeURIComponent(passkey.id), { method: "DELETE" });
		removing.then(load).then(function () {
			set_status("패스키를 삭제했습니다.");
			document.getElementById("passkey_title").focus();
		}).catch(fail);
	}
	if (!passkey_supported()) {
		add_button.disabled = true;
		label_input.disabled = true;
		add_button.textContent = "패스키 미지원 브라우저"; /* 버튼 글자가 두 줄로 꺾이지 않게 짧게 씁니다 */
	}
	load().catch(fail);
})();
