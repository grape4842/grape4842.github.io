// 중요한 동작 앞의 본인 확인 창. 서버가 REAUTH_REQUIRED 로 거절하면 admin_api·member_api 가 부르고, 확인되면 하던 요청을 이어서 보냅니다.
// 관리자는 등록해 둔 로그인 방법으로, 식구님은 패스키나 연결한 Google·카카오(소셜 로그인이 없으면 등록한 생년월일이나 번호)로 확인합니다.
// 어떤 동작에 필요한지는 서버가 정합니다: server/src/routes/admin_auth.ts assert_recent_admin, pass.ts assert_recent_member
var reauth_i18n = {
	"ko": {"ra_title": "본인 확인", "ra_body": "중요한 작업이라 본인인지 한 번 더 확인합니다. 확인하면 5분 동안 다시 묻지 않습니다.", "ra_password": "비밀번호", "ra_passkey": "패스키로 확인", "ra_birth": "등록한 생년월일", "ra_phone": "등록한 휴대폰 번호 끝 4자리", "ra_ok": "확인", "ra_cancel": "취소", "ra_cancelled": "본인 확인을 취소했습니다.", "ra_or": "또는", "ra_done": "본인 확인을 마쳤습니다. 하던 일을 한 번 더 눌러 주세요.", "ra_failed": "본인 확인을 마치지 못했습니다. 다시 시도해 주세요.", "ra_sending": "확인하는 중입니다.", "ra_kakao": "카카오 로그인", "ra_google_blocked": "Google 버튼을 불러오지 못했습니다. 광고 차단을 끄고 다시 시도해 주세요."},
	"en": {"ra_title": "Confirm it’s you", "ra_body": "This is an important action, so please confirm it’s you. You won’t be asked again for 5 minutes.", "ra_password": "Password", "ra_passkey": "Confirm with passkey", "ra_birth": "Registered date of birth", "ra_phone": "Last 4 digits of your registered phone number", "ra_ok": "Confirm", "ra_cancel": "Cancel", "ra_cancelled": "Confirmation was canceled.", "ra_or": "or", "ra_done": "You’re confirmed. Please tap what you were doing once more.", "ra_failed": "Couldn’t confirm it’s you. Please try again.", "ra_sending": "Checking.", "ra_kakao": "Login with Kakao", "ra_google_blocked": "Couldn’t load the Google button. Turn off ad blocking and try again."},
	"ja": {"ra_title": "本人確認", "ra_body": "大切な操作のため、ご本人かもう一度確認します。確認後5分間は再度お尋ねしません。", "ra_password": "パスワード", "ra_passkey": "パスキーで確認", "ra_birth": "登録した生年月日", "ra_phone": "登録した電話番号の下4桁", "ra_ok": "確認", "ra_cancel": "キャンセル", "ra_cancelled": "本人確認をキャンセルしました。", "ra_or": "または", "ra_done": "本人確認が終わりました。先ほどの操作をもう一度行ってください。", "ra_failed": "本人確認を完了できませんでした。もう一度お試しください。", "ra_sending": "確認しています。", "ra_kakao": "カカオログイン", "ra_google_blocked": "Googleボタンを読み込めませんでした。広告ブロックをオフにしてもう一度お試しください。"},
	"zh-TW": {"ra_title": "確認本人", "ra_body": "這是重要操作，請再次確認是您本人。確認後 5 分鐘內不會再詢問。", "ra_password": "密碼", "ra_passkey": "使用通行密鑰確認", "ra_birth": "登記的出生日期", "ra_phone": "登記的手機號碼末 4 碼", "ra_ok": "確認", "ra_cancel": "取消", "ra_cancelled": "已取消本人確認。", "ra_or": "或", "ra_done": "已完成本人確認。請再按一次剛才的操作。", "ra_failed": "無法完成本人確認，請再試一次。", "ra_sending": "確認中。", "ra_kakao": "Kakao 登入", "ra_google_blocked": "無法載入 Google 按鈕。請關閉廣告封鎖後再試一次。"},
	"zh-CN": {"ra_title": "确认本人", "ra_body": "这是重要操作，请再次确认是您本人。确认后 5 分钟内不会再询问。", "ra_password": "密码", "ra_passkey": "使用通行密钥确认", "ra_birth": "登记的出生日期", "ra_phone": "登记的手机号码后 4 位", "ra_ok": "确认", "ra_cancel": "取消", "ra_cancelled": "已取消本人确认。", "ra_or": "或", "ra_done": "已完成本人确认。请再点一次刚才的操作。", "ra_failed": "无法完成本人确认，请重试。", "ra_sending": "正在确认。", "ra_kakao": "Kakao 登录", "ra_google_blocked": "无法加载 Google 按钮。请关闭广告拦截后重试。"},
	"fil": {"ra_title": "Kumpirmahing ikaw ito", "ra_body": "Mahalaga ang gagawin mo, kaya kumpirmahing ikaw ito. Hindi ka na tatanungin sa loob ng 5 minuto.", "ra_password": "Password", "ra_passkey": "Kumpirmahin gamit ang passkey", "ra_birth": "Inirehistrong petsa ng kapanganakan", "ra_phone": "Huling 4 na numero ng inirehistrong telepono", "ra_ok": "Kumpirmahin", "ra_cancel": "Kanselahin", "ra_cancelled": "Kinansela ang pagkumpirma.", "ra_or": "o", "ra_done": "Nakumpirma na. Pindutin muli ang ginagawa mo.", "ra_failed": "Hindi natapos ang pagkumpirma. Subukan muli.", "ra_sending": "Kinukumpirma.", "ra_kakao": "Mag-login gamit ang Kakao", "ra_google_blocked": "Hindi ma-load ang Google button. I-off ang ad blocker at subukan muli."}
};
var reauth_message_key = "ffwpu_qr_check_reauth_message";
var reauth_pending = null;

