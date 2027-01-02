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

/* 확인 칸은 식구님 화면에도 나오므로 6개 언어로 둡니다. */
var human_check_text = {
	ko: { label: "로봇이 아닙니다", hint: "자동 프로그램을 막기 위한 확인입니다. 대부분 저절로 끝나고, 필요하면 네모 칸을 한 번 눌러 주세요.", wait: "「로봇이 아닙니다」 확인이 끝나면 다시 눌러 주세요.", failed: "로봇 확인 칸을 불러오지 못했습니다. 인터넷 연결을 확인하고 페이지를 새로 고쳐 주세요." },
	en: { label: "I'm not a robot", hint: "This check keeps out automated programs. It usually finishes by itself. If a box appears, tap it once.", wait: "Please try again once the \"I'm not a robot\" check is finished.", failed: "The robot check could not be loaded. Check your internet connection and refresh the page." },
	ja: { label: "ロボットではありません", hint: "自動プログラムを防ぐための確認です。ほとんどの場合は自動で終わります。四角い欄が出たら一度押してください。", wait: "「ロボットではありません」の確認が終わってから、もう一度押してください。", failed: "ロボット確認を読み込めませんでした。インターネット接続を確認し、ページを再読み込みしてください。" },
	"zh-TW": { label: "我不是機器人", hint: "這項確認用來阻擋自動程式。通常會自動完成，若出現方格請點一下。", wait: "請在「我不是機器人」確認完成後再按一次。", failed: "無法載入機器人確認。請檢查網路連線並重新整理頁面。" },
	"zh-CN": { label: "我不是机器人", hint: "此确认用于阻止自动程序。通常会自动完成，如出现方框请点一下。", wait: "请在“我不是机器人”确认完成后再按一次。", failed: "无法加载机器人确认。请检查网络连接并刷新页面。" },
	fil: { label: "Hindi ako robot", hint: "Pinipigilan nito ang mga awtomatikong programa. Kadalasan ay kusa itong natatapos. Kung may lumabas na kahon, pindutin ito nang isang beses.", wait: "Pindutin muli kapag tapos na ang \"Hindi ako robot\" na pagsusuri.", failed: "Hindi ma-load ang pagsusuri. Tingnan ang koneksyon sa internet at i-refresh ang page." }
};
function human_check_t(key) {
	return (human_check_text[document.documentElement.lang] || human_check_text.ko)[key];
}

/* 서버가 사람 확인을 켰으면 공개 키, 아니면 빈 문자열 */
function human_check_site_key() {
	if (!human_check_site_key_request) {
		human_check_site_key_request = !app_config.api_base_url
			? Promise.resolve("")
			: fetch(app_config.api_base_url + "/api/auth/human-check", { headers: { "Accept": "application/json" } })
				// 오류 응답도 본문을 끝까지 읽어 연결을 닫습니다(읽지 않으면 요청이 열린 채로 남습니다).
				.then(function (response) {
					return response.json().catch(function () { return {}; }).then(function (data) { if (!response.ok) throw new Error("human check " + response.status); return data; });
				})
				.then(function (data) { return data && typeof data.site_key === "string" ? data.site_key : ""; })
				.catch(function (error) { human_check_site_key_request = null; throw error; }); /* 다음에 다시 물어볼 수 있게 비웁니다 */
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
			script.onerror = function () { human_check_script_request = null; script.remove(); reject(new Error("load failed")); };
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
	var slot = document.createElement("div");
	slot.className = "human_check_widget";
	var hint = document.createElement("p");
	hint.className = "admin_hint human_check_hint";
	function draw_text() {
		label.textContent = human_check_t("label");
		hint.textContent = human_check_t(state.failed ? "failed" : "hint");
	}
	draw_text();
	new MutationObserver(draw_text).observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
	container.setAttribute("role", "group");
	container.setAttribute("aria-labelledby", label_id);
	container.appendChild(label);
	container.appendChild(slot);
	container.appendChild(hint);

	/* 인터넷이 잠깐 끊겨 못 불러왔으면 다시 연결되거나 제출을 누를 때 다시 불러옵니다. 그동안은 이유를 보입니다. */
	state.load = function () {
		if (state.loading || state.widget_id !== null) return;
		state.loading = true;
		human_check_site_key().then(function (site_key) {
			if (!site_key) { state.enabled = false; container.hidden = true; return; }
			state.failed = false;
			draw_text();
			state.enabled = true;
			container.hidden = false;
			return human_check_load_script().then(function (turnstile) {
				state.widget_id = turnstile.render(slot, {
					sitekey: site_key,
					action: action,
					theme: "auto",
					size: slot.clientWidth && slot.clientWidth < 300 ? "compact" : "flexible",
					/* 필리핀어는 Cloudflare 언어 코드가 달라 브라우저 언어에 맡깁니다. */
					language: document.documentElement.lang === "fil" ? "auto" : (document.documentElement.lang || "ko").toLowerCase(),
					"refresh-expired": "auto",
					callback: function (token) { state.token = token; state.failed = false; },
					"expired-callback": function () { state.token = ""; },
					"error-callback": function () { state.token = ""; state.failed = true; draw_text(); }
				});
			});
		}).catch(function () {
			state.enabled = true;
			state.failed = true;
			container.hidden = false;
			draw_text();
		}).then(function () { state.loading = false; });
	};
	state.load();
	window.addEventListener("online", state.load);
	return human_check_controller(state, container);
}

function human_check_controller(state, container) {
	return {
		token: function () { return state.token; },
		/* 사람 확인이 켜져 있는데 아직 안 끝났으면 알리고 false */
		ready_for_submit: function (say) {
			if (!state.enabled || state.token) return true;
			say(human_check_t(state.failed ? "failed" : "wait"), "error");
			if (state.load) state.load();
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
