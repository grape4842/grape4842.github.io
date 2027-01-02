// 관리자 로그인 상태 (모든 페이지에서 config.js 바로 다음에 불러옵니다)
// ---------------------------------------------------------------------
// - 로그인은 이 탭(sessionStorage)에만 저장합니다. 브라우저·탭을 닫으면 로그아웃됩니다.
// - 아무 조작이 없으면 자동 로그아웃합니다. 기본 1시간, 계정마다 30분 단위로 최대 5시간까지 정할 수 있습니다.
//   5분 전에 알리고, 화면 위 「로그인 연장」 버튼으로 언제든 다시 늘릴 수 있습니다.
// - 「시연으로 둘러보기」는 서버에 연결하지 않고 이 브라우저의 시연 데이터만 씁니다.
// - 실제 데이터(서버 모드)는 로그인한 관리자 화면에서만 불러오고, 이 탭에만 둡니다.
//
// 수정 위치 안내
// - 자동 로그아웃 기본 시간·고를 수 있는 범위: admin_session_minutes_*
//   (서버 server/src/db.ts의 ADMIN_SESSION_MINUTES_* 와 같게 둡니다)
// - 어느 페이지에 로그인이 필요한지: admin_page_rule(), 스캐너 화면은 scanner_page_rule()
// - 역할 이름: admin_role_labels

var admin_session_key = "ffwpu_admin_session";
var admin_data_key = "ffwpu_admin_data";
var admin_session_minutes_default = 60;
var admin_session_minutes_min = 30;
var admin_session_minutes_max = 300;
var admin_session_minutes_step = 30;
var admin_idle_warning_seconds = 300;
var admin_ping_minutes = 5;
var admin_role_labels = { owner: "소유자", manager: "매니저", scanner: "스캐너", demo: "시연" };

// 저장·읽기 ------------------------------------------------------------
function admin_session_get() {
	try {
		var raw = sessionStorage.getItem(admin_session_key);
		var session = raw ? JSON.parse(raw) : null;
		if (!session || (session.mode !== "server" && session.mode !== "demo")) return null;
		if (session.mode === "server" && (!session.token || new Date(session.expires_at).getTime() <= Date.now())) return null;
		return session;
	} catch (error) {
		return null;
	}
}

function admin_session_save(session) {
	session.last_active = Date.now();
	try { sessionStorage.setItem(admin_session_key, JSON.stringify(session)); } catch (error) {}
}

function admin_session_clear() {
	try {
		sessionStorage.removeItem(admin_session_key);
		sessionStorage.removeItem(admin_data_key);
	} catch (error) {}
}

function admin_session_is_server() {
	var session = admin_session_get();
	return Boolean(session && session.mode === "server");
}

function admin_session_is_demo() {
	var session = admin_session_get();
	return Boolean(session && session.mode === "demo");
}

/* 관리자 보조 데이터 저장소: 실제 데이터일 때는 이 탭에만, 시연일 때는 이 브라우저에 둡니다. */
function admin_storage() {
	return admin_session_is_server() ? sessionStorage : localStorage;
}

function admin_role_label(role) {
	return admin_role_labels[role] || role || "";
}

/* 로그인 시간 막대와 알림 문구(한국어). 관리자 화면은 한국어만 쓰고, 스캐너 화면은 scanner_i18n.js의 같은 키로 지금 언어를 보여 줍니다. */
var admin_session_texts = {
	ss_demo: "시연 데이터",
	ss_live: "실제 데이터 · {name}",
	ss_extend: "로그인 연장",
	ss_left: "자동 로그아웃까지 약 {time}",
	ss_hours: "{count}시간",
	ss_minutes: "{count}분",
	ss_soon: "곧 자동으로 로그아웃됩니다",
	ss_soon_body: "개인정보 보호를 위해 {time} 동안 사용하지 않으면 로그아웃합니다. 약 {left} 남았습니다. 계속 쓰시려면 「로그인 연장」을 눌러 주세요.",
	ss_leave: "지금 로그아웃",
	ss_extended: "로그인을 연장했습니다. {time} 동안 사용하지 않으면 로그아웃합니다.",
	ss_extend_failed: "로그인을 연장하지 못했습니다.",
	ss_ended: "로그인이 끝났습니다. 다시 로그인해 주세요."
};
function admin_session_text(key, vars) {
	var translated = typeof scanner_i18n === "undefined" ? null : scanner_i18n[current_language()];
	return ((translated && translated[key]) || admin_session_texts[key]).replace(/\{(\w+)\}/g, function (match, name) { return vars[name]; });
}

// 자동 로그아웃 시간 ------------------------------------------------------
function admin_is_valid_session_minutes(value) {
	return typeof value === "number" && value % 1 === 0
		&& value >= admin_session_minutes_min && value <= admin_session_minutes_max
		&& value % admin_session_minutes_step === 0;
}

