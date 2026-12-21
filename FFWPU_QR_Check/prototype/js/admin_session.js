// 관리자 로그인 상태 (모든 페이지에서 config.js 바로 다음에 불러옵니다)
// ---------------------------------------------------------------------
// - 로그인은 이 탭(sessionStorage)에만 저장합니다. 브라우저·탭을 닫으면 로그아웃됩니다.
// - 30분 동안 아무 조작이 없으면 자동 로그아웃합니다. 2분 전에 알리고 연장할 수 있습니다.
// - 「시연으로 둘러보기」는 서버에 연결하지 않고 이 브라우저의 시연 데이터만 씁니다.
// - 실제 데이터(서버 모드)는 로그인한 관리자 화면에서만 불러오고, 이 탭에만 둡니다.
//
// 수정 위치 안내
// - 자동 로그아웃 시간: admin_idle_minutes
// - 어느 페이지에 로그인이 필요한지: admin_page_rule()
// - 역할 이름: admin_role_labels

var admin_session_key = "ffwpu_admin_session";
var admin_data_key = "ffwpu_admin_data";
var admin_idle_minutes = 30;
var admin_idle_warning_seconds = 120;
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
	admin_session_save({ mode: "demo", admin: { display_name: "시연 관리자", role: "owner", email: "" } });
}

/* 실제 명단을 서버에서 받아 이 탭에 둡니다(store.js가 읽습니다). */
function admin_load_server_data() {
	return admin_api("/api/admin/bootstrap").then(function (data) {
		try { sessionStorage.setItem(admin_data_key, JSON.stringify(data)); } catch (error) {}
		/* 서버 기관 정보의 테마 색을 모든 화면이 읽는 공용 저장값에 맞춥니다. */
		var org = data && data.organization;
		if (org && typeof save_theme_hex === "function" && /^#[0-9A-Fa-f]{6}$/.test(org.theme_hex || "")) save_theme_hex(org.theme_hex);
		return data;
	});
}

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

/* 패스키 오류를 쉬운 말로 바꿉니다. */
function passkey_error_message(error) {
	if (error && error.name === "NotAllowedError") return "패스키 사용을 취소했거나 시간이 지났습니다. 다시 시도해 주세요.";
	if (error && error.name === "InvalidStateError") return "이 기기에는 이미 패스키가 등록되어 있습니다.";
	if (error && error.name === "SecurityError") return "이 주소에서는 패스키를 쓸 수 없습니다.";
	return (error && error.message) || "패스키를 쓰지 못했습니다.";
}

// Google 로그인 스크립트 -----------------------------------------------
// Google Identity Services: https://developers.google.com/identity/gsi/web
function load_google_identity(callback) {
	if (window.google && window.google.accounts && window.google.accounts.id) { callback(); return; }
	var existing = document.getElementById("google_identity_script");
	if (existing) { existing.addEventListener("load", callback); return; }
	var script = document.createElement("script");
	script.id = "google_identity_script";
	script.src = "https://accounts.google.com/gsi/client";
	script.async = true;
	script.addEventListener("load", callback);
	document.head.appendChild(script);
}

/* 앱 테마(html data-theme)에 맞는 Google 버튼 색. 다크 모드에서는 검은 버튼을 씁니다.
   Google 버튼 가이드가 허용하는 테마: outline(밝은 배경) · filled_black(어두운 배경). */
function google_button_theme() {
	return document.documentElement.getAttribute("data-theme") === "dark" ? "filled_black" : "outline";
}

function draw_google_button(container) {
	container.textContent = "";
	window.google.accounts.id.renderButton(container, {
		theme: google_button_theme(),
		size: "large",
		shape: "pill",
		text: "signin_with",
		locale: document.documentElement.lang || "ko",
		// Google 버튼 iframe은 안쪽 여백 10px씩을 더 그리므로 그만큼 빼야 오른쪽이 잘리지 않습니다.
		width: Math.min(400, Math.max(200, (container.clientWidth || 320) - 20))
	});
}

function render_google_button(container, client_id, on_credential) {
	load_google_identity(function () {
		window.google.accounts.id.initialize({
			client_id: client_id,
			callback: function (result) { on_credential(result.credential); },
			ux_mode: "popup"
		});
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
	});
}

// 페이지별 로그인 규칙 --------------------------------------------------
// roles: 들어올 수 있는 역할. null이면 로그인이 필요 없는 페이지입니다.
function admin_page_rule() {
	var file = (location.pathname.split("/").pop() || "index.html").toLowerCase();
	if (file === "admin_login.html" || file === "server_setup.html") return null;
	if (file === "admin_accounts.html") return { roles: ["owner"] };
	if (file === "admin_security.html") return { roles: ["owner", "manager", "scanner"] };
	if (file.indexOf("admin") === 0) return { roles: ["owner", "manager"] };
	if (file.indexOf("field") === 0) return { roles: ["owner", "manager", "scanner"] };
	return null;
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
	// 서버 세션도 살려 둡니다(서버도 30분 무조작이면 끊습니다).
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
	var limit_ms = admin_idle_minutes * 60000;
	if (idle_ms >= limit_ms) {
		admin_logout("idle");
		return;
	}
	if (idle_ms >= limit_ms - admin_idle_warning_seconds * 1000) admin_show_idle_warning(limit_ms - idle_ms);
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
		title.textContent = "곧 자동으로 로그아웃됩니다";
		var text = document.createElement("p");
		text.id = "idle_dialog_text";
		var row = document.createElement("div");
		row.className = "button_row";
		var stay = document.createElement("button");
		stay.type = "button";
		stay.className = "primary_button";
		stay.textContent = "계속 사용하기";
		stay.addEventListener("click", function () {
			var session = admin_session_get();
			if (session) {
				session.last_active = 0;
				admin_session_save(session);
				if (session.mode === "server") admin_api("/api/auth/me").catch(function () {});
			}
			admin_idle_dialog.close();
		});
		var leave = document.createElement("button");
		leave.type = "button";
		leave.className = "secondary_button";
		leave.textContent = "지금 로그아웃";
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
		"개인정보 보호를 위해 " + admin_idle_minutes + "분 동안 사용하지 않으면 로그아웃합니다. 약 "
		+ minutes + "분 남았습니다. 계속 쓰시려면 「계속 사용하기」를 눌러 주세요.";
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
		? "시연 데이터"
		: "실제 데이터 · " + (session.admin.display_name || admin_role_label(session.admin.role));
	bar.appendChild(badge);
	main.insertBefore(bar, main.firstChild);
	admin_render_account_menu(session);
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

// 페이지 들어올 때 검사 ---------------------------------------------------
(function admin_gate() {
	var rule = admin_page_rule();
	if (!rule) return;
	var session = admin_session_get();
	if (!session) {
		admin_session_clear();
		location.replace("admin_login.html?next=" + encodeURIComponent(admin_current_file()));
		return;
	}
	if (session.mode === "server" && rule.roles.indexOf(session.admin.role) === -1) {
		// 스캐너 역할은 현장 도구로, 매니저는 출석 관리로 보냅니다.
		var fallback = session.admin.role === "scanner" ? "field.html" : "admin.html";
		location.replace(fallback === admin_current_file() ? "admin_login.html?reason=role" : fallback + "?reason=role");
		return;
	}
	if (Date.now() - (session.last_active || 0) >= admin_idle_minutes * 60000) {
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
