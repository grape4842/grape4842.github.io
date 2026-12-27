// 승인 알림 켜기·끄기(settings_notice.html). 서버는 server/src/notices.ts, 도착한 알림을 띄우는 곳은 sw.js 입니다.
// - 식구님: 등록이나 정보 수정이 승인되면. 소유자·매니저: 승인을 기다리는 분이 생기면.
// - 켜져 있는지는 이 브라우저의 알림 주소가 서버에 있는지로 봅니다(다른 분이 로그인하면 꺼진 것으로 보입니다).
(function () {
	var texts = {
		ko: {
			nt_member: "승인 알림 받기", nt_member_hint: "등록이나 정보 수정이 승인되면 이 기기로 알려 드립니다. 알림에 이름은 나오지 않습니다.",
			nt_on: "알림을 켰습니다.", nt_off: "알림을 껐습니다.",
			nt_ios: "아이폰과 아이패드에서는 홈 화면에 추가한 앱에서만 알림을 받을 수 있습니다. 추가한 뒤 새 아이콘으로 열어 켜 주세요.",
			nt_ios_link: "홈 화면에 추가하는 방법",
			nt_unsupported: "이 브라우저에서는 알림을 받을 수 없습니다. Chrome이나 삼성 인터넷에서 열어 주세요.",
			nt_denied: "이 사이트의 알림이 막혀 있습니다. 브라우저나 휴대폰 설정에서 알림을 허용한 뒤 다시 켜 주세요.",
			nt_failed: "알림을 켜지 못했습니다. 잠시 후 다시 시도해 주세요.",
			nt_brave: "알림을 켜지 못했습니다. Brave는 설정의 「개인정보 보호 및 보안」에서 「푸시 메시징에 Google 서비스 사용」을 켠 뒤 다시 시도해 주세요.",
			nt_login: "로그인하면 알림을 켤 수 있습니다.", nt_demo: "시연에서는 알림을 보내지 않습니다."
		},
		en: {
			nt_member: "Approval notifications", nt_member_hint: "We'll notify this device when your registration or changes are approved. Your name is never shown in the notification.",
			nt_on: "Notifications are on.", nt_off: "Notifications are off.",
			nt_ios: "On iPhone and iPad, notifications work only in the app added to your Home Screen. Add it, open it from the new icon, then turn this on.",
			nt_ios_link: "How to add to Home Screen",
			nt_unsupported: "This browser can't receive notifications. Open this page in Chrome or Samsung Internet.",
			nt_denied: "Notifications are blocked for this site. Allow them in your browser or phone settings, then try again.",
			nt_failed: "Couldn't turn on notifications. Please try again later.",
			nt_brave: "Couldn't turn on notifications. In Brave, go to Settings > Privacy and security, turn on \"Use Google services for push messaging\", then try again.",
			nt_login: "Log in to turn on notifications.", nt_demo: "Notifications aren't sent in the demo."
		},
		ja: {
			nt_member: "承認の通知を受け取る", nt_member_hint: "登録や情報の変更が承認されると、この端末にお知らせします。通知に名前は表示されません。",
			nt_on: "通知をオンにしました。", nt_off: "通知をオフにしました。",
			nt_ios: "iPhoneとiPadでは、ホーム画面に追加したアプリでのみ通知を受け取れます。追加後、新しいアイコンから開いてオンにしてください。",
			nt_ios_link: "ホーム画面に追加する方法",
			nt_unsupported: "このブラウザでは通知を受け取れません。ChromeまたはSamsung Internetで開いてください。",
			nt_denied: "このサイトの通知がブロックされています。ブラウザまたは端末の設定で許可してから、もう一度お試しください。",
			nt_failed: "通知をオンにできませんでした。しばらくしてからもう一度お試しください。",
			nt_brave: "通知をオンにできませんでした。Braveの設定の「プライバシーとセキュリティ」で、プッシュ通知にGoogleのサービスを使う設定をオンにしてからお試しください。",
			nt_login: "ログインすると通知をオンにできます。", nt_demo: "デモでは通知を送りません。"
		},
		"zh-TW": {
			nt_member: "接收核准通知", nt_member_hint: "註冊或資料修改獲得核准時，會通知此裝置。通知中不會顯示姓名。",
			nt_on: "已開啟通知。", nt_off: "已關閉通知。",
			nt_ios: "在 iPhone 和 iPad 上，只有加入主畫面的 App 才能接收通知。加入後，請從新圖示開啟並打開此設定。",
			nt_ios_link: "如何加入主畫面",
			nt_unsupported: "此瀏覽器無法接收通知。請使用 Chrome 或三星瀏覽器開啟。",
			nt_denied: "此網站的通知已被封鎖。請在瀏覽器或手機設定中允許通知後再試一次。",
			nt_failed: "無法開啟通知。請稍後再試。",
			nt_brave: "無法開啟通知。請在 Brave 設定的「隱私權和安全性」中，開啟使用 Google 服務傳送推播訊息的選項後再試一次。",
			nt_login: "登入後即可開啟通知。", nt_demo: "示範模式不會傳送通知。"
		},
		"zh-CN": {
			nt_member: "接收批准通知", nt_member_hint: "注册或资料修改获得批准时，会通知此设备。通知中不会显示姓名。",
			nt_on: "已开启通知。", nt_off: "已关闭通知。",
			nt_ios: "在 iPhone 和 iPad 上，只有添加到主屏幕的 App 才能接收通知。添加后，请从新图标打开并开启此设置。",
			nt_ios_link: "如何添加到主屏幕",
			nt_unsupported: "此浏览器无法接收通知。请使用 Chrome 或三星浏览器打开。",
			nt_denied: "此网站的通知已被阻止。请在浏览器或手机设置中允许通知后重试。",
			nt_failed: "无法开启通知。请稍后重试。",
			nt_brave: "无法开启通知。请在 Brave 设置的“隐私和安全”中，开启使用 Google 服务推送消息的选项后重试。",
			nt_login: "登录后即可开启通知。", nt_demo: "演示模式不会发送通知。"
		},
		fil: {
			nt_member: "Abiso kapag naaprubahan", nt_member_hint: "Aabisuhan ang device na ito kapag naaprubahan ang rehistro o pagbabago mo. Hindi lalabas ang pangalan mo sa abiso.",
			nt_on: "Naka-on na ang mga abiso.", nt_off: "Naka-off na ang mga abiso.",
			nt_ios: "Sa iPhone at iPad, gumagana lang ang abiso sa app na idinagdag sa Home Screen. Idagdag ito, buksan mula sa bagong icon, at i-on ito.",
			nt_ios_link: "Paano idagdag sa Home Screen",
			nt_unsupported: "Hindi makakatanggap ng abiso ang browser na ito. Buksan ito sa Chrome o Samsung Internet.",
			nt_denied: "Naka-block ang mga abiso para sa site na ito. Payagan sa settings ng browser o phone, tapos subukan ulit.",
			nt_failed: "Hindi na-on ang mga abiso. Subukan ulit mamaya.",
			nt_brave: "Hindi na-on ang mga abiso. Sa Brave, pumunta sa Settings > Privacy and security, i-on ang \"Use Google services for push messaging\", tapos subukan ulit.",
			nt_login: "Mag-login para ma-on ang mga abiso.", nt_demo: "Walang ipinapadalang abiso sa demo."
		}
	};
	Object.keys(texts).forEach(function (language) {
		if (i18n[language]) Object.assign(i18n[language], texts[language]);
	});

	var toggle = document.getElementById("notice_toggle");
	var help = document.getElementById("notice_help");
	var is_admin = document.getElementById("notice_admin_hint").hidden === false;
	var path = is_admin ? "/api/admin/notice" : "/api/pass/me/notice";
	var public_key = "";
	function api(options) { return is_admin ? admin_api(path, options) : member_api(path, options); }

	function show_help(key, with_link) {
		help.setAttribute("data-i18n", key);
		help.textContent = t(key);
		help.hidden = false;
		document.getElementById("notice_ios_link").hidden = !with_link;
	}
	function is_ios() {
		return /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
	}
	function is_supported() {
		return "serviceWorker" in navigator && "PushManager" in window && "Notification" in window && window.isSecureContext;
	}
	function key_bytes(text) {
		return Uint8Array.from(atob(text.replace(/-/g, "+").replace(/_/g, "/")), function (letter) { return letter.charCodeAt(0); });
	}
	/* 알림을 받을 일꾼(sw.js). 관리자 화면만 쓴 기기에는 아직 없을 수 있어 여기서도 등록합니다. */
	function worker() {
		return navigator.serviceWorker.register("sw.js").then(function () { return navigator.serviceWorker.ready; });
	}
	function subscribe(registration) {
		var options = { userVisibleOnly: true, applicationServerKey: key_bytes(public_key) };
		return registration.pushManager.subscribe(options).catch(function (error) {
			if (error.name !== "InvalidStateError") throw error;
			/* 서버를 옮겨 열쇠가 바뀐 경우: 옛 주소를 버리고 새로 받습니다. */
			return registration.pushManager.getSubscription().then(function (old) { return old && old.unsubscribe(); })
				.then(function () { return registration.pushManager.subscribe(options); });
		});
	}
	function turn_on() {
		/* 권한 창은 누른 직후에만 뜨므로 가장 먼저 부릅니다. */
		return Notification.requestPermission().then(function (permission) {
			if (permission !== "granted") throw new Error("denied");
			return worker();
		}).then(subscribe).then(function (subscription) {
			var data = subscription.toJSON();
			return api({ method: "PUT", body: { endpoint: data.endpoint, p256dh: data.keys.p256dh, auth: data.keys.auth, locale: load_prefs().language } });
		});
	}
	/* 식구님과 관리자가 한 브라우저의 주소를 함께 쓰므로, 끌 때는 서버에서 내 것만 지웁니다. */
	function turn_off() {
		return navigator.serviceWorker.getRegistration().then(function (registration) {
			return registration ? registration.pushManager.getSubscription() : null;
		}).then(function (subscription) {
			if (subscription) return api({ method: "DELETE", body: { endpoint: subscription.endpoint } });
		});
	}
	function on_change() {
		var turning_on = toggle.checked;
		toggle.disabled = true;
		(turning_on ? turn_on() : turn_off()).then(function () {
			help.hidden = true;
			set_status(t(turning_on ? "nt_on" : "nt_off"));
		}).catch(function (error) {
			toggle.checked = !turning_on;
			if (error.message === "denied") show_help("nt_denied");
			var message = error.message === "denied" ? t("nt_denied")
				: error.status !== undefined ? error.message
				: t(navigator.brave ? "nt_brave" : "nt_failed");
			set_status(message, "error");
		}).then(function () {
			toggle.disabled = false;
			toggle.focus();
		});
	}

	/* 로그인한 분의 지금 상태를 보여 줍니다. */
	(function start() {
		apply_prefs(load_prefs());
		var session = admin_session_get();
		if (admin_session_is_demo()) return show_help("nt_demo");
		if (is_admin ? !session : !member_link()) return show_help("nt_login");
		if (!is_supported()) return is_ios() ? show_help("nt_ios", true) : show_help("nt_unsupported");
		if (Notification.permission === "denied") show_help("nt_denied");
		Promise.all([api(), navigator.serviceWorker.getRegistration().then(function (registration) {
			return registration ? registration.pushManager.getSubscription() : null;
		})]).then(function (results) {
			public_key = results[0].public_key;
			toggle.checked = Boolean(results[1]) && Notification.permission === "granted" && results[0].endpoints.indexOf(results[1].endpoint) >= 0;
			toggle.disabled = false;
			toggle.addEventListener("change", on_change);
		}).catch(function (error) { set_status(error.message, "error"); });
	})();
})();