/* 이 로그인 계정의 자동 로그아웃 시간(분). 값이 없거나 이상하면 기본 1시간. */
function admin_session_limit_minutes(session) {
	var value = session && session.admin ? Number(session.admin.session_minutes) : NaN;
	return admin_is_valid_session_minutes(value) ? value : admin_session_minutes_default;
}

/* 90 → "1시간 30분" */
function admin_format_minutes(minutes) {
	var hours = Math.floor(minutes / 60);
	var rest = minutes % 60;
	var parts = [];
	if (hours) parts.push(admin_session_text("ss_hours", { count: hours }));
	if (rest || !hours) parts.push(admin_session_text("ss_minutes", { count: rest }));
	return parts.join(" ").replace("時間 ", "時間"); /* 일본어는 시간과 분을 붙여 씁니다 */
}

/* 고를 수 있는 시간 목록 [[30, "30분"], … [300, "5시간"]] — 이름·비밀번호·자동 로그아웃·관리자 계정 화면이 같이 씁니다. */
function admin_session_minute_options() {
	var out = [];
	for (var m = admin_session_minutes_min; m <= admin_session_minutes_max; m += admin_session_minutes_step) {
		out.push([m, admin_format_minutes(m) + (m === admin_session_minutes_default ? " (기본)" : "")]);
	}
	return out;
}

/* <select>에 시간 목록을 채웁니다. */
function admin_fill_session_select(select, value) {
	select.innerHTML = "";
	admin_session_minute_options().forEach(function (pair) {
		var option = document.createElement("option");
		option.value = String(pair[0]);
		option.textContent = pair[1];
		select.appendChild(option);
	});
	select.value = String(admin_is_valid_session_minutes(value) ? value : admin_session_minutes_default);
}

/* 이 탭의 로그인 정보에 내 자동 로그아웃 시간을 적어 둡니다(설정 화면에서 바꿨을 때). */
function admin_session_set_minutes(minutes) {
	var session = admin_session_get();
	if (!session || !admin_is_valid_session_minutes(minutes)) return;
	session.admin.session_minutes = minutes;
	admin_session_save(session);
	admin_update_session_timer();
}

// 서버 호출 ------------------------------------------------------------
function admin_api(path, options) {
	var session = admin_session_get();
	var opts = options || {};
	var headers = { "Accept": "application/json" };
	if (opts.body !== undefined) headers["Content-Type"] = "application/json";
	if (session && session.mode === "server") headers["Authorization"] = "Bearer " + session.token;
	if (!app_config.api_base_url) return Promise.reject(admin_api_error(0, "NO_SERVER", "서버 주소가 설정되어 있지 않습니다."));
	return fetch(app_config.api_base_url + path, {
		method: opts.method || "GET",
		headers: headers,
		body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined
	}).then(function (response) {
		return response.json().catch(function () { return {}; }).then(function (data) {
			if (response.ok) return data;
			if (response.status === 401 && session && session.mode === "server" && !opts.allow_401) {
				admin_logout("expired");
			}
			if (data.error === "REAUTH_REQUIRED") return reauth_run("admin").then(function () { return admin_api(path, options); });
			throw admin_api_error(response.status, data.error || "HTTP_" + response.status,
				data.message || "서버가 요청을 처리하지 못했습니다. (" + response.status + ")");
		});
	}, function () {
		throw admin_api_error(0, "NETWORK", "서버에 연결하지 못했습니다. 인터넷 연결을 확인해 주세요.");
	});
}

function admin_api_error(status, code, message) {
	var error = new Error(message);
	error.status = status;
	error.code = code;
	return error;
}

/* 로그인 성공 응답(token, expires_at, admin)을 이 탭에 저장합니다. */
function admin_session_start(login_result) {
	admin_session_save({
		mode: "server",
		token: login_result.token,
		expires_at: login_result.expires_at,
		admin: login_result.admin,
		last_ping: Date.now()
	});
}

function admin_session_start_demo() {
	try { sessionStorage.removeItem(admin_data_key); } catch (error) {}
	admin_session_save({ mode: "demo", admin: { display_name: "시연 관리자", role: "owner", email: "", session_minutes: admin_session_minutes_default } });
}

