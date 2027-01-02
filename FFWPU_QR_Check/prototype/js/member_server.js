// 식구님 화면의 서버 연결: 이 기기에 연결된 내 패스 하나를 서버(/api/pass/*)와 주고받습니다.
// common.js 다음, store.js 앞에 불러옵니다. 서버 규칙은 server/src/routes/pass.ts 입니다.
// - 기기 비밀값(device_secret)은 등록·찾기·옮기기에 성공했을 때 서버가 한 번만 줍니다. 이 기기에만 저장합니다.
// - 마지막으로 받은 내 정보를 함께 저장해, 인터넷이 끊겨도 QR을 보여 줄 수 있습니다.
// - 시연 중(이 탭이 시연 세션)이면 서버를 쓰지 않고 예시 데이터를 씁니다.
var member_link_key = "ffwpu_qr_check_member_v1";
var member_device_key = "ffwpu_qr_check_device_v1";

function member_link() {
	try {
		var link = JSON.parse(localStorage.getItem(member_link_key) || "null");
		return link && link.device_secret && link.data && link.data.visitor ? link : null;
	} catch (error) {
		return null;
	}
}

function member_link_save(link) {
	try {
		localStorage.setItem(member_link_key, JSON.stringify(link));
		localStorage.setItem("my_pass_id", link.data.visitor.id);
		return true;
	} catch (error) {
		return false;
	}
}

function member_link_clear() {
	try {
		localStorage.removeItem(member_link_key);
		localStorage.removeItem("my_pass_id");
	} catch (error) {}
}

/* 등록·찾기·옮기기를 서버로 보낼지: 서버 주소가 있고 시연 중이 아닐 때 */
function member_uses_server() {
	return Boolean(app_config.api_base_url) && !admin_session_is_demo();
}

/* 지금 화면이 내 실제 정보를 보여 주는 식구님 화면인지 */
function uses_member_data() {
	return member_uses_server() && !admin_page_rule() && document.body.getAttribute("data-app") !== "scanner" && Boolean(member_link());
}

function member_api(path, options) {
	var opts = options || {};
	var link = member_link();
	var headers = { "Accept": "application/json" };
	if (opts.body !== undefined) headers["Content-Type"] = "application/json";
	if (link) headers["Authorization"] = "Bearer " + link.device_secret;
	return fetch(app_config.api_base_url + path, {
		method: opts.method || "GET",
		headers: headers,
		cache: "no-store",
		body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined
	}).then(function (response) {
		return response.json().catch(function () { return {}; }).then(function (data) {
			if (response.ok) return data;
			if (data.error === "REAUTH_REQUIRED") return reauth_run("member").then(function () { return member_api(path, options); });
			throw admin_api_error(response.status, data.error || "HTTP_" + response.status, data.message || t("mb_server_error"));
		});
	}, function () {
		throw admin_api_error(0, "NETWORK", t("mb_network_error"));
	});
}

/* 같은 휴대폰을 알아보는 임의 번호. 광고 ID·기기 고유번호는 쓰지 않습니다. */
function member_device() {
	var id = "";
	try {
		id = localStorage.getItem(member_device_key) || "";
		if (!id) {
			id = Array.from(crypto.getRandomValues(new Uint8Array(16)), function (byte) { return byte.toString(16).padStart(2, "0"); }).join("");
			localStorage.setItem(member_device_key, id);
		}
	} catch (error) {}
	return { device_id: id, platform: "web" };
}

/* 등록·찾기·옮기기 성공 응답을 이 기기에 연결합니다. */
function member_link_start(result) {
	var saved = member_link_save({ device_secret: result.device_secret, data: { visitor: result.visitor, logs: [], family: [], request: null } });
	if (!saved) throw admin_api_error(0, "STORAGE", t("mb_storage_error"));
}

/* 방금(15분 안) 새로 생긴 출석인지. 로그인한 뒤 처음 받는 기록(current가 아직 없음)은 예전 출석이므로 뺍니다. */
function new_check_in(old_data, logs) {
	if (!("current" in old_data) || !logs.length) return false;
	var known = (old_data.logs || []).map(function (log) { return log.id; });
	return logs.some(function (log) {
		return known.indexOf(log.id) < 0 && Math.abs(Date.now() - new Date(log.checked_in_at).getTime()) < 15 * 60 * 1000;
	});
}

/* 서버에서 내 정보·출석 기록·수정 요청을 새로 받습니다. 바뀐 내용은 store.js 상태에 반영됩니다. */
function member_refresh() {
	return Promise.all([
		member_api("/api/pass/me"),
		member_api("/api/pass/me/change-request")
	]).then(function (results) {
		var link = member_link();
		if (!link) return;
		var fresh_log = new_check_in(link.data, results[0].logs || []);
		link.data = { visitor: results[0].visitor, logs: results[0].logs || [], family: results[0].family || [], request: results[1].request || null, current: results[1].current || null, avatar_images: results[0].avatar_images || {}, theme_hex: link.data.theme_hex };
		if (results[0].server_now) link.clock_offset = Date.parse(results[0].server_now) - Date.now();
		member_link_save(link);
		church_theme_received(results[0].church);
		account_theme_received("member", results[0].theme_hex);
		if (typeof reload_member_state === "function") reload_member_state();
		document.dispatchEvent(new CustomEvent("member_updated"));
		if (fresh_log) document.dispatchEvent(new CustomEvent("member_checked_in", { detail: {
			name: (results[0].visitor.profile_data || {}).f_name || "", count: results[0].visitor.attendance_count || 0,
			person: avatar_person(results[0].visitor, results[0].avatar_images)
		} }));
	});
}

/* 30초마다 바뀌는 내 QR의 글자. 서버 규칙은 server/src/live_pass.ts 이고 형식을 함께 맞춥니다.
   시각은 서버 시계에 맞춰, 휴대폰 시계가 틀려도 통과합니다. 인터넷이 없어도 만들 수 있습니다. */