function reauth_api(kind, body) {
	var options = body ? { method: "POST", body: body } : {};
	return kind === "admin" ? admin_api("/api/auth/reauth", options) : member_api("/api/pass/me/reauth", options);
}

/* 여러 요청이 한꺼번에 거절돼도 창은 하나만 띄웁니다. */
function reauth_run(kind) {
	if (!reauth_pending) {
		reauth_pending = reauth_api(kind).then(function (info) { return reauth_dialog(kind, info); });
		var clear = function () { reauth_pending = null; };
		reauth_pending.then(clear, clear);
	}
	return reauth_pending;
}

function reauth_dialog(kind, info) {
	return new Promise(function (resolve, reject) {
		var opener = document.activeElement;
		var page_google = google_login_config;
		var is_done = false;
		function make(tag, class_name, key) {
			var node = document.createElement(tag);
			if (class_name) node.className = class_name;
			if (key) node.textContent = t(key);
			return node;
		}
		var dialog = make("dialog", "reauth_dialog");
		dialog.setAttribute("aria-labelledby", "reauth_title");
		dialog.setAttribute("aria-describedby", "reauth_text");
		var title = make("h2", "", "ra_title");
		title.id = "reauth_title";
		title.tabIndex = -1;
		var text = make("p", "", "ra_body");
		text.id = "reauth_text";
		var status = make("p", "status_line");
		status.setAttribute("role", "status");
		dialog.append(title, text, status);

		function send(body) {
			write_status(status, t("ra_sending"));
			return reauth_api(kind, body).then(function () { is_done = true; dialog.close(); }, fail);
		}
		function fail(error) { write_status(status, error.message, "error"); }

		var first_field = null;
		/* 글자로 확인하는 방법: 비밀번호, 생년월일, 번호 끝 4자리 */
		var fields = {
			password: { key: "ra_password", name: "password", type: "password", autocomplete: "current-password" },
			birth: { key: "ra_birth", name: "birth_date", type: "text", autocomplete: "bday" },
			phone: { key: "ra_phone", name: "digits", type: "text", autocomplete: "off" }
		};
		info.ways.forEach(function (way, index) {
			if (index) dialog.appendChild(make("p", "reauth_or", "ra_or"));
			if (fields[way]) {
				var form = make("form");
				form.noValidate = true;
				var field = make("div", "field");
				var label = make("label", "", fields[way].key);
				var input = make("input");
				input.id = "reauth_" + way;
				label.htmlFor = input.id;
				input.type = fields[way].type;
				input.autocomplete = fields[way].autocomplete;
				input.required = true;
				if (way === "phone") { input.inputMode = "numeric"; input.maxLength = 4; }
				field.append(label, input);
				if (way === "birth") setup_birth_input(input);
				var submit = make("button", "primary_button", "ra_ok");
				submit.type = "submit";
				form.append(field, submit);
				form.addEventListener("submit", function (event) {
					event.preventDefault();
					if (!input.value) { input.focus(); return; }
					if (way === "birth" && is_birth_invalid(input)) { fail({ message: t("find_birth_invalid") }); input.focus(); return; }
					var body = { way: way };
					body[fields[way].name] = way === "birth" ? birth_value(input) : input.value;
					submit.disabled = true;
					send(body).then(function () {
						submit.disabled = false;
						if (is_done) return;
						if (way === "password") input.value = "";
						input.focus();
					});
				});
				dialog.appendChild(form);
				first_field = first_field || input;
			} else if (way === "passkey") {
				var passkey = make("button", "secondary_button reauth_wide", "ra_passkey");
				passkey.type = "button";
				passkey.addEventListener("click", function () {
					passkey_get(kind === "admin" ? admin_api : member_api, kind === "admin" ? "/api/auth/reauth/passkey" : "/api/pass/me/reauth/passkey").then(function (response) {
						return send({ way: "passkey", response: response });
					}, function (error) { fail(passkey_error(error)); });
				});
				dialog.appendChild(passkey);
			} else if (way === "google") {
				var slot = make("div", "google_button_slot");
				dialog.appendChild(slot);
				dialog.google_slot = slot;
			} else if (way === "kakao") {
				var kakao = make("button", "kakao_button");
				kakao.type = "button";
				kakao.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 3C6.48 3 2 6.46 2 10.74c0 2.76 1.87 5.18 4.69 6.55l-.97 3.55c-.09.32.27.57.55.38l4.26-2.81c.48.05.97.08 1.47.08 5.52 0 10-3.47 10-7.75S17.52 3 12 3Z"/></svg>';
				kakao.appendChild(make("span", "", "ra_kakao"));
				kakao.addEventListener("click", function () {
					var is_admin = kind === "admin";
					if (!kakao_start(info.kakao_client_id, is_admin ? "admin_login.html" : "find.html", is_admin ? "admin_reauth" : "reauth")) fail({ message: t("ra_failed") });
				});
				dialog.appendChild(kakao);
			}
		});
		var cancel = make("button", "secondary_button reauth_wide reauth_cancel", "ra_cancel");
		cancel.type = "button";
		cancel.addEventListener("click", function () { dialog.close(); });
		dialog.appendChild(cancel);
		dialog.addEventListener("close", function () {
			dialog.remove();
			if (page_google && google_login_config !== page_google) {
				google_login_config = page_google;
				window.google.accounts.id.initialize(page_google);
			}
			if (opener && document.contains(opener)) opener.focus();
			if (is_done) resolve(); else reject(admin_api_error(0, "REAUTH_CANCELLED", t("ra_cancelled")));
		});
		document.body.appendChild(dialog);
		dialog.showModal();
		if (dialog.google_slot) render_google_button(dialog.google_slot, info.google_client_id, function (credential) { send({ way: "google", credential: credential }); }, t("ra_google_blocked"));
		(first_field || title).focus();
	});
}