/* 실제 명단을 서버에서 받아 이 탭에 둡니다(store.js가 읽습니다). */
var admin_load_count = 0;
var admin_loaded_key = "ffwpu_admin_data_at";
function admin_load_server_data() {
	var my_turn = ++admin_load_count;
	return admin_api("/api/admin/bootstrap").then(function (data) {
		if (my_turn !== admin_load_count) return data; /* 더 나중에 받기 시작한 자료가 있으면 옛 자료로 덮지 않습니다. */
		try { sessionStorage.setItem(admin_loaded_key, String(Date.now())); } catch (error) {}
		try { sessionStorage.setItem(admin_data_key, JSON.stringify(data)); } catch (error) {}
		/* 서버 기관 정보의 테마 색을 모든 화면이 읽는 공용 저장값에 맞춥니다. */
		var org = data && data.organization;
		if (org && typeof save_theme_hex === "function" && /^#[0-9A-Fa-f]{6}$/.test(org.theme_hex || "")) save_theme_hex(org.theme_hex);
		/* 관리자가 정한 테마 색 목록도 맞춥니다(빈 목록이면 기본 7개). */
		if (org && Array.isArray(org.theme_palette) && typeof save_theme_palette === "function") save_theme_palette(org.theme_palette);
		return data;
	});
}

/* 받아 둔 명단이 오래됐으면 뒤에서 새로 받습니다. 달라졌으면 화면을 다시 열어 새 신규 등록·요청이 보이게 합니다.
   무언가 적거나 누르는 중이면 다시 열지 않고, 다음 화면부터 새 자료를 씁니다. */
function admin_keep_fresh() {
	var typed = false;
	var touched_at = 0;
	document.addEventListener("input", function () { typed = true; }, true);
	["pointerdown", "keydown"].forEach(function (name) {
		window.addEventListener(name, function () { touched_at = Date.now(); }, { capture: true, passive: true });
	});
	/* 기기의 마지막 접속 시각만 바뀐 것은 새 자료로 보지 않습니다. */
	function core(raw) {
		return JSON.stringify(JSON.parse(raw), function (key, value) { return key === "last_seen_at" ? undefined : value; });
	}
	function refresh() {
		var before = null;
		var loaded_at = 0;
		try {
			before = sessionStorage.getItem(admin_data_key);
			loaded_at = Number(sessionStorage.getItem(admin_loaded_key)) || 0;
		} catch (error) {}
		if (document.hidden || !before || !admin_session_is_server() || Date.now() - loaded_at < 20000) return;
		var started_at = Date.now();
		admin_load_server_data().then(function () {
			var after = sessionStorage.getItem(admin_data_key);
			if (!after || core(after) === core(before)) return;
			if (typed || touched_at >= started_at || document.querySelector("dialog[open]")) return;
			location.reload();
		}).catch(function () { /* 인터넷이 끊겨도 받아 둔 자료로 계속 씁니다. */ });
	}
	refresh();
	document.addEventListener("visibilitychange", refresh);
	window.setInterval(refresh, 60000);
}
/* 관리자 화면에서만: 스캐너는 카메라가 꺼지지 않게 다시 열지 않습니다. */
document.addEventListener("DOMContentLoaded", function () {
	if (document.body.dataset.app === "admin" && !/admin_login\.html$/.test(location.pathname)) admin_keep_fresh();
});

function admin_logout(reason) {
	var session = admin_session_get();
	if (session && session.mode === "server" && app_config.api_base_url) {
		// 응답을 기다리지 않습니다. 서버 세션은 30분 무조작이면 서버에서도 끊깁니다.
		try {
			fetch(app_config.api_base_url + "/api/auth/logout", {
				method: "POST",
				headers: { "Authorization": "Bearer " + session.token },
				keepalive: true
			}).catch(function () {});
		} catch (error) {}
	}
	admin_session_clear();
	location.replace("admin_login.html" + (reason ? "?reason=" + encodeURIComponent(reason) : ""));
}

// 패스키(WebAuthn) 변환 도우미 ------------------------------------------
function b64url_to_buffer(text) {
	var normalized = String(text).replace(/-/g, "+").replace(/_/g, "/");
	var binary = atob(normalized + "===".slice((normalized.length + 3) % 4));
	var bytes = new Uint8Array(binary.length);
	for (var i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
	return bytes.buffer;
}

function buffer_to_b64url(buffer) {
	var bytes = new Uint8Array(buffer);
	var binary = "";
	for (var i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
	return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function passkey_supported() {
	return Boolean(window.PublicKeyCredential && navigator.credentials && navigator.credentials.create);
}

function passkey_creation_options(json) {
	var options = Object.assign({}, json);
	options.challenge = b64url_to_buffer(json.challenge);
	options.user = Object.assign({}, json.user, { id: b64url_to_buffer(json.user.id) });
	options.excludeCredentials = (json.excludeCredentials || []).map(function (item) {
		return Object.assign({}, item, { id: b64url_to_buffer(item.id) });
	});
	return options;
}

function passkey_request_options(json) {
	var options = Object.assign({}, json);
	options.challenge = b64url_to_buffer(json.challenge);
	options.allowCredentials = (json.allowCredentials || []).map(function (item) {
		return Object.assign({}, item, { id: b64url_to_buffer(item.id) });
	});
	return options;
}

/* 브라우저가 준 패스키 응답을 서버가 읽는 JSON으로 바꿉니다. */
function passkey_to_json(credential) {
	var response = credential.response;
	var json = {
		id: credential.id,
		rawId: buffer_to_b64url(credential.rawId),
		type: credential.type,
		clientExtensionResults: credential.getClientExtensionResults ? credential.getClientExtensionResults() : {},
		authenticatorAttachment: credential.authenticatorAttachment || undefined,
		response: { clientDataJSON: buffer_to_b64url(response.clientDataJSON) }
	};
	if (response.attestationObject) {
		json.response.attestationObject = buffer_to_b64url(response.attestationObject);
		json.response.transports = response.getTransports ? response.getTransports() : [];
	} else {
		json.response.authenticatorData = buffer_to_b64url(response.authenticatorData);
		json.response.signature = buffer_to_b64url(response.signature);
		json.response.userHandle = response.userHandle ? buffer_to_b64url(response.userHandle) : undefined;
	}
	return json;
}

/* 서버에 준비를 요청하고(options_path) 기기의 패스키로 서명한 응답을 줍니다. api는 admin_api 또는 member_api. 로그인과 본인 확인이 함께 씁니다. */
function passkey_get(api, options_path) {
	return api(options_path, { method: "POST", body: {} }).then(function (data) {
		return navigator.credentials.get({ publicKey: passkey_request_options(data.options) });
	}).then(passkey_to_json);
}

/* 패스키 오류를 쉬운 말로 바꿉니다. 서버가 준 오류는 그대로 둡니다. */
function passkey_error(error) {
	if (error && error.status !== undefined) return error;
	var keys = { NotAllowedError: "pk_cancelled", InvalidStateError: "pk_exists", SecurityError: "pk_bad_address" };
	return { message: t(keys[error && error.name] || "pk_failed") };
}

// Google 로그인 스크립트 -----------------------------------------------
// 카카오 로그인: 카카오 화면에 다녀오는 방식입니다. 식구님 화면과 관리자 화면이 함께 씁니다.
// 돌아오는 주소(return_page)는 카카오디벨로퍼스의 리다이렉트 URI에 등록해야 합니다: find.html(식구님), admin_login.html(관리자)
var kakao_trip_key = "ffwpu_qr_check_kakao_trip";
/* 계정 연결을 마치고 social.html로 돌아갈 때 보일 안내 { text, kind } */
var social_message_key = "ffwpu_qr_check_social_message";
function kakao_start(client_id, return_page, mode) {
	var redirect_uri = new URL(return_page, location.href.split(/[?#]/)[0]).href;
	var state = Array.from(crypto.getRandomValues(new Uint8Array(16)), function (byte) { return byte.toString(16).padStart(2, "0"); }).join("");
	try {
		sessionStorage.setItem(kakao_trip_key, JSON.stringify({ state: state, mode: mode, redirect_uri: redirect_uri, from: location.pathname.split("/").pop() + location.search }));
	} catch (error) { return false; }
	location.href = "https://kauth.kakao.com/oauth/authorize?" + new URLSearchParams({
		response_type: "code", client_id: client_id, redirect_uri: redirect_uri, state: state
	}).toString();
	return true;
}
/* 카카오에서 돌아왔으면 { mode, from, proof }를, 아니면 null을 줍니다. proof가 null이면 취소했거나 내가 시작한 로그인이 아닙니다. */
function kakao_take_return() {
	var params = new URLSearchParams(location.search);
	if (!params.has("state") || !(params.has("code") || params.has("error"))) return null;
	var trip = null;
	try {
		trip = JSON.parse(sessionStorage.getItem(kakao_trip_key) || "null");
		sessionStorage.removeItem(kakao_trip_key);
	} catch (error) {}
	history.replaceState(null, "", location.pathname); /* 한 번 쓰는 코드를 주소에 남기지 않습니다. */
	if (!trip || trip.state !== params.get("state")) return { mode: "", from: "", proof: null };
	return { mode: trip.mode, from: trip.from, proof: params.has("code") ? { code: params.get("code"), redirect_uri: trip.redirect_uri } : null };
}

// Google Identity Services: https://developers.google.com/identity/gsi/web
/* Brave 실드·삼성 인터넷 광고 차단 같은 차단 기능이 스크립트를 막으면 load가 오지 않습니다.
   그때는 on_fail을 한 번만 불러 안내를 보이게 합니다(오류 이벤트 또는 10초 안에 준비되지 않음). */
var google_identity_timeout_ms = 10000;
var google_login_config = null; /* 마지막으로 그린 Google 버튼 설정. 본인 확인 창(js/reauth.js)이 잠깐 바꿨다가 되돌립니다. */
function load_google_identity(callback, on_fail) {
	if (window.google && window.google.accounts && window.google.accounts.id) { callback(); return; }
	var settled = false;
	function succeed() {
		if (settled) return;
		if (!(window.google && window.google.accounts && window.google.accounts.id)) { fail(); return; }
		settled = true;
		callback();
	}
	function fail() {
		if (settled) return;
		settled = true;
		if (typeof on_fail === "function") on_fail();
	}
	window.setTimeout(fail, google_identity_timeout_ms);
	var existing = document.getElementById("google_identity_script");
	if (existing) {
		existing.addEventListener("load", succeed);
		existing.addEventListener("error", fail);
		return;
	}
	var script = document.createElement("script");
	script.id = "google_identity_script";
	/* hl: 버튼 글자 언어. 없으면 영어 화면에서도 접속한 나라의 언어로 나옵니다. */
	script.src = "https://accounts.google.com/gsi/client?hl=" + encodeURIComponent(document.documentElement.lang || "ko");
	script.async = true;
	script.addEventListener("load", succeed);
	script.addEventListener("error", fail);
	document.head.appendChild(script);
}

/* Google 버튼을 못 불러왔을 때 버튼 자리에 남기는 안내 */
function show_google_blocked_notice(container, blocked_text) {
	container.textContent = "";
	var note = document.createElement("p");
	note.className = "admin_hint google_blocked_notice";
	note.setAttribute("role", "status");
	note.textContent = blocked_text || "Google 로그인 버튼을 불러오지 못했습니다. Brave는 주소창의 사자 아이콘(Shields)에서, 삼성 인터넷은 메뉴 › 광고 차단에서 이 사이트의 차단을 꺼 주세요. 비밀번호나 패스키로도 로그인할 수 있습니다.";
	container.appendChild(note);
}

/* 앱 테마(html data-theme)에 맞는 Google 버튼 색. 어두운 화면에서는 outline_dark를 씁니다.
   Google 브랜드 지침의 Dark(바탕 #131314, 테두리 #8E918F)와 같은 버튼입니다. filled_black은 로고 뒤에 흰 상자가 생겨 쓰지 않습니다.
   https://developers.google.com/identity/branding-guidelines */
function google_button_theme() {
	return document.documentElement.getAttribute("data-theme") === "dark" ? "outline_dark" : "outline";
}

function draw_google_button(container) {
	container.textContent = "";
	window.google.accounts.id.renderButton(container, {
		theme: google_button_theme(),
		size: "large",
		/* 알약 모양: Google 지침이 허용하는 두 모양(사각형·알약) 중 하나입니다. 글자 자리와 너비는 카카오 버튼과 맞춥니다. */
		shape: "pill",
		logo_alignment: "center",
		text: "signin_with",
		locale: document.documentElement.lang || "ko",
		// iframe은 양옆으로 10px씩 더 크지만 바깥 여백 -10px로 상쇄되어, 보이는 버튼은 이 너비와 같습니다. 400은 Google이 정한 최대값입니다.
		width: Math.min(400, Math.max(200, container.clientWidth || 320))
	});
}

function render_google_button(container, client_id, on_credential, blocked_text) {
	load_google_identity(function () {
		google_login_config = {
			client_id: client_id,
			callback: function (result) { on_credential(result.credential); },
			ux_mode: "popup"
		};
		window.google.accounts.id.initialize(google_login_config);
		draw_google_button(container);
		/* 테마(밝게·어둡게)나 언어가 바뀌면 버튼을 다시 그립니다. */
		if (container.getAttribute("data-google-watch") === "true" || !window.MutationObserver) return;
		container.setAttribute("data-google-watch", "true");
		var last_key = google_button_theme() + "|" + document.documentElement.lang;
		new MutationObserver(function () {
			var key = google_button_theme() + "|" + document.documentElement.lang;
			if (key === last_key) return;
			last_key = key;
			draw_google_button(container);
		}).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme", "lang"] });
	}, function () { show_google_blocked_notice(container, blocked_text); });
}

// 페이지별 로그인 규칙 --------------------------------------------------
// roles: 들어올 수 있는 역할. null이면 로그인이 필요 없는 페이지입니다.
/* 식구님과 관리자가 같이 쓰는 내 계정 화면. 주소에 ?app=admin 이 있으면 관리자 계정을, 없으면 식구님 정보를 다룹니다.
   보여 줄 내용은 data-app-only="member|admin"으로 나눕니다(js/include.js). */
var account_page_pattern = /^(account|social|bio|profile_icon)\.html$/;
if (account_page_pattern.test(admin_current_file()) && new URLSearchParams(location.search).get("app") === "admin") document.body.setAttribute("data-app", "admin");
function is_admin_account_page() {
	return account_page_pattern.test(admin_current_file()) && document.body.getAttribute("data-app") === "admin";
}

function admin_page_rule() {
	var file = (location.pathname.split("/").pop() || "index.html").toLowerCase();
	if (is_admin_account_page()) return { roles: ["owner", "manager", "scanner"] };
	if (file === "admin_login.html" || file === "server_setup.html") return null;
	if (file === "admin_accounts.html") return { roles: ["owner"] };
	if (file === "admin_security.html") return { roles: ["owner", "manager", "scanner"] };
	if (file.indexOf("admin") === 0) return { roles: ["owner", "manager"] };
	if (file.indexOf("field") === 0) return { roles: ["owner", "manager", "scanner"] };
	return null;
}

/* 스캐너 화면도 로그인부터 합니다. admin_page_rule 에 넣지 않는 이유: 그 규칙은 관리자 명단을 서버에서 불러오는 화면을 뜻하고,
   스캐너는 최소 명단만 따로 받습니다. 역할은 가리지 않습니다. */
function scanner_page_rule() {
	return /^scanner/.test(admin_current_file().toLowerCase()) ? { roles: ["owner", "manager", "scanner"] } : null;
}

/* 스캐너 화면의 하위 화면: scanner.html?screen=manual|queue|register. 없으면 스캔 화면입니다. */
function scanner_screen() {
	var match = /[?&]screen=(manual|queue|register)(?:&|$)/.exec(location.search);
	return match ? match[1] : "scan";
}

/* 로그인한 뒤 돌아올 주소: 파일 이름에 화면을 가르는 값만 붙입니다(받는 쪽: js/admin_login.js next_param). */
function admin_return_page() {
	var file = admin_current_file();
	if (is_admin_account_page()) return file + "?app=admin";
	return file === "scanner.html" && scanner_screen() !== "scan" ? file + "?screen=" + scanner_screen() : file;
}

function admin_current_file() {
	return (location.pathname.split("/").pop() || "index.html");
}

// 자동 로그아웃 ---------------------------------------------------------
var admin_idle_dialog = null;
var admin_idle_timer = null;

function admin_touch() {
	var session = admin_session_get();
	if (!session) return;
	var now = Date.now();
	// 저장 횟수를 줄이려고 10초에 한 번만 기록합니다.
	if (now - (session.last_active || 0) < 10000) return;
	admin_session_save(session);
	// 서버 세션도 살려 둡니다(서버도 같은 시간 동안 요청이 없으면 끊습니다).
	if (session.mode === "server" && now - (session.last_ping || 0) > admin_ping_minutes * 60000) {
		session.last_ping = now;
		admin_session_save(session);
		admin_api("/api/auth/me").catch(function () {});
	}
}

function admin_idle_check() {
	var session = admin_session_get();
	if (!session) return;
	var idle_ms = Date.now() - (session.last_active || 0);
	var limit_ms = admin_session_limit_minutes(session) * 60000;
	if (idle_ms >= limit_ms) {
		admin_logout("idle");
		return;
	}
	admin_update_session_timer();
	if (idle_ms >= limit_ms - admin_idle_warning_seconds * 1000) admin_show_idle_warning(limit_ms - idle_ms);
}

/* 로그인 연장: 마지막 사용 시각을 지금으로 바꾸고 서버 세션도 늘립니다. */
function admin_extend_session() {
	var session = admin_session_get();
	if (!session) return Promise.reject(admin_api_error(401, "UNAUTHORIZED", admin_session_text("ss_ended")));
	session.last_active = 0;
	session.last_ping = Date.now();
	admin_session_save(session);
	if (admin_idle_dialog && admin_idle_dialog.open) admin_idle_dialog.close();
	admin_update_session_timer();
	if (session.mode !== "server") return Promise.resolve(admin_session_limit_minutes(session));
	return admin_api("/api/auth/extend", { method: "POST", body: {} }).then(function (data) {
		if (data && admin_is_valid_session_minutes(data.session_minutes)) admin_session_set_minutes(data.session_minutes);
		return admin_session_limit_minutes(admin_session_get());
	});
}

/* 화면 위 「자동 로그아웃까지 약 ○분」 글자를 고칩니다(낭독기가 계속 읽지 않도록 상태 알림이 아닌 일반 글자). */
function admin_update_session_timer() {
	var node = document.getElementById("session_timer_text");
	var session = admin_session_get();
	if (!node || !session) return;
	var left_ms = admin_session_limit_minutes(session) * 60000 - (Date.now() - (session.last_active || 0));
	var left_minutes = Math.max(1, Math.ceil(left_ms / 60000));
	node.textContent = admin_session_text("ss_left", { time: admin_format_minutes(left_minutes) });
}

function admin_show_idle_warning(left_ms) {
	if (!admin_idle_dialog) {
		admin_idle_dialog = document.createElement("dialog");
		admin_idle_dialog.className = "admin_dialog idle_dialog";
		admin_idle_dialog.setAttribute("role", "alertdialog");
		admin_idle_dialog.setAttribute("aria-labelledby", "idle_dialog_title");
		admin_idle_dialog.setAttribute("aria-describedby", "idle_dialog_text");
		var title = document.createElement("h2");
		title.id = "idle_dialog_title";
		title.textContent = admin_session_text("ss_soon");
		var text = document.createElement("p");
		text.id = "idle_dialog_text";
		var row = document.createElement("div");
		row.className = "button_row";
		var stay = document.createElement("button");
		stay.type = "button";
		stay.className = "primary_button";
		stay.textContent = admin_session_text("ss_extend");
		stay.addEventListener("click", function () { admin_extend_with_notice(); });
		var leave = document.createElement("button");
		leave.type = "button";
		leave.className = "secondary_button";
		leave.textContent = admin_session_text("ss_leave");
		leave.addEventListener("click", function () { admin_logout("manual"); });
		row.appendChild(stay);
		row.appendChild(leave);
		admin_idle_dialog.appendChild(title);
		admin_idle_dialog.appendChild(text);
		admin_idle_dialog.appendChild(row);
		document.body.appendChild(admin_idle_dialog);
	}
	var minutes = Math.max(1, Math.ceil(left_ms / 60000));
	admin_idle_dialog.querySelector("#idle_dialog_text").textContent =
		admin_session_text("ss_soon_body", { time: admin_format_minutes(admin_session_limit_minutes(admin_session_get())), left: admin_format_minutes(minutes) });
	if (!admin_idle_dialog.open) {
		if (typeof admin_idle_dialog.showModal === "function") admin_idle_dialog.showModal();
		else admin_idle_dialog.setAttribute("open", "");
	}
}

function admin_start_idle_watch() {
	["pointerdown", "keydown", "scroll", "touchstart"].forEach(function (name) {
		window.addEventListener(name, function () {
			if (admin_idle_dialog && admin_idle_dialog.open) return;
			admin_touch();
		}, { passive: true });
	});
	admin_idle_timer = window.setInterval(admin_idle_check, 15000);
	document.addEventListener("visibilitychange", function () {
		if (!document.hidden) admin_idle_check();
	});
}

// 로그인 상태 배지 -------------------------------------------------------
// 모든 관리자 화면: 맨 위에 작은 배지(시연 데이터 / 실제 데이터 · 이름)만 둡니다.
// 출석 관리 첫 화면(admin.html)에만 '계정·보안' 묶음 아래에 누가 로그인했는지와 로그아웃 줄을 둡니다.
function admin_session_who(session) {
	return session.mode === "demo"
		? "로그인 없이 둘러보는 중입니다. 바꾼 내용은 이 브라우저에만 저장됩니다."
		: (session.admin.display_name || session.admin.email) + " · " + admin_role_label(session.admin.role)
			+ " · 이 웹 화면에서는 보기만 할 수 있습니다.";
}

function admin_render_session_bar(session) {
	var main = document.getElementById("main");
	if (!main || document.getElementById("session_bar")) return;
	var bar = document.createElement("div");
	bar.id = "session_bar";
	bar.className = "session_bar";
	var badge = document.createElement("p");
	badge.className = "session_badge session_badge_" + session.mode;
	badge.textContent = session.mode === "demo"
		? admin_session_text("ss_demo")
		: admin_session_text("ss_live", { name: session.admin.display_name || admin_role_label(session.admin.role) });
	bar.appendChild(badge);
	// 남은 시간 + 로그인 연장 버튼
	var timer = document.createElement("div");
	timer.className = "session_timer";
	var timer_text = document.createElement("p");
	timer_text.id = "session_timer_text";
	timer_text.className = "session_timer_text";
	var extend = document.createElement("button");
	extend.type = "button";
	extend.id = "session_extend_button";
	extend.className = "session_extend_button";
	extend.textContent = admin_session_text("ss_extend");
	extend.setAttribute("aria-describedby", "session_timer_text");
	extend.addEventListener("click", function () { admin_extend_with_notice(); });
	timer.appendChild(timer_text);
	timer.appendChild(extend);
	bar.appendChild(timer);
	main.insertBefore(bar, main.firstChild);
	admin_update_session_timer();
	admin_render_account_menu(session);
}

/* 연장하고 결과를 이 화면의 상태 알림(role="status")으로 알려 줍니다(버튼·경고 대화상자가 같이 씁니다). */
function admin_extend_with_notice() {
	var say = function (text, kind) {
		if (typeof set_status === "function") set_status(text, kind);
	};
	admin_extend_session().then(function (minutes) {
		say(admin_session_text("ss_extended", { time: admin_format_minutes(minutes) }));
	}, function (error) {
		say(error.message || admin_session_text("ss_extend_failed"), "error");
	});
}

function admin_render_account_menu(session) {
	var list = document.getElementById("admin_account_list");
	if (!list || document.body.hasAttribute("data-admin-screen")) return;
	if (session.admin.role !== "owner" && session.mode === "server") {
		var owner_row = list.querySelector("a[href='admin_accounts.html']");
		if (owner_row) owner_row.hidden = true;
	}
	var out = document.createElement("button");
	out.type = "button";
	out.className = "settings_item settings_item_button session_logout";
	var out_text = document.createElement("span");
	out_text.className = "settings_item_text";
	out_text.textContent = session.mode === "demo" ? "시연 끝내기" : "로그아웃";
	out.appendChild(out_text);
	out.addEventListener("click", function () { admin_logout("manual"); });
	list.appendChild(out);
	var footer = document.getElementById("admin_account_footer");
	if (footer) footer.textContent = admin_session_who(session);
}

/* 실제 데이터 화면에서 저장을 시도하면 한 번만 알려 줍니다(store.js가 부릅니다). */
var admin_readonly_noticed = false;
function admin_notice_readonly() {
	if (admin_readonly_noticed) return;
	admin_readonly_noticed = true;
	var bar = document.getElementById("session_bar");
	if (!bar) return;
	var note = document.createElement("p");
	note.className = "session_bar_notice";
	note.setAttribute("role", "status");
	bar.appendChild(note);
	// 낭독기가 읽도록 붙인 뒤 글자를 넣습니다.
	window.setTimeout(function () {
		note.textContent = "실제 데이터는 이 웹 화면에서 바꿀 수 없어 저장하지 않았습니다. 바꾸기는 앱에서 합니다.";
	}, 50);
}

// 식구님 첫 화면 ---------------------------------------------------------
/* 이 기기에 로그인한 식구님이 있는지(js/member_server.js 의 member_link 와 같은 기준) */
function has_member_login() {
	try {
		var link = JSON.parse(localStorage.getItem("ffwpu_qr_check_member_v1") || "null");
		return Boolean(link && link.device_secret && link.data && link.data.visitor);
	} catch (error) {
		return false;
	}
}

/* 식구님도 관리자도 시연도 로그인하지 않았으면 내 QR·달력 대신 서비스 소개(index.html)를 보입니다.
   로그아웃한 뒤 뒤로 가기로 돌아온 화면도 다시 확인합니다. */
(function member_gate() {
	if (!/^(visitor|calendar)\.html$/.test(admin_current_file()) || !app_config.api_base_url) return;
	function check() {
		if (has_member_login() || admin_session_get() || /[?&]register=1\b/.test(location.search)) return;
		document.documentElement.style.visibility = "hidden";
		location.replace("index.html");
	}
	check();
	/* 관리자로 로그인했지만 이 기기에 내 패스가 없는 탭: 예시 QR·달력 대신 안내 카드만 보입니다(css/components/pass_card.css). */
	if (!has_member_login() && admin_session_is_server()) document.documentElement.setAttribute("data-no-pass", "");
	window.addEventListener("pageshow", function (event) { if (event.persisted) check(); });
})();

// 페이지 들어올 때 검사 ---------------------------------------------------
(function admin_gate() {
	var rule = admin_page_rule() || scanner_page_rule();
	if (!rule) return;
	var session = admin_session_get();
	if (!session) {
		admin_session_clear();
		location.replace("admin_login.html?next=" + encodeURIComponent(admin_return_page()));
		return;
	}
	if (session.mode === "server" && rule.roles.indexOf(session.admin.role) === -1) {
		// 스캐너 역할은 현장 도구로, 매니저는 출석 관리로 보냅니다.
		var fallback = session.admin.role === "scanner" ? "field.html" : "admin.html";
		location.replace(fallback === admin_current_file() ? "admin_login.html?reason=role" : fallback + "?reason=role");
		return;
	}
	if (Date.now() - (session.last_active || 0) >= admin_session_limit_minutes(session) * 60000) {
		admin_logout("idle");
		return;
	}
	admin_session_save(session);
	document.documentElement.setAttribute("data-admin-mode", session.mode);
	var start = function () {
		admin_render_session_bar(session);
		admin_start_idle_watch();
		if (/[?&]reason=role/.test(location.search)) {
			var status = document.querySelector("[data-status]");
			if (status) write_status(status, "그 화면은 이 계정의 역할로는 열 수 없어 이 화면으로 왔습니다.", "error");
		}
	};
	if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
	else window.setTimeout(start, 0);
})();