var live_pass_step_ms = 30000;
function live_pass_step() {
	var link = member_link();
	return Math.floor((Date.now() + (link && link.clock_offset || 0)) / live_pass_step_ms).toString(36);
}
function live_pass_text() {
	var visitor = member_link().data.visitor;
	if (!visitor.pass_key) return Promise.resolve(visitor.qr_token || ""); /* 바뀌기 전에 저장한 정보로 인터넷 없이 열었을 때 */
	var encoder = new TextEncoder();
	var step = live_pass_step();
	return crypto.subtle.importKey("raw", encoder.encode(visitor.pass_key), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]).then(function (key) {
		return crypto.subtle.sign("HMAC", key, encoder.encode(visitor.id + ":" + step));
	}).then(function (signed) {
		return "QR1:" + visitor.id + ":" + step + ":" + Array.from(new Uint8Array(signed).slice(0, 5), function (byte) { return byte.toString(16).padStart(2, "0"); }).join("");
	});
}

/* 저장해 둔 서버 응답을 화면이 쓰는 모양으로 바꿉니다. 명단에는 나 한 사람만 있습니다. */
function member_state() {
	var data = member_link().data;
	var visitor = data.visitor;
	var profile = visitor.profile_data || {};
	return {
		version: 2,
		source: "member",
		organization: { name: app_config.organization_name, duplicate_scan_minutes: app_config.duplicate_scan_minutes },
		visitors: [{
			id: visitor.id,
			name: profile.f_name || "",
			birth_date: data.current && data.current.birth_date || "",
			phone: data.current && data.current.contact_phone || "", /* 서버가 가려서 준 번호(010-****-5678) */
			approval_status: visitor.approval_status,
			qr_token: visitor.qr_token,
			attendance_count: visitor.attendance_count || 0,
			avatar_icon: visitor.avatar_icon || "",
			avatar_color: visitor.avatar_color || "",
			avatar_icon_color: visitor.avatar_icon_color || "",
			avatar_image: (data.avatar_images || {})[visitor.avatar_icon] || "",
			deleted_at: null,
			profile_data: profile
		}],
		events: [],
		logs: data.logs || [],
		family: data.family || [],
		avatar_images: data.avatar_images || {},
		change_requests: data.request ? [Object.assign({ visitor_id: visitor.id }, data.request)] : [],
		audit_logs: []
	};
}

