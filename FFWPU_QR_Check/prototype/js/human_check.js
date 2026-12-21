// 사람 확인 (Cloudflare Turnstile, 무료)
// ---------------------------------------------------------------------
// - 비밀번호 로그인·일회용 코드·서버 초기 설정처럼 봇이 노리는 곳에만 씁니다.
// - 서버가 사람 확인을 켰을 때만(GET /api/auth/human-check 의 site_key) 확인 칸을 띄웁니다.
//   서버 설정 하나로 화면과 서버가 같이 켜지고 꺼지므로, 한쪽만 바뀌어 로그인이 막히는 일이 없습니다.
// - 확인 칸은 Cloudflare가 만든 접근성 지원 위젯이고, 대부분은 아무것도 누르지 않아도 저절로 끝납니다.
// - 토큰은 한 번만 쓸 수 있어 요청을 보낸 뒤에는 항상 다시 받습니다(reset).
//
// 쓰는 법: var check = human_check_mount(document.getElementById("자리"), "admin_login");
//          보내기 전에 if (!check.ready_for_submit(set_status)) return;
//          본문에 turnstile_token: check.token() 을 넣고, 응답 뒤 check.reset();
// 주의: 이 파일을 쓰는 화면의 CSP에 https://challenges.cloudflare.com 을
//       script-src, frame-src, connect-src 에 넣어야 합니다.
var human_check_script_url = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
var human_check_site_key_request = null;
var human_check_script_request = null;

/* 서버가 사람 확인을 켰으면 공개 키, 아니면 빈 문자열 */
function human_check_site_key() {
	if (!human_check_site_key_request) {
		human_check_site_key_request = !app_config.api_base_url
			? Promise.resolve("")
			: fetch(app_config.api_base_url + "/api/auth/human-check", { headers: { "Accept": "application/json" } })
				// 오류 응답도 본문을 끝까지 읽어 연결을 닫습니다(읽지 않으면 요청이 열린 채로 남습니다).
				.then(function (response) {
					return response.json().catch(function () { return {}; }).then(function (data) { return response.ok ? data : {}; });
				})
				.then(function (data) { return data && typeof data.site_key === "string" ? data.site_key : ""; })
				.catch(function () { return ""; });
	}
	return human_check_site_key_request;
}

function human_check_load_script() {
	if (!human_check_script_request) {
		human_check_script_request = new Promise(function (resolve, reject) {
			if (window.turnstile) { resolve(window.turnstile); return; }
			var script = document.createElement("script");
			script.src = human_check_script_url;
			script.async = true;
			script.onload = function () { window.turnstile ? resolve(window.turnstile) : reject(new Error("no turnstile")); };
			script.onerror = function () { reject(new Error("load failed")); };
			document.head.appendChild(script);
		});
	}
	return human_check_script_request;
}

/* container: 빈 <div>. 안에 제목·확인 칸·안내 글을 만들어 넣습니다(사람 확인이 꺼져 있으면 숨긴 채로 둡니다). */
function human_check_mount(container, action) {
	var state = { enabled: false, token: "", widget_id: null, failed: false };
	if (!container) return human_check_controller(state, null);
	container.hidden = true;
	container.classList.add("human_check");
	container.setAttribute("tabindex", "-1");
	var label_id = (container.id || "human_check_" + action) + "_label";
	var label = document.createElement("p");
	label.className = "human_check_label";
	label.id = label_id;
	label.textContent = "사람 확인";
	var slot = document.createElement("div");
	slot.className = "human_check_widget";
	var hint = document.createElement("p");
	hint.className = "admin_hint human_check_hint";
	hint.textContent = "자동 프로그램(봇)을 막기 위한 확인입니다. 대부분 저절로 끝나고, 필요하면 칸을 한 번 눌러 주세요.";
	container.setAttribute("role", "group");
	container.setAttribute("aria-labelledby", label_id);
	container.appendChild(label);
	container.appendChild(slot);
	container.appendChild(hint);

	human_check_site_key().then(function (site_key) {
		if (!site_key) return;
		state.enabled = true;
		container.hidden = false;
		return human_check_load_script().then(function (turnstile) {
			state.widget_id = turnstile.render(slot, {
				sitekey: site_key,
				action: action,
				theme: "auto",
				size: slot.clientWidth && slot.clientWidth < 300 ? "compact" : "flexible",
				language: (document.documentElement.lang || "ko").toLowerCase(),
				"refresh-expired": "auto",
				callback: function (token) { state.token = token; state.failed = false; },
				"expired-callback": function () { state.token = ""; },
				"error-callback": function () { state.token = ""; state.failed = true; }
			});
		});
	}).catch(function () {
		state.failed = true;
		hint.textContent = "사람 확인 칸을 불러오지 못했습니다. 인터넷 연결을 확인하거나 패스키·Google로 로그인해 주세요.";
	});
	return human_check_controller(state, container);
}

function human_check_controller(state, container) {
	return {
		token: function () { return state.token; },
		/* 사람 확인이 켜져 있는데 아직 안 끝났으면 알리고 false */
		ready_for_submit: function (say) {
			if (!state.enabled || state.token) return true;
			say(state.failed
				? "사람 확인을 불러오지 못했습니다. 페이지를 새로 고치거나 다른 로그인 방법을 써 주세요."
				: "아래 「사람 확인」이 끝나면 다시 눌러 주세요.", "error");
			if (container) container.focus();
			return false;
		},
		reset: function () {
			state.token = "";
			if (state.widget_id !== null && window.turnstile) {
				try { window.turnstile.reset(state.widget_id); } catch (error) { /* 다시 그리기 실패는 무시 */ }
			}
		}
	};
}
