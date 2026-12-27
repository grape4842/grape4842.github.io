// 홈 화면에 추가 안내(home_screen.html)와 인터넷 없이 QR 열기(sw.js 등록).
// common.js 다음, member_server.js 뒤에 불러옵니다.
var home_app_i18n = {
	ko: {
		hs_title: "홈 화면에 추가",
		hs_lead: "홈 화면에 추가하면 앱처럼 한 번에 열리고, 인터넷이 없어도 내 QR이 나옵니다. 스토어에서 설치하지 않아도 됩니다.",
		hs_done: "홈 화면 앱으로 열려 있습니다. 더 하실 일이 없습니다.",
		hs_ready: "인터넷이 없어도 내 QR이 열리도록 준비되었습니다.",
		hs_ready_no_pass: "화면은 준비되었습니다. 등록하거나 로그인하면 인터넷이 없어도 내 QR이 나옵니다.",
		hs_preparing: "인터넷 없이도 열리도록 준비하고 있습니다.",
		hs_unsupported: "이 브라우저에서는 인터넷이 없으면 QR이 열리지 않을 수 있습니다. Safari나 Chrome으로 열어 주세요.",
		hs_iphone: "iPhone·iPad", hs_iphone_1: "Safari로 이 화면을 엽니다. 카카오톡 안에서 열었다면 먼저 Safari로 여세요.",
		hs_iphone_2: "공유 버튼(네모에서 위로 나가는 화살표)을 누릅니다. 보이지 않으면 ··· 버튼을 먼저 누르세요.",
		hs_iphone_3: "「홈 화면에 추가」를 누르고 「추가」를 누릅니다. 「웹 앱으로 열기」가 보이면 켜 두세요.",
		hs_iphone_4: "홈 화면의 새 아이콘으로 열어 한 번 더 로그인합니다. iPhone은 Safari와 홈 화면 앱의 저장 정보가 따로입니다.",
		hs_iphone_note: "미리 「간편 로그인 연결」을 해 두거나 「패스 옮기기」에서 코드를 만들어 두면 4번을 바로 할 수 있습니다.",
		hs_android: "Android", hs_android_1: "Chrome이나 삼성 인터넷으로 이 화면을 엽니다.",
		hs_android_2: "브라우저 메뉴에서 「홈 화면에 추가」 또는 「앱 설치」를 누릅니다.",
		hs_android_3: "홈 화면의 새 아이콘으로 엽니다.",
		hs_install: "지금 추가하기", hs_installed: "홈 화면에 추가했습니다.",
		mb_offline_ok: "이 QR은 그대로 보여 주시면 됩니다."
	},
	en: {
		hs_title: "Add to Home Screen",
		hs_lead: "Once added, it opens like an app in one tap, and your QR appears even without internet. No store download is needed.",
		hs_done: "You are using the Home Screen app. There is nothing more to do.",
		hs_ready: "Your QR is ready to open without internet.",
		hs_ready_no_pass: "The screens are ready. Register or log in, and your QR will open even without internet.",
		hs_preparing: "Getting ready to open without internet.",
		hs_unsupported: "In this browser, your QR may not open without internet. Please use Safari or Chrome.",
		hs_iphone: "iPhone and iPad", hs_iphone_1: "Open this page in Safari. If you opened it inside another app, switch to Safari first.",
		hs_iphone_2: "Tap the Share button (a square with an arrow pointing up). If you don't see it, tap ··· first.",
		hs_iphone_3: "Tap Add to Home Screen, then Add. If you see Open as Web App, keep it on.",
		hs_iphone_4: "Open the new icon on your Home Screen and log in once more. iPhone keeps Safari and Home Screen app data separate.",
		hs_iphone_note: "Link an account or create a transfer code beforehand to finish step 4 right away.",
		hs_android: "Android", hs_android_1: "Open this page in Chrome or Samsung Internet.",
		hs_android_2: "In the browser menu, tap Add to Home screen or Install app.",
		hs_android_3: "Open the new icon on your home screen.",
		hs_install: "Add now", hs_installed: "Added to your home screen.",
		mb_offline_ok: "You can still show this QR."
	},
	ja: {
		hs_title: "ホーム画面に追加",
		hs_lead: "ホーム画面に追加すると、アプリのように一度で開き、インターネットがなくても自分のQRが表示されます。ストアからのインストールは不要です。",
		hs_done: "ホーム画面のアプリで開いています。ほかに必要な操作はありません。",
		hs_ready: "インターネットがなくても自分のQRが開けます。",
		hs_ready_no_pass: "画面の準備ができました。登録またはログインすると、インターネットがなくても自分のQRが表示されます。",
		hs_preparing: "インターネットなしでも開けるように準備しています。",
		hs_unsupported: "このブラウザーでは、インターネットがないとQRが開かないことがあります。SafariまたはChromeで開いてください。",
		hs_iphone: "iPhone・iPad", hs_iphone_1: "Safariでこの画面を開きます。ほかのアプリの中で開いた場合は、先にSafariで開いてください。",
		hs_iphone_2: "共有ボタン（四角から上向きの矢印）を押します。見えないときは、先に ··· を押してください。",
		hs_iphone_3: "「ホーム画面に追加」を押し、「追加」を押します。「Webアプリとして開く」が表示されたら、オンのままにしてください。",
		hs_iphone_4: "ホーム画面の新しいアイコンから開き、もう一度ログインします。iPhoneではSafariとホーム画面のアプリの保存情報が別々です。",
		hs_iphone_note: "先にアカウントを連携するか、引き継ぎコードを作っておくと、4番がすぐに終わります。",
		hs_android: "Android", hs_android_1: "ChromeまたはSamsung Internetでこの画面を開きます。",
		hs_android_2: "ブラウザーのメニューで「ホーム画面に追加」または「アプリをインストール」を押します。",
		hs_android_3: "ホーム画面の新しいアイコンから開きます。",
		hs_install: "今すぐ追加", hs_installed: "ホーム画面に追加しました。",
		mb_offline_ok: "このQRはそのまま見せていただけます。"
	},
	"zh-TW": {
		hs_title: "加入主畫面",
		hs_lead: "加入主畫面後，就能像 App 一樣一按即開，沒有網路也能顯示我的 QR。不需要從商店安裝。",
		hs_done: "目前是以主畫面 App 開啟，不需要再做其他動作。",
		hs_ready: "已準備好，沒有網路也能開啟我的 QR。",
		hs_ready_no_pass: "畫面已準備好。登記或登入後，沒有網路也能顯示我的 QR。",
		hs_preparing: "正在準備離線開啟。",
		hs_unsupported: "在此瀏覽器中，沒有網路時可能無法開啟 QR。請使用 Safari 或 Chrome。",
		hs_iphone: "iPhone・iPad", hs_iphone_1: "用 Safari 開啟此畫面。若在其他 App 內開啟，請先改用 Safari。",
		hs_iphone_2: "點「分享」按鈕（方框加向上箭頭）。若看不到，請先點 ···。",
		hs_iphone_3: "點「加入主畫面」，再點「加入」。若看到「以網頁 App 開啟」，請保持開啟。",
		hs_iphone_4: "從主畫面的新圖示開啟，再登入一次。iPhone 的 Safari 與主畫面 App 分開儲存資料。",
		hs_iphone_note: "事先連結帳號或建立轉移代碼，就能立即完成第 4 步。",
		hs_android: "Android", hs_android_1: "用 Chrome 或三星瀏覽器開啟此畫面。",
		hs_android_2: "在瀏覽器選單點「加到主畫面」或「安裝應用程式」。",
		hs_android_3: "從主畫面的新圖示開啟。",
		hs_install: "立即加入", hs_installed: "已加入主畫面。",
		mb_offline_ok: "仍可直接出示此 QR。"
	},
	"zh-CN": {
		hs_title: "添加到主屏幕",
		hs_lead: "添加到主屏幕后，可以像应用一样一点即开，没有网络也能显示我的 QR。无需从商店安装。",
		hs_done: "当前正以主屏幕应用打开，无需其他操作。",
		hs_ready: "已准备好，没有网络也能打开我的 QR。",
		hs_ready_no_pass: "画面已准备好。登记或登录后，没有网络也能显示我的 QR。",
		hs_preparing: "正在准备离线打开。",
		hs_unsupported: "在此浏览器中，没有网络时可能无法打开 QR。请使用 Safari 或 Chrome。",
		hs_iphone: "iPhone・iPad", hs_iphone_1: "用 Safari 打开此页面。如果是在其他应用内打开的，请先改用 Safari。",
		hs_iphone_2: "点“共享”按钮（方框加向上箭头）。如果看不到，请先点 ···。",
		hs_iphone_3: "点“添加到主屏幕”，再点“添加”。如果看到“作为网页 App 打开”，请保持开启。",
		hs_iphone_4: "从主屏幕的新图标打开，再登录一次。iPhone 的 Safari 与主屏幕应用分开保存数据。",
		hs_iphone_note: "事先关联账号或生成转移代码，就能立即完成第 4 步。",
		hs_android: "Android", hs_android_1: "用 Chrome 或三星浏览器打开此页面。",
		hs_android_2: "在浏览器菜单中点“添加到主屏幕”或“安装应用”。",
		hs_android_3: "从主屏幕的新图标打开。",
		hs_install: "立即添加", hs_installed: "已添加到主屏幕。",
		mb_offline_ok: "仍可直接出示此 QR。"
	},
	fil: {
		hs_title: "Idagdag sa Home Screen",
		hs_lead: "Kapag naidagdag, isang pindot lang para mabuksan na parang app, at lalabas ang QR mo kahit walang internet. Hindi kailangang mag-download sa store.",
		hs_done: "Gamit mo na ang app sa Home Screen. Wala ka nang kailangang gawin.",
		hs_ready: "Handa nang bumukas ang QR mo kahit walang internet.",
		hs_ready_no_pass: "Handa na ang mga screen. Magrehistro o mag-login para lumabas ang QR mo kahit walang internet.",
		hs_preparing: "Inihahanda para bumukas kahit walang internet.",
		hs_unsupported: "Sa browser na ito, maaaring hindi bumukas ang QR kapag walang internet. Gamitin ang Safari o Chrome.",
		hs_iphone: "iPhone at iPad", hs_iphone_1: "Buksan ang page na ito sa Safari. Kung nasa loob ka ng ibang app, lumipat muna sa Safari.",
		hs_iphone_2: "Pindutin ang Share (parisukat na may arrow pataas). Kung hindi makita, pindutin muna ang ···.",
		hs_iphone_3: "Pindutin ang Add to Home Screen, tapos Add. Kung may Open as Web App, hayaang naka-on.",
		hs_iphone_4: "Buksan ang bagong icon sa Home Screen at mag-login muli nang isang beses. Magkahiwalay ang naka-save na data ng Safari at ng app sa Home Screen.",
		hs_iphone_note: "Magkonekta ng account o gumawa ng transfer code bago nito para matapos agad ang hakbang 4.",
		hs_android: "Android", hs_android_1: "Buksan ang page na ito sa Chrome o Samsung Internet.",
		hs_android_2: "Sa menu ng browser, pindutin ang Add to Home screen o Install app.",
		hs_android_3: "Buksan ang bagong icon sa home screen.",
		hs_install: "Idagdag ngayon", hs_installed: "Naidagdag na sa home screen.",
		mb_offline_ok: "Maaari mo pa ring ipakita ang QR na ito."
	}
};
Object.keys(home_app_i18n).forEach(function (language) {
	if (i18n[language]) Object.assign(i18n[language], home_app_i18n[language]);
});