/* 카카오 화면에 다녀온 뒤: 확인을 마치고 하던 화면으로 돌아가 결과를 알립니다. */
function reauth_finish_kakao(kind, trip) {
	function go_back(key, error) {
		try { sessionStorage.setItem(reauth_message_key, JSON.stringify({ key: key, text: error ? error.message : "" })); } catch (storage_error) {}
		location.replace(/^[a-z0-9_]+\.html(\?[^#]*)?$/.test(trip.from) ? trip.from : (kind === "admin" ? "admin.html" : "account.html"));
	}
	if (!trip.proof) { go_back("ra_failed"); return; }
	reauth_api(kind, Object.assign({ way: "kakao" }, trip.proof)).then(function () { go_back("ra_done"); }, function (error) { go_back("ra_failed", error); });
}

document.addEventListener("DOMContentLoaded", function () {
	Object.keys(reauth_i18n).forEach(function (language) {
		if (i18n[language]) Object.assign(i18n[language], reauth_i18n[language]);
	});
	/* 카카오로 되돌아온 화면이면 결과를 알립니다(확인하러 떠나는 중인 화면은 건드리지 않음). */
	if (/[?&]state=/.test(location.search)) return;
	var message = null;
	try {
		message = JSON.parse(sessionStorage.getItem(reauth_message_key) || "null");
		sessionStorage.removeItem(reauth_message_key);
	} catch (error) {}
	if (!message) return;
	var line = document.createElement("p");
	line.className = "status_line";
	line.setAttribute("role", "status");
	line.tabIndex = -1;
	document.getElementById("main").prepend(line);
	write_status(line, message.text || t(message.key), message.key === "ra_failed" ? "error" : "");
	line.focus();
});
