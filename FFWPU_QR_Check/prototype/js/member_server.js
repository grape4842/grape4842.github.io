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

/* 서버에서 내 정보·출석 기록·수정 요청을 새로 받습니다. 바뀐 내용은 store.js 상태에 반영됩니다. */
function member_refresh() {
	return Promise.all([
		member_api("/api/pass/me"),
		member_api("/api/pass/me/change-request")
	]).then(function (results) {
		var link = member_link();
		if (!link) return;
		link.data = { visitor: results[0].visitor, logs: results[0].logs || [], family: results[0].family || [], request: results[1].request || null };
		member_link_save(link);
		if (typeof reload_member_state === "function") reload_member_state();
		document.dispatchEvent(new CustomEvent("member_updated"));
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
			birth_date: "",
			phone: "",
			approval_status: visitor.approval_status,
			qr_token: visitor.qr_token,
			attendance_count: visitor.attendance_count || 0,
			deleted_at: null,
			profile_data: profile
		}],
		events: [],
		logs: data.logs || [],
		family: data.family || [],
		change_requests: data.request ? [Object.assign({ visitor_id: visitor.id }, data.request)] : [],
		audit_logs: []
	};
}

/* 문구 6개 언어: 고칠 때는 함께 고칩니다. */
var member_i18n = {
	"ko": {
		"mb_sample_title": "예시 화면입니다", "mb_sample_body": "이 QR로는 출석할 수 없습니다. 등록하거나 내 정보를 찾으면 내 QR이 나옵니다.",
		"mb_register": "처음 등록하기", "mb_find": "내 정보 찾기",
		"mb_demo_title": "시연 중입니다", "mb_demo_body": "예시 정보로 보여 드립니다. 실제 출석은 기록되지 않습니다.", "mb_demo_end": "시연 끝내기",
		"mb_pending_title": "승인을 기다리고 있습니다", "mb_pending_body": "담당자가 승인하면 이 QR로 출석할 수 있습니다. 입구에서 QR을 보여 주시면 바로 승인받을 수도 있습니다.",
		"mb_network_error": "서버에 연결하지 못했습니다. 인터넷 연결을 확인해 주세요.", "mb_server_error": "서버가 요청을 처리하지 못했습니다. 잠시 뒤 다시 시도해 주세요.",
		"mb_storage_error": "이 브라우저에 저장할 수 없어 연결하지 못했습니다. 비공개 창이 아닌 일반 창에서 열어 주세요.",
		"mb_offline_title": "저장해 둔 정보입니다", "mb_unlinked": "이 기기의 연결이 끝났습니다. 내 정보를 다시 찾아 주세요.",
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
		"mb_cancel": "취소"
	},
	"en": {
		"mb_sample_title": "This is a sample", "mb_sample_body": "This QR cannot be used to check in. Register or find your information to get your own QR.",
		"mb_register": "Register", "mb_find": "Find my information",
		"mb_demo_title": "Demo mode", "mb_demo_body": "Showing sample information. Real attendance is not recorded.", "mb_demo_end": "End demo",
		"mb_pending_title": "Waiting for approval", "mb_pending_body": "You can check in with this QR once a staff member approves it. Staff can also approve it when you show the QR at the entrance.",
		"mb_network_error": "Could not reach the server. Check your internet connection.", "mb_server_error": "The server could not process the request. Please try again later.",
		"mb_storage_error": "This browser cannot save your pass. Please open a regular window, not a private one.",
		"mb_offline_title": "Showing saved information", "mb_unlinked": "This device is no longer linked. Please find your information again.",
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
		"mb_cancel": "Cancel"
	},
	"ja": {
		"mb_sample_title": "見本の画面です", "mb_sample_body": "このQRでは出席できません。登録するか自分の情報を探すと、ご自分のQRが表示されます。",
		"mb_register": "初めての登録", "mb_find": "自分の情報を探す",
		"mb_demo_title": "デモ中です", "mb_demo_body": "見本の情報を表示しています。実際の出席は記録されません。", "mb_demo_end": "デモを終了",
		"mb_pending_title": "承認を待っています", "mb_pending_body": "担当者が承認すると、このQRで出席できます。入口でQRを見せて、その場で承認を受けることもできます。",
		"mb_network_error": "サーバーに接続できませんでした。インターネット接続を確認してください。", "mb_server_error": "サーバーが処理できませんでした。しばらくしてからもう一度お試しください。",
		"mb_storage_error": "このブラウザーに保存できません。プライベートではない通常のウィンドウで開いてください。",
		"mb_offline_title": "保存済みの情報です", "mb_unlinked": "この端末の接続が終了しました。もう一度自分の情報を探してください。",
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
		"mb_cancel": "キャンセル"
	},
	"zh-TW": {
		"mb_sample_title": "這是範例畫面", "mb_sample_body": "此 QR 無法用於簽到。登錄或尋找我的資料後，會顯示您自己的 QR。",
		"mb_register": "首次登錄", "mb_find": "尋找我的資料",
		"mb_demo_title": "示範中", "mb_demo_body": "目前顯示範例資料，不會記錄實際簽到。", "mb_demo_end": "結束示範",
		"mb_pending_title": "等待核准中", "mb_pending_body": "負責人核准後，即可用此 QR 簽到。也可以在入口出示 QR，當場核准。",
		"mb_network_error": "無法連線到伺服器，請確認網路連線。", "mb_server_error": "伺服器無法處理要求，請稍後再試。",
		"mb_storage_error": "此瀏覽器無法儲存資料。請改用一般視窗，不要使用無痕視窗。",
		"mb_offline_title": "顯示已儲存的資料", "mb_unlinked": "此裝置的連結已結束，請重新尋找我的資料。",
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
		"mb_cancel": "取消"
	},
	"zh-CN": {
		"mb_sample_title": "这是示例画面", "mb_sample_body": "此 QR 不能用于签到。登记或查找我的信息后，会显示您自己的 QR。",
		"mb_register": "首次登记", "mb_find": "查找我的信息",
		"mb_demo_title": "演示中", "mb_demo_body": "当前显示示例信息，不会记录实际签到。", "mb_demo_end": "结束演示",
		"mb_pending_title": "等待批准中", "mb_pending_body": "负责人批准后，即可用此 QR 签到。也可以在入口出示 QR，当场批准。",
		"mb_network_error": "无法连接服务器，请检查网络连接。", "mb_server_error": "服务器无法处理请求，请稍后再试。",
		"mb_storage_error": "此浏览器无法保存信息。请改用普通窗口，不要使用无痕窗口。",
		"mb_offline_title": "显示已保存的信息", "mb_unlinked": "此设备的连接已结束，请重新查找我的信息。",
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
		"mb_cancel": "取消"
	},
	"fil": {
		"mb_sample_title": "Halimbawa lang ito", "mb_sample_body": "Hindi magagamit ang QR na ito sa check-in. Magrehistro o hanapin ang impormasyon mo para makuha ang sarili mong QR.",
		"mb_register": "Magrehistro", "mb_find": "Hanapin ang impormasyon ko",
		"mb_demo_title": "Naka-demo", "mb_demo_body": "Halimbawang impormasyon ang ipinapakita. Hindi naitatala ang totoong attendance.", "mb_demo_end": "Tapusin ang demo",
		"mb_pending_title": "Naghihintay ng pag-apruba", "mb_pending_body": "Magagamit mo ang QR na ito kapag naaprubahan ng staff. Maaari ka ring maaprubahan sa pasukan kapag ipinakita mo ang QR.",
		"mb_network_error": "Hindi makakonekta sa server. Suriin ang internet.", "mb_server_error": "Hindi naproseso ng server ang kahilingan. Subukan muli mamaya.",
		"mb_storage_error": "Hindi makapag-save ang browser na ito. Buksan sa karaniwang window, hindi private.",
		"mb_offline_title": "Naka-save na impormasyon ito", "mb_unlinked": "Hindi na nakakonekta ang device na ito. Hanapin muli ang impormasyon mo.",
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
		"mb_cancel": "Kanselahin"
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
	body.textContent = kind === "offline" ? problem : t("mb_" + kind + "_body");
	box.append(title, body);
	var actions = document.createElement("div");
	actions.className = "pass_actions";
	if (kind === "sample") {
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
	anchor.parentNode.insertBefore(box, anchor);
	var demo_panel = document.querySelector(".demo_panel");
	if (demo_panel) demo_panel.hidden = Boolean(link) && kind !== "demo";
}

/* 화면을 열 때와 다시 볼 때 서버에서 새로 받습니다(방금 찍힌 출석이 달력에 보이도록). */
(function start_member_sync() {
	var last_sync = 0;
	function sync() {
		if (!uses_member_data() || Date.now() - last_sync < 5000) return;
		last_sync = Date.now();
		member_refresh().then(function () { render_member_notice(""); }, function (error) {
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
	document.addEventListener("visibilitychange", function () { if (!document.hidden) sync(); });
	window.addEventListener("online", function () { last_sync = 0; sync(); });
	/* 내 QR 화면을 켜 둔 채로 입구에서 찍히면 곧 반영되게 20초마다 확인합니다. */
	if (/visitor\.html$/.test(location.pathname)) window.setInterval(function () { if (!document.hidden) sync(); }, 20000);
})();