function is_home_screen_app() {
	return window.matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
}

(function () {
	var can_save = "serviceWorker" in navigator && "caches" in window && window.isSecureContext;
	var install_event = null;
	var status_node = document.getElementById("home_screen_status");
	var install_button = document.getElementById("home_screen_install");

	function show(key) {
		if (!status_node) return;
		status_node.setAttribute("data-i18n", key);
		status_node.textContent = t(key);
	}
	/* 지금 화면이 실제로 쓴 글꼴·그림을 저장 목록에 더합니다. */
	function save_used_files(registration) {
		var worker = registration.active;
		if (!worker) return;
		var urls = performance.getEntriesByType("resource").map(function (entry) { return entry.name; });
		worker.postMessage({ type: "save_files", urls: urls });
	}
	function start_saving() {
		if (!can_save) { show("hs_unsupported"); return; }
		show("hs_preparing");
		/* 첫 저장이 실패하면 ready가 오지 않으므로 그때는 「준비 중」 대신 지원 안내를 보입니다. */
		navigator.serviceWorker.register("sw.js").then(function (registration) {
			var worker = registration.installing;
			if (worker && !registration.active) worker.addEventListener("statechange", function () {
				if (worker.state === "redundant") show("hs_unsupported");
			});
			return navigator.serviceWorker.ready;
		}).then(function (registration) {
			show(member_link() ? "hs_ready" : "hs_ready_no_pass");
			save_used_files(registration);
			if (is_home_screen_app() && navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(function () {});
		}).catch(function () { show("hs_unsupported"); });
	}
	window.addEventListener("beforeinstallprompt", function (event) {
		if (!install_button) return;
		event.preventDefault();
		install_event = event;
		install_button.hidden = false;
	});
	window.addEventListener("appinstalled", function () {
		if (install_button) install_button.hidden = true;
		if (status_node) write_status(document.querySelector("[data-status]"), t("hs_installed"));
	});
	document.addEventListener("DOMContentLoaded", function () {
		var is_app = is_home_screen_app();
		var link = document.getElementById("home_screen_link");
		if (link) link.hidden = is_app;
		if (status_node) {
			document.getElementById("home_screen_done").hidden = !is_app;
			document.getElementById("home_screen_steps").hidden = is_app;
			/* 쓰는 기기의 방법을 먼저 보여 줍니다. */
			if (/Android/i.test(navigator.userAgent)) {
				var android = document.getElementById("home_screen_android");
				android.parentNode.insertBefore(android, android.parentNode.firstElementChild);
			}
			install_button.addEventListener("click", function () {
				if (!install_event) return;
				install_event.prompt();
				install_event = null;
				install_button.hidden = true;
			});
		}
	});
	window.addEventListener("load", start_saving);
})();
