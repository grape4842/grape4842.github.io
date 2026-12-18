// 공통 동작: 언어, 글자 크기, 화면 모드, 편의 설정을 모든 페이지에 똑같이 적용합니다.
// 문구를 고칠 때는 각 .html 파일(공통 영역은 js/include.js)의 한국어 문구와 아래 ja 번역을 함께 고치세요.
var i18n_ja = {
	skip: "本文へ移動",
	demo_badge: "QR出席試作品・デモデータ",
	menu_label: "メインメニュー",
	menu_home: "最初",
	menu_visitor: "訪問者パス",
	menu_scanner: "現場スキャナー",
	menu_admin: "管理者名簿",
	menu_settings: "設定",
	footer: "試作品です。実際の個人情報を入れないでください。",
	home_title: "QR出席試作品",
	home_lead: "訪問者パス、現場スキャナー、管理者名簿を一度に見せる試作品です。",
	home_visitor_desc: "入口で見せるQRと出席スタンプを確認します。",
	home_scanner_desc: "QRを読み取って出席を処理します。デモスキャンもできます。",
	home_admin_desc: "登録された方と累計出席を確認します。",
	home_settings_desc: "言語、文字サイズ、画面モードを変更します。",
	visitor_lead: "入口で下のQRを見せてください。QRには個人情報なしで出席トークンだけが入っています。",
	visitor_select: "デモパス選択",
	visitor_stamps: "出席スタンプ",
	visitor_stamps_desc: "最近の出席をスタンプで表示します。",
	scanner_lead: "行事を選んでQRをスキャンしてください。カメラがなければデモスキャンで試せます。",
	scanner_event: "行事",
	scanner_demo_person: "デモスキャンする方",
	scanner_demo_button: "デモスキャン",
	scanner_camera_button: "カメラをオン",
	admin_lead: "電話番号は隠して表示します。CSVにも電話番号は入れません。",
	admin_csv: "CSVダウンロード",
	admin_reset: "デモデータ初期化",
	admin_name: "名前",
	admin_birth: "生年月日",
	admin_phone: "電話番号",
	admin_status: "状態",
	admin_count: "累計出席",
	admin_register: "新規登録",
	admin_register_button: "登録する",
	settings_lead: "変更する項目を押してください。",
	settings_list_label: "設定項目",
	settings_back: "設定",
	settings_language: "言語",
	settings_language_label: "表示言語",
	settings_font: "文字サイズ",
	settings_font_label: "文字サイズ段階",
	settings_font_system: "端末に合わせる",
	settings_font_family: "フォント",
	settings_font_ud: "KoddiUD オンゴシック",
	settings_mode: "画面モード",
	settings_mode_label: "明るい画面と暗い画面",
	settings_mode_system: "端末の設定に従う",
	settings_mode_light: "明るく",
	settings_mode_dark: "暗く",
	settings_access: "便利設定",
	settings_auto_open: "起動時にQRをすぐ表示",
	settings_boost: "QR表示時に画面を明るく",
	settings_vibration: "出席時に振動",
	settings_font_hint: "100%から175%まで5%ずつ調整できます。",
	settings_font_minus: "文字サイズを5%小さく",
	settings_font_plus: "文字サイズを5%大きく",
	settings_font_input: "文字サイズ（パーセント）",
	settings_font_preview: "プレビュー：天苑宮天承大教会 礼拝案内",
	settings_value_on: "項目中",
	settings_value_suffix: "個オン"
};

function load_prefs() {
	var defaults = { language: "ko", font_scale: "system", font_scale_manual: 100, font_family: "ud", theme: "system", auto_open_pass: true, boost_brightness: true, vibration: true };
	try {
		var raw = localStorage.getItem(app_config.prefs_key);
		if (raw) {
			var parsed = JSON.parse(raw);
			for (var key in defaults) {
				if (parsed[key] !== undefined) defaults[key] = parsed[key];
			}
		}
	} catch (error) {
		// 저장값이 깨졌으면 기본값을 씁니다.
	}
	/* 이전 버전 저장값(배율 숫자)을 수동 퍼센트로 옮깁니다. */
	if (defaults.font_scale !== "system" && defaults.font_scale !== "manual") {
		defaults.font_scale_manual = normalize_font_percent(Number(defaults.font_scale) * 100);
		defaults.font_scale = "manual";
	}
	defaults.font_scale_manual = normalize_font_percent(defaults.font_scale_manual);
	return defaults;
}