/* 문구 6개 언어: 고칠 때는 함께 고칩니다. */
var member_i18n = {
	"ko": {
		"mb_sample_title": "예시 화면입니다", "mb_sample_body": "예시 QR을 찍으면 내 이름이 아니라 「테스터」로 기록됩니다. 처음 오셨으면 등록하고, 전에 등록하셨으면 로그인해 주세요.",
		"mb_register": "처음 등록하기", "mb_find": "로그인",
		"rg_name_ph": "예: 김민준", "mb_digits_ph": "예: 5678", "mb_admin_title": "아직 내 패스를 열지 않았습니다", "mb_admin_open": "내 패스 열기",
		"mb_admin_body": "관리자 계정은 식구로도 등록되어 있습니다. 「내 패스 열기」를 누르면 이 기기에서 내 QR을 씁니다. 여럿이 쓰는 기기에서는 누르지 마세요.",
		"mb_admin_same_name": "이름이 같은 식구가 이미 있어 자동으로 연결하지 않았습니다. 본인이라면 「로그인」으로 패스를 열어 주세요. 관리자 계정에 자동으로 연결됩니다.",
		"mb_admin_deleted": "관리자 계정에 연결된 식구 정보가 삭제되어 있습니다. 휴지통에서 복구해 주세요.",
		"mb_demo_title": "시연 중입니다", "mb_demo_body": "예시 정보로 보여 드립니다. 실제 출석은 기록되지 않습니다.", "mb_demo_end": "시연 끝내기",
		"mb_pending_title": "승인을 기다리고 있습니다", "mb_pending_body": "담당자가 승인하면 이 QR로 출석할 수 있습니다. 입구에서 QR을 보여 주시면 바로 승인받을 수도 있습니다.",
		"mb_network_error": "서버에 연결하지 못했습니다. 인터넷 연결을 확인해 주세요.", "mb_server_error": "서버가 요청을 처리하지 못했습니다. 잠시 뒤 다시 시도해 주세요.",
		"mb_storage_error": "이 브라우저에 저장할 수 없어 연결하지 못했습니다. 비공개 창이 아닌 일반 창에서 열어 주세요.",
		"mb_offline_title": "저장해 둔 정보입니다", "mb_unlinked": "이 기기의 연결이 끝났습니다. 다시 로그인해 주세요.",
		"mb_sending": "보내는 중입니다.", "mb_family_none": "연결된 가족이 없습니다.",
		"mb_family_link": "가족 연결하기",
		"mb_family_link_desc": "코드를 만들어 가족에게 알려 주세요. 가족이 자기 휴대폰의 이 화면에 10분 안에 입력하면 연결됩니다. 휴대폰이 없는 가족은 담당자에게 말씀해 주세요.",
		"mb_family_code_issue": "가족 코드 만들기",
		"mb_family_code_label": "가족에게 받은 코드",
		"mb_family_join": "가족으로 연결",
		"mb_family_leave": "가족에서 나가기",
		"mb_family_leave_ask": "가족 연결을 끊을까요? 다시 연결하려면 새 코드가 필요합니다.",
		"mb_family_joined": "{name}님과 가족으로 연결했습니다.",
		"mb_family_left": "가족 연결을 끊었습니다.",
		"mb_cancel": "취소",
		"mb_login_again": "다른 패스로 로그인",
		"mb_done_title": "등록했습니다",
		"mb_done_body": "내 QR이 만들어졌습니다. 담당자가 승인하면 출석에 쓸 수 있습니다.",
		"mb_done_open": "내 QR 보기",
		"mb_google": "Google",
		"mb_kakao": "카카오",
		"mb_kakao_login": "카카오 로그인",
		"mb_find_lead": "새 휴대폰에 내 QR을 연결합니다. 한 번 로그인하면 이 휴대폰에서는 계속 유지됩니다.",
		"mb_request_send": "담당자에게 확인 요청",
		"mb_wait_title": "담당자 확인을 기다리는 중입니다",
		"mb_wait_body": "담당자에게 아래 확인 번호를 보여 주세요. 승인되면 이 화면이 저절로 내 QR로 바뀝니다. 요청은 하루 동안 유효합니다.",
		"mb_wait_cancel": "다른 방법으로 로그인",
		"mb_way_social": "소셜 로그인",
		"mb_way_social_body": "전에 쓰던 휴대폰에서 계정을 연결해 두었다면 바로 로그인할 수 있습니다.",
		"mb_way_code": "옮기기 코드로 로그인",
		"mb_way_code_body": "전에 쓰던 휴대폰의 「패스 옮기기」에서 코드를 만들어 입력합니다.",
		"mb_find_account": "계정 찾기", "mb_find_account_q": "계정도 전에 쓰던 휴대폰도 없으신가요?",
		"mb_find_account_hint": "등록할 때 적은 이름으로 찾을 수 있습니다.",
		"mb_find_account_body": "등록할 때 적은 정보를 입력해 주세요. 요청을 보내면 담당자가 본인인지 확인하고 이 휴대폰에 연결해 드립니다.",
		"mb_wait_open": "확인 번호 보기",
		"mb_request_rejected": "담당자가 요청을 승인하지 않았습니다. 이름과 정보를 확인하고 담당자에게 말씀해 주세요.",
		"mb_request_expired": "요청 시간이 지났습니다. 다시 요청해 주세요.",
		"mb_social_title": "소셜 로그인 연결",
		"mb_social_body": "미리 연결해 두면 휴대폰을 바꿔도 바로 내 QR을 찾을 수 있습니다. 교회 서버에는 계정 고유번호만 저장하고 이메일은 저장하지 않습니다.",
		"mb_linked": "연결됨",
		"mb_not_linked": "연결 안 됨",
		"mb_unlink_confirm": "{name} 연결을 끊을까요? 그 계정으로는 로그인할 수 없게 됩니다.", "mb_social_off": "지금은 연결할 수 있는 소셜 로그인이 없습니다.",
		"mb_unlink": "연결 끊기",
		"mb_unlink_google": "Google 연결 끊기",
		"mb_unlink_kakao": "카카오 연결 끊기",
		"mb_social_linked": "{name} 계정을 연결했습니다.",
		"mb_social_unlinked": "{name} 연결을 끊었습니다.",
		"mb_social_not_linked": "이 {name} 계정에 연결된 패스가 없습니다. 옮기기 코드나 담당자 확인으로 찾아 주세요.",
		"mb_social_failed": "로그인을 마치지 못했습니다. 다시 시도해 주세요.",
		"mb_google_blocked": "Google 버튼을 불러오지 못했습니다. 브라우저의 광고 차단을 끄거나 다른 방법으로 찾아 주세요."
	},
	"en": {
		"mb_sample_title": "This is a sample", "mb_sample_body": "Scanning the sample QR records a tester (테스터), not you. Register if you are new, or log in if you have registered before.",
		"mb_register": "Register", "mb_find": "Log in",
		"rg_name_ph": "e.g. Maria Santos", "mb_digits_ph": "e.g. 5678", "mb_admin_title": "Your pass is not open yet", "mb_admin_open": "Open my pass",
		"mb_admin_body": "Your admin account is also registered as a member. Tap \"Open my pass\" to use your QR on this device. Do not do this on a shared device.",
		"mb_admin_same_name": "A member with the same name already exists, so nothing was linked automatically. If that is you, open your pass with \"Log in\" and it will be linked to your admin account.",
		"mb_admin_deleted": "The member record linked to your admin account has been deleted. Please restore it from the trash.",
		"mb_demo_title": "Demo mode", "mb_demo_body": "Showing sample information. Real attendance is not recorded.", "mb_demo_end": "End demo",
		"mb_pending_title": "Waiting for approval", "mb_pending_body": "You can check in with this QR once a staff member approves it. Staff can also approve it when you show the QR at the entrance.",
		"mb_network_error": "Could not reach the server. Check your internet connection.", "mb_server_error": "The server could not process the request. Please try again later.",
		"mb_storage_error": "This browser cannot save your pass. Please open a regular window, not a private one.",
		"mb_offline_title": "Showing saved information", "mb_unlinked": "This device is no longer linked. Please log in again.",
		"mb_sending": "Sending.", "mb_family_none": "No family members are linked.",
		"mb_family_link": "Link family",
		"mb_family_link_desc": "Create a code and share it with your family member. They have 10 minutes to enter it on this screen on their own phone. For family without a phone, please ask a staff member.",
		"mb_family_code_issue": "Create a family code",
		"mb_family_code_label": "Code from your family",
		"mb_family_join": "Link as family",
		"mb_family_leave": "Leave family",
		"mb_family_leave_ask": "Leave this family? You will need a new code to link again.",
		"mb_family_joined": "You are now linked with {name}.",
		"mb_family_left": "You have left the family.",
		"mb_cancel": "Cancel",
		"mb_login_again": "Log in with another pass",
		"mb_done_title": "You are registered",
		"mb_done_body": "Your QR is ready. You can use it to check in once staff approve it.",
		"mb_done_open": "View my QR",
		"mb_google": "Google",
		"mb_kakao": "Kakao",
		"mb_kakao_login": "Login with Kakao",
		"mb_find_lead": "Link your QR to this phone. Once you log in, this phone stays logged in.",
		"mb_request_send": "Ask staff to confirm",
		"mb_wait_title": "Waiting for staff to confirm",
		"mb_wait_body": "Show the number below to a staff member. Once approved, this screen changes to your QR by itself. The request is valid for one day.",
		"mb_wait_cancel": "Log in another way",
		"mb_way_social": "Social login",
		"mb_way_social_body": "If you linked an account on your previous phone, you can find your pass right away.",
		"mb_way_code": "Log in with a transfer code",
		"mb_way_code_body": "Create a code under \"Move pass\" on your previous phone and enter it here.",
		"mb_find_account": "Find my account", "mb_find_account_q": "No linked account or previous phone?",
		"mb_find_account_hint": "You can find your account with the name you registered.",
		"mb_find_account_body": "Enter the details you registered with. After you send a request, staff will check that it is you and link this phone.",
		"mb_wait_open": "View confirmation number",
		"mb_request_rejected": "Staff did not approve the request. Please check your details and speak to a staff member.",
		"mb_request_expired": "The request has expired. Please send it again.",
		"mb_social_title": "Social login",
		"mb_social_body": "Link an account now and you can find your QR right away on a new phone. The church server stores only the account's ID number, not your email.",
		"mb_linked": "Linked",
		"mb_not_linked": "Not linked",
		"mb_unlink_confirm": "Unlink {name}? You will no longer be able to sign in with that account.", "mb_social_off": "No social login is available right now.",
		"mb_unlink": "Unlink",
		"mb_unlink_google": "Unlink Google",
		"mb_unlink_kakao": "Unlink Kakao",
		"mb_social_linked": "Your {name} account is now linked.",
		"mb_social_unlinked": "Your {name} account has been unlinked.",
		"mb_social_not_linked": "No pass is linked to this {name} account. Please use a transfer code or ask staff.",
		"mb_social_failed": "Sign-in was not completed. Please try again.",
		"mb_google_blocked": "The Google button could not be loaded. Turn off ad blocking or choose another way."
	},
	"ja": {
		"mb_sample_title": "見本の画面です", "mb_sample_body": "見本のQRを読み取ると、ご本人ではなく「테스터」（テスト用）として記録されます。初めての方は登録し、登録済みの方はログインしてください。",
		"mb_register": "初めての登録", "mb_find": "ログイン",
		"rg_name_ph": "例：山田 花子", "mb_digits_ph": "例：5678", "mb_admin_title": "まだ自分のパスを開いていません", "mb_admin_open": "自分のパスを開く",
		"mb_admin_body": "管理者アカウントは食口としても登録されています。「自分のパスを開く」を押すと、この端末で自分のQRを使えます。共用の端末では押さないでください。",
		"mb_admin_same_name": "同じ名前の食口がすでにいるため、自動では連携しませんでした。ご本人の場合は「ログイン」でパスを開いてください。管理者アカウントに自動で連携されます。",
		"mb_admin_deleted": "管理者アカウントに連携された食口情報が削除されています。ゴミ箱から復元してください。",
		"mb_demo_title": "デモ中です", "mb_demo_body": "見本の情報を表示しています。実際の出席は記録されません。", "mb_demo_end": "デモを終了",
		"mb_pending_title": "承認を待っています", "mb_pending_body": "担当者が承認すると、このQRで出席できます。入口でQRを見せて、その場で承認を受けることもできます。",
		"mb_network_error": "サーバーに接続できませんでした。インターネット接続を確認してください。", "mb_server_error": "サーバーが処理できませんでした。しばらくしてからもう一度お試しください。",
		"mb_storage_error": "このブラウザーに保存できません。プライベートではない通常のウィンドウで開いてください。",
		"mb_offline_title": "保存済みの情報です", "mb_unlinked": "この端末の接続が終了しました。もう一度ログインしてください。",
		"mb_sending": "送信中です。", "mb_family_none": "つながっている家族はいません。",
		"mb_family_link": "家族をつなぐ",
		"mb_family_link_desc": "コードを作って家族に伝えてください。家族が自分の携帯電話のこの画面で10分以内に入力するとつながります。携帯電話のない家族は担当者にお申し出ください。",
		"mb_family_code_issue": "家族コードを作る",
		"mb_family_code_label": "家族から受け取ったコード",
		"mb_family_join": "家族としてつなぐ",
		"mb_family_leave": "家族から抜ける",
		"mb_family_leave_ask": "家族のつながりを解除しますか？もう一度つなぐには新しいコードが必要です。",
		"mb_family_joined": "{name}さんと家族としてつながりました。",
		"mb_family_left": "家族のつながりを解除しました。",
		"mb_cancel": "キャンセル",
		"mb_login_again": "別のパスでログイン",
		"mb_done_title": "登録しました",
		"mb_done_body": "自分のQRができました。担当者が承認すると出席に使えます。",
		"mb_done_open": "自分のQRを見る",
		"mb_google": "Google",
		"mb_kakao": "カカオ",
		"mb_kakao_login": "カカオログイン",
		"mb_find_lead": "この携帯電話に自分のQRをつなぎます。一度ログインすると、この携帯電話ではそのまま続きます。",
		"mb_request_send": "担当者に確認を依頼",
		"mb_wait_title": "担当者の確認を待っています",
		"mb_wait_body": "下の確認番号を担当者に見せてください。承認されると、この画面が自動で自分のQRに変わります。依頼は1日有効です。",
		"mb_wait_cancel": "別の方法でログイン",
		"mb_way_social": "ソーシャルログイン",
		"mb_way_social_body": "以前の携帯電話でアカウントを連携していれば、すぐに見つかります。",
		"mb_way_code": "引き継ぎコードでログイン",
		"mb_way_code_body": "以前の携帯電話の「パスの引き継ぎ」でコードを作り、入力します。",
		"mb_find_account": "アカウントを探す", "mb_find_account_q": "連携したアカウントも以前の携帯電話もない方",
		"mb_find_account_hint": "登録したお名前で探せます。",
		"mb_find_account_body": "登録時の情報を入力してください。依頼を送ると、担当者がご本人か確認し、この携帯電話につなぎます。",
		"mb_wait_open": "確認番号を見る",
		"mb_request_rejected": "担当者が依頼を承認しませんでした。内容を確認し、担当者にお申し出ください。",
		"mb_request_expired": "依頼の期限が切れました。もう一度依頼してください。",
		"mb_social_title": "ソーシャルログインの連携",
		"mb_social_body": "連携しておくと、携帯電話を替えてもすぐに自分のQRを見つけられます。教会のサーバーにはアカウントの固有番号だけを保存し、メールアドレスは保存しません。",
		"mb_linked": "連携済み",
		"mb_not_linked": "未連携",
		"mb_unlink_confirm": "{name}の連携を解除しますか？そのアカウントではログインできなくなります。", "mb_social_off": "今は連携できるソーシャルログインがありません。",
		"mb_unlink": "連携を解除",
		"mb_unlink_google": "Googleの連携を解除",
		"mb_unlink_kakao": "カカオの連携を解除",
		"mb_social_linked": "{name}アカウントを連携しました。",
		"mb_social_unlinked": "{name}の連携を解除しました。",
		"mb_social_not_linked": "この{name}アカウントに連携したパスがありません。引き継ぎコードか担当者の確認で探してください。",
		"mb_social_failed": "ログインが完了しませんでした。もう一度お試しください。",
		"mb_google_blocked": "Googleのボタンを読み込めませんでした。広告ブロックを切るか、別の方法で探してください。"
	},
	"zh-TW": {
		"mb_sample_title": "這是範例畫面", "mb_sample_body": "掃描範例 QR 會記錄為「테스터」（測試用），而不是您本人。首次使用請登錄資料，已登錄者請登入。",
		"mb_register": "首次登錄", "mb_find": "登入",
		"rg_name_ph": "例：王小明", "mb_digits_ph": "例：5678", "mb_admin_title": "尚未開啟我的通行證", "mb_admin_open": "開啟我的通行證",
		"mb_admin_body": "管理員帳號也已登錄為食口。按「開啟我的通行證」即可在此裝置使用您的 QR。請勿在共用裝置上操作。",
		"mb_admin_same_name": "已有同名的食口，因此未自動連結。如果是您本人，請用「登入」開啟通行證，之後會自動連結到管理員帳號。",
		"mb_admin_deleted": "與管理員帳號連結的食口資料已被刪除，請從垃圾桶復原。",
		"mb_demo_title": "示範中", "mb_demo_body": "目前顯示範例資料，不會記錄實際簽到。", "mb_demo_end": "結束示範",
		"mb_pending_title": "等待核准中", "mb_pending_body": "負責人核准後，即可用此 QR 簽到。也可以在入口出示 QR，當場核准。",
		"mb_network_error": "無法連線到伺服器，請確認網路連線。", "mb_server_error": "伺服器無法處理要求，請稍後再試。",
		"mb_storage_error": "此瀏覽器無法儲存資料。請改用一般視窗，不要使用無痕視窗。",
		"mb_offline_title": "顯示已儲存的資料", "mb_unlinked": "此裝置的連結已結束，請重新登入。",
		"mb_sending": "傳送中。", "mb_family_none": "沒有已連結的家人。",
		"mb_family_link": "連結家人",
		"mb_family_link_desc": "建立代碼並告訴家人。家人在自己手機的此畫面於 10 分鐘內輸入即可連結。沒有手機的家人請告訴負責人。",
		"mb_family_code_issue": "建立家人代碼",
		"mb_family_code_label": "家人給的代碼",
		"mb_family_join": "連結為家人",
		"mb_family_leave": "離開家人群組",
		"mb_family_leave_ask": "要解除家人連結嗎？再次連結需要新的代碼。",
		"mb_family_joined": "已與{name}連結為家人。",
		"mb_family_left": "已解除家人連結。",
		"mb_cancel": "取消",
		"mb_login_again": "用其他通行證登入",
		"mb_done_title": "登錄完成",
		"mb_done_body": "您的 QR 已建立。負責人核准後即可用於簽到。",
		"mb_done_open": "查看我的 QR",
		"mb_google": "Google",
		"mb_kakao": "Kakao",
		"mb_kakao_login": "Kakao 登入",
		"mb_find_lead": "將您的 QR 連結到這支手機。登入一次後，這支手機會保持登入。",
		"mb_request_send": "請負責人確認",
		"mb_wait_title": "正在等待負責人確認",
		"mb_wait_body": "請將下方確認號碼給負責人看。核准後，此畫面會自動變成您的 QR。申請一天內有效。",
		"mb_wait_cancel": "用其他方式登入",
		"mb_way_social": "社群登入",
		"mb_way_social_body": "若曾在舊手機連結帳號，可以立即找到。",
		"mb_way_code": "用轉移代碼登入",
		"mb_way_code_body": "在舊手機的「轉移通行證」建立代碼並輸入。",
		"mb_find_account": "尋找帳號", "mb_find_account_q": "沒有已連結的帳號或舊手機嗎？",
		"mb_find_account_hint": "可用登記時的姓名尋找。",
		"mb_find_account_body": "請輸入登記時填寫的資料。送出申請後，負責人會確認是您本人，並連結這支手機。",
		"mb_wait_open": "查看確認號碼",
		"mb_request_rejected": "負責人未核准申請。請確認資料並告訴負責人。",
		"mb_request_expired": "申請已過期，請重新申請。",
		"mb_social_title": "連結社群登入",
		"mb_social_body": "先連結帳號，換手機時就能立即找到您的 QR。教會伺服器只儲存帳號識別碼，不儲存電子郵件。",
		"mb_linked": "已連結",
		"mb_not_linked": "未連結",
		"mb_unlink_confirm": "要解除 {name} 連結嗎？之後將無法用該帳號登入。", "mb_social_off": "目前沒有可連結的社群登入。",
		"mb_unlink": "解除連結",
		"mb_unlink_google": "解除 Google 連結",
		"mb_unlink_kakao": "解除 Kakao 連結",
		"mb_social_linked": "已連結 {name} 帳號。",
		"mb_social_unlinked": "已解除 {name} 連結。",
		"mb_social_not_linked": "此 {name} 帳號沒有連結的通行證。請使用轉移代碼或由負責人確認。",
		"mb_social_failed": "未完成登入，請再試一次。",
		"mb_google_blocked": "無法載入 Google 按鈕。請關閉廣告封鎖或改用其他方式。"
	},
	"zh-CN": {
		"mb_sample_title": "这是示例画面", "mb_sample_body": "扫描示例 QR 会记录为“테스터”（测试用），而不是您本人。首次使用请登记，已登记者请登录。",
		"mb_register": "首次登记", "mb_find": "登录",
		"rg_name_ph": "例：王小明", "mb_digits_ph": "例：5678", "mb_admin_title": "尚未打开我的通行证", "mb_admin_open": "打开我的通行证",
		"mb_admin_body": "管理员账号也已登记为食口。点按“打开我的通行证”即可在此设备上使用您的 QR。请勿在共用设备上操作。",
		"mb_admin_same_name": "已有同名的食口，因此未自动关联。如果是您本人，请用“登录”打开通行证，之后会自动关联到管理员账号。",
		"mb_admin_deleted": "与管理员账号关联的食口信息已被删除，请从回收站恢复。",
		"mb_demo_title": "演示中", "mb_demo_body": "当前显示示例信息，不会记录实际签到。", "mb_demo_end": "结束演示",
		"mb_pending_title": "等待批准中", "mb_pending_body": "负责人批准后，即可用此 QR 签到。也可以在入口出示 QR，当场批准。",
		"mb_network_error": "无法连接服务器，请检查网络连接。", "mb_server_error": "服务器无法处理请求，请稍后再试。",
		"mb_storage_error": "此浏览器无法保存信息。请改用普通窗口，不要使用无痕窗口。",
		"mb_offline_title": "显示已保存的信息", "mb_unlinked": "此设备的连接已结束，请重新登录。",
		"mb_sending": "正在发送。", "mb_family_none": "没有已连接的家人。",
		"mb_family_link": "连接家人",
		"mb_family_link_desc": "创建代码并告诉家人。家人在自己手机的此画面于 10 分钟内输入即可连接。没有手机的家人请告诉负责人。",
		"mb_family_code_issue": "创建家人代码",
		"mb_family_code_label": "家人给的代码",
		"mb_family_join": "连接为家人",
		"mb_family_leave": "离开家人群组",
		"mb_family_leave_ask": "要解除家人连接吗？再次连接需要新的代码。",
		"mb_family_joined": "已与{name}连接为家人。",
		"mb_family_left": "已解除家人连接。",
		"mb_cancel": "取消",
		"mb_login_again": "用其他通行证登录",
		"mb_done_title": "登记完成",
		"mb_done_body": "您的 QR 已创建。负责人批准后即可用于签到。",
		"mb_done_open": "查看我的 QR",
		"mb_google": "Google",
		"mb_kakao": "Kakao",
		"mb_kakao_login": "Kakao 登录",
		"mb_find_lead": "将您的 QR 连接到这部手机。登录一次后，这部手机会保持登录。",
		"mb_request_send": "请负责人确认",
		"mb_wait_title": "正在等待负责人确认",
		"mb_wait_body": "请将下方确认号码给负责人看。批准后，此画面会自动变成您的 QR。申请一天内有效。",
		"mb_wait_cancel": "用其他方式登录",
		"mb_way_social": "社交账号登录",
		"mb_way_social_body": "若曾在旧手机连接账号，可以立即找到。",
		"mb_way_code": "用转移代码登录",
		"mb_way_code_body": "在旧手机的“转移通行证”创建代码并输入。",
		"mb_find_account": "查找账号", "mb_find_account_q": "没有已关联的账号或旧手机吗？",
		"mb_find_account_hint": "可用登记时的姓名查找。",
		"mb_find_account_body": "请输入登记时填写的信息。提交申请后，负责人会确认是您本人，并关联这部手机。",
		"mb_wait_open": "查看确认号码",
		"mb_request_rejected": "负责人未批准申请。请确认信息并告诉负责人。",
		"mb_request_expired": "申请已过期，请重新申请。",
		"mb_social_title": "连接社交账号登录",
		"mb_social_body": "先连接账号，换手机时就能立即找到您的 QR。教会服务器只保存账号识别码，不保存电子邮件。",
		"mb_linked": "已连接",
		"mb_not_linked": "未连接",
		"mb_unlink_confirm": "要解除 {name} 连接吗？之后将无法用该账号登录。", "mb_social_off": "目前没有可连接的社交登录。",
		"mb_unlink": "解除连接",
		"mb_unlink_google": "解除 Google 连接",
		"mb_unlink_kakao": "解除 Kakao 连接",
		"mb_social_linked": "已连接 {name} 账号。",
		"mb_social_unlinked": "已解除 {name} 连接。",
		"mb_social_not_linked": "此 {name} 账号没有连接的通行证。请使用转移代码或由负责人确认。",
		"mb_social_failed": "未完成登录，请再试一次。",
		"mb_google_blocked": "无法加载 Google 按钮。请关闭广告拦截或改用其他方式。"
	},
	"fil": {
		"mb_sample_title": "Halimbawa lang ito", "mb_sample_body": "Kapag ini-scan ang halimbawang QR, 테스터 (pang-test) ang maitatala, hindi ikaw. Magrehistro kung bago ka, o mag-login kung nakarehistro ka na.",
		"mb_register": "Magrehistro", "mb_find": "Mag-login",
		"rg_name_ph": "hal. Maria Santos", "mb_digits_ph": "hal. 5678", "mb_admin_title": "Hindi pa bukas ang pass mo", "mb_admin_open": "Buksan ang pass ko",
		"mb_admin_body": "Nakarehistro rin bilang miyembro ang admin account mo. Pindutin ang \"Buksan ang pass ko\" para gamitin ang QR mo sa device na ito. Huwag itong gawin sa device na ginagamit ng marami.",
		"mb_admin_same_name": "May miyembrong kapareho ng pangalan mo kaya hindi ito awtomatikong ikinonekta. Kung ikaw iyon, buksan ang pass gamit ang \"Mag-login\" at kusa itong ikokonekta sa admin account mo.",
		"mb_admin_deleted": "Nabura ang impormasyon ng miyembro na nakakonekta sa admin account mo. Ibalik ito mula sa basurahan.",
		"mb_demo_title": "Naka-demo", "mb_demo_body": "Halimbawang impormasyon ang ipinapakita. Hindi naitatala ang totoong attendance.", "mb_demo_end": "Tapusin ang demo",
		"mb_pending_title": "Naghihintay ng pag-apruba", "mb_pending_body": "Magagamit mo ang QR na ito kapag naaprubahan ng staff. Maaari ka ring maaprubahan sa pasukan kapag ipinakita mo ang QR.",
		"mb_network_error": "Hindi makakonekta sa server. Suriin ang internet.", "mb_server_error": "Hindi naproseso ng server ang kahilingan. Subukan muli mamaya.",
		"mb_storage_error": "Hindi makapag-save ang browser na ito. Buksan sa karaniwang window, hindi private.",
		"mb_offline_title": "Naka-save na impormasyon ito", "mb_unlinked": "Tapos na ang koneksyon ng device na ito. Mag-login muli.",
		"mb_sending": "Ipinapadala.", "mb_family_none": "Walang nakakonektang pamilya.",
		"mb_family_link": "Ikonekta ang pamilya",
		"mb_family_link_desc": "Gumawa ng code at ibigay sa kapamilya mo. Ilalagay nila ito sa screen na ito sa sarili nilang telepono sa loob ng 10 minuto. Para sa walang telepono, sabihin sa staff.",
		"mb_family_code_issue": "Gumawa ng family code",
		"mb_family_code_label": "Code mula sa kapamilya",
		"mb_family_join": "Ikonekta bilang pamilya",
		"mb_family_leave": "Umalis sa pamilya",
		"mb_family_leave_ask": "Aalis ka ba sa pamilyang ito? Kailangan ng bagong code para kumonekta muli.",
		"mb_family_joined": "Nakakonekta ka na kay {name}.",
		"mb_family_left": "Umalis ka na sa pamilya.",
		"mb_cancel": "Kanselahin",
		"mb_login_again": "Mag-login gamit ang ibang pass",
		"mb_done_title": "Nakarehistro ka na",
		"mb_done_body": "Handa na ang QR mo. Magagamit ito sa attendance kapag inaprubahan ng staff.",
		"mb_done_open": "Tingnan ang QR ko",
		"mb_google": "Google",
		"mb_kakao": "Kakao",
		"mb_kakao_login": "Mag-login gamit ang Kakao",
		"mb_find_lead": "Ikonekta ang QR mo sa teleponong ito. Isang beses ka lang magla-login sa teleponong ito.",
		"mb_request_send": "Humiling ng kumpirmasyon sa staff",
		"mb_wait_title": "Naghihintay ng kumpirmasyon ng staff",
		"mb_wait_body": "Ipakita sa staff ang numero sa ibaba. Kapag naaprubahan, kusang magiging QR mo ang screen na ito. May bisa ang kahilingan nang isang araw.",
		"mb_wait_cancel": "Mag-login sa ibang paraan",
		"mb_way_social": "Social login",
		"mb_way_social_body": "Kung nagkonekta ka ng account sa dati mong telepono, mahahanap mo agad ang pass mo.",
		"mb_way_code": "Mag-login gamit ang transfer code",
		"mb_way_code_body": "Gumawa ng code sa \"Ilipat ang pass\" sa dati mong telepono at ilagay ito.",
		"mb_find_account": "Hanapin ang account", "mb_find_account_q": "Wala nang nakakonektang account o dating telepono?",
		"mb_find_account_hint": "Mahahanap ito gamit ang pangalang inirehistro mo.",
		"mb_find_account_body": "Ilagay ang impormasyong inirehistro mo. Pagkapadala ng kahilingan, titiyakin ng staff na ikaw ito at ikokonekta ang teleponong ito.",
		"mb_wait_open": "Tingnan ang confirmation number",
		"mb_request_rejected": "Hindi inaprubahan ng staff ang kahilingan. Tingnan ang impormasyon mo at kausapin ang staff.",
		"mb_request_expired": "Lumipas na ang kahilingan. Humiling muli.",
		"mb_social_title": "Pagkonekta ng social login",
		"mb_social_body": "Ikonekta na ngayon para mahanap agad ang QR mo sa bagong telepono. ID number lang ng account ang itinatago ng server ng simbahan, hindi ang email mo.",
		"mb_linked": "Nakakonekta",
		"mb_not_linked": "Hindi nakakonekta",
		"mb_unlink_confirm": "Idiskonekta ang {name}? Hindi ka na makakapag-login gamit ang account na iyon.", "mb_social_off": "Walang available na social login sa ngayon.",
		"mb_unlink": "Idiskonekta",
		"mb_unlink_google": "Idiskonekta ang Google",
		"mb_unlink_kakao": "Idiskonekta ang Kakao",
		"mb_social_linked": "Nakakonekta na ang {name} account mo.",
		"mb_social_unlinked": "Nadiskonekta na ang {name}.",
		"mb_social_not_linked": "Walang pass na nakakonekta sa {name} account na ito. Gumamit ng transfer code o magtanong sa staff.",
		"mb_social_failed": "Hindi natapos ang pag-login. Subukan muli.",
		"mb_google_blocked": "Hindi ma-load ang Google button. I-off ang ad blocker o pumili ng ibang paraan."
	}
};
Object.keys(member_i18n).forEach(function (language) {
	if (i18n[language]) Object.assign(i18n[language], member_i18n[language]);
});

