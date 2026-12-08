/* 가치관 경매게임 화면 스크립트
 * - index.html(data-role="app"): 방 목록, 방 만들기(만든 사람 = 사회자), 입장(참가자), 사회자·참가자 화면
 * - display.html(data-role="display"): 프로젝터용 전광판
 * 서버 주소는 js/auction_config.js의 api_url에서 읽습니다. */
(function () {
	"use strict";

	/* 품목 목록은 js/auction_values.js 한 곳에서 관리합니다. 서버 목록은 tools/build_static_lists.py가 같은 파일로 만듭니다. */
	const values = window.auction_values || [];
	const categories = window.auction_categories || [];
	function category_of(value) { return categories.find(function (category) { return category.key === value.category; }) || null; }
	const role = document.body.dataset.role;
	const config = window.auction_config || {};
	const starting_balance = 1000000;
	const session_storage_key = "auction_sessions_v2";
	const session_lifetime_ms = 7 * 24 * 60 * 60 * 1000;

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
		sound_on: false,
		sounds: null
	};

	/* ---------- 공통 도구 ---------- */
	function by_id(id) { return document.getElementById(id); }
	function format_money(value) { return new Intl.NumberFormat("ko-KR").format(Number(value) || 0) + "원"; }
	function make(tag, class_name, text) {
		const node = document.createElement(tag);
		if (class_name) node.className = class_name;
		if (text !== undefined && text !== null) node.textContent = text;
		return node;
	}
	function set_message(id, message, kind) {
		const node = by_id(id);
		if (!node) return;
		node.textContent = message || "";
		node.dataset.kind = kind || "";
	}
	function show_connection(state, label) {
		const node = by_id("connection_status");
		if (!node) return;
		node.textContent = label;
		node.dataset.state = state;
	}
	function normalize_room_code(value) { return String(value || "").trim().toUpperCase(); }
	function room_param() {
		const params = new URLSearchParams(window.location.search);
		return normalize_room_code(params.get("room") || params.get("room_code"));
	}
	function page_url(file, room_code) {
		const url = new URL(file, window.location.href);
		url.search = room_code ? "?room=" + encodeURIComponent(room_code) : "";
		url.hash = "";
		return url.href;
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
		sessions[room_code] = Object.assign({}, record, { saved_at: Date.now() });
		write_sessions(sessions);
	}
	function forget_session(room_code) {
		const sessions = read_sessions();
		delete sessions[room_code];
		write_sessions(sessions);
	}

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
		if (!response.ok || !data || data.error) throw new Error((data && data.error) || "요청을 처리하지 못했습니다. 잠시 후 다시 시도해 주세요.");
		return data;
	}
	function view_message_id() {
		if (role === "display") return null;
		if (app.kind === "player") return "participant_message";
		if (app.kind === "host") return "host_message";
		return "join_message";
	}
	function report_error(message) {
		const id = view_message_id();
		if (id) set_message(id, message, "error");
		else show_connection("error", message);
	}
	async function refresh_state() {
		if (!app.room_code) return false;
		try {
			apply_state(await api("state", { room_code: app.room_code, token: app.kind === "player" ? app.token : null }));
			return true;
		} catch (error) {
			show_connection("error", "연결 끊김 · 다시 시도 중");
			report_error(error.message);
			return false;
		}
	}
	function live_auth_message() {
		if (app.kind === "player") return { type: "auth", role: "participant", token: app.token };
		if (app.kind === "host") return { type: "auth", role: "moderator", token: app.moderator_token };
		return { type: "auth", role: "display" };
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
			else if (data.type === "error") report_error(data.error);
		});
		socket.addEventListener("close", function (event) {
			if (app.live_socket !== socket) return;
			app.live_socket = null;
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
		if (document.visibilityState !== "visible") return;
		if (app.room_code && (!app.live_socket || app.live_socket.readyState > WebSocket.OPEN)) refresh_state().finally(connect_live);
		if (role === "app" && !app.room_code) load_rooms();
	});

	function apply_state(next_game) {
		const previous_game = app.game;
		app.game = next_game;
		if (role === "display") { render_display(previous_game); return; }
		if (app.kind === "player") render_player();
		if (app.kind === "host") render_host();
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
	function draw_participants(list_id) {
		const list = by_id(list_id);
		list.replaceChildren();
		const people = app.game.participants || [];
		if (!people.length) { add_empty_item(list, "아직 입장한 참가자가 없습니다."); return; }
		people.forEach(function (person) {
			const li = make("li", "", person.name);
			if (person.id === app.participant_id) { li.setAttribute("aria-current", "true"); li.append(make("span", "me_badge", "나")); }
			list.append(li);
		});
	}
	function draw_bids(list_id) {
		const list = by_id(list_id);
		list.replaceChildren();
		const bids = app.game.recent_bids || [];
		if (!bids.length) { add_empty_item(list, "입찰 기록이 아직 없습니다."); return; }
		bids.forEach(function (bid) { add_list_item(list, bid.name || "참가자", format_money(bid.amount)); });
	}
	function draw_sales(list_id) {
		const list = by_id(list_id);
		list.replaceChildren();
		const sales = app.game.sales || [];
		if (!sales.length) { add_empty_item(list, "아직 낙찰된 품목이 없습니다."); return; }
		sales.forEach(function (sale) {
			add_list_item(list, sale.name, sale.winner ? sale.winner + " · " + format_money(sale.amount) : "유찰");
		});
	}
	function draw_scope(body_id) {
		const body = by_id(body_id);
		body.replaceChildren();
		const items = app.game.items || [];
		if (!items.length) {
			const row = make("tr");
			const cell = make("td", "", app.game.status === "lobby" ? "사회자가 경매 품목을 선택하면 여기에 표시됩니다." : "표시할 경매 품목이 없습니다.");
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

	/* ---------- 방 목록(로비) ---------- */
	function show_view(name) {
		["lobby_view", "player_view", "host_view"].forEach(function (id) { by_id(id).hidden = id !== name; });
		document.title = name === "lobby_view" ? "가치관 경매게임" : (app.game ? app.game.title + " | 가치관 경매게임" : "가치관 경매게임");
	}
	function status_label(status) {
		if (status === "lobby") return "입장 받는 중";
		if (status === "running") return "경매 진행 중";
		return "종료";
	}
	async function load_rooms() {
		if (role !== "app" || app.room_code) return;
		try {
			const result = await api("list_rooms", {});
			render_rooms(result.rooms || []);
		} catch (error) {
			set_message("room_list_status", error.message, "error");
		}
	}
	function render_rooms(rooms) {
		const list = by_id("room_list");
		const sessions = read_sessions();
		list.replaceChildren();
		set_message("room_list_status", rooms.length ? "공개된 방 " + rooms.length + "개" : "지금 열려 있는 공개 방이 없습니다. 새 방을 만들어 보세요.", "");
		rooms.forEach(function (room) {
			const li = make("li", "room_card");
			li.dataset.status = room.status;
			const title = make("h3", "room_title", room.title);
			const meta = make("p", "room_meta", "사회자 " + room.host_name + " · " + room.participant_count + "명 · " + status_label(room.status));
			const actions = make("div", "room_actions");
			const saved = sessions[room.room_code];
			if (saved) {
				const resume = make("button", "primary_button", "이어서 하기");
				resume.type = "button";
				resume.setAttribute("aria-label", room.title + " 이어서 하기");
				resume.addEventListener("click", function () { enter_room(room.room_code, saved); });
				actions.append(resume);
			} else if (room.status === "lobby") {
				const choose = make("button", "secondary_button", "이 방 선택");
				choose.type = "button";
				choose.setAttribute("aria-label", room.title + " 방 선택하고 이름 입력하기");
				choose.addEventListener("click", function () { choose_room(room); });
				actions.append(choose);
			}
			const watch = make("a", "link_button secondary_button", "전광판 보기");
			watch.href = page_url("display.html", room.room_code);
			watch.target = "_blank";
			watch.rel = "noopener";
			watch.setAttribute("aria-label", room.title + " 전광판 새 창으로 보기");
			actions.append(watch);
			li.append(title, meta, actions);
			list.append(li);
		});
	}
	function choose_room(room) {
		by_id("join_room_code").value = room.room_code;
		set_message("join_message", "'" + room.title + "' 방을 골랐습니다. 이름을 입력하고 입장하세요.", "success");
		by_id("join_name").focus();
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
			li.append(make("p", "room_meta", (record.kind === "host" ? "사회자" : "참가자") + " · " + (record.name || "") + " · 방 코드 " + code));
			const actions = make("div", "room_actions");
			const resume = make("button", "primary_button", "이어서 하기");
			resume.type = "button";
			resume.setAttribute("aria-label", (record.title || "가치관 경매게임") + " 이어서 하기");
			resume.addEventListener("click", function () { enter_room(code, record); });
			const remove = make("button", "secondary_button", "기록 지우기");
			remove.type = "button";
			remove.setAttribute("aria-label", (record.title || "가치관 경매게임") + " 기록을 이 기기에서 지우기");
			remove.addEventListener("click", function () { forget_session(code); render_resume(); load_rooms(); });
			actions.append(resume, remove);
			li.append(actions);
			list.append(li);
		});
	}
	function start_lobby_polling() {
		window.clearInterval(app.lobby_timer);
		load_rooms();
		app.lobby_timer = window.setInterval(function () { if (document.visibilityState === "visible") load_rooms(); }, 15000);
	}
	async function enter_room(room_code, record) {
		window.clearInterval(app.lobby_timer);
		app.room_code = room_code;
		app.kind = record.kind;
		app.token = record.token || "";
		app.participant_id = record.participant_id || "";
		app.moderator_token = record.moderator_token || "";
		app.my_name = record.name || "";
		app.game = null;
		window.history.replaceState(null, "", page_url("index.html", room_code));
		show_view(app.kind === "host" ? "host_view" : "player_view");
		if (app.kind === "player") by_id("my_name").textContent = app.my_name;
		show_connection("error", "게임 방 연결 중");
		if (!await refresh_state()) {
			const message = by_id(view_message_id()).textContent;
			leave_room();
			if (/인증|찾을 수 없습니다|만료/.test(message)) forget_session(room_code);
			render_resume();
			set_message("join_message", message || "방에 들어가지 못했습니다.", "error");
			return;
		}
		connect_live();
		if (app.kind === "host") apply_layout(read_layout(), false);
		const heading = by_id(app.kind === "host" ? "host_room_title" : "player_room_title");
		heading.setAttribute("tabindex", "-1");
		heading.focus();
	}
	function leave_room() {
		close_live();
		app.room_code = ""; app.kind = ""; app.token = ""; app.participant_id = ""; app.moderator_token = ""; app.game = null;
		apply_layout("control", false);
		window.history.replaceState(null, "", page_url("index.html", ""));
		show_view("lobby_view");
		show_connection("", "준비됨");
		render_resume();
		start_lobby_polling();
	}
	function setup_lobby() {
		by_id("refresh_rooms").addEventListener("click", load_rooms);
		by_id("join_form").addEventListener("submit", async function (event) {
			event.preventDefault();
			set_message("join_message", "", "");
			const code = normalize_room_code(by_id("join_room_code").value);
			const name = by_id("join_name").value.trim();
			const saved = read_sessions()[code];
			const button = event.submitter;
			if (button) button.disabled = true;
			try {
				if (saved && saved.kind === "player") { await enter_room(code, saved); return; }
				const joined = await api("join", { room_code: code, name: name });
				const state = await api("state", { room_code: code, token: joined.token });
				const record = { kind: "player", token: joined.token, participant_id: joined.participant_id, name: joined.name, title: state.title };
				save_session(code, record);
				await enter_room(code, record);
			} catch (error) {
				set_message("join_message", error.message, "error");
			} finally {
				if (button) button.disabled = false;
			}
		});
		by_id("create_form").addEventListener("submit", async function (event) {
			event.preventDefault();
			set_message("create_message", "", "");
			const button = event.submitter;
			if (button) button.disabled = true;
			try {
				const created = await api("create_game", {
					title: by_id("create_title_input").value,
					host_name: by_id("create_host_name").value,
					password: by_id("create_password").value,
					listed: by_id("create_listed").checked
				});
				by_id("create_password").value = "";
				const record = { kind: "host", moderator_token: created.moderator_token, name: created.host_name, title: created.title };
				save_session(created.room_code, record);
				await enter_room(created.room_code, record);
			} catch (error) {
				set_message("create_message", error.message, "error");
			} finally {
				if (button) button.disabled = false;
			}
		});
		by_id("host_login_form").addEventListener("submit", async function (event) {
			event.preventDefault();
			set_message("host_login_message", "", "");
			const code = normalize_room_code(by_id("host_login_room").value);
			try {
				const login = await api("moderator_login", { room_code: code, password: by_id("host_login_password").value });
				by_id("host_login_password").value = "";
				const state = await api("state", { room_code: code });
				const record = { kind: "host", moderator_token: login.moderator_token, name: state.host_name, title: state.title };
				save_session(code, record);
				await enter_room(code, record);
			} catch (error) {
				set_message("host_login_message", error.message, "error");
			}
		});
		by_id("player_leave").addEventListener("click", leave_room);
		by_id("host_leave").addEventListener("click", leave_room);
	}

	/* ---------- 참가자 화면 ---------- */
	function me_in_game() {
		return (app.game.participants || []).find(function (person) { return person.id === app.participant_id; }) || null;
	}
	function render_player() {
		const game = app.game;
		const me = me_in_game();
		const balance = game.my_balance === null || game.my_balance === undefined ? null : Number(game.my_balance);
		const is_leader = Boolean(game.is_highest_bidder);
		by_id("player_room_title").textContent = game.title;
		by_id("player_room_host").textContent = "사회자 " + game.host_name;
		document.title = game.title + " | 가치관 경매게임";
		if (me) { app.my_name = me.name; by_id("my_name").textContent = me.name; }
		if (balance !== null) by_id("my_balance").textContent = format_money(balance);
		const active = game.active_item;
		const form = by_id("bid_form");
		by_id("current_leader").textContent = leader_text(active, app.my_name);
		by_id("current_leader").dataset.me = active && is_leader ? "true" : "false";
		if (game.status === "lobby") {
			by_id("round_status").textContent = "참가자 입장 중";
			by_id("current_item_name").textContent = "사회자가 게임을 시작하면 경매 품목이 표시됩니다.";
			by_id("current_bid_summary").textContent = "다른 참가자가 입장하는 동안 잠시 기다려 주세요.";
			form.hidden = true;
		} else if (game.status === "finished") {
			by_id("round_status").textContent = "게임 종료";
			by_id("current_item_name").textContent = "함께해 주셔서 감사합니다.";
			by_id("current_leader").textContent = "";
			by_id("current_bid_summary").textContent = "아래 '나의 입찰 계획과 결과'에서 계획과 실제 선택을 비교해 보세요.";
			form.hidden = true;
		} else if (!active) {
			by_id("round_status").textContent = "다음 품목 준비 중";
			by_id("current_item_name").textContent = "사회자가 다음 경매 품목을 열고 있습니다. 입찰 계획을 적어 두세요.";
			by_id("current_leader").textContent = "";
			by_id("current_bid_summary").textContent = "현재 잔액 " + (balance !== null ? format_money(balance) : "확인 중");
			form.hidden = true;
		} else {
			by_id("round_status").textContent = "현재 경매 품목";
			by_id("current_item_name").textContent = active.name;
			by_id("current_bid_summary").textContent = is_leader ? "다른 참가자가 더 높게 부르면 다시 입찰할 수 있어요." : "다음 입찰은 " + format_money(active.next_bid) + "부터 가능합니다.";
			const can_bid = me && !is_leader && balance !== null && balance >= active.next_bid;
			form.hidden = !can_bid;
			if (can_bid) {
				const amount = by_id("bid_amount");
				const active_key = String(active.id) + ":" + String(active.next_bid);
				amount.min = String(active.next_bid);
				amount.step = String(game.bid_step);
				amount.max = String(balance);
				if (amount.dataset.activeKey !== active_key || Number(amount.value) < active.next_bid) { amount.value = String(active.next_bid); amount.dataset.activeKey = active_key; }
				by_id("bid_hint").textContent = "다음 입찰 가능 금액 " + format_money(active.next_bid) + " · 입찰 단위 " + format_money(game.bid_step);
			} else if (me && !is_leader && balance !== null && balance < active.next_bid) {
				by_id("current_bid_summary").textContent = "잔액이 다음 입찰 금액보다 적어 이번 품목은 지켜보며 응원해 주세요.";
			}
		}
		draw_participants("player_participant_list");
		draw_bids("player_recent_bids");
		draw_sales("player_sales");
		draw_scope("player_scope");
		draw_plan(me);
		draw_my_wins(me);
	}
	function setup_player() {
		by_id("bid_form").addEventListener("submit", async function (event) {
			event.preventDefault();
			const button = event.submitter;
			if (button) button.disabled = true;
			try {
				await api("place_bid", { room_code: app.room_code, token: app.token, amount: Number(by_id("bid_amount").value) });
				set_message("participant_message", format_money(by_id("bid_amount").value) + " 입찰이 접수되었습니다.", "success");
				await after_action();
			} catch (error) {
				set_message("participant_message", error.message, "error");
			} finally {
				if (button) button.disabled = false;
			}
		});
		by_id("bid_form").querySelectorAll("[data-bid-increment]").forEach(function (button) {
			button.addEventListener("click", function () {
				const amount = by_id("bid_amount");
				const minimum = Number(amount.min) || 0;
				const current = Number(amount.value) || minimum;
				const next = current + Number(button.dataset.bidIncrement);
				const balance = app.game ? Number(app.game.my_balance) : 0;
				if (next > balance) { set_message("participant_message", "간편 추가 금액이 남은 잔액을 초과합니다. 직접 금액을 입력해 주세요.", "error"); return; }
				amount.value = String(next);
				set_message("participant_message", "입찰 금액을 " + format_money(next) + "으로 설정했습니다.", "success");
			});
		});
	}
	/* 입찰 계획: 표준 규칙의 '경매 전 예상 금액 적기'. 이 기기에만 저장합니다. */
	function plan_key() { return "auction_plan_" + app.room_code + "_" + app.participant_id; }
	function read_plan() {
		try { return JSON.parse(localStorage.getItem(plan_key()) || "{}"); } catch (error) { return {}; }
	}
	function save_plan(plan) {
		try { localStorage.setItem(plan_key(), JSON.stringify(plan)); } catch (error) { /* 저장할 수 없어도 화면 표시는 유지합니다. */ }
	}
	function update_plan_total() {
		const plan = read_plan();
		const total = Object.keys(plan).reduce(function (sum, key) { return sum + (Number(plan[key]) || 0); }, 0);
		const status = by_id("plan_total");
		status.textContent = "계획 합계 " + format_money(total) + " / 예산 " + format_money(starting_balance) + (total > starting_balance ? " · 예산보다 " + format_money(total - starting_balance) + " 많습니다." : " · 남는 계획 금액 " + format_money(starting_balance - total));
		status.dataset.state = total > starting_balance ? "over" : "ok";
	}
	function draw_plan(me) {
		const panel = by_id("plan_panel");
		const items = app.game.items || [];
		panel.hidden = !me || !items.length;
		if (panel.hidden) return;
		const body = by_id("plan_rows");
		const signature = app.room_code + ":" + items.map(function (item) { return item.id; }).join(",");
		const plan = read_plan();
		if (body.dataset.signature !== signature) {
			body.replaceChildren();
			items.forEach(function (item, index) {
				const row = make("tr");
				row.dataset.valueId = String(item.id);
				const head = make("th", "", (index + 1) + ". " + item.name);
				head.scope = "row";
				head.id = "plan_item_" + item.id;
				const plan_cell = make("td");
				const input = make("input", "plan_input");
				input.type = "number"; input.inputMode = "numeric"; input.min = "0"; input.max = String(starting_balance); input.step = String(app.game.bid_step || 10000);
				input.id = "plan_amount_" + item.id;
				input.setAttribute("aria-labelledby", "plan_item_" + item.id + " plan_amount_heading");
				input.value = plan[item.id] ? String(plan[item.id]) : "";
				input.addEventListener("input", function () {
					const next = read_plan();
					const value = Number(input.value);
					if (value > 0) next[item.id] = value; else delete next[item.id];
					save_plan(next);
					update_plan_total();
				});
				plan_cell.append(input);
				row.append(head, plan_cell, make("td", "plan_result"));
				body.append(row);
			});
			body.dataset.signature = signature;
		}
		let used = 0; let planned_and_won = 0;
		items.forEach(function (item) {
			const result = body.querySelector('tr[data-value-id="' + item.id + '"] .plan_result');
			if (!result) return;
			if (item.completed && item.winner === me.name) { result.textContent = "내가 낙찰 · " + format_money(item.amount); used += Number(item.amount) || 0; if (plan[item.id]) planned_and_won += 1; }
			else if (item.completed && item.winner) result.textContent = item.winner + " 낙찰 · " + format_money(item.amount);
			else if (item.completed) result.textContent = "유찰";
			else if (item.active) result.textContent = "경매 중";
			else result.textContent = "대기";
		});
		update_plan_total();
		const planned_count = Object.keys(plan).filter(function (key) { return items.some(function (item) { return String(item.id) === key; }); }).length;
		by_id("plan_summary").textContent = "실제 사용 " + format_money(used) + " · 계획한 " + planned_count + "개 중 " + planned_and_won + "개 낙찰";
	}
	function draw_my_wins(me) {
		const list = by_id("my_wins");
		list.replaceChildren();
		const wins = me ? (app.game.items || []).filter(function (item) { return item.completed && item.winner === me.name; }) : [];
		if (!wins.length) { add_empty_item(list, "아직 낙찰받은 가치가 없습니다."); return; }
		wins.forEach(function (item) { add_list_item(list, item.name, format_money(item.amount)); });
	}

	/* ---------- 사회자 화면 ---------- */
	function setup_item_picker() {
		const picker = by_id("item_picker");
		categories.forEach(function (category) {
			const group = make("fieldset", "item_group");
			group.dataset.category = category.key;
			const legend = make("legend", "item_group_title");
			legend.append(make("strong", "", category.short_name + " " + category.name), make("span", "", " · " + category.description));
			const toggle = make("button", "secondary_button","이 영역 모두 선택/해제");
			toggle.type = "button";
			toggle.setAttribute("aria-label", category.name + " 영역 품목 모두 선택하거나 해제하기");
			toggle.addEventListener("click", function () {
				const inputs = Array.from(group.querySelectorAll("input"));
				const select_all = inputs.some(function (input) { return !input.checked; });
				inputs.forEach(function (input) { input.checked = select_all; });
				update_picker_count();
			});
			const choices = make("div", "item_group_choices");
			values.filter(function (item) { return item.category === category.key; }).forEach(function (item) {
				const label = make("label", "item_choice");
				const input = make("input");
				input.type = "checkbox";
				input.value = String(item.id);
				input.checked = Boolean(item.selected);
				label.append(input, make("span", "", item.name));
				choices.append(label);
			});
			group.append(legend, toggle, choices);
			picker.append(group);
		});
		picker.addEventListener("change", function () {
			update_picker_count();
			if (app.game && app.kind === "host") render_present_bar(app.game);
		});
		update_picker_count();
	}
	function update_picker_count() {
		const parts = categories.map(function (category) {
			return category.name + " " + document.querySelectorAll('#item_picker [data-category="' + category.key + '"] input:checked').length + "개";
		});
		by_id("picker_count").textContent = "선택한 품목 " + document.querySelectorAll("#item_picker input:checked").length + "개 (" + parts.join(" · ") + ")";
	}
	function render_host() {
		const game = app.game;
		by_id("host_room_title").textContent = game.title;
		by_id("host_room_host").textContent = "사회자 " + game.host_name + " (나)";
		document.title = game.title + " | 사회자 | 가치관 경매게임";
		by_id("host_participant_count").textContent = (game.participants || []).length + "명 입장";
		by_id("share_room_code").textContent = app.room_code;
		by_id("share_url").textContent = page_url("index.html", app.room_code);
		by_id("display_link").href = page_url("display.html", app.room_code);
		by_id("selection_panel").hidden = game.status !== "lobby";
		by_id("live_panel").hidden = game.status === "lobby";
		if (game.status === "lobby") {
			const count = (game.participants || []).length;
			by_id("start_game_button").disabled = !count;
			by_id("start_game_button").textContent = count ? "입장 마감하고 게임 시작 (" + count + "명)" : "참가자 입장을 기다리는 중";
		} else {
			const active = game.active_item;
			const completed = game.items.filter(function (item) { return item.completed; }).length;
			by_id("host_round_status").textContent = game.status === "finished" ? "게임 종료" : active ? "현재 경매 진행 중" : "다음 품목 진행 준비";
			by_id("host_item_name").textContent = active ? active.name : game.status === "finished" ? "게임을 마쳤습니다. 전광판의 질문으로 이야기를 나눠 보세요." : "다음 품목을 열어 주세요.";
			by_id("host_leader").textContent = active ? leader_text(active, "") : "";
			by_id("host_bid_summary").textContent = active ? (active.highest_bid ? "다음 입찰은 " + format_money(active.next_bid) + "부터" : "첫 입찰 " + format_money(active.next_bid) + "부터") : "완료 " + completed + " / " + game.items.length + "개 품목";
			const remaining = game.items.some(function (item) { return !item.completed; });
			by_id("open_next_button").disabled = !!active || !remaining || game.status === "finished";
			by_id("close_item_button").disabled = !active || game.status === "finished";
			by_id("finish_game_button").disabled = game.status === "finished" || !!active;
		}
		draw_participants("host_participant_list");
		draw_bids("host_recent_bids");
		draw_sales("host_sales");
		draw_scope("host_scope");
		render_present_bar(game);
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
	function read_layout() {
		try { const saved = localStorage.getItem(layout_storage_key); return ["control", "split", "present"].indexOf(saved) >= 0 ? saved : "control"; }
		catch (error) { return "control"; }
	}
	function save_layout(layout) {
		try { localStorage.setItem(layout_storage_key, layout); } catch (error) { /* 저장하지 못해도 바로 적용합니다. */ }
	}
	function apply_layout(layout, move_focus) {
		const in_room = app.kind === "host" && Boolean(app.room_code);
		by_id("host_view").dataset.layout = layout;
		document.body.dataset.hostLayout = in_room ? layout : "";
		document.querySelectorAll('input[name="host_layout"]').forEach(function (input) { input.checked = input.value === layout; });
		const show_stage = in_room && layout !== "control";
		by_id("host_stage").hidden = !show_stage;
		by_id("present_bar").hidden = !(in_room && layout === "present");
		const frame = by_id("host_stage_frame");
		const wanted = show_stage ? page_url("display.html", app.room_code) : "about:blank";
		if (frame.dataset.src !== wanted) { frame.src = wanted; frame.dataset.src = wanted; }
		if (layout !== "present" && document.fullscreenElement) document.exitFullscreen().catch(function () { /* 무시 */ });
		if (!move_focus) return;
		if (layout === "present") by_id("present_exit").focus();
		else { const checked = document.querySelector('input[name="host_layout"]:checked'); if (checked) checked.focus(); }
	}
	function render_present_bar(game) {
		const active = game.active_item;
		const items = game.items || [];
		const remaining = items.some(function (item) { return !item.completed; });
		const count = (game.participants || []).length;
		let status;
		if (game.status === "lobby") status = "참가자 " + count + "명 입장 · 품목 " + document.querySelectorAll("#item_picker input:checked").length + "개 선택됨";
		else if (game.status === "finished") status = "게임 종료";
		else if (active) status = "경매 중: " + active.name + " · " + leader_text(active, "");
		else status = "다음 품목 준비 · 완료 " + items.filter(function (item) { return item.completed; }).length + " / " + items.length;
		by_id("present_status").textContent = status;
		const bar = by_id("present_bar");
		const set = function (action, visible, disabled) {
			const button = bar.querySelector('[data-host-action="' + action + '"]');
			button.hidden = !visible;
			button.disabled = Boolean(disabled);
		};
		set("start", game.status === "lobby", !count);
		set("open_next", game.status === "running", !!active || !remaining);
		set("close_item", game.status === "running", !active);
		set("finish", game.status === "running", !!active);
	}
	function setup_layout() {
		document.querySelectorAll('input[name="host_layout"]').forEach(function (input) {
			input.addEventListener("change", function () {
				if (!input.checked) return;
				save_layout(input.value);
				apply_layout(input.value, input.value === "present");
			});
		});
		by_id("present_exit").addEventListener("click", function () { save_layout("control"); apply_layout("control", true); });
		const targets = { start: "start_game_button", open_next: "open_next_button", close_item: "close_item_button", finish: "finish_game_button" };
		by_id("present_bar").querySelectorAll("[data-host-action]").forEach(function (button) {
			button.addEventListener("click", function () { by_id(targets[button.dataset.hostAction]).click(); });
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
			const url = page_url("display.html", app.room_code);
			try { await navigator.clipboard.writeText(url); set_message("host_message", "전광판 주소를 복사했습니다. TV·태블릿 등 다른 기기의 브라우저에서 열어 주세요.", "success"); }
			catch (error) { window.prompt("다른 기기의 브라우저에서 이 전광판 주소를 열어 주세요.", url); }
		});
	}
	function setup_host() {
		setup_item_picker();
		setup_layout();
		by_id("start_game_button").addEventListener("click", function () {
			const selected = Array.from(document.querySelectorAll("#item_picker input:checked")).map(function (input) { return Number(input.value); });
			if (!selected.length) { set_message("host_message", "경매 품목을 하나 이상 선택해 주세요.", "error"); return; }
			host_action("start_game", "게임을 시작했습니다. 참가자들이 입찰 계획을 적을 시간을 준 뒤 첫 품목을 열어 주세요.", { value_ids: selected });
		});
		by_id("open_next_button").addEventListener("click", function () { host_action("open_next", "다음 품목을 열었습니다."); });
		by_id("close_item_button").addEventListener("click", function () { host_action("close_item", "낙찰 결과를 저장했습니다."); });
		by_id("finish_game_button").addEventListener("click", function () {
			if (!window.confirm("게임을 종료할까요? 종료 후에는 다시 입찰할 수 없습니다.")) return;
			host_action("finish_game", "게임을 종료했습니다.");
		});
		by_id("copy_share_link").addEventListener("click", async function () {
			const url = page_url("index.html", app.room_code);
			try { await navigator.clipboard.writeText(url); set_message("host_message", "입장 링크를 복사했습니다.", "success"); }
			catch (error) { window.prompt("참가자에게 이 입장 링크를 공유해 주세요.", url); }
		});
	}

	/* ---------- 전광판 ---------- */
	function setup_sound() {
		const button = by_id("sound_toggle");
		button.addEventListener("click", function () {
			app.sound_on = !app.sound_on;
			if (app.sound_on && !app.sounds) app.sounds = { bid: new Audio("media/gold.mp3"), sold: new Audio("media/dageki1.mp3") };
			button.setAttribute("aria-pressed", String(app.sound_on));
			by_id("sound_icon").src = app.sound_on ? "icon/sound.svg" : "icon/sound_off.svg";
			by_id("sound_label").textContent = app.sound_on ? "효과음 끄기" : "효과음 켜기";
			if (app.sound_on) play_sound("bid");
		});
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
	function draw_game_board(newly_sold) {
		const body = by_id("game_board_grid");
		body.replaceChildren();
		const game = app.game;
		const by_value_id = new Map((game.items || []).map(function (item) { return [Number(item.id), item]; }));
		values.forEach(function (value) {
			const item = by_value_id.get(Number(value.id));
			const card = make("li", "display_board_card");
			const result = make("span", "display_board_result");
			const status = make("span", "display_board_status");
			const detail = make("strong");
			if (!item) { card.dataset.status = "unlisted"; status.textContent = "미출품"; }
			else if (item.active) {
				card.dataset.status = "current";
				status.textContent = "경매 중";
				const active = game.active_item;
				detail.textContent = active && active.highest_bid ? format_money(active.highest_bid) + " · " + (active.highest_bidder_name || "") : "첫 입찰 대기";
			} else if (item.completed && item.winner) {
				card.dataset.status = "sold";
				status.textContent = "낙찰";
				detail.textContent = format_money(item.amount) + " · " + item.winner;
				const stamp = make("span", "display_board_stamp", "낙찰");
				stamp.setAttribute("aria-hidden", "true");
				if (newly_sold.has(Number(value.id))) stamp.classList.add("is_newly_sold");
				card.append(stamp);
			} else if (item.completed) { card.dataset.status = "passed"; status.textContent = "유찰"; }
			else { card.dataset.status = "waiting"; status.textContent = "대기"; }
			result.append(status, detail);
			const category = category_of(value);
			card.dataset.category = value.category;
			if (category) card.title = category.short_name + " " + category.name + " · " + value.name;
			card.append(make("span", "display_board_number", String(value.id).padStart(2, "0")), make("span", "display_board_name", value.short_name), result);
			body.append(card);
		});
	}
	function draw_display_join() {
		const href = page_url("index.html", app.room_code);
		const link = by_id("display_join_url");
		if (link.href !== href) {
			link.href = href;
			link.textContent = href;
			const holder = by_id("display_join_qr");
			holder.replaceChildren();
			if (typeof window.qrcode === "function") {
				const qr = window.qrcode(0, "M");
				qr.addData(href);
				qr.make();
				const image = make("img");
				image.src = qr.createDataURL(8, 2);
				image.alt = "참가자 입장 QR 코드: " + href;
				image.width = 220;
				image.height = 220;
				holder.append(image);
			}
		}
		const people = app.game.participants || [];
		by_id("display_join_count").textContent = people.length + "명 입장";
		by_id("display_join_names").textContent = people.length ? people.map(function (person) { return person.name; }).join(", ") : "아직 입장한 참가자가 없습니다.";
	}
	function render_display(previous_game) {
		const game = app.game;
		const active = game.active_item;
		document.title = game.title + " | 전광판 | 가치관 경매게임";
		by_id("display_title").textContent = game.title;
		by_id("display_host").textContent = "사회자 " + game.host_name;
		by_id("display_room_code").textContent = "방 코드 " + app.room_code;
		by_id("display_bid_count").textContent = (game.bid_count || 0) + "번";
		if (game.status === "lobby") {
			by_id("display_status").textContent = "참가자 입장을 기다리는 중";
			by_id("display_item_name").textContent = "사회자가 게임을 시작하면 품목이 표시됩니다.";
		} else if (game.status === "finished") {
			by_id("display_status").textContent = "게임 종료";
			by_id("display_item_name").textContent = "함께해 주셔서 감사합니다.";
		} else if (active) {
			by_id("display_status").textContent = "현재 경매 품목";
			by_id("display_item_name").textContent = active.name;
		} else {
			by_id("display_status").textContent = "다음 품목 준비 중";
			by_id("display_item_name").textContent = "사회자가 다음 품목을 열고 있습니다.";
		}
		by_id("display_bidder").textContent = active && active.highest_bid ? active.highest_bidder_name || "참가자" : active ? "첫 입찰을 기다리는 중" : "-";
		by_id("display_bid_amount").textContent = active && active.highest_bid ? format_money(active.highest_bid) : "";
		/* 새 최고가와 새 낙찰을 찾아 연출합니다. */
		const previous_active = previous_game && previous_game.active_item;
		if (active && active.highest_bid && (!previous_active || previous_active.id !== active.id || (previous_active.highest_bid || 0) < active.highest_bid)) {
			if (previous_game) { restart_animation(by_id("display_bid"), "is_new_high"); play_sound("bid"); }
		}
		const newly_sold = new Set();
		if (previous_game) {
			const before = new Set((previous_game.items || []).filter(function (item) { return item.completed; }).map(function (item) { return Number(item.id); }));
			(game.items || []).forEach(function (item) { if (item.completed && item.winner && !before.has(Number(item.id))) newly_sold.add(Number(item.id)); });
			if (newly_sold.size) play_sound("sold");
		}
		draw_game_board(newly_sold);
		draw_display_join();
		by_id("display_closing").hidden = game.status !== "finished";
		by_id("display_join").hidden = game.status !== "lobby";
		const completed = (game.items || []).filter(function (item) { return item.completed; }).length;
		by_id("display_progress").textContent = game.status === "lobby" ? (game.participants || []).length + "명 입장" : "경매 완료 " + completed + " / " + game.items.length + "개";
	}
	async function display_init() {
		setup_sound();
		app.room_code = room_param();
		app.kind = "display";
		if (!app.room_code) { show_connection("error", "방 코드가 링크에 없습니다."); return; }
		if (await refresh_state()) connect_live();
	}

	/* ---------- 시작 ---------- */
	async function app_init() {
		setup_lobby();
		setup_player();
		setup_host();
		render_resume();
		const requested = room_param();
		const saved = requested ? read_sessions()[requested] : null;
		if (saved) { await enter_room(requested, saved); return; }
		if (requested) {
			by_id("join_room_code").value = requested;
			by_id("host_login_room").value = requested;
			set_message("join_message", "방 코드가 입력되었습니다. 이름을 입력하고 입장하세요.", "success");
		}
		start_lobby_polling();
	}
	async function init() {
		try {
			if (!values.length) throw new Error("품목 목록(js/auction_values.js)을 불러오지 못했습니다. 페이지를 새로 고쳐 주세요.");
			api_base();
			if (role === "display") await display_init();
			else await app_init();
		} catch (error) {
			show_connection("error", "설정이 필요합니다");
			if (role === "display") by_id("display_status").textContent = error.message;
			else { set_message("join_message", error.message, "error"); set_message("room_list_status", error.message, "error"); }
		}
	}
	document.addEventListener("DOMContentLoaded", init);
}());