/* 글자 크기 수동값: 100~175%, 5% 단위로 맞춥니다. 최소 1rem(100%) 아래로는 줄이지 않습니다. */
function normalize_font_percent(value) {
	var percent = Math.round(Number(value) / 5) * 5;
	if (!isFinite(percent)) percent = 100;
	return Math.min(175, Math.max(100, percent));
}

function save_prefs(prefs) {
	try {
		localStorage.setItem(app_config.prefs_key, JSON.stringify(prefs));
	} catch (error) {
		// 저장 공간이 없어도 화면 동작은 계속합니다.
	}
}

function apply_prefs(prefs) {
	document.documentElement.lang = prefs.language;
	var dark = prefs.theme === "dark" || (prefs.theme === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches);
	document.documentElement.setAttribute("data-theme", dark ? "dark" : "light");
	document.documentElement.setAttribute("data-font-family", prefs.font_family);
	/* 기준은 100% = 16px 고정입니다. 기기에 맞춤(system)은 이 고정 기준 100%를 뜻합니다.
	   웹에서는 기기 글자 크기를 읽을 수 없어, 기준이 흔들리지 않도록 고정합니다. */
	document.documentElement.style.setProperty("--qr_font_scale", prefs.font_scale === "system" ? "1" : String(normalize_font_percent(prefs.font_scale_manual) / 100));
	var nodes = document.querySelectorAll("[data-i18n]");
	for (var i = 0; i < nodes.length; i++) {
		var key = nodes[i].getAttribute("data-i18n");
		if (!nodes[i].dataset.ko_text) nodes[i].dataset.ko_text = nodes[i].textContent;
		nodes[i].textContent = prefs.language === "ja" && i18n_ja[key] ? i18n_ja[key] : nodes[i].dataset.ko_text;
	}
	var aria_nodes = document.querySelectorAll("[data-i18n-aria]");
	for (var k = 0; k < aria_nodes.length; k++) {
		var aria_key = aria_nodes[k].getAttribute("data-i18n-aria");
		if (!aria_nodes[k].dataset.ko_aria) aria_nodes[k].dataset.ko_aria = aria_nodes[k].getAttribute("aria-label");
		aria_nodes[k].setAttribute("aria-label", prefs.language === "ja" && i18n_ja[aria_key] ? i18n_ja[aria_key] : aria_nodes[k].dataset.ko_aria);
	}
	var org_nodes = document.querySelectorAll("[data-org-name]");
	for (var j = 0; j < org_nodes.length; j++) {
		org_nodes[j].textContent = app_config.organization_name;
	}
}

function set_status(message) {
	var node = document.querySelector("[data-status]");
	if (node) node.textContent = message;
}

apply_prefs(load_prefs());

/* 실제 서버 연결 상태 확인: 실패하거나 초기화가 안 됐으면 데모 데이터로 동작함을 표시합니다. */
(function check_api_status() {
	if (!app_config.api_base_url) return;
	fetch(app_config.api_base_url + "/api/health", { headers: { "Accept": "application/json" } })
		.then(function (response) { return response.json(); })
		.then(function (data) {
			var badge = document.querySelector(".demo_badge");
			if (!badge) return;
			badge.removeAttribute("data-i18n");
			badge.textContent = data && data.ok && data.initialized
				? "서버 연결됨 · 실제 데이터"
				: "서버 연결됨 · 초기 설정 전이라 데모 데이터로 동작합니다";
		})
		.catch(function () {
			var badge = document.querySelector(".demo_badge");
			if (badge) { badge.removeAttribute("data-i18n"); badge.textContent = "서버 연결 실패 · 데모 데이터로 동작합니다"; }
		});
})();

/* 관리자가 저장한 테마 색상 하나를 읽어 전체 UI에 반영합니다.
   밝기 단계는 CSS color-mix가 자동 계산합니다. 기본값은 --csw_purple입니다. */
(function apply_saved_theme_color() {
	try {
		var raw = localStorage.getItem(app_config.storage_key + "_admin_aux_v1");
		if (!raw) return;
		var aux = JSON.parse(raw);
		var hex = aux && aux.branding && aux.branding.theme_hex;
		if (/^#[0-9A-Fa-f]{6}$/.test(hex || "")) {
			document.documentElement.style.setProperty("--qr_theme_base", hex.toUpperCase());
		}
	} catch (error) { /* 저장값이 깨져 있으면 기본 브랜드 컬러를 씁니다. */ }
})();