/* QR·달력 화면의 안내 카드: 예시 화면, 시연 중, 승인 대기, 저장해 둔 정보 */
function render_member_notice(problem) {
	var page = location.pathname.split("/").pop();
	if (page !== "visitor.html" && page !== "calendar.html") return;
	var anchor = document.querySelector(".pass_card, .calendar_card");
	var old = document.getElementById("member_notice");
	if (old) old.remove();
	if (!anchor || !app_config.api_base_url) return;
	var link = member_link();
	var kind = admin_session_is_demo() ? "demo" : !link ? "sample" : problem ? "offline" : link.data.visitor.approval_status === "pending" ? "pending" : "";
	if (!kind) return;
	var box = document.createElement("section");
	box.id = "member_notice";
	box.className = "change_state";
	box.setAttribute("aria-labelledby", "member_notice_title");
	var title = document.createElement("h2");
	title.id = "member_notice_title";
	title.className = "change_state_title";
	title.textContent = t("mb_" + kind + "_title");
	var body = document.createElement("p");
	body.className = "change_state_meta";
	body.textContent = kind === "offline" ? problem + " " + t("mb_offline_ok") : t("mb_" + kind + "_body");
	box.append(title, body);
	var actions = document.createElement("div");
	actions.className = "pass_actions";
	if (kind === "sample") {
		/* 관리자로 로그인한 탭: 관리자는 식구로도 등록되어 있어 바로 내 패스를 열 수 있습니다. */
		if (admin_session_is_server()) {
			title.textContent = t("mb_admin_title");
			body.textContent = t("mb_admin_body");
			var open_button = document.createElement("button");
			open_button.type = "button";
			open_button.className = "btn";
			open_button.textContent = t("mb_admin_open");
			open_button.addEventListener("click", function () { open_admin_pass(open_button, body); });
			actions.appendChild(open_button);
			body.setAttribute("role", "status");
		}
		[["register.html", "mb_register"], ["find.html", "mb_find"]].forEach(function (item) {
			var node = document.createElement("a");
			node.className = "btn";
			node.href = item[0];
			node.textContent = t(item[1]);
			actions.appendChild(node);
		});
		box.appendChild(actions);
	} else if (kind === "demo") {
		var button = document.createElement("button");
		button.type = "button";
		button.className = "btn";
		button.textContent = t("mb_demo_end");
		button.addEventListener("click", function () {
			admin_session_clear();
			location.reload();
		});
		actions.appendChild(button);
		box.appendChild(actions);
	}
	/* 패스가 없는 관리자 탭은 예시를 모두 숨기므로 제목 바로 아래에 둡니다. */
	if (document.documentElement.hasAttribute("data-no-pass")) document.querySelector("main h1").after(box);
	else anchor.parentNode.insertBefore(box, anchor);
	var demo_panel = document.querySelector(".demo_panel");
	if (demo_panel) demo_panel.hidden = Boolean(link) && kind !== "demo";
}

