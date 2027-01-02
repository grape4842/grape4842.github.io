/* 가치관 경매게임 화면 스크립트 (docs/기획서.md 6장 화면 목록 기준)
 * body[data-screen]에 따라 화면별 기능을 켭니다.
 * - home(index.html): 방 목록, 입장, 방 만들기, 사회자 로그인, 이어서 하기
 * - waiting(waiting.html): 참가자 대기, 입찰 계획, 홈으로 나가기
 * - play(play.html): 참가자 게임 중, 입찰
 * - sold(sold.html): 낙찰 축하, 참부모님 말씀
 * - result(result.html): 게임 종료와 결과
 * - host(host.html): 사회자
 * - display(display.html): 파티홀 TV 전광판
 * - board(board.html): 낙찰 직후 TV에 잠깐 띄우는 가치관 목록
 * 서버 주소는 js/auction_config.js의 api_url에서 읽습니다. */
(function () {
	"use strict";

	/* 품목 목록은 js/auction_values.js 한 곳에서 관리합니다. 서버 목록은 tools/build_static_lists.py가 같은 파일로 만듭니다. */
	const values = window.auction_values || [];
	const quotes = window.auction_quotes || {};
	const screen = document.body.dataset.screen || "";
	const config = window.auction_config || {};
	const default_budget = 1000000;
	const reduce_motion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
	const session_storage_key = "auction_sessions_v2";
	const session_lifetime_ms = 7 * 24 * 60 * 60 * 1000;
	const participant_screens = ["waiting", "play", "sold", "result"];

	const app = {
		room_code: "",
		kind: "",
		token: "",
		participant_id: "",
		moderator_token: "",
		my_name: "",
		game: null,
		live_socket: null,
		reconnect_timer: null,
		reconnect_delay: 1000,
		heartbeat_timer: null,
		lobby_timer: null,
		sound_on: true,
		sounds: null,
		audio_context: null,
		clock_offset: 0,
		timer_key: "",
		last_second: null,
		timer_ticker: null,
		first_render: true,
		leaving: false
	};

	/* ---------- 공통 도구 ---------- */
	function by_id(id) { return document.getElementById(id); }
	/* 금액은 "1억 2,500만 원"처럼 숫자와 한글 단위를 섞어 읽기 쉽게 보여 줍니다. */
	function format_money(value) {
		const amount = Math.round(Number(value) || 0);
		if (!amount) return "0원";
		const sign = amount < 0 ? "-" : "";
		let rest = Math.abs(amount);
		const parts = [];
		const number = new Intl.NumberFormat("ko-KR");
		[[1e12, "조"], [1e8, "억"], [1e4, "만"]].forEach(function (unit) {
			const count = Math.floor(rest / unit[0]);
			if (count) { parts.push(number.format(count) + unit[1]); rest -= count * unit[0]; }
		});
		if (rest) parts.push(number.format(rest));
		return sign + parts.join(" ") + " 원"; /* 숫자와 '원'이 줄바꿈으로 떨어지지 않게 줄바꿈 없는 빈칸을 씁니다. */
	}
	function game_budget() { return app.game && Number(app.game.starting_balance) || default_budget; }
	function game_step() { return app.game && Number(app.game.bid_step) || Math.round(game_budget() / 100); }
	function make(tag, class_name, text) {
		const node = document.createElement(tag);
		if (class_name) node.className = class_name;
		if (text !== undefined && text !== null) node.textContent = text;
		return node;
	}
	/* 같은 글을 다시 넣으면 화면 읽기 프로그램이 또 읽으므로, 바뀐 때만 넣습니다. */
	function set_text(id, text) { const node = by_id(id); if (node && node.textContent !== String(text)) node.textContent = text; }
	/* 화면 읽기 프로그램에 한 번 알립니다. 앞과 같은 문장도 다시 읽히도록 끝에 빈칸을 붙입니다. */
	function say(id, text) { const node = by_id(id); if (node) node.textContent = text && node.textContent === text ? text + "\u00a0" : text; }
	/* 입찰이 몰리면 마지막 상황만 읽도록 잠깐 모았다가 알립니다. */
	function announce(text, wait) {
		window.clearTimeout(app.announce_timer);
		app.announce_timer = window.setTimeout(function () { say("game_announce", text); }, wait || 250);
	}
	function set_message(id, message, kind) {
		const node = by_id(id);
		if (!node) return;
		say(id, message || "");
		node.dataset.kind = kind || "";
	}
	/* 양식 보내기: 응답이 올 때까지 두 번 보내지 않습니다. 단추를 disabled로 막으면 초점이 사라져 aria-disabled로 알립니다.
	 * work가 true를 돌려주면 다른 화면으로 옮기는 중이므로 계속 막아 둡니다. */
	function submit_once(form_id, work) {
		let busy_button = null;
		const release = function () { if (busy_button) busy_button.removeAttribute("aria-disabled"); busy_button = null; };
		by_id(form_id).addEventListener("submit", async function (event) {
			event.preventDefault();
			if (busy_button) return;
			busy_button = event.submitter || this;
			busy_button.setAttribute("aria-disabled", "true");
			let moving = false;
			try { moving = await work(); } finally { if (moving !== true) release(); }
		});
		window.addEventListener("pageshow", release);
	}
	function show_connection(state, label) {
		const node = by_id("connection_status");
		if (!node) return;
		/* 화면을 옮길 때마다 '연결됨'을 읽지 않고, 끊겼다가 다시 이어졌을 때만 알립니다. */
		if (state === "connected" && !app.was_connected) { node.setAttribute("aria-live", "off"); app.was_connected = true; }
		else if (app.was_connected) node.setAttribute("aria-live", "polite");
		/* 연결이 돌아오면 남아 있던 연결 오류 안내를 지웁니다. */
		if (state === "connected" && app.connection_message) {
			["screen_message", "host_message"].forEach(function (id) { if (by_id(id) && by_id(id).textContent.trim() === app.connection_message) set_message(id, "", ""); });
			app.connection_message = "";
		}
		if (node.textContent === label) return;
		node.textContent = label;
		node.dataset.state = state;
	}
	const room_code_pattern = /^[0-9A-F]{12}$/;
	function normalize_room_code(value) { return String(value || "").trim().toUpperCase(); }
	function url_param(name) { return new URLSearchParams(window.location.search).get(name); }
	function room_param() { return normalize_room_code(url_param("room") || url_param("room_code")); }
	function page_url(file, room_code, extra) {
		const url = new URL(file, window.location.href);
		const params = new URLSearchParams();
		if (room_code) params.set("room", room_code);
		Object.keys(extra || {}).forEach(function (key) { params.set(key, extra[key]); });
		url.search = params.toString() ? "?" + params.toString() : "";
		url.hash = "";
		return url.href;
	}
	/* 화면 이동은 뒤로 가기 기록을 남기지 않습니다. 게임 상태가 화면을 정하므로 뒤로 가면 엉뚱한 단계로 돌아가기 때문입니다. */
	function go(file, extra) {
		close_live();
		navigate(page_url(file, app.room_code, extra), true);
	}
	/* 입력칸이 있는 창의 닫기 단추는 제출 단추가 아닙니다. 입력칸에서 Enter를 눌렀을 때 창이 그냥 닫히지 않게 하려는 것입니다. */
	document.addEventListener("click", function (event) {
		const button = event.target.closest && event.target.closest("[data-dialog-close]");
		if (button) button.closest("dialog").close();
	});
	/* 화면을 옮길 때 지금 화면을 잠깐 흐리게 사라지게 한 뒤 이동합니다(새 화면은 CSS로 서서히 나타남). 움직임 줄이기 설정이면 바로 이동합니다. */
	function navigate(url, replace) {
		const move = function () { if (replace) window.location.replace(url); else window.location.assign(url); };
		if (reduce_motion || document.body.classList.contains("is_leaving")) { move(); return; }
		document.body.classList.add("is_leaving");
		window.setTimeout(move, 220);
	}
	window.addEventListener("pageshow", function () { document.body.classList.remove("is_leaving"); });
	document.addEventListener("click", function (event) {
		if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
		const link = event.target.closest && event.target.closest("a[href]");
		if (!link || link.target || link.hasAttribute("download")) return;
		const url = new URL(link.href, window.location.href);
		if (url.origin !== window.location.origin || (url.pathname === window.location.pathname && url.hash)) return;
		event.preventDefault();
		navigate(url.href, false);
	});
	/* 전광판 주소에는 보기용 열쇠가 들어갑니다. # 뒤에 두어 다른 서버로 전달되지 않게 합니다. */
	function display_url(key) { return page_url("display.html", app.room_code) + "#key=" + key; }
	function hash_param(name) { return new URLSearchParams(window.location.hash.slice(1)).get(name) || ""; }
	/* 이번 게임에서 경매하는 품목만 고릅니다. 시작 전에는 사회자가 정한 목록, 시작 뒤에는 실제 경매 품목입니다. */
	function game_values(game) {
		const items = game && game.items || [];
		const ids = items.length ? items.map(function (item) { return Number(item.id); }) : game && game.value_ids;
		return ids ? values.filter(function (value) { return ids.indexOf(Number(value.id)) >= 0; }) : values;
	}
	function value_by_id(id) { return values.find(function (value) { return Number(value.id) === Number(id); }) || null; }
	function topic_particle(word) {
		const last = String(word || "").charCodeAt(String(word || "").length - 1);
		if (last < 0xac00 || last > 0xd7a3) return "을(를)";
		return (last - 0xac00) % 28 ? "을" : "를";
	}

	/* ---------- 이 기기에 저장하는 입장 기록 ---------- */
	function read_sessions() {
		try {
			const sessions = JSON.parse(localStorage.getItem(session_storage_key) || "{}");
			const now = Date.now();
			Object.keys(sessions).forEach(function (code) { if (!sessions[code] || now - sessions[code].saved_at > session_lifetime_ms) delete sessions[code]; });
			return sessions;
		} catch (error) { return {}; }
	}
	function write_sessions(sessions) {
		try { localStorage.setItem(session_storage_key, JSON.stringify(sessions)); } catch (error) { /* 저장할 수 없어도 게임은 계속됩니다. */ }
	}
	function save_session(room_code, record) {
		const sessions = read_sessions();
		sessions[room_code] = Object.assign({}, sessions[room_code] || {}, record, { saved_at: Date.now() });
		write_sessions(sessions);
	}
	function forget_session(room_code) {
		const sessions = read_sessions();
		delete sessions[room_code];
		write_sessions(sessions);
	}
	/* 이 기기의 기록이 이미 새 기록으로 바뀌었으면(같은 브라우저에서 재입장) 지우지 않고 새 기록으로 다시 엽니다. */
	function drop_session(notice) {
		const saved = read_sessions()[app.room_code];
		if (saved && (saved.token || "") !== app.token) { window.location.reload(); return; }
		forget_session(app.room_code);
		navigate(page_url("index.html", app.room_code, { notice: notice }), true);
	}
	function use_session(room_code, record) {
		app.room_code = room_code;
		app.kind = record.kind;
		app.token = record.token || "";
		app.participant_id = record.participant_id || "";
		app.moderator_token = record.moderator_token || "";
		app.my_name = record.name || "";
	}
	function screen_for_record(record) { return record.kind === "host" ? "host.html" : "waiting.html"; }

	/* ---------- 게임 서버 통신 ---------- */
	function api_base() {
		const base = String(config.api_url || "").trim().replace(/\/+$/, "");
		if (!/^https?:\/\//.test(base)) throw new Error("게임 서버 주소가 설정되지 않았습니다. auction_setup_guide.md의 배포 단계를 완료해 주세요.");
		return base;
	}
	async function api(action, body) {
		let response;
		try {
			response = await fetch(api_base() + "/api/" + action, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body || {}), cache: "no-store", credentials: "omit" });
		} catch (error) {
			throw new Error("게임 서버에 연결하지 못했습니다. 인터넷 연결을 확인해 주세요.");
		}
		let data = null;
		try { data = await response.json(); } catch (error) { data = null; }
		if (!response.ok || !data || data.error) {
			const failure = new Error((data && data.error) || "요청을 처리하지 못했습니다. 잠시 후 다시 시도해 주세요.");
			failure.status = response.status;
			throw failure;
		}
		return data;
	}
	function report_error(message) {
		if (by_id("screen_message")) set_message("screen_message", message, "error");
		else if (by_id("host_message")) set_message("host_message", message, "error");
		else show_connection("error", message);
	}
	async function refresh_state() {
		if (!app.room_code) return false;
		try {
			const body = { room_code: app.room_code };
			if (app.kind === "player") body.token = app.token;
			else if (app.kind === "host") body.moderator_token = app.moderator_token;
			else body.display_key = hash_param("key");
			apply_state(await api("state", body));
			return true;
		} catch (error) {
			show_connection("error", app.kind === "display" && error.status === 403 ? "전광판 링크를 다시 열어 주세요" : "연결 끊김 · 다시 시도 중");
			if (screen === "display" && error.status === 403) set_text("display_status", error.message);
			/* 다시 연결할 때마다 같은 오류를 되풀이해 읽지 않습니다. */
			if (!error.status && app.connection_message === error.message) return false;
			if (!error.status) app.connection_message = error.message;
			report_error(error.message);
			/* 방이 사라졌거나 인증이 끝난 기록이면 지우고 홈으로 보냅니다. */
			if ((error.status === 403 || error.status === 404) && (app.kind === "player" || app.kind === "host")) drop_session("expired");
			return false;
		}
	}
	function live_auth_message() {
		if (app.kind === "player") return { type: "auth", role: "participant", token: app.token };
		if (app.kind === "host") return { type: "auth", role: "moderator", token: app.moderator_token };
		return { type: "auth", role: "display", key: hash_param("key") };
	}
	/* 서버와 연결을 유지하고, 입찰·낙찰이 생기면 서버가 바로 새 상태를 보내 줍니다. 끊기면 자동으로 다시 연결합니다. */
	function connect_live() {
		close_live();
		const url = new URL(api_base() + "/api/live");
		url.protocol = url.protocol === "http:" ? "ws:" : "wss:";
		url.searchParams.set("room_code", app.room_code);
		const socket = new WebSocket(url.href);
		app.live_socket = socket;
		socket.addEventListener("open", function () {
			app.reconnect_delay = 1000;
			socket.send(JSON.stringify(live_auth_message()));
		});
		socket.addEventListener("message", function (event) {
			if (event.data === "pong") return;
			let data;
			try { data = JSON.parse(event.data); } catch (error) { return; }
			if (data.type === "state") { show_connection("connected", "실시간 연결됨"); apply_state(data.state); }
			else if (data.type === "kicked") kicked_out();
			else if (data.type === "moved") moved_out();
			else if (data.type === "error") report_error(data.error);
		});
		socket.addEventListener("close", function (event) {
			if (app.live_socket !== socket || app.leaving) return;
			app.live_socket = null;
			if (event.code === 4005) { kicked_out(); return; }
			if (event.code === 4006) { moved_out(); return; }
			if (event.code === 4003 || event.code === 4004) {
				show_connection("error", event.code === 4004 ? "기록 보관 기간이 끝난 방입니다" : "권한을 확인하지 못했습니다");
				return;
			}
			show_connection("error", "연결 끊김 · 다시 연결 중");
			app.reconnect_timer = window.setTimeout(function () { refresh_state().finally(connect_live); }, app.reconnect_delay);
			app.reconnect_delay = Math.min(app.reconnect_delay * 2, 15000);
		});
		app.heartbeat_timer = window.setInterval(function () {
			if (app.live_socket && app.live_socket.readyState === WebSocket.OPEN) app.live_socket.send("ping");
		}, 30000);
	}
	/* 사회자가 대기실에서 내보냈을 때: 기록을 지우고 첫 화면으로 보내며 이유를 알립니다. */
	function kicked_out() {
		if (app.leaving) return;
		app.leaving = true;
		close_live();
		try { localStorage.removeItem(plan_key()); localStorage.removeItem(star_key()); } catch (error) { /* 무시 */ }
		forget_session(app.room_code);
		navigate(page_url("index.html", app.room_code, { notice: "kicked" }), true);
	}
	/* 다른 기기에서 재입장했을 때: 이 기기의 연결을 끝냅니다. */
	function moved_out() {
		if (app.leaving) return;
		app.leaving = true;
		close_live();
		drop_session("moved");
	}
	function close_live() {
		window.clearTimeout(app.reconnect_timer);
		window.clearInterval(app.heartbeat_timer);
		if (app.live_socket) {
			const socket = app.live_socket;
			app.live_socket = null;
			try { socket.close(1000, "leave"); } catch (error) { /* 이미 닫힘 */ }
		}
	}
	function after_action() {
		if (!app.live_socket || app.live_socket.readyState !== WebSocket.OPEN) return refresh_state();
		return Promise.resolve(true);
	}
	document.addEventListener("visibilitychange", function () {
		if (document.visibilityState !== "visible" || app.leaving) return;
		keep_screen_on();
		if (app.room_code && screen !== "home" && !(screen === "board" && url_param("embed")) && (!app.live_socket || app.live_socket.readyState > WebSocket.OPEN)) refresh_state().finally(connect_live);
		if (screen === "home") load_rooms();
	});

	/* ---------- 화면 꺼짐 방지 ----------
	 * 전광판과 사회자 화면은 늘, 참가자 화면은 품목이 경매 중일 때만 켜 둡니다. 다른 앱으로 갔다 오면 브라우저가 풀어 버려 다시 요청합니다. */
	function wants_screen_on() {
		if (screen === "display" || screen === "host") return true;
		return screen === "play" && Boolean(app.game && app.game.active_item);
	}
	async function keep_screen_on() {
		if (!("wakeLock" in navigator) || app.wake_pending) return;
		const wanted = wants_screen_on() && document.visibilityState === "visible";
		if (!wanted) { if (app.wake_lock) { app.wake_lock.release().catch(function () { /* 무시 */ }); app.wake_lock = null; } return; }
		if (app.wake_lock && !app.wake_lock.released) return;
		app.wake_pending = true;
		try { app.wake_lock = await navigator.wakeLock.request("screen"); } catch (error) { app.wake_lock = null; /* 절전 모드 등으로 거절되면 평소처럼 동작합니다. */ }
		app.wake_pending = false;
		/* 요청하는 사이에 품목이 끝났으면 바로 풉니다. */
		if (app.wake_lock && !wants_screen_on()) keep_screen_on();
	}

	/* ---------- 상태 반영과 화면 이동 ---------- */
	const renderers = {};
	function apply_state(next_game) {
		const previous_game = app.game;
		app.game = next_game;
		/* 이 기기 시계와 서버 시계의 차이. 남은 시간을 모든 기기에서 같게 보여 주려고 씁니다. */
		if (next_game.server_time) app.clock_offset = Number(next_game.server_time) - Date.now();
		const me = me_in_game();
		if (me && me.name !== app.my_name) { app.my_name = me.name; save_session(app.room_code, { name: me.name }); }
		if (route(previous_game)) return;
		/* 방마다 고른 총 예산과 입찰 단위를 안내 문구에 채웁니다. */
		document.querySelectorAll('[data-money="budget"]').forEach(function (node) { node.textContent = format_money(game_budget()); });
		document.querySelectorAll('[data-money="step"]').forEach(function (node) { node.textContent = format_money(game_step()); });
		document.querySelectorAll("[data-item-count]").forEach(function (node) { node.textContent = game_values(next_game).length + "개"; });
		const render = renderers[screen];
		const focus_place = remember_focus();
		if (render) render(previous_game);
		keep_focus(focus_place);
		announce_auction(previous_game);
		if (screen === "waiting" || screen === "play") draw_look_notice();
		announce_timer_change(previous_game);
		draw_timers();
		keep_screen_on();
		if (app.first_render) {
			app.first_render = false;
			/* 화면이 바뀐 것을 화면 읽기 프로그램에도 알리도록 제목으로 포커스를 옮깁니다. */
			const title = by_id("screen_title");
			if (title && screen !== "host") title.focus({ preventScroll: true });
		}
	}
	/* ---------- 초점 지키기 ----------
	 * 누른 단추가 숨거나 꺼지거나 목록이 다시 그려지면 초점이 문서 맨 앞으로 튑니다. 다음에 쓸 자리로 옮깁니다. */
	function can_focus(node) { return Boolean(node) && node.isConnected && !node.disabled && node.getClientRects().length > 0; }
	function remember_focus() {
		const node = document.activeElement;
		if (!node || node === document.body) return null;
		const list = node.closest("ul[id], ol[id]");
		return { node: node, list: list, index: list ? Array.from(list.querySelectorAll("button")).indexOf(node) : -1 };
	}
	const next_focus = {
		play: ["#current_bid_summary"],
		host: ["#close_item_button", "#next_item_select", "#finish_game_button", '#finish_panel [data-finish-view="best"]'],
		present: ['#present_bar [data-host-action="close_item"]', "#present_item_select", '#present_bar [data-host-action="finish"]', '#present_bar [data-host-action="view_best"]']
	};
	function keep_focus(place) {
		/* 입찰하는 동안 기다리던 자리에 그대로 있으면, 다시 입찰할 수 있을 때 입찰 단추로 돌아갑니다. */
		if (screen === "play" && document.activeElement === by_id("current_bid_summary") && !by_id("bid_form").hidden) { by_id("bid_submit").focus({ preventScroll: true }); return; }
		if (!place || can_focus(place.node) || can_focus(document.activeElement) && document.activeElement !== document.body) return;
		const buttons = place.list && place.index >= 0 ? place.list.querySelectorAll("button") : [];
		const key = screen === "host" && by_id("present_bar").contains(place.node) ? "present" : screen;
		const target = buttons.length ? buttons[Math.min(place.index, buttons.length - 1)] : (next_focus[key] || []).map(function (selector) { return document.querySelector(selector); }).find(can_focus);
		if (target) target.focus({ preventScroll: screen === "play" });
	}
	/* ---------- 경매 소식 알리기 (참가자·사회자·전광판 공통) ----------
	 * 여러 칸이 따로 읽히면 순서가 섞이므로, 화면 읽기 프로그램에는 한 문장으로 알립니다. */
	function announce_auction(previous_game) {
		const game = app.game;
		if (game.status !== "running" || !by_id("game_announce")) return;
		const active = game.active_item;
		const before = previous_game && previous_game.active_item;
		if (!active) {
			const last = game.last_closed;
			if (before && last) announce("'" + last.name + "' " + (last.winner ? last.winner + "님, " + format_money(last.amount) + "에 낙찰되었습니다." : "유찰되었습니다."));
			return;
		}
		const next = "다음 입찰은 " + format_money(active.next_bid) + "부터입니다.";
		if (!before || before.id !== active.id) {
			/* 사회자는 품목을 직접 열었으므로 host_message로 충분합니다. */
			if (screen === "host") return;
			const order = (game.items || []).filter(function (item) { return item.completed; }).length + 1;
			announce(order + "번째 품목, " + active.name + ". " + (active.highest_bid ? leader_text(active, app.my_name) + ". " + next : "첫 입찰은 " + format_money(active.next_bid) + "부터입니다."));
			return;
		}
		/* 내 입찰은 '입찰이 접수되었습니다'로 이미 알렸습니다. */
		if (!active.highest_bid || before.highest_bid === active.highest_bid || game.is_highest_bidder) return;
		const short = screen === "play" && Number(game.my_balance) < active.next_bid;
		announce((active.highest_bidder_name || "참가자") + "님 " + format_money(active.highest_bid) + ". " + (short ? "내 잔액보다 높아 이번 품목은 더 입찰할 수 없습니다." : next));
	}
	/* 공통 화면 봐 주세요: 사회자가 켜면 참가자 휴대폰에 안내를 띄웁니다.
	 * 참가자는 '내 화면 보기'로 언제든 닫을 수 있고, 사회자가 다시 켜면 다시 뜹니다. */
	function draw_look_notice() {
		const notice = by_id("look_notice");
		if (!notice) return;
		const on = Boolean(app.game && app.game.look_notice);
		if (!on) app.look_dismissed = false;
		const show = on && !app.look_dismissed;
		if (notice.hidden === !show) return;
		const was_reading = notice.contains(document.activeElement);
		notice.hidden = !show;
		document.body.dataset.look = show ? "true" : "false";
		if (show) by_id("look_notice_title").focus({ preventScroll: true });
		else if (was_reading) by_id("screen_title").focus({ preventScroll: true });
		/* 진동은 화면을 한 번이라도 누른 뒤에만 시도합니다(브라우저가 그 전에는 막습니다). */
		const touched = !navigator.userActivation || navigator.userActivation.hasBeenActive;
		if (show && navigator.vibrate && touched) navigator.vibrate(120);
	}
	function setup_look_notice() {
		by_id("look_notice_close").addEventListener("click", function () {
			app.look_dismissed = true;
			by_id("look_notice").hidden = true;
			document.body.dataset.look = "false";
			by_id("screen_title").focus({ preventScroll: true });
		});
	}
	/* 기획서 6.1 자동 이동 규칙 */
	function route(previous_game) {
		if (participant_screens.indexOf(screen) < 0) return false;
		const game = app.game;
		let target = game.status === "lobby" ? "waiting" : game.status === "finished" ? "result" : "play";
		if (screen === "play" && target === "play" && previous_game && previous_game.active_item) {
			const was = previous_game.active_item;
			const item = (game.items || []).find(function (entry) { return Number(entry.id) === Number(was.value_id); });
			if (item && item.completed && item.winner && item.winner === app.my_name) { go("sold.html", { item: String(was.value_id) }); return true; }
		}
		if (screen === "sold" && target === "play" && !game.active_item) target = "sold";
		if (target !== screen) { go(target + ".html"); return true; }
		return false;
	}
	function me_in_game() {
		if (!app.game || !app.participant_id) return null;
		return (app.game.participants || []).find(function (person) { return person.id === app.participant_id; }) || null;
	}

	/* ---------- 마감 타이머 (사회자·참가자·전광판 공통) ----------
	 * 시간은 서버가 잽니다. 화면은 서버가 알려 준 마감 시각까지 남은 시간을 0.25초마다 다시 그립니다.
	 * - idle: 마지막 입찰 뒤 자동 낙찰까지, countdown: 사회자가 누른 카운트다운, paused: 일시정지 */
	function timer_state() {
		const game = app.game;
		if (!game || !game.timer || !game.active_item) return null;
		const timer = game.timer;
		if (timer.paused) return { kind: "paused", left: timer.paused_left || null };
		if (!timer.ends_at) return null;
		return { kind: timer.kind || "idle", left: Math.max(0, Number(timer.ends_at) - (Date.now() + app.clock_offset)) };
	}
	function draw_timers() {
		const info = timer_state();
		const seconds = info && info.left !== null ? Math.ceil(info.left / 1000) : null;
		document.querySelectorAll("[data-timer]").forEach(function (node) {
			node.hidden = !info;
			if (!info) return;
			let label = "자동 낙찰까지";
			let count = seconds + "초";
			if (info.kind === "paused") { label = "일시정지"; count = seconds !== null ? "남은 시간 " + seconds + "초" : "입찰을 잠시 멈췄습니다"; }
			else if (info.kind === "countdown") { label = "마감 카운트다운"; count = String(seconds); }
			node.querySelector(".auction_timer_label").textContent = label;
			node.querySelector(".auction_timer_count").textContent = count;
			node.dataset.kind = info.kind;
			node.dataset.urgent = String(info.kind !== "paused" && seconds !== null && seconds <= 10);
		});
		timer_effects(info, seconds);
	}
	/* 마지막 10초: 전광판은 초마다 짧은 소리, 휴대폰은 10초와 3·2·1초에 진동, 화면 읽기 프로그램에는 10초와 5초에 알립니다.
	 * 아이폰 사파리는 진동을 지원하지 않아 화면 강조만 보입니다. */
	function timer_effects(info, seconds) {
		const key = info && info.kind !== "paused" ? info.kind + ":" + app.game.timer.ends_at : "";
		if (key !== app.timer_key) { app.timer_key = key; app.last_second = seconds; return; }
		if (!key || seconds === app.last_second) return;
		app.last_second = seconds;
		if (seconds > 10 || seconds < 0) return;
		if (screen === "display" && seconds > 0) beep(seconds <= 3 ? 880 : 660, 0.12);
		/* 브라우저는 그 화면을 한 번이라도 누른 뒤에만 진동을 허용합니다. */
		const touched = !navigator.userActivation || navigator.userActivation.hasBeenActive;
		if (screen === "play" && navigator.vibrate && touched && (seconds === 10 || (seconds >= 1 && seconds <= 3))) {
			try { navigator.vibrate(seconds === 10 ? 200 : 80); } catch (error) { /* 진동을 지원하지 않는 기기 */ }
		}
		if ((screen === "play" || screen === "host") && (seconds === 10 || seconds === 5)) say("timer_announce", (info.kind === "countdown" ? "마감까지 " : "자동 낙찰까지 ") + seconds + "초 남았습니다.");
	}
	/* 카운트다운 시작·일시정지·다시 시작은 바로 알립니다. */
	function announce_timer_change(previous_game) {
		if (!by_id("timer_announce") || !previous_game) return;
		const before = previous_game.timer || {};
		const now = app.game.timer || {};
		if (!app.game.active_item) return;
		if (now.paused && !before.paused) say("timer_announce", "사회자가 진행을 잠시 멈췄습니다.");
		else if (!now.paused && before.paused) say("timer_announce", "진행을 다시 시작했습니다.");
		else if (now.kind === "countdown" && (before.kind !== "countdown" || before.ends_at !== now.ends_at) && now.ends_at) {
			say("timer_announce", Math.round((Number(now.ends_at) - Number(app.game.server_time)) / 1000) + "초 마감 카운트다운을 시작했습니다.");
		}
	}
	function start_timer_ticker() {
		window.clearInterval(app.timer_ticker);
		app.timer_ticker = window.setInterval(function () { if (app.game) draw_timers(); }, 250);
	}
	/* 효과음 소리(삑)는 파일 없이 Web Audio로 만듭니다. 화면을 한 번 누른 뒤부터 소리가 납니다. */
	function audio_context() {
		if (!app.audio_context) {
			const Context = window.AudioContext || window.webkitAudioContext;
			if (!Context) return null;
			try { app.audio_context = new Context(); } catch (error) { return null; }
		}
		return app.audio_context;
	}
	function beep(frequency, duration) {
		if (!app.sound_on) return;
		const context = audio_context();
		if (!context || context.state !== "running") return;
		const oscillator = context.createOscillator();
		const gain = context.createGain();
		oscillator.type = "sine";
		oscillator.frequency.value = frequency;
		gain.gain.setValueAtTime(0.0001, context.currentTime);
		gain.gain.exponentialRampToValueAtTime(0.3, context.currentTime + 0.01);
		gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + duration);
		oscillator.connect(gain).connect(context.destination);
		oscillator.start();
		oscillator.stop(context.currentTime + duration + 0.02);
	}

	/* ---------- 여러 화면이 함께 쓰는 목록 ---------- */
	function add_list_item(parent, primary, secondary) {
		const li = make("li");
		li.append(make("span", "", primary), make("strong", "", secondary));
		parent.append(li);
		return li;
	}
	function add_empty_item(parent, text) { parent.append(make("li", "empty_item", text)); }
	function leader_text(active, my_name) {
		if (!active || !active.highest_bid) return "아직 입찰이 없습니다. 첫 입찰을 기다리고 있습니다.";
		if (my_name && active.highest_bidder_name === my_name) return "내가 최고 입찰자예요! " + format_money(active.highest_bid);
		return "최고 입찰자 " + (active.highest_bidder_name || "참가자") + " · " + format_money(active.highest_bid);
	}
	function draw_room_heading(label) {
		set_text("room_host", app.game.title + " · 사회자 " + app.game.host_name);
		document.title = label + " | " + app.game.title + " | 가치관 경매게임";
	}
	/* can_manage: 사회자 화면에서만 이름 옆에 '관리' 단추를 붙입니다. 바뀐 것이 없으면 다시 그리지 않아 초점이 사라지지 않습니다. */
	function draw_participants(list_id, can_manage) {
		const list = by_id(list_id);
		if (!list) return;
		const people = app.game.participants || [];
		const key = JSON.stringify(people);
		if (list.dataset.key === key) return;
		const focused_id = list.contains(document.activeElement) ? document.activeElement.dataset.personId : "";
		list.dataset.key = key;
		list.replaceChildren();
		if (!people.length) { add_empty_item(list, "아직 입장한 참가자가 없습니다."); return; }
		people.forEach(function (person) {
			const li = make("li", "", person.name);
			if (person.id === app.participant_id) { li.setAttribute("aria-current", "true"); li.append(make("span", "me_badge", "나")); }
			if (can_manage) {
				const manage = make("button", "text_button manage_button", "관리");
				manage.type = "button";
				manage.dataset.personId = person.id;
				manage.setAttribute("aria-haspopup", "dialog");
				manage.setAttribute("aria-label", person.name + "님 관리: 이름 바꾸기, 재입장");
				li.append(manage);
			}
			list.append(li);
			if (focused_id === person.id) li.querySelector("button").focus({ preventScroll: true });
		});
	}
	function draw_bids(list_id) {
		const list = by_id(list_id);
		if (!list) return;
		list.replaceChildren();
		const bids = app.game.recent_bids || [];
		if (!bids.length) { add_empty_item(list, "입찰 기록이 아직 없습니다."); return; }
		bids.forEach(function (bid) { add_list_item(list, bid.name || "참가자", format_money(bid.amount)); });
	}
	function draw_sales(list_id) {
		const list = by_id(list_id);
		if (!list) return;
		list.replaceChildren();
		const sales = app.game.sales || [];
		if (!sales.length) { add_empty_item(list, "아직 낙찰된 품목이 없습니다."); return; }
		sales.forEach(function (sale) {
			add_list_item(list, sale.name, sale.winner ? sale.winner + " · " + format_money(sale.amount) : "유찰");
		});
	}
	function draw_scope(body_id) {
		const body = by_id(body_id);
		if (!body) return;
		body.replaceChildren();
		const items = app.game.items || [];
		if (!items.length) {
			const row = make("tr");
			const cell = make("td", "", app.game.status === "lobby" ? "게임을 시작하면 " + game_values(app.game).length + "개 품목이 여기에 표시됩니다." : "표시할 경매 품목이 없습니다.");
			cell.colSpan = 3;
			row.append(cell);
			body.append(row);
			return;
		}
		items.forEach(function (item, index) {
			const row = make("tr");
			const order = make("td", "", String(index + 1));
			const value = make("th", "", item.name);
			value.scope = "row";
			const status = make("td");
			if (item.active) { row.dataset.status = "current"; status.textContent = "현재 경매 중 · " + leader_text(app.game.active_item, ""); }
			else if (item.completed && item.winner) { row.dataset.status = "sold"; status.textContent = "낙찰 · " + item.winner + " · " + format_money(item.amount); }
			else if (item.completed) { row.dataset.status = "passed"; status.textContent = "유찰"; }
			else { row.dataset.status = "waiting"; status.textContent = "대기 중"; }
			row.append(order, value, status);
			body.append(row);
		});
	}
	function my_wins() {
		return (app.game.items || []).filter(function (item) { return item.completed && item.winner && item.winner === app.my_name; });
	}
	/* 내가 낙찰받은 가치: 품목 설명, 낙찰가, 계획 금액과 별표를 함께 보여 줍니다. */
	function draw_my_wins() {
		const list = by_id("my_wins");
		const wins = my_wins();
		set_text("my_wins_count", wins.length + "개");
		if (!list) return;
		list.replaceChildren();
		if (!wins.length) { add_empty_item(list, "아직 낙찰받은 가치가 없습니다."); set_text("my_wins_total", ""); return; }
		const plan = read_plan();
		const stars = read_stars();
		let used = 0;
		wins.forEach(function (item) {
			const value = value_by_id(item.id);
			const li = make("li", "win_detail");
			const head = make("p", "win_detail_name");
			if (stars.indexOf(Number(item.id)) >= 0) {
				const icon = make("span", "mask_icon star_icon");
				icon.setAttribute("aria-hidden", "true");
				head.append(icon, make("span", "sr_only", "꼭 사고 싶은 가치,"));
			}
			head.append(make("strong", "", value ? value.short_name : item.name));
			li.append(head);
			if (value && value.lead) li.append(make("p", "win_detail_lead", value.lead + " " + value.short_name));
			const facts = make("dl", "win_detail_facts");
			const add_fact = function (term, detail) {
				const row = make("div");
				row.append(make("dt", "", term), make("dd", "", detail));
				facts.append(row);
			};
			add_fact("낙찰가", format_money(item.amount));
			add_fact("계획 금액", plan[item.id] ? format_money(plan[item.id]) : "계획에 없던 가치");
			li.append(facts);
			list.append(li);
			used += Number(item.amount) || 0;
		});
		set_text("my_wins_total", wins.length + "개 · 모두 " + format_money(used));
	}

	/* 입찰 계획: 경매 전에 품목마다 쓸 금액을 적습니다. 이 기기에만 저장합니다.
	 * 사회자가 뺀 품목의 계획과 별표는 지우지 않고 숨겼다가, 다시 넣으면 되살립니다. */
	function plan_key() { return "auction_plan_" + app.room_code + "_" + app.participant_id; }
	function read_plan() {
		try { return JSON.parse(localStorage.getItem(plan_key()) || "{}"); } catch (error) { return {}; }
	}
	function save_plan(plan) {
		try { localStorage.setItem(plan_key(), JSON.stringify(plan)); } catch (error) { /* 저장할 수 없어도 화면 표시는 유지합니다. */ }
	}
	/* 꼭 사고 싶은 가치(별표). 최대 4개, 이 기기에만 저장하고 서버로 보내지 않습니다. */
	const max_stars = 4;
	function star_key() { return "auction_star_" + app.room_code + "_" + app.participant_id; }
	function read_stars() {
		try { const saved = JSON.parse(localStorage.getItem(star_key()) || "[]"); return Array.isArray(saved) ? saved.map(Number) : []; } catch (error) { return []; }
	}
	function save_stars(stars) {
		try { localStorage.setItem(star_key(), JSON.stringify(stars)); } catch (error) { /* 저장할 수 없어도 화면 표시는 유지합니다. */ }
	}
	/* 이번 게임에 나오는 품목의 별표만 셉니다. */
	function shown_stars() {
		const ids = game_values(app.game).map(function (value) { return Number(value.id); });
		return read_stars().filter(function (id) { return ids.indexOf(id) >= 0; });
	}
	function shown_plan() {
		const plan = read_plan();
		const shown = {};
		game_values(app.game).forEach(function (value) { if (plan[value.id]) shown[value.id] = plan[value.id]; });
		return shown;
	}
	function draw_star_status() {
		const count = shown_stars().length;
		set_text("star_status", "꼭 사고 싶은 가치 " + count + " / " + max_stars + "개");
	}
	function make_star_button(value) {
		const button = make("button", "star_toggle");
		button.type = "button";
		button.dataset.valueId = String(value.id);
		button.setAttribute("aria-describedby", "star_status");
		const icon = make("span", "mask_icon star_icon");
		icon.setAttribute("aria-hidden", "true");
		button.append(icon, make("span", "sr_only", value.name + " 꼭 사고 싶은 가치로 표시"));
		button.addEventListener("click", function () {
			const stars = read_stars();
			const id = Number(value.id);
			const at = stars.indexOf(id);
			if (at >= 0) stars.splice(at, 1);
			else if (shown_stars().length >= max_stars) { set_message("star_message", "꼭 사고 싶은 가치는 " + max_stars + "개까지 고를 수 있어요. 다른 별표를 먼저 풀어 주세요.", "error"); return; }
			else stars.push(id);
			save_stars(stars);
			set_message("star_message", "", "");
			button.setAttribute("aria-pressed", String(at < 0));
			draw_star_status();
		});
		return button;
	}
	function plan_total() {
		const plan = shown_plan();
		return Object.keys(plan).reduce(function (sum, key) { return sum + (Number(plan[key]) || 0); }, 0);
	}
	function update_plan_total() {
		const status = by_id("plan_total");
		if (!status) return;
		const total = plan_total();
		const budget = game_budget();
		status.textContent = "계획 합계 " + format_money(total) + " / 예산 " + format_money(budget) + (total > budget ? " · 예산보다 " + format_money(total - budget) + " 많습니다." : " · 남는 계획 금액 " + format_money(budget - total));
		status.dataset.state = total > budget ? "over" : "ok";
	}
	function draw_plan(editable) {
		const body = by_id("plan_rows");
		if (!body) return;
		const items = app.game.items || [];
		const by_value_id = new Map(items.map(function (item) { return [Number(item.id), item]; }));
		const plan = shown_plan();
		const shown_values = game_values(app.game);
		const ready_key = shown_values.map(function (value) { return value.id; }).join(",");
		if (body.dataset.ready !== ready_key) {
			/* 표를 다시 그려도 적고 있던 칸으로 돌아갑니다. */
			const focused_id = body.contains(document.activeElement) ? document.activeElement.id : "";
			body.replaceChildren();
			shown_values.forEach(function (value) {
				const row = make("tr");
				row.dataset.valueId = String(value.id);
				const head = make("th");
				head.scope = "row";
				const label = make("span", "plan_item_name", value.id + ". " + value.name);
				label.id = "plan_item_" + value.id;
				const head_line = make("div", "plan_item_head");
				head.append(head_line);
				if (editable) head_line.append(make_star_button(value), label);
				else {
					const mark = make("span", "star_mark");
					mark.dataset.valueId = String(value.id);
					head_line.append(mark, label);
				}
				const plan_cell = make("td");
				if (editable) {
					const input = make("input", "plan_input");
					input.type = "number"; input.inputMode = "numeric"; input.min = "0"; input.max = String(game_budget()); input.step = String(game_step());
					input.id = "plan_amount_" + value.id;
					const reading = make("span", "money_reading", plan[value.id] ? format_money(plan[value.id]) : "");
					reading.id = "plan_reading_" + value.id;
					input.setAttribute("aria-labelledby", "plan_item_" + value.id + " plan_amount_heading");
					input.value = plan[value.id] ? String(plan[value.id]) : "";
					input.addEventListener("input", function () {
						const next = read_plan();
						const amount = Number(input.value);
						if (amount > 0) next[value.id] = amount; else delete next[value.id];
						reading.textContent = amount > 0 ? format_money(amount) : "";
						save_plan(next);
						update_plan_total();
						/* 숫자를 하나 칠 때마다 읽지 않고, 다 적은 뒤 한 번만 알립니다. */
						const left = game_budget() - plan_total();
						announce((amount > 0 ? format_money(amount) : "계획 지움") + ". 합계 " + format_money(plan_total()) + ", " + (left < 0 ? "예산보다 " + format_money(-left) + " 많습니다." : format_money(left) + " 남음."), 1000);
					});
					plan_cell.append(input, reading);
				} else plan_cell.textContent = plan[value.id] ? format_money(plan[value.id]) : "-";
				row.append(head, plan_cell, make("td", "plan_result"));
				body.append(row);
			});
			body.dataset.ready = ready_key;
			if (focused_id && by_id(focused_id)) by_id(focused_id).focus({ preventScroll: true });
		}
		const stars = read_stars();
		body.querySelectorAll(".star_toggle").forEach(function (button) { button.setAttribute("aria-pressed", String(stars.indexOf(Number(button.dataset.valueId)) >= 0)); });
		body.querySelectorAll(".star_mark").forEach(function (mark) {
			const on = stars.indexOf(Number(mark.dataset.valueId)) >= 0;
			mark.replaceChildren();
			if (!on) return;
			const icon = make("span", "mask_icon star_icon");
			icon.setAttribute("aria-hidden", "true");
			mark.append(icon, make("span", "sr_only", "꼭 사고 싶은 가치,"));
		});
		draw_star_status();
		let used = 0; let planned_and_won = 0;
		shown_values.forEach(function (value) {
			const item = by_value_id.get(Number(value.id));
			const result = body.querySelector('tr[data-value-id="' + value.id + '"] .plan_result');
			if (!result) return;
			if (!item) result.textContent = app.game.status === "lobby" ? "시작 전" : "-";
			else if (item.completed && item.winner === app.my_name) { result.textContent = "내가 낙찰 · " + format_money(item.amount); used += Number(item.amount) || 0; if (plan[value.id]) planned_and_won += 1; }
			else if (item.completed && item.winner) result.textContent = item.winner + " 낙찰 · " + format_money(item.amount);
			else if (item.completed) result.textContent = "유찰";
			else if (item.active) result.textContent = "경매 중";
			else result.textContent = "대기";
		});
		update_plan_total();
		const planned_count = Object.keys(plan).length;
		set_text("plan_summary", app.game.status === "lobby" ? "계획한 품목 " + planned_count + "개" : "실제 사용 " + format_money(used) + " · 계획한 " + planned_count + "개 중 " + planned_and_won + "개 낙찰");
		return { used: used, planned_count: planned_count, planned_and_won: planned_and_won };
	}

	/* ---------- 홈 (index.html) ---------- */
	function status_label(status) {
		if (status === "lobby") return "입장 받는 중";
		if (status === "running") return "경매 진행 중";
		return "종료";
	}
	async function load_rooms() {
		if (screen !== "home") return;
		/* 새로고침 아이콘 단추는 불러오는 동안 돌아가고(aria-busy), 결과는 room_list_status가 읽어 줍니다. */
		const refresh_button = by_id("refresh_rooms");
		if (refresh_button) refresh_button.setAttribute("aria-busy", "true");
		try {
			const result = await api("list_rooms", { known: Object.keys(read_sessions()).slice(0, 50) });
			render_rooms(result.rooms || []);
		} catch (error) {
			set_message("room_list_status", error.message, "error");
		} finally {
			if (refresh_button) refresh_button.removeAttribute("aria-busy");
		}
	}
	function open_saved(room_code, record) { navigate(page_url(screen_for_record(record), room_code), false); }
	function render_rooms(rooms) {
		const list = by_id("room_list");
		const sessions = read_sessions();
		/* 15초마다 불러와도 바뀐 것이 없으면 다시 그리지 않고, 바뀌었으면 보고 있던 방의 단추로 초점을 돌려놓습니다. */
		const key = JSON.stringify([rooms, Object.keys(sessions)]);
		if (list.dataset.key === key && by_id("room_list_status").dataset.kind !== "error") return;
		const focused_title = list.contains(document.activeElement) ? document.activeElement.dataset.roomTitle : "";
		list.dataset.key = key;
		list.replaceChildren();
		set_message("room_list_status", rooms.length ? "공개된 방 " + rooms.length + "개" : "지금 열려 있는 공개 방이 없습니다. 새 방을 만들어 보세요.", "");
		rooms.forEach(function (room) {
			const li = make("li", "room_card");
			li.dataset.status = room.status;
			const title = make("h3", "room_title", room.title);
			const meta = make("p", "room_meta", "사회자 " + room.host_name + " · " + room.participant_count + "명 · " + status_label(room.status));
			const actions = make("div", "room_actions");
			const saved = room.room_code ? sessions[room.room_code] : null;
			if (saved) {
				const resume = make("button", "primary_button", "이어서 하기");
				resume.type = "button";
				resume.setAttribute("aria-label", room.title + " 이어서 하기");
				resume.addEventListener("click", function () { open_saved(room.room_code, saved); });
				actions.append(resume);
			} else if (room.status === "lobby") {
				const choose = make("button", "secondary_button", "이 방 선택");
				choose.type = "button";
				choose.setAttribute("aria-label", room.title + " 방 선택하고 비밀번호 입력하기");
				choose.addEventListener("click", function () { choose_room(room); });
				actions.append(choose);
			}
			li.append(title, meta);
			if (actions.children.length) { actions.firstChild.dataset.roomTitle = room.title; li.append(actions); }
			list.append(li);
			if (focused_title === room.title && actions.children.length) actions.firstChild.focus({ preventScroll: true });
		});
		if (focused_title && !can_focus(document.activeElement)) by_id("refresh_rooms").focus({ preventScroll: true });
	}
	function choose_room(room) {
		by_id("join_room_name").value = room.title;
		set_message("join_message", "'" + room.title + "' 방을 골랐습니다. 입장 비밀번호와 이름을 입력하세요.", "success");
		by_id("join_password").focus();
	}
	function same_room_name(left, right) {
		const key = function (value) { return String(value || "").normalize("NFC").trim().replace(/\s+/g, " ").toLocaleLowerCase("ko-KR"); };
		return key(left) !== "" && key(left) === key(right);
	}
	/* 비밀번호 보기 단추(눈 아이콘): 누르면 글자가 보이고(aria-pressed="true"), 다시 누르면 가립니다.
	 * 이름(aria-label)은 그대로 두고 눌림 상태로 보이기·가리기를 알립니다. 아이콘은 CSS가 바꿉니다. */
	function setup_password_toggles() {
		document.querySelectorAll("[data-password-toggle]").forEach(function (button) {
			button.addEventListener("click", function () {
				const input = by_id(button.dataset.passwordToggle);
				const show = input.type === "password";
				input.type = show ? "text" : "password";
				button.setAttribute("aria-pressed", String(show));
			});
		});
	}
	function render_resume() {
		const sessions = read_sessions();
		const codes = Object.keys(sessions).sort(function (a, b) { return sessions[b].saved_at - sessions[a].saved_at; });
		const panel = by_id("resume_panel");
		const list = by_id("resume_list");
		list.replaceChildren();
		panel.hidden = !codes.length;
		codes.forEach(function (code) {
			const record = sessions[code];
			const li = make("li", "room_card");
			li.append(make("h3", "room_title", record.title || "가치관 경매게임"));
			li.append(make("p", "room_meta", (record.kind === "host" ? "사회자" : "참가자") + " · " + (record.name || "")));
			const actions = make("div", "room_actions");
			const resume = make("button", "primary_button", "이어서 하기");
			resume.type = "button";
			resume.setAttribute("aria-label", (record.title || "가치관 경매게임") + " 이어서 하기");
			resume.addEventListener("click", function () { open_saved(code, record); });
			const remove = make("button", "secondary_button", "기록 지우기");
			remove.type = "button";
			remove.setAttribute("aria-label", (record.title || "가치관 경매게임") + " 기록을 이 기기에서 지우기");
			remove.addEventListener("click", function () { forget_session(code); render_resume(); load_rooms(); by_id("lobby_title").focus(); });
			actions.append(resume, remove);
			li.append(actions);
			list.append(li);
		});
	}
	function setup_home() {
		by_id("lobby_title").setAttribute("tabindex", "-1");
		by_id("refresh_rooms").addEventListener("click", load_rooms);
		submit_once("join_form", async function () {
			set_message("join_message", "", "");
			const room_name = by_id("join_room_name").value.trim();
			const name = by_id("join_name").value.trim();
			const sessions = read_sessions();
			const saved_code = Object.keys(sessions).find(function (code) { return sessions[code].kind === "player" && same_room_name(sessions[code].title, room_name); });
			if (saved_code) { open_saved(saved_code, sessions[saved_code]); return true; }
			try {
				const joined = await api("join_by_name", { room_name: room_name, password: by_id("join_password").value, name: name });
				by_id("join_password").value = "";
				save_session(joined.room_code, { kind: "player", token: joined.token, participant_id: joined.participant_id, name: joined.name, title: joined.title });
				navigate(page_url("waiting.html", joined.room_code), false);
				return true;
			} catch (error) { set_message("join_message", error.message, "error"); }
		});
		submit_once("create_form", async function () {
			set_message("create_message", "", "");
			try {
				const created = await api("create_game", {
					title: by_id("create_title_input").value,
					host_name: by_id("create_host_name").value,
					password: by_id("create_password").value,
					entry_password: by_id("create_entry_password").value,
					listed: by_id("create_listed").checked,
					starting_balance: Number((document.querySelector('input[name="create_budget"]:checked') || { value: default_budget }).value)
				});
				const entry_password = by_id("create_entry_password").value;
				by_id("create_password").value = "";
				by_id("create_entry_password").value = "";
				save_session(created.room_code, { kind: "host", moderator_token: created.moderator_token, name: created.host_name, title: created.title, entry_password: entry_password });
				navigate(page_url("host.html", created.room_code), false);
				return true;
			} catch (error) { set_message("create_message", error.message, "error"); }
		});
		submit_once("host_login_form", async function () {
			set_message("host_login_message", "", "");
			try {
				const login = await api("moderator_login_by_name", { room_name: by_id("host_login_room").value.trim(), password: by_id("host_login_password").value });
				by_id("host_login_password").value = "";
				const code = login.room_code;
				save_session(code, { kind: "host", moderator_token: login.moderator_token, name: login.host_name, title: login.title });
				navigate(page_url("host.html", code), false);
				return true;
			} catch (error) {
				set_message("host_login_message", error.message, "error");
			}
		});
		setup_reentry();
		render_resume();
		const requested = room_param();
		if (url_param("notice") === "expired") set_message("join_message", "이전 입장 기록을 확인할 수 없어 지웠습니다. 다시 입장해 주세요.", "error");
		else if (url_param("notice") === "left") set_message("join_message", "방에서 나왔습니다. 다른 방을 고르거나 다시 입장할 수 있어요.", "success");
		else if (url_param("notice") === "kicked") set_message("join_message", "사회자가 대기실에서 내보냈습니다. 궁금한 점은 사회자에게 물어봐 주세요.", "error");
		else if (url_param("notice") === "moved") set_message("join_message", "다른 기기에서 이어서 하고 있어 이 기기의 연결을 끊었습니다.", "success");
		/* QR 코드·입장 링크로 들어오면 주소의 방 정보로 방 이름을 미리 채웁니다. */
		if (requested && room_code_pattern.test(requested)) {
			api("room_info", { room_code: requested }).then(function (state) {
				if (!by_id("reentry_room").value) by_id("reentry_room").value = state.title;
				if (!by_id("join_room_name").value) by_id("join_room_name").value = state.title;
				if (!by_id("host_login_room").value) by_id("host_login_room").value = state.title;
				if (!url_param("notice") && !hash_param("reentry")) set_message("join_message", "'" + state.title + "' 방입니다. 입장 비밀번호와 이름을 입력하세요.", "success");
			}).catch(function () { /* 끝난 방이면 그냥 빈칸으로 둡니다. */ });
		}
		setup_password_toggles();
		show_connection("", "준비됨");
		load_rooms();
		app.lobby_timer = window.setInterval(function () { if (document.visibilityState === "visible") load_rooms(); }, 15000);
	}

	/* 재입장: 사회자가 준 QR 코드나 번호로 새 휴대폰에서 이어 갑니다. QR 코드로 와도 단추를 눌러야 들어갑니다. */
	function setup_reentry() {
		const code = hash_param("reentry");
		const room_input = by_id("reentry_room");
		let room_code = code && room_code_pattern.test(room_param()) ? room_param() : "";
		room_input.addEventListener("input", function () { room_code = ""; });
		submit_once("reentry_form", async function () {
			set_message("reentry_message", "", "");
			try {
				const body = { code: by_id("reentry_code").value.trim() };
				if (room_code) body.room_code = room_code; else body.room_name = room_input.value.trim();
				const joined = await api(room_code ? "reenter" : "reenter_by_name", body);
				save_session(joined.room_code, { kind: "player", token: joined.token, participant_id: joined.participant_id, name: joined.name, title: joined.title });
				navigate(page_url("waiting.html", joined.room_code), true);
				return true;
			} catch (error) { set_message("reentry_message", error.message, "error"); }
		});
		if (!code) return;
		by_id("reentry_code").value = code;
		by_id("reentry_panel").open = true;
		by_id("reentry_panel").scrollIntoView({ block: "center" });
		by_id("reentry_submit").focus({ preventScroll: true });
	}

	/* ---------- 게임 대기 (waiting.html) ---------- */
	renderers.waiting = function () {
		const game = app.game;
		draw_room_heading("게임 대기");
		set_text("my_name", app.my_name);
		const count = (game.participants || []).length;
		set_text("people_count", count + "명 입장");
		draw_participants("participant_list");
		draw_plan(true);
	};
	function setup_waiting() {
		setup_look_notice();
		by_id("rename_button").addEventListener("click", function () {
			by_id("rename_input").value = app.my_name;
			set_message("rename_message", "", "");
			by_id("rename_dialog").showModal();
			by_id("rename_input").select();
		});
		submit_once("rename_form", async function () {
			try {
				const renamed = await api("rename_self", { room_code: app.room_code, token: app.token, name: by_id("rename_input").value });
				by_id("rename_dialog").close();
				set_message("screen_message", "이름을 '" + renamed.name + "'으로 바꿨습니다. 입찰 계획은 그대로 있습니다.", "success");
				await after_action();
			} catch (error) { set_message("rename_message", error.message, "error"); }
		});
		by_id("leave_button").addEventListener("click", async function () {
			if (app.leaving) return;
			if (!window.confirm("방에서 나가 홈으로 갈까요? 다시 들어오려면 이름을 다시 입력해야 합니다.")) return;
			app.leaving = true;
			try { await api("leave", { room_code: app.room_code, token: app.token }); }
			catch (error) {
				/* 게임이 시작되었거나 연결이 끊겨 나가지 못했으면 기록을 지우지 않고 남습니다. 지우면 같은 이름으로 다시 들어올 수 없습니다. */
				app.leaving = false;
				set_message("screen_message", error.message, "error");
				if (error.status) refresh_state();
				else app.connection_message = error.message;
				return;
			}
			close_live();
			try { localStorage.removeItem(plan_key()); localStorage.removeItem(star_key()); } catch (error) { /* 무시 */ }
			forget_session(app.room_code);
			navigate(page_url("index.html", app.room_code, { notice: "left" }), true);
		});
	}

	/* ---------- 게임 중 (play.html) ---------- */
	renderers.play = function (previous_game) {
		const game = app.game;
		if (game.reopened && game.active_item && !(previous_game && previous_game.active_item && previous_game.active_item.id === game.active_item.id)) {
			set_message("screen_message", "낙찰이 취소되어 '" + game.active_item.name + "' 입찰을 다시 받습니다.", "success");
		}
		const me = me_in_game();
		const balance = game.my_balance === null || game.my_balance === undefined ? null : Number(game.my_balance);
		const is_leader = Boolean(game.is_highest_bidder);
		/* 다른 사람이 더 높게 부르면 '입찰이 접수되었습니다'를 지웁니다. 남아 있으면 아직 내가 최고인 줄 압니다. */
		if (previous_game && previous_game.is_highest_bidder && !is_leader && game.active_item && previous_game.active_item && previous_game.active_item.id === game.active_item.id) set_message("screen_message", "", "");
		draw_room_heading("경매 진행 중");
		set_text("my_name", app.my_name);
		if (balance !== null) set_text("my_balance", format_money(balance));
		const active = game.active_item;
		const form = by_id("bid_form");
		set_text("current_leader", leader_text(active, app.my_name));
		set_text("bid_bar_leader", active && active.highest_bid ? "최고 " + format_money(active.highest_bid) + " · " + (active.highest_bidder_name || "참가자") : "아직 입찰 없음");
		by_id("current_leader").dataset.me = active && is_leader ? "true" : "false";
		const completed = (game.items || []).filter(function (item) { return item.completed; }).length;
		if (!active) {
			set_text("round_status", "다음 품목 준비 중 · 완료 " + completed + " / " + (game.items || []).length);
			set_text("current_item_name", "사회자가 다음 경매 품목을 열고 있습니다.");
			const last = game.last_closed;
			set_text("current_leader", last ? "직전 품목 " + last.name + " · " + (last.winner ? last.winner + " 낙찰 · " + format_money(last.amount) : "유찰") : "");
			set_text("current_bid_summary", "현재 잔액 " + (balance !== null ? format_money(balance) : "확인 중"));
			form.hidden = true;
		} else {
			set_text("round_status", "현재 경매 품목 · " + (completed + 1) + "번째 / " + (game.items || []).length);
			set_text("current_item_name", active.name);
			set_text("current_bid_summary", is_leader ? "다른 참가자가 더 높게 부르면 다시 입찰할 수 있어요." : "다음 입찰은 " + format_money(active.next_bid) + "부터 가능합니다.");
			const paused = Boolean(game.timer && game.timer.paused);
			const can_bid = me && !is_leader && !paused && balance !== null && balance >= active.next_bid;
			form.hidden = !can_bid;
			if (paused) set_text("current_bid_summary", "잠시 멈춤 · 사회자가 다시 시작하면 입찰할 수 있어요.");
			if (can_bid) {
				const amount = by_id("bid_amount");
				const active_key = String(active.id) + ":" + String(active.next_bid);
				amount.min = String(active.next_bid);
				amount.step = String(game.bid_step);
				amount.max = String(balance);
				if (amount.dataset.activeKey !== active_key || Number(amount.value) < active.next_bid) { amount.value = String(active.next_bid); amount.dataset.activeKey = active_key; }
				set_text("bid_hint", "다음 입찰 가능 금액 " + format_money(active.next_bid) + " · 입찰 단위 " + format_money(game.bid_step) + " · 내 잔액 " + format_money(balance));
				draw_bid_amount();
				draw_quick_bids(Number(game.bid_step));
			} else if (me && !is_leader && !paused && balance !== null && balance < active.next_bid) {
				set_text("current_bid_summary", "잔액이 다음 입찰 금액보다 적어 이번 품목은 지켜보며 응원해 주세요.");
			}
		}
		draw_my_wins();
		if (active && !form.hidden && !(previous_game && previous_game.active_item && previous_game.active_item.id === active.id)) show_current_item();
	};
	/* 휴대폰에서 아래에 붙은 입찰 묶음이 새 품목의 이름이나 최고가를 가리면, 품목 카드가 맨 위에 오도록 화면을 맞춥니다. */
	function show_current_item() {
		window.requestAnimationFrame(function () {
			const bar = document.querySelector(".bid_bar");
			if (window.getComputedStyle(bar).position !== "sticky" || document.querySelector("dialog[open]")) return;
			if (by_id("current_leader").getBoundingClientRect().bottom > bar.getBoundingClientRect().top) document.querySelector(".current_item_card").scrollIntoView({ block: "start" });
		});
	}
	/* 입력한 금액을 입찰 단추에 "11만 원 입찰하기"처럼 보여 줍니다. */
	function draw_bid_amount() {
		const amount = Number(by_id("bid_amount").value);
		const reading = amount > 0 ? format_money(amount) : "";
		set_text("bid_amount_reading", reading);
		set_text("bid_submit", (reading ? reading + " " : "") + "입찰하기");
	}
	/* 간편 추가 버튼은 예산에 맞춘 입찰 단위의 1배·5배·10배입니다. */
	function draw_quick_bids(step) {
		const multiples = [1, 5, 10];
		by_id("bid_form").querySelectorAll("[data-bid-increment]").forEach(function (button, index) {
			const add = step * multiples[index];
			button.dataset.bidIncrement = String(add);
			button.textContent = "+" + format_money(add).replace(/ 원$/, "원");
			button.setAttribute("aria-label", "현재 입력 금액에 " + format_money(add) + " 추가");
		});
	}
	function setup_play() {
		setup_look_notice();
		by_id("my_wins_button").addEventListener("click", function () {
			draw_my_wins();
			by_id("my_wins_dialog").showModal();
		});
		by_id("my_wins_dialog").addEventListener("close", function () { by_id("my_wins_button").focus(); });
		by_id("bid_amount").addEventListener("input", function () { draw_bid_amount(); set_message("screen_message", "", ""); });
		submit_once("bid_form", async function () {
			const amount = Number(by_id("bid_amount").value);
			try {
				await api("place_bid", { room_code: app.room_code, token: app.token, amount: amount });
				set_message("screen_message", format_money(amount) + " 입찰이 접수되었습니다.", "success");
				await after_action();
			} catch (error) {
				set_message("screen_message", error.message, "error");
			}
		});
		by_id("bid_form").querySelectorAll("[data-bid-increment]").forEach(function (button) {
			button.addEventListener("click", function () {
				const amount = by_id("bid_amount");
				const minimum = Number(amount.min) || 0;
				const current = Number(amount.value) || minimum;
				const next = current + Number(button.dataset.bidIncrement);
				const balance = app.game ? Number(app.game.my_balance) : 0;
				if (next > balance) { set_message("screen_message", "간편 추가 금액이 남은 잔액을 초과합니다. 직접 금액을 입력해 주세요.", "error"); return; }
				amount.value = String(next);
				draw_bid_amount();
				set_message("screen_message", "", "");
				announce(format_money(next));
			});
		});
	}

	/* ---------- 낙찰 축하 (sold.html) ---------- */
	renderers.sold = function () {
		const game = app.game;
		const value_id = Number(url_param("item"));
		const item = (game.items || []).find(function (entry) { return Number(entry.id) === value_id; });
		/* 내가 낙찰받은 품목이 아니면 경매 화면으로 돌려보냅니다. */
		if (!item || !item.completed || item.winner !== app.my_name) { go("play.html"); return; }
		const value = value_by_id(value_id);
		const short_name = value ? value.short_name : item.name;
		document.title = short_name + " 낙찰 축하 | " + game.title + " | 가치관 경매게임";
		set_text("room_host", game.title + " · 낙찰 축하");
		set_text("screen_title", "축하합니다, " + app.my_name + "님!");
		set_text("sold_lead", value ? value.lead : "");
		set_text("sold_item", short_name + topic_particle(short_name) + " 낙찰받았어요");
		set_text("sold_amount", format_money(item.amount));
		set_text("sold_balance", game.my_balance === null || game.my_balance === undefined ? "-" : format_money(game.my_balance));
		const quote = quotes[value_id];
		const figure = by_id("sold_quote");
		if (quote && quote.quote) {
			set_text("sold_quote_text", quote.quote);
			set_text("sold_quote_source", quote.source || "");
			figure.hidden = false;
		} else figure.hidden = true;
		const back = by_id("back_to_play");
		back.href = page_url("play.html", app.room_code);
	};

	/* ---------- 게임 결과 (result.html) ---------- */
	renderers.result = function () {
		const game = app.game;
		draw_room_heading("게임 결과");
		const wins = my_wins();
		const used = wins.reduce(function (sum, item) { return sum + (Number(item.amount) || 0); }, 0);
		set_text("result_used", format_money(used));
		set_text("result_left", "남은 잔액 " + format_money(game.my_balance === null || game.my_balance === undefined ? game_budget() - used : game.my_balance));
		set_text("result_count", wins.length + "개");
		draw_my_wins();
		const plan_info = draw_plan(false);
		const plan = shown_plan();
		const unplanned = wins.filter(function (item) { return !plan[item.id]; }).length;
		set_text("result_plan_match", "계획한 " + plan_info.planned_count + "개 중 " + plan_info.planned_and_won + "개 낙찰 · 계획에 없던 낙찰 " + unplanned + "개");
		/* 별표 비교: 꼭 사고 싶던 가치 가운데 몇 개를 실제로 샀는지 */
		const stars = shown_stars();
		const star_list = by_id("star_result_list");
		star_list.replaceChildren();
		const won_ids = wins.map(function (item) { return Number(item.id); });
		const star_won = stars.filter(function (id) { return won_ids.indexOf(id) >= 0; }).length;
		set_text("star_result_summary", stars.length ? "꼭 사고 싶던 " + stars.length + "개 중 " + star_won + "개 낙찰" : "대기 화면에서 별표를 고르지 않았어요.");
		stars.forEach(function (id) {
			const value = value_by_id(id);
			const item = (game.items || []).find(function (entry) { return Number(entry.id) === id; });
			const result = !item || !item.completed ? "경매하지 않음" : item.winner === app.my_name ? "내가 낙찰 · " + format_money(item.amount) : item.winner ? item.winner + " 낙찰 · " + format_money(item.amount) : "유찰";
			const li = add_list_item(star_list, value ? value.short_name : String(id), result);
			li.dataset.won = String(won_ids.indexOf(id) >= 0);
		});
		draw_sales("sales_list");
		draw_share_form();
	};
	/* 한 단어 나눔: 사회자가 열면 결과 화면에 입력 칸이 뜹니다. */
	function draw_share_form() {
		const panel = by_id("share_panel");
		const share = app.game.share || { open: false };
		const was_hidden = panel.hidden;
		panel.hidden = !share.open && !app.game.my_word;
		set_text("share_panel_question", share.question || "");
		const input = by_id("share_word");
		const form = by_id("share_word_form");
		form.hidden = !share.open;
		if (document.activeElement !== input && input.dataset.key !== app.game.my_word) { input.value = app.game.my_word || ""; input.dataset.key = app.game.my_word || ""; }
		set_text("share_current", app.game.my_word ? "낸 단어: " + app.game.my_word + (app.game.my_word_pending ? " · 사회자가 확인하면 전광판에 떠요." : "") + (share.open ? " · 다시 내면 바뀝니다." : "") : share.open ? "아직 내지 않았어요." : "");
		if (was_hidden && !panel.hidden && share.open) { by_id("share_panel_title").focus({ preventScroll: false }); }
	}
	function setup_result() {
		submit_once("share_word_form", async function () {
			try {
				const word = by_id("share_word").value;
				await api("submit_word", { room_code: app.room_code, token: app.token, word: word });
				set_message("share_message", word.trim() ? "'" + word.trim() + "' 단어를 냈습니다. " + (app.game.share && app.game.share.review ? "사회자가 확인하면 전광판에 떠요." : "전광판을 봐 주세요.") : "낸 단어를 지웠습니다.", "success");
				by_id("share_word").dataset.key = "";
				await after_action();
			} catch (error) { set_message("share_message", error.message, "error"); }
		});
	}

	/* ---------- 사회자 (host.html) ---------- */
	/* 입장 비밀번호는 서버에 원문이 없어, 방을 만든 이 기기에 저장해 둔 값만 보여 줍니다. 발표 화면에 비치지 않도록 처음엔 가립니다. */
	function draw_share_password() {
		const saved = (read_sessions()[app.room_code] || {}).entry_password || "";
		const holder = by_id("share_entry_password");
		const toggle = by_id("share_password_toggle");
		toggle.hidden = !saved;
		if (!saved) { holder.textContent = "방을 만든 기기에서 확인하세요"; holder.dataset.hidden = "false"; return; }
		const shown = toggle.getAttribute("aria-pressed") === "true";
		holder.dataset.hidden = String(!shown);
		if (shown) { holder.textContent = saved; return; }
		const dots = make("span", "", "●".repeat(Math.min(saved.length, 8)));
		dots.setAttribute("aria-hidden", "true");
		holder.replaceChildren(dots, make("span", "sr_only", "가려짐"));
	}
	renderers.host = function () {
		const game = app.game;
		set_text("host_room_title", game.title);
		set_text("host_room_host", "사회자 " + game.host_name + " (나)");
		document.title = game.title + " | 사회자 | 가치관 경매게임";
		set_text("host_participant_count", (game.participants || []).length + "명 입장");
		set_text("share_room_name", game.title);
		draw_share_password();
		set_text("share_url", page_url("index.html", app.room_code));
		by_id("display_link").href = display_url(game.display_key);
		draw_stage_frame();
		by_id("selection_panel").hidden = game.status !== "lobby";
		by_id("live_panel").hidden = game.status === "lobby";
		set_text("host_budget", "총 예산 " + format_money(game_budget()) + " · 입찰 단위 " + format_money(game_step()));
		if (game.status === "lobby") {
			const count = (game.participants || []).length;
			draw_item_summary(game);
			by_id("start_game_button").disabled = !count;
			by_id("start_game_button").textContent = count ? "게임 시작 (" + count + "명)" : "참가자 입장을 기다리는 중";
		} else {
			const active = game.active_item;
			const completed = game.items.filter(function (item) { return item.completed; }).length;
			set_text("host_round_status", game.status === "finished" ? "게임 종료" : active ? "현재 경매 진행 중 · " + (completed + 1) + "번째 / " + game.items.length : "다음 품목 진행 준비");
			set_text("host_item_name", active ? active.name : game.status === "finished" ? "게임을 마쳤습니다. 아래 '마무리 진행'에서 전광판 화면을 넘겨 주세요." : "다음 품목을 열어 주세요.");
			set_text("host_leader", active ? leader_text(active, "") : "");
			set_text("host_bid_summary", active ? (active.highest_bid ? "다음 입찰은 " + format_money(active.next_bid) + "부터" : "첫 입찰 " + format_money(active.next_bid) + "부터") : "완료 " + completed + " / " + game.items.length + "개 품목");
			const remaining = game.items.some(function (item) { return !item.completed; });
			draw_item_pickers(game);
			by_id("open_next_button").disabled = !!active || !remaining || game.status === "finished";
			by_id("close_item_button").disabled = !active || game.status === "finished";
			by_id("finish_game_button").disabled = game.status === "finished" || !!active;
			/* 게임이 끝나면 품목 고르기와 진행 단추를 숨기고 '마무리 진행'만 씁니다. */
			document.querySelector("#live_panel .next_item_field").hidden = game.status === "finished";
			document.querySelector("#live_panel .moderator_controls").hidden = game.status === "finished";
			const paused = Boolean(game.timer && game.timer.paused);
			by_id("timer_controls").hidden = !(game.status === "running" && active);
			const pause = by_id("pause_button");
			pause.setAttribute("aria-pressed", String(paused));
			pause.textContent = paused ? "다시 시작" : "일시정지";
			by_id("countdown_5_button").disabled = paused;
			by_id("countdown_10_button").disabled = paused;
			draw_settings_form(game);
			const notice = by_id("join_notice_button");
			const notice_on = Boolean(game.settings && game.settings.join_notice);
			notice.disabled = Boolean(game.settings && game.settings.join_locked);
			notice.setAttribute("aria-pressed", String(notice_on));
			notice.textContent = notice_on ? "입장 안내 닫기" : "입장 안내 띄우기";
			const undo = by_id("undo_close_button");
			undo.hidden = !game.last_closed;
			by_id("undo_close_help").hidden = !game.last_closed;
			if (game.last_closed) set_text("undo_close_help", "다음 품목을 열기 전까지 '" + game.last_closed.name + "' " + last_closed_text(game.last_closed) + "을 취소할 수 있습니다.");
			by_id("sold_back_button").hidden = !game.sold_screen;
			by_id("sold_back_help").hidden = !game.sold_screen;
		}
		const lock = by_id("join_lock_button");
		const locked = Boolean(game.settings && game.settings.join_locked);
		lock.disabled = game.status === "finished";
		lock.setAttribute("aria-pressed", String(locked));
		lock.textContent = locked ? "입장 잠금 풀기" : "입장 잠그기";
		draw_finish_panel(game);
		by_id("result_tools").hidden = game.status === "lobby";
		by_id("settings_panel").hidden = game.status !== "running";
		const look = by_id("look_notice_button");
		const look_on = Boolean(game.look_notice);
		look.disabled = game.status === "finished";
		look.setAttribute("aria-pressed", String(look_on));
		look.textContent = look_on ? "'전광판 봐 주세요' 안내 끄기" : "참가자에게 '전광판 봐 주세요' 띄우기";
		draw_participants("host_participant_list", true);
		draw_bids("host_recent_bids");
		draw_sales("host_sales");
		draw_scope("host_scope");
		render_present_bar(game);
		draw_resume_row();
	};
	/* 게임이 끝난 뒤: 전광판 화면 고르기와 한 단어 나눔 */
	function draw_finish_panel(game) {
		const finished = game.status === "finished";
		by_id("finish_panel").hidden = !finished;
		if (!finished) return;
		const view = game.finish_view || "best";
		by_id("finish_panel").querySelectorAll("[data-finish-view]").forEach(function (button) { button.setAttribute("aria-pressed", String(button.dataset.finishView === view)); });
		const share = game.share || { open: false, words: [] };
		const question = by_id("share_question");
		if (document.activeElement !== question && question.dataset.key !== share.question) { question.value = share.question; question.dataset.key = share.question; }
		const toggle = by_id("share_toggle_button");
		toggle.textContent = share.open ? "한 단어 나눔 닫기" : "한 단어 나눔 열기";
		toggle.className = share.open ? "secondary_button" : "primary_button";
		const review = by_id("share_review");
		review.disabled = share.open;
		if (share.open || review.dataset.key !== String(share.review)) { review.checked = Boolean(share.review); review.dataset.key = String(share.review); }
		draw_pending_words(share.pending || []);
		set_text("share_word_count", share.words.length + "개");
		const list = by_id("share_word_list");
		const key = JSON.stringify([share.words, share.open]);
		if (list.dataset.key === key) return;
		list.dataset.key = key;
		list.replaceChildren();
		if (!share.words.length) { add_empty_item(list, share.open ? "아직 전광판에 띄운 단어가 없습니다." : "한 단어 나눔을 열면 여기에 단어가 모입니다."); return; }
		share.words.forEach(function (entry) {
			const li = make("li", "", entry.word);
			const remove = make("button", "text_button", "지우기");
			remove.type = "button";
			remove.dataset.wordId = String(entry.id);
			remove.setAttribute("aria-label", "'" + entry.word + "' 지우기");
			li.append(remove);
			list.append(li);
		});
	}
	/* 사회자 확인을 켰을 때 기다리는 단어: 띄우거나 지웁니다. */
	function draw_pending_words(pending) {
		by_id("share_pending").hidden = !pending.length;
		set_text("share_pending_count", pending.length + "개");
		const list = by_id("share_pending_list");
		const key = JSON.stringify(pending);
		if (list.dataset.key === key) return;
		list.dataset.key = key;
		list.replaceChildren();
		pending.forEach(function (entry) {
			const li = make("li", "", entry.word);
			[["approve_word", "띄우기"], ["delete_word", "지우기"]].forEach(function (choice) {
				const button = make("button", "text_button" + (choice[0] === "approve_word" ? " approve_button" : ""), choice[1]);
				button.type = "button";
				button.dataset.wordAction = choice[0];
				button.dataset.wordId = String(entry.id);
				button.setAttribute("aria-label", "'" + entry.word + "' " + choice[1]);
				li.append(button);
			});
			list.append(li);
		});
	}
	/* 끝낸 지 10분이 지나면 '게임 다시 이어 하기'를 숨깁니다. */
	function draw_resume_row() {
		const row = by_id("resume_game_row");
		if (!row || !app.game) return;
		const until = Number(app.game.resume_until) || 0;
		const left = until - (Date.now() + app.clock_offset);
		row.hidden = app.game.status !== "finished" || left <= 0;
		by_id("present_bar").querySelector('[data-host-action="resume"]').hidden = row.hidden;
		if (!row.hidden) set_text("resume_game_help", "실수로 끝냈다면 " + clock_text(until - app.clock_offset) + "까지 되돌릴 수 있습니다. 이미 낸 단어는 숨겼다가 게임을 다시 끝내면 보여 줍니다.");
	}
	function clock_text(time) { return new Intl.DateTimeFormat("ko-KR", { hour: "numeric", minute: "2-digit" }).format(new Date(time)); }

	/* ---------- 경매할 품목 고르기 (사회자, 시작 전) ----------
	 * 직접 고르기, 영역별로 고르기, 개수를 정해 무작위로 고르기가 모두 같은 목록의 체크를 바꿉니다. 저장을 눌러야 적용됩니다. */
	function draw_item_summary(game) {
		const picked = game_values(game);
		const parts = (window.auction_categories || []).map(function (category) {
			return category.short_name + " " + picked.filter(function (value) { return value.category === category.key; }).length + "개";
		});
		set_text("item_summary", (picked.length === values.length ? "전체 " : "") + picked.length + "개 · " + parts.join(", "));
	}
	function item_checks(category) {
		return Array.from(by_id("item_groups").querySelectorAll('input[type="checkbox"]')).filter(function (input) { return !category || input.dataset.itemCategory === category; });
	}
	function draw_item_count() {
		const count = item_checks().filter(function (input) { return input.checked; }).length;
		set_text("item_pick_count", values.length + "개 중 " + count + "개를 골랐습니다.");
		(window.auction_categories || []).forEach(function (category) {
			const checks = item_checks(category.key);
			const on = checks.filter(function (input) { return input.checked; }).length;
			set_text("item_group_count_" + category.key, on + " / " + checks.length + "개");
		});
	}
	function shuffled(list) {
		const result = list.slice();
		for (let index = result.length - 1; index > 0; index -= 1) {
			const other = Math.floor(Math.random() * (index + 1));
			const kept = result[index]; result[index] = result[other]; result[other] = kept;
		}
		return result;
	}
	/* 영역마다 고르게: 영역을 번갈아 돌며 하나씩 뽑습니다. 나누어떨어지지 않으면 어느 영역이 하나 더 나올지도 무작위입니다. */
	function random_value_ids(count, balanced) {
		if (!balanced) return shuffled(values).slice(0, count).map(function (value) { return Number(value.id); });
		const piles = shuffled(window.auction_categories || []).map(function (category) { return shuffled(values.filter(function (value) { return value.category === category.key; })); });
		const ids = [];
		while (ids.length < count && piles.some(function (pile) { return pile.length; })) piles.forEach(function (pile) { if (pile.length && ids.length < count) ids.push(Number(pile.pop().id)); });
		return ids;
	}
	function setup_item_picker() {
		const groups = by_id("item_groups");
		(window.auction_categories || []).forEach(function (category) {
			const field = make("fieldset", "item_group");
			field.dataset.category = category.key;
			const legend = make("legend", "", category.short_name + " " + category.name + " ");
			const count = make("span", "item_group_count");
			count.id = "item_group_count_" + category.key;
			legend.append(count);
			const actions = make("div", "item_group_actions");
			[["모두 고르기", true], ["모두 빼기", false]].forEach(function (choice) {
				const button = make("button", "secondary_button", choice[0]);
				button.type = "button";
				button.setAttribute("aria-label", category.short_name + " " + choice[0]);
				button.addEventListener("click", function () { item_checks(category.key).forEach(function (input) { input.checked = choice[1]; }); set_message("item_picker_message", "", ""); draw_item_count(); });
				actions.append(button);
			});
			const list = make("div", "item_group_list");
			values.filter(function (value) { return value.category === category.key; }).forEach(function (value) {
				const label = make("label", "check_label");
				const input = make("input");
				input.type = "checkbox";
				input.value = String(value.id);
				input.dataset.itemCategory = category.key;
				label.append(input, make("span", "", value.id + ". " + value.short_name));
				list.append(label);
			});
			field.append(legend, actions, list);
			groups.append(field);
		});
		groups.addEventListener("change", function () { set_message("item_picker_message", "", ""); draw_item_count(); });
		by_id("item_picker_button").addEventListener("click", function () {
			const picked = game_values(app.game).map(function (value) { return Number(value.id); });
			item_checks().forEach(function (input) { input.checked = picked.indexOf(Number(input.value)) >= 0; });
			set_message("item_picker_message", "", "");
			draw_item_count();
			by_id("item_dialog").showModal();
		});
		by_id("item_all_button").addEventListener("click", function () { item_checks().forEach(function (input) { input.checked = true; }); set_message("item_picker_message", "", ""); draw_item_count(); });
		by_id("item_none_button").addEventListener("click", function () { item_checks().forEach(function (input) { input.checked = false; }); set_message("item_picker_message", "", ""); draw_item_count(); });
		by_id("item_random_button").addEventListener("click", function () {
			const count = Number(by_id("item_random_count").value);
			if (!Number.isInteger(count) || count < 1 || count > values.length) { set_message("item_picker_message", "개수를 1~" + values.length + " 사이로 적어 주세요.", "error"); by_id("item_random_count").focus(); return; }
			const ids = random_value_ids(count, by_id("item_random_balanced").checked);
			item_checks().forEach(function (input) { input.checked = ids.indexOf(Number(input.value)) >= 0; });
			set_message("item_picker_message", count + "개를 무작위로 골랐습니다. 아래에서 바꿀 수 있습니다.", "success");
			draw_item_count();
		});
		by_id("item_form").addEventListener("submit", async function (event) {
			event.preventDefault();
			const ids = item_checks().filter(function (input) { return input.checked; }).map(function (input) { return Number(input.value); });
			if (!ids.length) { set_message("item_picker_message", "품목을 하나 이상 골라 주세요.", "error"); return; }
			try {
				await api("set_items", { room_code: app.room_code, moderator_token: app.moderator_token, value_ids: ids });
				by_id("item_dialog").close();
				set_message("host_message", "경매할 품목을 " + ids.length + "개로 정했습니다. 참가자의 계획표에도 바로 반영됩니다.", "success");
				await after_action();
			} catch (error) { set_message("item_picker_message", error.message, "error"); }
		});
	}

	/* ---------- 참가자 관리 창 (사회자): 이름 바꾸기, 재입장, 내보내기 ---------- */
	function setup_person_dialog() {
		const dialog = by_id("person_dialog");
		let person_id = "";
		const person_name = function () { const person = (app.game.participants || []).find(function (entry) { return entry.id === person_id; }); return person ? person.name : ""; };
		const send = function (action, body) { return api(action, Object.assign({ room_code: app.room_code, moderator_token: app.moderator_token, participant_id: person_id }, body || {})); };
		by_id("host_participant_list").addEventListener("click", function (event) {
			const button = event.target.closest("[data-person-id]");
			if (!button) return;
			person_id = button.dataset.personId;
			set_text("person_dialog_title", person_name() + "님 관리");
			by_id("person_name").value = person_name();
			by_id("person_reentry_result").hidden = true;
			by_id("person_kick_section").hidden = app.game.status !== "lobby";
			set_message("person_message", "", "");
			dialog.showModal();
		});
		/* 창을 닫으면 번호를 화면에서 지웁니다. */
		dialog.addEventListener("close", function () {
			by_id("person_reentry_code").textContent = "";
			by_id("person_reentry_qr").replaceChildren();
			by_id("person_reentry_qr").dataset.href = "";
			const button = by_id("host_participant_list").querySelector('[data-person-id="' + person_id + '"]');
			if (button) button.focus();
		});
		by_id("person_form").addEventListener("submit", async function (event) {
			event.preventDefault();
			try {
				const renamed = await send("rename_participant", { name: by_id("person_name").value });
				set_text("person_dialog_title", renamed.name + "님 관리");
				set_message("person_message", "이름을 '" + renamed.name + "'으로 바꿨습니다. 낙찰 기록의 이름도 함께 바뀌었습니다.", "success");
				await after_action();
			} catch (error) { set_message("person_message", error.message, "error"); }
		});
		by_id("person_reentry_button").addEventListener("click", async function () {
			try {
				const issued = await send("issue_reentry");
				set_text("person_reentry_code", issued.code.slice(0, 3) + " " + issued.code.slice(3));
				set_text("person_reentry_until", clock_text(issued.expires_at) + "까지 한 번만 쓸 수 있습니다.");
				by_id("person_reentry_result").hidden = false;
				draw_qr(by_id("person_reentry_qr"), page_url("index.html", app.room_code) + "#reentry=" + issued.code, 200, issued.name + "님 재입장 QR 코드");
				set_message("person_message", "재입장 번호를 만들었습니다.", "success");
			} catch (error) { set_message("person_message", error.message, "error"); }
		});
		by_id("person_kick_button").addEventListener("click", function () {
			const name = person_name();
			if (!window.confirm(name + "님을 대기실에서 내보낼까요?")) return;
			dialog.close();
			host_action("kick_participant", name + "님을 내보냈습니다.", { participant_id: person_id });
		});
	}

	/* 사회자가 남은 품목 가운데 다음에 경매할 것을 고릅니다. 조작 화면과 발표 화면의 선택 상자는 같은 값을 씁니다. */
	function draw_item_pickers(game) {
		const remaining = (game.items || []).filter(function (item) { return !item.completed && !item.active; });
		const key = remaining.map(function (item) { return item.id; }).join(",");
		["next_item_select", "present_item_select"].forEach(function (id) {
			const select = by_id(id);
			if (!select || select.dataset.key === key) return;
			const previous = select.value;
			select.replaceChildren();
			remaining.forEach(function (item) {
				const option = make("option", "", item.id + ". " + item.name);
				option.value = String(item.id);
				select.append(option);
			});
			if (!remaining.length) { const option = make("option", "", "남은 품목이 없습니다"); option.value = ""; select.append(option); }
			if (remaining.some(function (item) { return String(item.id) === previous; })) select.value = previous;
			select.disabled = !remaining.length;
			select.dataset.key = key;
		});
	}
	async function host_action(action, message, body) {
		try {
			await api(action, Object.assign({ room_code: app.room_code, moderator_token: app.moderator_token }, body || {}));
			set_message("host_message", message, "success");
			set_message("present_message", message, "success");
			await after_action();
		} catch (error) {
			set_message("host_message", error.message, "error");
			set_message("present_message", error.message, "error");
		}
	}
	/* 화면 구성: control(조작 화면, 전광판은 따로) · split(전광판 + 조작판 나란히) · present(전광판 크게 + 아래 진행 막대) */
	const layout_storage_key = "auction_host_layout";
	const layout_names = { control: "조작 화면", split: "분할 화면", present: "발표 화면" };
	function read_layout() {
		try { const saved = localStorage.getItem(layout_storage_key); return ["control", "split", "present"].indexOf(saved) >= 0 ? saved : "control"; }
		catch (error) { return "control"; }
	}
	function save_layout(layout) {
		try { localStorage.setItem(layout_storage_key, layout); } catch (error) { /* 저장하지 못해도 바로 적용합니다. */ }
	}
	/* 전광판 열쇠는 방 상태와 함께 오므로, 상태를 받은 뒤에 전광판을 엽니다. */
	function draw_stage_frame() {
		const frame = by_id("host_stage_frame");
		const wanted = !by_id("host_stage").hidden && app.game ? display_url(app.game.display_key) : "about:blank";
		if (frame.dataset.src !== wanted) { frame.src = wanted; frame.dataset.src = wanted; }
	}
	function apply_layout(layout, move_focus) {
		by_id("host_view").dataset.layout = layout;
		document.body.dataset.hostLayout = layout;
		document.querySelectorAll('input[name="host_layout"]').forEach(function (input) { input.checked = input.value === layout; });
		set_text("layout_current", "지금 화면 구성: " + layout_names[layout]);
		const show_stage = layout !== "control";
		by_id("host_stage").hidden = !show_stage;
		by_id("present_bar").hidden = layout !== "present";
		draw_stage_frame();
		if (layout !== "present" && document.fullscreenElement) document.exitFullscreen().catch(function () { /* 무시 */ });
		if (!move_focus) return;
		if (layout === "present") by_id("present_exit").focus();
		else by_id("apply_layout_button").focus();
	}
	function render_present_bar(game) {
		const active = game.active_item;
		const items = game.items || [];
		const remaining = items.some(function (item) { return !item.completed; });
		const count = (game.participants || []).length;
		let status;
		if (game.status === "lobby") status = "참가자 " + count + "명 입장 · 총 예산 " + format_money(game_budget()) + " · 품목 " + game_values(game).length + "개";
		else if (game.status === "finished") status = "게임 종료";
		else if (active) status = "경매 중: " + active.name + " · " + leader_text(active, "");
		else status = "다음 품목 준비 · 완료 " + items.filter(function (item) { return item.completed; }).length + " / " + items.length;
		set_text("present_status", status);
		const bar = by_id("present_bar");
		const set = function (action, visible, disabled) {
			const button = bar.querySelector('[data-host-action="' + action + '"]');
			button.hidden = !visible;
			button.disabled = Boolean(disabled);
		};
		set("start", game.status === "lobby", !count);
		set("open_next", game.status === "running", !!active || !remaining);
		by_id("present_item_field").hidden = game.status !== "running";
		if (game.status === "running") draw_item_pickers(game);
		const paused = Boolean(game.timer && game.timer.paused);
		set("countdown_5", game.status === "running" && !!active, paused);
		set("countdown_10", game.status === "running" && !!active, paused);
		set("pause", game.status === "running" && !!active, false);
		const pause = bar.querySelector('[data-host-action="pause"]');
		pause.setAttribute("aria-pressed", String(paused));
		pause.textContent = paused ? "다시 시작" : "일시정지";
		set("close_item", game.status === "running", !active);
		set("sold_back", Boolean(game.sold_screen), false);
		set("undo", Boolean(game.last_closed), false);
		set("finish", game.status === "running", !!active);
		["best", "talk", "words"].forEach(function (view) {
			set("view_" + view, game.status === "finished", false);
			bar.querySelector('[data-host-action="view_' + view + '"]').setAttribute("aria-pressed", String((game.finish_view || "best") === view));
		});
		set("look", game.status !== "finished", false);
		const look = bar.querySelector('[data-host-action="look"]');
		look.setAttribute("aria-pressed", String(Boolean(game.look_notice)));
		look.textContent = game.look_notice ? "안내 끄기" : "전광판 봐 주세요";
	}
	/* 진행 설정 칸은 서버 값이 바뀌었을 때만 다시 채웁니다. 사회자가 고르는 도중에 값이 되돌아가지 않게 하려는 것입니다. */
	function draw_settings_form(game) {
		const form = by_id("settings_form");
		const settings = game.settings || {};
		const key = JSON.stringify(settings);
		if (form.dataset.key === key) return;
		form.dataset.key = key;

		by_id("setting_auto_close").value = String(settings.auto_close_s || 0);
	}
	function last_closed_text(last) {
		return last.winner ? "낙찰(" + last.winner + " · " + format_money(last.amount) + ")" : "유찰";
	}

	/* ---------- 결과 보관: 인쇄와 CSV ---------- */
	async function load_results() {
		return api("export_results", { room_code: app.room_code, moderator_token: app.moderator_token });
	}
	/* 참가자별 정리: 낙찰 품목, 쓴 금액, 남은 잔액 */
	function people_summary(results) {
		return results.participants.map(function (person) {
			const wins = results.items.filter(function (item) { return item.completed && item.winner === person.name; });
			return { name: person.name, wins: wins.map(function (item) { return item.name; }), spent: wins.reduce(function (sum, item) { return sum + (Number(item.amount) || 0); }, 0), balance: person.balance };
		});
	}
	function sold_rows(results) {
		return results.items.filter(function (item) { return item.completed; }).sort(function (a, b) { return String(a.closed_at).localeCompare(String(b.closed_at)); });
	}
	function local_time(iso) {
		return iso ? new Intl.DateTimeFormat("ko-KR", { dateStyle: "short", timeStyle: "medium" }).format(new Date(iso)) : "";
	}
	function draw_print_report(results) {
		const report = by_id("print_report");
		report.replaceChildren();
		report.append(make("h1", "", results.title + " 결과"));
		report.append(make("p", "", "사회자 " + results.host_name + " · 총 예산 " + format_money(results.starting_balance) + " · " + local_time(new Date().toISOString()) + " 기준"));
		const table = function (caption, heads, rows) {
			const node = make("table");
			node.append(make("caption", "", caption));
			const head_row = make("tr");
			heads.forEach(function (text) { const cell = make("th", "", text); cell.scope = "col"; head_row.append(cell); });
			const thead = make("thead");
			thead.append(head_row);
			const tbody = make("tbody");
			rows.forEach(function (row) {
				const tr = make("tr");
				row.forEach(function (text, index) {
					const cell = make(index === 0 ? "th" : "td", "", text);
					if (index === 0) cell.scope = "row";
					tr.append(cell);
				});
				tbody.append(tr);
			});
			if (!rows.length) { const tr = make("tr"); const cell = make("td", "", "기록이 없습니다."); cell.colSpan = heads.length; tr.append(cell); tbody.append(tr); }
			node.append(thead, tbody);
			report.append(node);
		};
		table("낙찰 결과", ["품목", "낙찰자", "낙찰가"], sold_rows(results).map(function (item) { return [item.name, item.winner || "유찰", item.winner ? format_money(item.amount) : "-"]; }));
		table("참가자별 정리", ["이름", "낙찰 품목", "쓴 금액", "남은 잔액"], people_summary(results).map(function (person) {
			return [person.name, person.wins.join(", ") || "없음", format_money(person.spent), format_money(person.balance)];
		}));
	}
	/* CSV: 엑셀에서 한글이 깨지지 않도록 앞에 BOM을 붙이고, 칸 안의 쉼표·따옴표·줄바꿈은 따옴표로 감쌉니다.
	 * 칸이 =, +, -, @로 시작하면 엑셀이 수식으로 읽지 않도록 앞에 '를 붙입니다. */
	function csv_cell(value) {
		let text = value === null || value === undefined ? "" : String(value);
		if (/^[=+\-@\t\r]/.test(text)) text = "'" + text;
		return /[",\r\n]/.test(text) ? '"' + text.replace(/"/g, '""') + '"' : text;
	}
	function build_csv(results, with_people, with_bids) {
		const lines = [];
		const add = function (row) { lines.push(row.map(csv_cell).join(",")); };
		add([results.title + " 결과"]);
		add(["낙찰 결과"]);
		add(["순서", "품목", "낙찰자", "낙찰가(원)", "마감 시각"]);
		sold_rows(results).forEach(function (item, index) { add([index + 1, item.name, item.winner || "유찰", item.winner ? item.amount : 0, local_time(item.closed_at)]); });
		if (with_people) {
			lines.push("");
			add(["참가자별 정리"]);
			add(["이름", "낙찰 품목", "쓴 금액(원)", "남은 잔액(원)"]);
			people_summary(results).forEach(function (person) { add([person.name, person.wins.join(" / "), person.spent, person.balance]); });
		}
		if (with_bids) {
			lines.push("");
			add(["모든 입찰 기록"]);
			add(["시각", "이름", "품목", "금액(원)"]);
			results.bids.forEach(function (bid) { add([local_time(bid.created_at), bid.name || "", bid.item || "", bid.amount]); });
		}
		return "﻿" + lines.join("\r\n") + "\r\n";
	}
	function file_safe(text) { return String(text || "").replace(/[\\/:*?"<>|\s]+/g, "_").slice(0, 40); }
	function setup_result_tools() {
		by_id("print_results_button").addEventListener("click", async function () {
			set_message("result_tools_message", "인쇄할 결과를 불러오는 중입니다.", "");
			try {
				draw_print_report(await load_results());
				set_message("result_tools_message", "인쇄 창에서 'PDF로 저장'을 고르면 파일로 보관할 수 있습니다.", "success");
				window.print();
			} catch (error) { set_message("result_tools_message", error.message, "error"); }
		});
		by_id("csv_download_button").addEventListener("click", async function () {
			set_message("result_tools_message", "CSV를 만드는 중입니다.", "");
			try {
				const results = await load_results();
				const blob = new Blob([build_csv(results, by_id("csv_people").checked, by_id("csv_bids").checked)], { type: "text/csv;charset=utf-8" });
				const link = make("a");
				const stamp = new Date().toISOString().slice(0, 10).replace(/-/g, "");
				link.href = URL.createObjectURL(blob);
				link.download = "가치관경매_" + file_safe(results.title) + "_" + stamp + ".csv";
				document.body.append(link);
				link.click();
				link.remove();
				window.setTimeout(function () { URL.revokeObjectURL(link.href); }, 10000);
				set_message("result_tools_message", "CSV 파일을 내려받았습니다. 참가자 이름이 들어 있으니 보관에 주의해 주세요.", "success");
			} catch (error) { set_message("result_tools_message", error.message, "error"); }
		});
	}

	function setup_host() {
		by_id("look_notice_button").addEventListener("click", function () {
			const on = Boolean(app.game && app.game.look_notice);
			host_action("set_look_notice", on ? "참가자 화면의 안내를 껐습니다." : "참가자 휴대폰에 '전광판을 봐 주세요' 안내를 띄웠습니다.", { on: !on });
		});
		/* 라디오를 고르는 것만으로는 화면을 바꾸지 않습니다(WCAG 3.2.2 입력 시 변화). 적용 버튼을 눌러야 바뀝니다. */
		by_id("apply_layout_button").addEventListener("click", function () {
			const checked = document.querySelector('input[name="host_layout"]:checked');
			const layout = checked ? checked.value : "control";
			save_layout(layout);
			apply_layout(layout, true);
		});
		by_id("present_exit").addEventListener("click", function () { save_layout("control"); apply_layout("control", true); });
		const targets = {
			start: "start_game_button", open_next: "open_next_button", close_item: "close_item_button", undo: "undo_close_button", finish: "finish_game_button",
			countdown_5: "countdown_5_button", countdown_10: "countdown_10_button", pause: "pause_button", look: "look_notice_button", sold_back: "sold_back_button", resume: "resume_game_button"
		};
		by_id("present_bar").querySelectorAll("[data-host-action]").forEach(function (button) {
			button.addEventListener("click", function () {
				const action = button.dataset.hostAction;
				if (action.indexOf("view_") === 0) { by_id("finish_panel").querySelector('[data-finish-view="' + action.slice(5) + '"]').click(); return; }
				by_id(targets[action]).click();
			});
		});
		by_id("join_lock_button").addEventListener("click", function () {
			const locked = Boolean(app.game && app.game.settings && app.game.settings.join_locked);
			host_action("set_join_locked", locked ? "입장 잠금을 풀었습니다. 새 참가자가 들어올 수 있습니다." : "입장을 잠갔습니다. 새 참가자가 들어올 수 없습니다.", { locked: !locked });
		});
		by_id("sold_back_button").addEventListener("click", function () { host_action("hide_sold_screen", "전광판을 경매판으로 돌렸습니다."); });
		setup_item_picker();
		setup_person_dialog();
		by_id("resume_game_button").addEventListener("click", function () {
			host_action("resume_game", "게임을 다시 이어 합니다. 참가자 화면도 경매 화면으로 돌아갑니다.");
		});
		window.setInterval(draw_resume_row, 5000);
		by_id("share_pending_list").addEventListener("click", function (event) {
			const button = event.target.closest("[data-word-id]");
			if (button) host_action(button.dataset.wordAction, button.dataset.wordAction === "approve_word" ? "단어를 전광판에 띄웠습니다." : "단어를 지웠습니다.", { word_id: Number(button.dataset.wordId) });
		});
		by_id("finish_panel").querySelectorAll("[data-finish-view]").forEach(function (button) {
			button.addEventListener("click", function () { host_action("set_finish_view", "전광판을 '" + button.textContent.replace(/^\d\.\s*/, "") + "' 화면으로 바꿨습니다.", { view: button.dataset.finishView }); });
		});
		by_id("share_form").addEventListener("submit", function (event) {
			event.preventDefault();
			const open = !(app.game && app.game.share && app.game.share.open);
			host_action("set_share", open ? "한 단어 나눔을 열었습니다. 전광판이 단어 구름으로 바뀝니다." : "한 단어 나눔을 닫았습니다. 모인 단어는 그대로 보입니다.", { open: open, question: by_id("share_question").value, review: by_id("share_review").checked });
		});
		by_id("share_word_list").addEventListener("click", function (event) {
			const button = event.target.closest("[data-word-id]");
			if (!button) return;
			host_action("delete_word", "단어를 지웠습니다.", { word_id: Number(button.dataset.wordId) });
		});
		const fullscreen = by_id("present_fullscreen");
		if (!document.fullscreenEnabled) fullscreen.hidden = true;
		fullscreen.addEventListener("click", function () {
			if (document.fullscreenElement) document.exitFullscreen().catch(function () { /* 무시 */ });
			else document.documentElement.requestFullscreen().catch(function () { set_message("present_message", "이 브라우저에서는 전체 화면을 열 수 없습니다. 브라우저의 전체 화면 기능(F11)을 써 주세요.", "error"); });
		});
		document.addEventListener("fullscreenchange", function () {
			const on = Boolean(document.fullscreenElement);
			fullscreen.setAttribute("aria-pressed", String(on));
			fullscreen.textContent = on ? "전체 화면 끝내기" : "전체 화면";
		});
		by_id("copy_display_link").addEventListener("click", async function () {
			if (!app.game) return;
			const url = display_url(app.game.display_key);
			try { await navigator.clipboard.writeText(url); set_message("host_message", "전광판 주소를 복사했습니다. 파티홀 TV의 브라우저에서 열어 주세요.", "success"); }
			catch (error) { window.prompt("파티홀 TV의 브라우저에서 이 전광판 주소를 열어 주세요.", url); }
		});
		/* 게임 시작을 누르면 시작 설정 창(늦은 입장 허용, 자동 낙찰 시간)을 먼저 보여 줍니다. */
		by_id("start_game_button").addEventListener("click", function () {
			const dialog = by_id("start_dialog");
			dialog.returnValue = "";
			dialog.showModal();
		});
		by_id("start_dialog").addEventListener("close", function () {
			if (this.returnValue !== "start") { by_id("start_game_button").focus(); return; }
			host_action("start_game", "게임을 시작했습니다. 경매할 품목을 골라 열어 주세요.", {
				settings: { auto_close_s: Number(by_id("start_auto_close").value) }
			});
		});
		by_id("countdown_5_button").addEventListener("click", function () { host_action("start_countdown", "5초 마감 카운트다운을 시작했습니다.", { seconds: 5 }); });
		by_id("countdown_10_button").addEventListener("click", function () { host_action("start_countdown", "10초 마감 카운트다운을 시작했습니다.", { seconds: 10 }); });
		by_id("pause_button").addEventListener("click", function () {
			const paused = Boolean(app.game && app.game.timer && app.game.timer.paused);
			host_action("set_paused", paused ? "진행을 다시 시작했습니다." : "진행을 잠시 멈췄습니다. 입찰과 타이머가 함께 멈춥니다.", { paused: !paused });
		});
		by_id("join_notice_button").addEventListener("click", function () {
			const on = Boolean(app.game && app.game.settings && app.game.settings.join_notice);
			host_action("update_settings", on ? "전광판의 입장 안내를 닫았습니다." : "전광판에 입장 안내를 띄웠습니다.", { settings: { join_notice: !on } });
		});
		by_id("settings_form").addEventListener("submit", async function (event) {
			event.preventDefault();
			try {
				await api("update_settings", { room_code: app.room_code, moderator_token: app.moderator_token, settings: { auto_close_s: Number(by_id("setting_auto_close").value) } });
				set_message("settings_message", "진행 설정을 적용했습니다.", "success");
				by_id("settings_form").dataset.key = "";
				await after_action();
			} catch (error) { set_message("settings_message", error.message, "error"); }
		});
		by_id("open_next_button").addEventListener("click", function () {
			const select = by_id("next_item_select");
			const value_id = Number(select.value);
			if (!value_id) { set_message("host_message", "경매할 품목을 골라 주세요.", "error"); select.focus(); return; }
			const option = select.options[select.selectedIndex];
			host_action("open_next", "'" + (option ? option.textContent : "") + "' 경매를 시작했습니다.", { value_id: value_id });
		});
		/* 두 선택 상자의 값을 맞춥니다. 고르기만 해서는 경매가 시작되지 않습니다(WCAG 3.2.2). */
		["next_item_select", "present_item_select"].forEach(function (id, index, ids) {
			by_id(id).addEventListener("change", function () { by_id(ids[1 - index]).value = by_id(id).value; });
		});
		/* 낙찰 확정 전에 누구에게 얼마에 낙찰되는지 한 번 확인합니다. */
		by_id("close_item_button").addEventListener("click", function () {
			const active = app.game && app.game.active_item;
			if (!active) return;
			const question = active.highest_bid
				? "'" + active.name + "'" + topic_particle(active.name) + " " + (active.highest_bidder_name || "참가자") + "님께 " + format_money(active.highest_bid) + "에 낙찰할까요?"
				: "'" + active.name + "'에 입찰이 없어 유찰됩니다. 마감할까요?";
			if (!window.confirm(question)) return;
			host_action("close_item", active.highest_bid ? "낙찰을 확정했습니다. 다음 품목을 열기 전까지 취소할 수 있습니다." : "유찰로 마감했습니다.");
		});
		by_id("undo_close_button").addEventListener("click", function () {
			const last = app.game && app.game.last_closed;
			if (!last) return;
			set_text("undo_dialog_text", "'" + last.name + "' " + last_closed_text(last) + "을 취소하고 품목을 다시 열까요?");
			const dialog = by_id("undo_dialog");
			dialog.returnValue = "";
			dialog.showModal();
		});
		by_id("undo_dialog").addEventListener("close", function () {
			const mode = this.returnValue;
			if (mode !== "keep" && mode !== "reset") { by_id("undo_close_button").focus(); return; }
			host_action("undo_close", mode === "keep" ? "낙찰을 취소하고 기록을 살려 다시 열었습니다." : "낙찰을 취소하고 처음부터 다시 받습니다.", { mode: mode })
				.then(function () { by_id("close_item_button").focus(); });
		});
		setup_result_tools();
		by_id("finish_game_button").addEventListener("click", function () {
			const left = (app.game && app.game.items || []).filter(function (item) { return !item.completed; }).length;
			if (!window.confirm((left ? "아직 경매하지 않은 품목이 " + left + "개 남아 있습니다. 그래도 " : "") + "게임을 종료할까요? 종료한 뒤 10분 안에는 다시 이어 할 수 있습니다.")) return;
			host_action("finish_game", "게임을 종료했습니다.");
		});
		by_id("share_password_toggle").addEventListener("click", function () {
			const shown = this.getAttribute("aria-pressed") !== "true";
			this.setAttribute("aria-pressed", String(shown));
			draw_share_password();
		});
		by_id("copy_share_link").addEventListener("click", async function () {
			const url = page_url("index.html", app.room_code);
			try { await navigator.clipboard.writeText(url); set_message("host_message", "입장 링크를 복사했습니다.", "success"); }
			catch (error) { window.prompt("참가자에게 이 입장 링크를 공유해 주세요.", url); }
		});
		apply_layout(read_layout(), false);
	}

	/* ---------- 전광판 (display.html) ---------- */
	/* 효과음은 처음부터 켜져 있습니다. 브라우저는 화면을 한 번 누르기 전까지 소리를 막을 수 있어, 첫 터치·클릭·키 입력 때 소리를 풀어 둡니다. */
	function draw_sound_button() {
		by_id("sound_toggle").setAttribute("aria-pressed", String(app.sound_on));
		set_text("sound_label", app.sound_on ? "효과음 끄기" : "효과음 켜기");
	}
	function setup_sound() {
		app.sounds = { bid: new Audio("media/gold.mp3"), sold: new Audio("media/dageki1.mp3") };
		Object.keys(app.sounds).forEach(function (name) { app.sounds[name].preload = "auto"; });
		const button = by_id("sound_toggle");
		draw_sound_button();
		button.addEventListener("click", function () {
			app.sound_on = !app.sound_on;
			draw_sound_button();
			const context = audio_context();
			if (context && context.state !== "running") context.resume().catch(function () { /* 무시 */ });
			if (app.sound_on) play_sound("bid");
		});
		const unlock = function () {
			["pointerdown", "keydown"].forEach(function (type) { document.removeEventListener(type, unlock, true); });
			const context = audio_context();
			if (context && context.state !== "running") context.resume().catch(function () { /* 무시 */ });
			Object.keys(app.sounds).forEach(function (name) {
				const sound = app.sounds[name];
				sound.muted = true;
				const reset = function () { sound.pause(); sound.currentTime = 0; sound.muted = false; };
				try { const playing = sound.play(); if (playing) playing.then(reset, function () { sound.muted = false; }); else reset(); } catch (error) { sound.muted = false; }
			});
		};
		["pointerdown", "keydown"].forEach(function (type) { document.addEventListener(type, unlock, true); });
	}
	function play_sound(name) {
		if (!app.sound_on || !app.sounds) return;
		const sound = app.sounds[name];
		try { sound.currentTime = 0; const playing = sound.play(); if (playing) playing.catch(function () { /* 브라우저가 막으면 조용히 넘어갑니다. */ }); } catch (error) { /* 무시 */ }
	}
	function restart_animation(node, class_name) {
		node.classList.remove(class_name);
		void node.offsetWidth;
		node.classList.add(class_name);
	}
	/* 품목 수에 맞춰 칸을 나눕니다(36개 6×6, 24개 5×5, 12개 4×3). 좁은 화면에서는 CSS가 따로 정합니다. */
	function fit_grid(grid, count) {
		const columns = Math.max(1, Math.ceil(Math.sqrt(count)));
		grid.style.setProperty("--grid_columns", String(columns));
		/* 품목이 적으면 칸이 넓어지므로 이름도 최대 두 배까지 키워 멀리서 읽기 쉽게 합니다. */
		grid.style.setProperty("--name_scale", String(Math.min(2, Math.round(600 / columns) / 100)));
		grid.style.setProperty("--grid_rows", String(Math.max(1, Math.ceil(count / columns))));
		grid.setAttribute("aria-label", "이번 게임의 " + count + "개 가치관 품목과 낙찰 현황");
	}
	function draw_game_board(newly_sold) {
		const body = by_id("game_board_grid");
		body.replaceChildren();
		const game = app.game;
		const by_value_id = new Map((game.items || []).map(function (item) { return [Number(item.id), item]; }));
		const shown_values = game_values(game);
		fit_grid(body, shown_values.length);
		shown_values.forEach(function (value) {
			const item = by_value_id.get(Number(value.id));
			const card = make("li", "display_board_card");
			const result = make("span", "display_board_result");
			const status = make("span", "display_board_status");
			const detail = make("strong");
			if (!item) { card.dataset.status = "unlisted"; status.textContent = "대기"; }
			else if (item.active) {
				card.dataset.status = "current";
				status.textContent = "경매 중";
				const active = game.active_item;
				detail.textContent = active && active.highest_bid ? format_money(active.highest_bid) + " · " + (active.highest_bidder_name || "") : "첫 입찰 대기";
			} else if (item.completed && item.winner) {
				card.dataset.status = "sold";
				const stamp = make("span", "display_board_stamp", "낙찰");
				stamp.setAttribute("aria-hidden", "true");
				if (newly_sold.has(Number(value.id))) stamp.classList.add("is_newly_sold");
				card.append(stamp);
				result.append(make("span", "sr_only", "낙찰, " + item.winner + ", " + format_money(item.amount)));
			} else if (item.completed) { card.dataset.status = "passed"; status.textContent = "유찰"; }
			else { card.dataset.status = "waiting"; status.textContent = "대기"; }
			result.append(status, detail);
			card.dataset.category = value.category;
			card.title = value.name;
			const name = make("span", "display_board_name");
			name.append(make("span", "display_board_lead", value.lead + " "), make("strong", "", value.short_name));
			card.append(make("span", "display_board_number", String(value.id).padStart(2, "0")), name, result);
			body.append(card);
		});
	}
	/* 입장 QR 코드: 한 번 만든 주소는 다시 그리지 않습니다. */
	function draw_qr(holder, href, size, alt) {
		if (!holder || holder.dataset.href === href) return;
		holder.dataset.href = href;
		holder.replaceChildren();
		if (typeof window.qrcode !== "function") return;
		const qr = window.qrcode(0, "M");
		qr.addData(href);
		qr.make();
		const image = make("img");
		image.src = qr.createDataURL(8, 2);
		image.alt = alt || "참가자 입장 QR 코드: " + href;
		image.width = size;
		image.height = size;
		holder.append(image);
	}
	function draw_display_join() {
		const href = page_url("index.html", app.room_code);
		const link = by_id("display_join_url");
		if (link.href !== href) { link.href = href; link.textContent = href; }
		draw_qr(by_id("display_join_qr"), href, 320);
		const people = app.game.participants || [];
		set_text("display_join_count", people.length + "명 입장");
		const names = by_id("display_join_names");
		names.replaceChildren();
		if (!people.length) names.append(make("li", "display_join_empty", "아직 입장한 참가자가 없습니다."));
		people.forEach(function (person) { names.append(make("li", "", person.name)); });
		const locked = Boolean(app.game.settings && app.game.settings.join_locked);
		by_id("display_join").dataset.locked = String(locked);
		by_id("display_join_locked").hidden = !locked;
	}
	/* ---------- 게임이 끝난 뒤 전광판: 베스트 3 · 함께 이야기 나누기 · 한 단어 구름 ---------- */
	function draw_finish(previous_game) {
		const game = app.game;
		const section = by_id("display_finish");
		section.hidden = game.status !== "finished";
		if (section.hidden) return;
		const view = game.finish_view || "best";
		const previous_view = previous_game && previous_game.status === "finished" ? previous_game.finish_view || "best" : null;
		section.querySelectorAll(".finish_view").forEach(function (panel) { panel.hidden = panel.dataset.view !== view; });
		section.dataset.view = view;
		if (view === "best") draw_best(previous_view !== "best");
		if (view === "words") draw_word_cloud();
	}
	/* 가장 높은 값에 낙찰된 3개. 3위부터 차례로 나타납니다(움직임 줄이기를 켜면 한꺼번에 보입니다). */
	function draw_best(replay) {
		const list = by_id("best_list");
		const sold = (app.game.items || []).filter(function (item) { return item.completed && item.winner; })
			.sort(function (a, b) { return (Number(b.amount) || 0) - (Number(a.amount) || 0); }).slice(0, 3);
		const key = JSON.stringify(sold);
		if (list.dataset.key === key && !replay) return;
		list.dataset.key = key;
		list.replaceChildren();
		if (!sold.length) { list.append(make("li", "best_empty", "낙찰된 가치가 없습니다.")); return; }
		sold.forEach(function (item, index) {
			const value = value_by_id(item.id);
			const li = make("li", "best_item");
			li.dataset.rank = String(index + 1);
			li.style.setProperty("--reveal_order", String(sold.length - 1 - index));
			li.append(make("span", "best_rank", (index + 1) + "위"));
			const body = make("div", "best_body");
			if (value && value.lead) body.append(make("span", "best_lead", value.lead));
			body.append(make("strong", "best_name", value ? value.short_name : item.name));
			body.append(make("span", "best_winner", item.winner + "님 낙찰"));
			li.append(body, make("strong", "best_amount", format_money(item.amount)));
			list.append(li);
		});
		restart_animation(list, "is_revealing");
	}
	/* 한 단어 구름: 같은 단어(띄어쓰기·대소문자 무시)를 모아, 많이 나온 단어일수록 크게 가운데에 보여 줍니다. */
	function draw_word_cloud() {
		const share = app.game.share || { words: [], question: "" };
		set_text("words_question", share.question);
		const groups = new Map();
		(share.words || []).forEach(function (entry) {
			const key = String(entry.word).replace(/\s+/g, "").toLocaleLowerCase("ko-KR");
			const group = groups.get(key) || { word: entry.word, count: 0 };
			group.count += 1;
			groups.set(key, group);
		});
		const sorted = Array.from(groups.values()).sort(function (a, b) { return b.count - a.count || a.word.localeCompare(b.word, "ko"); });
		const people = (app.game.participants || []).length;
		set_text("words_status", share.open ? (share.count || 0) + " / " + people + "명 참여 · 휴대폰 결과 화면에서 한 단어를 내 주세요." : "한 단어 나눔을 마쳤습니다.");
		const cloud = by_id("word_cloud");
		const key = JSON.stringify(sorted);
		if (cloud.dataset.key === key) return;
		cloud.dataset.key = key;
		cloud.replaceChildren();
		if (!sorted.length) { cloud.append(make("li", "word_empty", share.open ? "단어를 기다리고 있어요." : "들어온 단어가 없습니다.")); return; }
		const top = sorted[0].count;
		/* 큰 단어가 가운데 오도록 양옆으로 번갈아 놓습니다. */
		const arranged = [];
		sorted.forEach(function (group, index) { if (index % 2) arranged.push(group); else arranged.unshift(group); });
		arranged.forEach(function (group, index) {
			const li = make("li", "word_item");
			li.style.setProperty("--word_scale", String(top > 1 ? (group.count - 1) / (top - 1) : 1));
			li.dataset.tone = String(index % 4);
			li.append(make("span", "", group.word));
			if (group.count > 1) li.append(make("span", "sr_only", " " + group.count + "명"));
			cloud.append(li);
		});
	}
	/* ---------- 대기실 음악 (media/bgm/lobby.mp3) ----------
	 * 효과음과 따로 켜고 끕니다. 파일이 없으면 단추를 숨기고 아무 소리도 내지 않습니다. 대기실에서만 반복 재생하고, 게임이 시작되면 멈춥니다. */
	const music_storage_key = "auction_music_on";
	function setup_music() {
		const music = new Audio("media/bgm/lobby.mp3");
		music.loop = true;
		music.preload = "auto";
		music.volume = 0.5;
		app.music = music;
		try { app.music_on = localStorage.getItem(music_storage_key) !== "false"; } catch (error) { app.music_on = true; }
		const button = by_id("music_toggle");
		music.addEventListener("canplaythrough", function () { app.music_ready = true; button.hidden = false; draw_music(); }, { once: true });
		music.addEventListener("error", function () { app.music_ready = false; button.hidden = true; });
		button.addEventListener("click", function () {
			app.music_on = !app.music_on;
			try { localStorage.setItem(music_storage_key, String(app.music_on)); } catch (error) { /* 무시 */ }
			draw_music();
		});
		/* 브라우저가 첫 터치 전 재생을 막으면, 첫 터치·클릭·키 입력 때 다시 틀어 봅니다. */
		const retry = function () {
			["pointerdown", "keydown"].forEach(function (type) { document.removeEventListener(type, retry, true); });
			draw_music();
		};
		["pointerdown", "keydown"].forEach(function (type) { document.addEventListener(type, retry, true); });
	}
	function draw_music() {
		const music = app.music;
		if (!music) return;
		const button = by_id("music_toggle");
		button.setAttribute("aria-pressed", String(app.music_on));
		set_text("music_label", app.music_on ? "음악 끄기" : "음악 켜기");
		const wanted = app.music_ready && app.music_on && app.game && app.game.status === "lobby";
		if (wanted && music.paused) { const playing = music.play(); if (playing) playing.catch(function () { /* 첫 터치를 기다립니다. */ }); }
		else if (!wanted && !music.paused) music.pause();
	}
	/* 낙찰 화면: 낙찰되면 board.html(가치관 목록과 낙찰자·낙찰가)을 전광판 위에 띄웁니다.
	 * 저절로 닫지 않고, 사회자가 '경매판으로 돌아가기'를 누르거나 다음 품목을 열 때 닫습니다. 낙찰자 소감을 들을 시간을 두려는 것입니다. */
	function show_board(newly_sold) {
		const frame = by_id("board_frame");
		if (!frame || !frame.contentWindow) return;
		frame.contentWindow.postMessage({ type: "board_state", game: app.game, newly_sold: Array.from(newly_sold) }, window.location.origin);
		if (!frame.hidden && !frame.classList.contains("is_hiding")) return;
		frame.classList.remove("is_hiding");
		frame.hidden = false;
		restart_animation(frame, "is_showing");
	}
	function hide_board() {
		const frame = by_id("board_frame");
		if (!frame || frame.hidden) return;
		if (reduce_motion) { frame.hidden = true; return; }
		frame.classList.remove("is_showing");
		frame.classList.add("is_hiding");
		window.setTimeout(function () { if (frame.classList.contains("is_hiding")) { frame.hidden = true; frame.classList.remove("is_hiding"); } }, 300);
	}
	function newly_sold_between(previous_game, game) {
		const newly = new Set();
		if (!previous_game) return newly;
		const before = new Set((previous_game.items || []).filter(function (item) { return item.completed; }).map(function (item) { return Number(item.id); }));
		(game.items || []).forEach(function (item) { if (item.completed && item.winner && !before.has(Number(item.id))) newly.add(Number(item.id)); });
		return newly;
	}
	renderers.display = function (previous_game) {
		const game = app.game;
		const active = game.active_item;
		document.title = game.title + " | 전광판 | 가치관 경매게임";
		set_text("display_title", game.title);
		set_text("display_host", "사회자 " + game.host_name);
		set_text("display_join_room_name", game.title);
		set_text("display_bid_count", (game.bid_count || 0) + "번");
		if (game.status === "lobby") {
			set_text("display_status", "참가자 입장을 기다리는 중");
			set_text("display_item_name", "사회자가 게임을 시작하면 품목이 표시됩니다.");
		} else if (game.status === "finished") {
			set_text("display_status", "게임 종료");
			set_text("display_item_name", "함께해 주셔서 감사합니다.");
		} else if (active) {
			set_text("display_status", game.reopened ? "낙찰 취소 · 다시 입찰을 받습니다" : "현재 경매 품목");
			set_text("display_item_name", active.name);
		} else {
			set_text("display_status", "다음 품목 준비 중");
			set_text("display_item_name", "사회자가 다음 품목을 열고 있습니다.");
		}
		set_text("display_bidder", active && active.highest_bid ? active.highest_bidder_name || "참가자" : active ? "첫 입찰을 기다리는 중" : "-");
		set_text("display_bid_amount", active && active.highest_bid ? format_money(active.highest_bid) : "");
		/* 새 최고가와 새 낙찰을 찾아 연출합니다. */
		const previous_active = previous_game && previous_game.active_item;
		if (active && active.highest_bid && (!previous_active || previous_active.id !== active.id || (previous_active.highest_bid || 0) < active.highest_bid)) {
			if (previous_game) { restart_animation(by_id("display_bid"), "is_new_high"); play_sound("bid"); }
		}
		const newly_sold = newly_sold_between(previous_game, game);
		if (newly_sold.size) play_sound("sold");
		draw_game_board(newly_sold);
		if (game.sold_screen) show_board(newly_sold);
		else hide_board();
		draw_display_join();
		draw_finish(previous_game);
		by_id("display_join").hidden = game.status !== "lobby";
		draw_music();
		/* 게임 중 늦은 입장 안내 패널: 입장이 열려 있고 사회자가 띄웠을 때만 보입니다. */
		const late = by_id("display_late_join");
		const show_late = game.status === "running" && Boolean(game.settings && !game.settings.join_locked && game.settings.join_notice);
		late.hidden = !show_late;
		if (show_late) {
			set_text("display_late_join_room_name", game.title);
			draw_qr(by_id("display_late_join_qr"), page_url("index.html", app.room_code), 240);
		}
		const completed = (game.items || []).filter(function (item) { return item.completed; }).length;
		set_text("display_progress", game.status === "lobby" ? (game.participants || []).length + "명 입장" : "경매 완료 " + completed + " / " + game.items.length + "개");
	};

	/* ---------- 가치관 목록 (board.html) ---------- */
	function draw_board(game, newly_sold) {
		const items = game.items || [];
		const by_value_id = new Map(items.map(function (item) { return [Number(item.id), item]; }));
		const grid = by_id("board_grid");
		grid.replaceChildren();
		const shown_values = game_values(game);
		fit_grid(grid, shown_values.length);
		shown_values.forEach(function (value) {
			const item = by_value_id.get(Number(value.id));
			const card = make("li", "board_card");
			card.append(make("span", "board_lead", value.lead), make("span", "board_name", value.short_name));
			if (item && item.completed && item.winner) {
				card.dataset.status = "sold";
				const stamp = make("span", "board_stamp", "낙찰");
				stamp.setAttribute("aria-hidden", "true");
				if (newly_sold.has(Number(value.id))) { stamp.classList.add("is_newly_sold"); card.dataset.newly = "true"; }
				card.append(stamp, make("span", "sr_only", "낙찰, " + item.winner + ", " + format_money(item.amount)));
			} else if (item && item.completed) {
				card.dataset.status = "passed";
				card.append(make("span", "board_result", "유찰"));
			} else if (item && item.active) {
				card.dataset.status = "current";
				card.append(make("span", "board_result", "경매 중"));
			} else card.dataset.status = "waiting";
			grid.append(card);
		});
		const sold = items.filter(function (item) { return item.completed && item.winner; });
		const total = sold.reduce(function (sum, item) { return sum + (Number(item.amount) || 0); }, 0);
		const summary = by_id("board_summary");
		summary.replaceChildren("전체 " + shown_values.length + "개 중 ", make("strong", "", sold.length + "개 낙찰"), " · 낙찰 금액 합계 " + format_money(total));
		/* 낙찰 화면: 막 낙찰된 품목, 없으면 사회자가 닫기 전까지 직전 낙찰을 보여 줍니다(전광판을 새로 열어도 그대로 보이게). */
		const celebrate = by_id("board_celebrate");
		const fresh = items.filter(function (item) { return newly_sold.has(Number(item.id)) && item.winner; })[0];
		const last = game.sold_screen && game.last_closed ? items.find(function (item) { return item.completed && item.name === game.last_closed.name; }) : null;
		const shown = fresh || last;
		const text = !shown ? "" : shown.winner ? "" : "'" + shown.name + "' 품목은 입찰이 없어 유찰되었습니다.";
		if (shown && shown.winner) {
			const value = value_by_id(shown.id);
			const name = value ? value.short_name : shown.name;
			const key = shown.id + ":" + shown.winner;
			if (celebrate.dataset.key !== key) {
				celebrate.dataset.key = key;
				celebrate.replaceChildren(make("span", "board_celebrate_text", shown.winner + "님, '" + name + "' 낙찰을 축하합니다!"), make("strong", "board_celebrate_amount", format_money(shown.amount)));
				restart_animation(celebrate, "is_showing");
			}
		} else { celebrate.dataset.key = ""; celebrate.textContent = text; }
	}
	function setup_board() {
		if (url_param("embed")) {
			document.body.dataset.embed = "true";
			window.addEventListener("message", function (event) {
				if (event.origin !== window.location.origin || !event.data || event.data.type !== "board_state") return;
				draw_board(event.data.game, new Set(event.data.newly_sold || []));
			});
			return false;
		}
		return true;
	}
	renderers.board = function (previous_game) { draw_board(app.game, newly_sold_between(previous_game, app.game)); };

	/* ---------- 시작 ---------- */
	function redirect_home(notice) {
		navigate(page_url("index.html", app.room_code || room_param(), notice ? { notice: notice } : {}), true);
	}
	async function connect_room() {
		if (await refresh_state()) connect_live();
	}
	async function init() {
		try {
			if (!values.length) throw new Error("품목 목록(js/auction_values.js)을 불러오지 못했습니다. 페이지를 새로 고쳐 주세요.");
			api_base();
			if (screen === "home") {
				setup_home();
				/* 이 기기에서 들어갔던 방 주소로 들어오면 바로 그 화면으로 이어 갑니다. */
				const requested = room_param();
				const saved = requested && !url_param("notice") ? read_sessions()[requested] : null;
				/* 재입장 QR 코드로 왔으면 예전 참가 기록 대신 새 번호를 씁니다. */
				if (saved && !(hash_param("reentry") && saved.kind === "player")) open_saved(requested, saved);
				return;
			}
			app.room_code = room_param();
			if (screen === "board" && !setup_board()) return;
			if (!app.room_code) { if (screen === "display" || screen === "board") { show_connection("error", "방 코드가 링크에 없습니다."); return; } redirect_home(); return; }
			if (screen === "display") {
				app.kind = "display";
				/* 사회자 화면 안에 넣은 전광판은 사회자 화면이 같은 소식을 읽으므로 따로 알리지 않습니다. */
				if (window.parent !== window) document.querySelectorAll('[role="status"]').forEach(function (node) { node.setAttribute("aria-live", "off"); });
				setup_sound(); setup_music(); start_timer_ticker(); await connect_room(); return;
			}
			if (screen === "board") { app.kind = "display"; await connect_room(); return; }
			const record = read_sessions()[app.room_code];
			const wanted_kind = screen === "host" ? "host" : "player";
			if (!record || record.kind !== wanted_kind) { if (record) { navigate(page_url(screen_for_record(record), app.room_code), true); return; } redirect_home(); return; }
			use_session(app.room_code, record);
			save_session(app.room_code, {});
			if (screen === "waiting") setup_waiting();
			if (screen === "play") setup_play();
			if (screen === "result") setup_result();
			if (screen === "host") setup_host();
			if (screen === "play" || screen === "host") start_timer_ticker();
			show_connection("error", "게임 방 연결 중");
			await connect_room();
		} catch (error) {
			show_connection("error", "설정이 필요합니다");
			report_error(error.message);
			if (screen === "home") { set_message("join_message", error.message, "error"); set_message("room_list_status", error.message, "error"); }
			if (screen === "display") set_text("display_status", error.message);
		}
	}
	document.addEventListener("DOMContentLoaded", init);
}());