function open_admin_pass(button, message_node) {
	button.disabled = true;
	message_node.textContent = t("mb_sending");
	admin_api("/api/admin/me/pass", { method: "POST", body: { device: member_device() } }).then(function (result) {
		if (result.status === "found") {
			member_link_start(result);
			location.reload();
			return;
		}
		button.disabled = false;
		message_node.textContent = t(result.status === "same_name" ? "mb_admin_same_name" : "mb_admin_deleted");
	}).catch(function (error) {
		button.disabled = false;
		message_node.textContent = error.message;
	});
}

/* 관리자로 로그인한 탭에 내 패스가 이미 있으면 관리자 계정에 잇습니다. 본인 것인지는 서버가 확인합니다. 탭마다 한 번만 합니다. */
function link_admin_to_pass() {
	var done_key = "ffwpu_admin_pass_checked";
	var link = member_link();
	if (!link || !admin_session_is_server()) return;
	try {
		if (sessionStorage.getItem(done_key) === link.data.visitor.id) return;
		sessionStorage.setItem(done_key, link.data.visitor.id);
	} catch (error) { return; }
	admin_api("/api/admin/me/pass", { method: "POST", body: { pass_secret: link.device_secret }, allow_401: true }).catch(function () {});
}

/* 화면을 열 때와 다시 볼 때 서버에서 새로 받습니다(방금 찍힌 출석이 달력에 보이도록). */
(function start_member_sync() {
	var last_sync = 0;
	var quick_left = 36; /* 내 QR을 열고 처음 3분(5초 × 36번)은 자주 확인 */
	function sync() {
		if (!uses_member_data() || Date.now() - last_sync < (quick_left > 0 ? 4000 : 15000)) return;
		last_sync = Date.now();
		member_refresh().then(function () { render_member_notice(""); link_admin_to_pass(); }, function (error) {
			if (error.status === 401 || error.status === 404) {
				/* 연결 해제·삭제된 패스: 못 쓰는 QR을 계속 보여 주지 않습니다. */
				member_link_clear();
				location.replace("find.html?reason=unlinked");
				return;
			}
			render_member_notice(error.message);
		});
	}
	document.addEventListener("DOMContentLoaded", function () {
		if (uses_member_data()) {
			var demo_panel = document.querySelector(".demo_panel");
			if (demo_panel) demo_panel.hidden = true;
		}
		render_member_notice("");
		sync();
		if (/[?&]reason=unlinked/.test(location.search) && document.getElementById("find_status")) {
			document.getElementById("find_status").textContent = t("mb_unlinked");
		}
	});
	document.addEventListener("visibilitychange", function () { if (document.hidden) return; quick_left = 36; sync(); });
	window.addEventListener("online", function () { last_sync = 0; sync(); });
	/* 내 QR 화면을 켜 둔 채로 입구에서 찍히면 환영 화면이 바로 뜨게 처음 3분은 5초, 그 뒤로는 약 15초마다 확인합니다. */
	if (/visitor\.html$/.test(location.pathname)) window.setInterval(function () { if (document.hidden) return; sync(); if (quick_left > 0) quick_left--; }, 5000);
})();
