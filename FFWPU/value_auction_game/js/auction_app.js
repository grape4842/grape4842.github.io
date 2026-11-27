(function () {
	"use strict";

	const values = [
		[1,"와하하! 모두를 즐겁게 웃게 하는 유머감각"],[2,"원하는 것을 할 수 있는 자유"],[3,"어떤 어려움도 해결할 수 있는 삶의 지혜"],[4,"나의 천부적인 재능을 펼칠 수 있고 인정해 주는 직장"],[5,"모든 언어를 자유롭게 구사하는 어휘력"],[6,"모든 스포츠를 프로처럼 잘하는 몸"],[7,"마음을 터놓고 의지할 수 있는 형제자매"],[8,"나라를 다스릴 수 있는 권위와 권력"],[9,"해보니까 무엇이든 이루어진다! 노력의 천부적인 재능"],[10,"모든 사람들로부터 얻는 존경, 명예"],[11,"천상의 목소리 모두가 빠지는 노래 실력"],[12,"어벤져스 같은 슈퍼 히어로 초능력"],[13,"목숨을 주어도 아깝지 않을 우정"],[14,"삶을 긍정적으로 볼 수 있는 자신감"],[15,"영원히 사랑하는 훌륭한 배우자와 행복한 결혼 생활"],[16,"내가 즐겁게 할 수 있는 만족스러운 직업"],[17,"무엇이든 만들어내는 뛰어난 손재주"],[18,"사랑이 넘치는 행복한 가족"],[19,"이게 바로 내 모습이야! 내가 원했던 체형과 외모"],[20,"어떤 시련도 견뎌낼 수 있는 인내"],[21,"나를 언제나 온화하게 감정 조절 능력"],[22,"이게 다 무료라고?! 백화점 평생 무료 이용권"],[23,"재미난 아이디가 한가득! 언제나 빛나는 창의력"],[24,"보험 없이 오래오래 건강하게! 무병 장수"],[25,"세상의 모든 것을 아는 지식"],[26,"모든 사람에게, 모든 일에 너그럽게 포용력"],[27,"세계가 인정하는 예술적 천부적인 재능"],[28,"내가 원하는 분야의 천재가 된다! 천부적인 재능"],[29,"어떠한 유혹에도 굴하지 않는 굳센 우직함"],[30,"수많은 사람이 나를 좋아해! 엄청난 인기"],[31,"몸은 튼튼하고! 마음은 깨끗한! 건강"],[32,"언제든지 자유롭게 쉬는 5년치 휴가"],[33,"여기저기 날아가자! 평생 세계 여행 무료 이용권"],[34,"결단이 더 이상 어렵지 않다! 뛰어난 판단력"],[35,"사랑하는 엄마아빠! 건강하고 활기찬 부모님"],[36,"나를 이길 자 있으랴! 무력"],[37,"원하는 자격증도 착착! 모든 시험에서 1등하기"],[38,"평생 걱정 없이 살 수 있는 엄청나게 많은 돈"],[39,"당신을 따라가고 싶어요! 빛나는 리더십"],[40,"끝까지 한결같아 믿음 가는 근면성실"],[41,"모두가 이목을 집중하는 부드러운 카리스마"],[42,"전 세계에 영향력 만점 엄청난 인맥(인간관계)"]
	].map(function (item) { return { id: item[0], name: item[1] }; });
	const role = document.body.dataset.role;
	const config = window.auction_config || {};
	let client = null;
	let room_code = "";
	let moderator_password = "";
	let participant_token = "";
	let participant_id = "";
	let participant_balance = null;
	let participant_is_highest_bidder = false;
	let game_state = null;
	let newly_sold_value_ids = new Set();
	let channel = null;
	let poll_timer = null;
	let refresh_pending = false;

	function by_id(id) { return document.getElementById(id); }
	function format_money(value) { return new Intl.NumberFormat("ko-KR").format(Number(value) || 0) + "원"; }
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
	function get_client() {
		if (!config.project_url || !config.public_key) throw new Error("온라인 저장소 연결 설정이 필요합니다. auction_setup_guide.md의 1~3단계를 완료해 주세요.");
		if (!window.supabase || !window.supabase.createClient) throw new Error("온라인 연결 모듈을 불러오지 못했습니다. 인터넷 연결을 확인해 주세요.");
		if (!client) client = window.supabase.createClient(config.project_url, config.public_key, { auth: { persistSession: true, autoRefreshToken: true } });
		return client;
	}
	async function ensure_anonymous_session() {
		const api = get_client();
		const current = await api.auth.getSession();
		if (current.error) throw current.error;
		if (current.data.session) return;
		const result = await api.auth.signInAnonymously();
		if (result.error) throw new Error("방 권한 연결에 실패했습니다. Supabase에서 익명 로그인을 켜고 다시 시도해 주세요.");
	}
	async function rpc(name, args) {
		const api = get_client();
		const result = await api.rpc(name, args);
		if (result.error) throw new Error(result.error.message || "요청을 처리하지 못했습니다.");
		if (result.data === false) throw new Error("요청이 거부되었습니다. 비밀번호를 확인하거나 잠시 후 다시 시도해 주세요.");
		if (result.data && typeof result.data === "object" && result.data.error) throw new Error(result.data.error);
		if (name === "auction_create_game" && !result.data) throw new Error("게임 생성 요청이 많습니다. 잠시 후 다시 시도해 주세요.");
		return result.data;
	}
	function listen_room() {
		if (channel) client.removeChannel(channel);
		channel = client.channel("auction-room-" + room_code, { config: { private: true } })
			.on("broadcast", { event: "room_update" }, schedule_refresh)
			.subscribe(function (status) {
				if (status === "SUBSCRIBED") show_connection("connected", "실시간 연결됨");
				else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") show_connection("error", "재연결 중");
			});
		if (poll_timer) window.clearInterval(poll_timer);
		poll_timer = window.setInterval(refresh_state, 4000);
	}
	function schedule_refresh() {
		if (refresh_pending) return;
		refresh_pending = true;
		window.setTimeout(function () { refresh_pending = false; refresh_state(); }, 180);
	}
	async function refresh_state() {
		if (!room_code) return;
		try {
			const previous_state = game_state;
			const next_state = await rpc("auction_get_state", { p_room_code: room_code, p_participant_token: role === "participant" ? participant_token || null : null });
			if (role === "display") {
				newly_sold_value_ids = new Set();
				if (previous_state) {
					const previously_completed = new Set((previous_state.items || []).filter(function (item) { return item.completed; }).map(function (item) { return Number(item.id); }));
					(next_state.items || []).forEach(function (item) { if (item.completed && item.winner && !previously_completed.has(Number(item.id))) newly_sold_value_ids.add(Number(item.id)); });
				}
			}
			game_state = next_state;
			if (role === "participant") {
				participant_balance = next_state.my_balance === null ? null : Number(next_state.my_balance);
				participant_is_highest_bidder = Boolean(next_state.is_highest_bidder);
			}
			show_connection("connected", "실시간 연결됨");
			if (role === "participant") render_participant();
			if (role === "moderator") render_moderator();
			if (role === "display") render_display();
			return true;
		} catch (error) {
			show_connection("error", "연결 끊김 · 다시 시도 중");
			if (role === "participant") set_message("participant_message", error.message, "error");
			if (role === "moderator") set_message("moderator_message", error.message, "error");
			return false;
		}
	}
	async function start_room(code) {
		room_code = String(code || "").trim().toUpperCase();
		get_client();
		if (!await refresh_state()) throw new Error("방 권한을 확인하지 못했습니다. 입장 링크와 참가 정보를 확인해 주세요.");
		listen_room();
	}
	function add_list_item(parent, primary, secondary) {
		const li = document.createElement("li");
		const name = document.createElement("span");
		name.textContent = primary;
		const amount = document.createElement("strong");
		amount.textContent = secondary;
		li.append(name, amount);
		parent.append(li);
		return li;
	}
	function draw_participants(id, display_mode) {
		const list = by_id(id);
		if (!list) return;
		list.replaceChildren();
		const people = game_state.participants || [];
		if (!people.length) {
			const empty = document.createElement("li"); empty.textContent = "아직 입장한 참가자가 없습니다."; list.append(empty); return;
		}
		people.forEach(function (person) {
			const li = document.createElement("li"); li.textContent = person.name; list.append(li);
			if (person.id === participant_id) li.setAttribute("aria-current", "true");
			if (display_mode) li.className = "display_participant";
		});
	}
	function draw_bids(id) {
		const list = by_id(id);
		if (!list) return;
		list.replaceChildren();
		const bids = game_state.recent_bids || [];
		if (!bids.length) { const li = document.createElement("li"); li.textContent = "입찰 기록이 아직 없습니다."; list.append(li); return; }
		bids.forEach(function (bid) { add_list_item(list, "입찰 금액", format_money(bid.amount)); });
	}
	function draw_sales(id, display_mode) {
		const list = by_id(id);
		if (!list) return;
		list.replaceChildren();
		const sales = game_state.sales || [];
		if (!sales.length) { const li = document.createElement("li"); li.textContent = "아직 낙찰된 품목이 없습니다."; list.append(li); return; }
		sales.slice(0, display_mode ? 6 : 20).forEach(function (sale) {
			const li = document.createElement("li");
			li.textContent = sale.winner ? sale.name + " · " + sale.winner + " · " + format_money(sale.amount) : sale.name + " · 유찰";
			list.append(li);
		});
	}
		function draw_scope(id) {
		const body = by_id(id);
		if (!body) return;
		body.replaceChildren();
		const items = game_state.items || [];
		if (!items.length) {
			const row = document.createElement("tr");
			const cell = document.createElement("td");
			cell.colSpan = 3;
			cell.textContent = game_state.status === "lobby" ? "사회자가 경매 품목을 선택하면 여기에 표시됩니다." : "표시할 경매 품목이 없습니다.";
			row.append(cell); body.append(row); return;
		}
		items.forEach(function (item, index) {
			const row = document.createElement("tr");
			const order = document.createElement("td"); order.textContent = String(index + 1);
			const value = document.createElement("th"); value.scope = "row"; value.textContent = item.name;
			const status = document.createElement("td");
			if (item.active) { row.dataset.status = "current"; status.textContent = "현재 경매 중"; }
			else if (item.completed && item.winner) { row.dataset.status = "sold"; status.textContent = "낙찰 · " + item.winner + " · " + format_money(item.amount); }
			else if (item.completed) { row.dataset.status = "passed"; status.textContent = "유찰"; }
			else { row.dataset.status = "waiting"; status.textContent = "대기 중"; }
			row.append(order, value, status); body.append(row);
		});
	}
function render_participant() {
		if (!game_state) return;
		by_id("join_panel").hidden = true;
		by_id("participant_panel").hidden = false;
		by_id("my_name").textContent = localStorage.getItem("auction_name_" + room_code) || "참가자";
		const me = (game_state.participants || []).find(function (person) { return person.id === participant_id; });
		if (participant_balance !== null) by_id("my_balance").textContent = format_money(participant_balance);
		const active = game_state.active_item;
		const form = by_id("bid_form");
		if (game_state.status === "lobby") {
			by_id("round_status").textContent = "참가자 입장 중";
			by_id("current_item_name").textContent = "사회자가 게임을 시작하면 경매 품목이 표시됩니다.";
			by_id("current_bid_summary").textContent = "다른 참가자가 입장하는 동안 잠시 기다려 주세요.";
			form.hidden = true;
		} else if (game_state.status === "finished") {
			by_id("round_status").textContent = "게임 종료";
			by_id("current_item_name").textContent = "함께해 주셔서 감사합니다.";
			by_id("current_bid_summary").textContent = "낙찰 기록과 최종 잔액을 확인해 보세요.";
			form.hidden = true;
		} else if (!active) {
			by_id("round_status").textContent = "다음 품목 준비 중";
			by_id("current_item_name").textContent = "사회자가 다음 경매 품목을 열고 있습니다.";
			by_id("current_bid_summary").textContent = "현재 잔액 " + (participant_balance !== null ? format_money(participant_balance) : "잔액 확인 중");
			form.hidden = true;
		} else {
			by_id("round_status").textContent = "현재 경매 품목";
			by_id("current_item_name").textContent = active.name;
			by_id("current_bid_summary").textContent = active.highest_bid ? "현재 최고 입찰가 " + format_money(active.highest_bid) + (participant_is_highest_bidder ? " · 다른 참가자의 입찰을 기다려 주세요." : " · 입찰자 비공개") : "첫 입찰은 " + format_money(active.next_bid) + "부터 가능합니다.";
			const can_bid = me && !participant_is_highest_bidder && participant_balance >= active.next_bid;
			form.hidden = !can_bid;
			if (can_bid) {
				const amount = by_id("bid_amount"); amount.min = String(active.next_bid); amount.step = String(game_state.bid_step); amount.max = String(participant_balance); amount.value = String(active.next_bid);
				by_id("bid_hint").textContent = "다음 입찰 가능 금액 " + format_money(active.next_bid) + " · 입찰 단위 " + format_money(game_state.bid_step);
			} else if (me && participant_balance < active.next_bid) {
				form.hidden = true;
				by_id("bid_hint").textContent = "잔액이 다음 입찰 금액보다 적습니다.";
			}
		}
		draw_participants("participant_list", false); draw_bids("recent_bids"); draw_sales("sales_list", false); draw_scope("participant_scope");
	}
	function render_moderator() {
		if (!game_state) return;
		by_id("moderator_setup").hidden = true;
		by_id("moderator_panel").hidden = false;
		by_id("share_room_code").textContent = room_code;
		const url = new URL("participant.html", window.location.href);
		url.searchParams.set("room_code", room_code);
		by_id("share_url").textContent = url.toString();
		by_id("display_link").href = new URL("display.html?room_code=" + encodeURIComponent(room_code), window.location.href).toString();
		const picker = by_id("selection_panel"); const live = by_id("live_panel");
		picker.hidden = game_state.status !== "lobby";
		live.hidden = game_state.status === "lobby";
		if (game_state.status === "lobby") {
			by_id("start_game_button").disabled = !(game_state.participants || []).length;
			by_id("start_game_button").textContent = game_state.participants.length ? "참가자 입장 마감 및 게임 시작" : "참가자 입장을 기다리는 중";
		} else {
			const active = game_state.active_item;
			by_id("moderator_round_status").textContent = game_state.status === "finished" ? "게임 종료" : active ? "현재 경매 진행 중" : "다음 품목 진행 준비";
			by_id("moderator_item_name").textContent = active ? active.name : game_state.status === "finished" ? "게임을 마쳤습니다." : "다음 품목을 열어 주세요.";
			by_id("moderator_bid_summary").textContent = active ? (active.highest_bid ? "최고 입찰 " + format_money(active.highest_bid) + " · 입찰자 비공개" : "첫 입찰 " + format_money(active.next_bid) + "부터") : "완료 " + game_state.items.filter(function (item) { return item.completed; }).length + " / " + game_state.items.length + "개 품목";
			const remaining = game_state.items.some(function (item) { return !item.completed; });
			by_id("open_next_button").disabled = !!active || !remaining || game_state.status === "finished";
			by_id("close_item_button").disabled = !active || game_state.status === "finished";
			by_id("finish_game_button").disabled = game_state.status === "finished" || !!active;
		}
		draw_participants("participant_list", false); draw_bids("recent_bids"); draw_sales("sales_list", false); draw_scope("moderator_scope");
	}
	function draw_game_board() {
		const body = by_id("game_board_grid");
		if (!body || !game_state) return;
		body.replaceChildren();
		const by_value_id = new Map((game_state.items || []).map(function (item) { return [Number(item.id), item]; }));
		values.forEach(function (value) {
			const item = by_value_id.get(Number(value.id));
			const card = document.createElement("li"); card.className = "display_board_card";
			const number = document.createElement("span"); number.className = "display_board_number"; number.textContent = String(value.id).padStart(2, "0");
			const name = document.createElement("span"); name.className = "display_board_name"; name.textContent = value.name;
			const result = document.createElement("span"); result.className = "display_board_result";
			const status = document.createElement("span"); status.className = "display_board_status";
			const detail = document.createElement("strong");
			if (!item) { card.dataset.status = "unlisted"; status.textContent = "미출품"; detail.textContent = ""; }
			else if (item.active) { card.dataset.status = "current"; status.textContent = "경매 중"; const active_bid = game_state.active_item; detail.textContent = active_bid && active_bid.highest_bid ? format_money(active_bid.highest_bid) : "첫 입찰 대기"; }
			else if (item.completed && item.winner) {
				card.dataset.status = "sold"; status.textContent = "낙찰"; detail.textContent = format_money(item.amount) + " · " + item.winner;
				const stamp = document.createElement("span"); stamp.className = "display_board_stamp"; stamp.textContent = "낙찰"; stamp.setAttribute("aria-hidden", "true");
				if (newly_sold_value_ids.has(Number(value.id))) stamp.classList.add("is_newly_sold");
				card.append(stamp);
			} else if (item.completed) { card.dataset.status = "passed"; status.textContent = "유찰"; detail.textContent = ""; }
			else { card.dataset.status = "waiting"; status.textContent = "대기"; detail.textContent = ""; }
			result.append(status, detail); card.append(number, name, result); body.append(card);
		});
		newly_sold_value_ids.clear();
	}
	function render_display() {
		if (!game_state) return;
		by_id("display_room_code").textContent = "방 코드 " + room_code;
		const active = game_state.active_item;
		if (game_state.status === "lobby") {
			by_id("display_status").textContent = "참가자 입장을 기다리는 중";
			by_id("display_item_name").textContent = "사회자가 게임을 시작하면 품목이 표시됩니다.";
		} else if (game_state.status === "finished") {
			by_id("display_status").textContent = "게임 종료";
			by_id("display_item_name").textContent = "함께해 주셔서 감사합니다.";
		} else if (active) {
			by_id("display_status").textContent = "현재 경매 품목";
			by_id("display_item_name").textContent = active.name;
		} else {
			by_id("display_status").textContent = "다음 품목 준비 중";
			by_id("display_item_name").textContent = "사회자가 다음 품목을 열고 있습니다.";
		}
		by_id("display_bid_amount").textContent = active && active.highest_bid ? format_money(active.highest_bid) : "-";
		by_id("display_bidder").textContent = active && active.highest_bid ? "입찰자 비공개" : "첫 입찰을 기다리고 있습니다";
		draw_game_board();
		const completed = game_state.items.filter(function (item) { return item.completed; }).length;
		by_id("display_progress").textContent = game_state.status === "lobby" ? "참가자 입장 중" : "경매 완료 " + completed + " / " + game_state.items.length + "개";
	}
	async function participant_init() {
		const params = new URLSearchParams(window.location.search);
		const requested_room = (params.get("room_code") || "").toUpperCase();
		if (requested_room) by_id("room_code").value = requested_room;
		by_id("join_form").addEventListener("submit", async function (event) {
			event.preventDefault();
			set_message("join_message", "", "");
			const code = by_id("room_code").value.trim().toUpperCase(); const name = by_id("display_name").value.trim();
			try {
				const saved = localStorage.getItem("auction_player_" + code);
				if (saved) {
					const record = JSON.parse(saved); participant_token = record.token; participant_id = record.id;
					await start_room(code); localStorage.setItem("auction_name_" + code, record.name); return;
				}
				const joined = await rpc("auction_join", { p_room_code: code, p_display_name: name });
				participant_token = joined.token; participant_id = joined.participant_id; room_code = code;
				localStorage.setItem("auction_player_" + code, JSON.stringify({ token: participant_token, id: participant_id, name: joined.name }));
				localStorage.setItem("auction_name_" + code, joined.name);
				await start_room(code);
			} catch (error) { set_message("join_message", error.message, "error"); }
		});
		by_id("bid_form").addEventListener("submit", async function (event) {
			event.preventDefault(); const button = event.submitter; if (button) button.disabled = true;
			try {
				await rpc("auction_place_bid", { p_room_code: room_code, p_participant_token: participant_token, p_bid_amount: Number(by_id("bid_amount").value) });
				set_message("participant_message", "입찰이 접수되었습니다.", "success"); await refresh_state();
			} catch (error) { set_message("participant_message", error.message, "error"); }
			finally { if (button) button.disabled = false; }
		});
		by_id("bid_form").querySelectorAll("[data-bid-increment]").forEach(function (button) {
			button.addEventListener("click", function () {
				const amount = by_id("bid_amount");
				const minimum = Number(amount.min) || 0;
				const current = Number(amount.value) || minimum;
				const next = current + Number(button.dataset.bidIncrement);
				if (participant_balance === null || next > participant_balance) {
					set_message("participant_message", "간편 추가 금액이 남은 잔액을 초과합니다. 직접 금액을 입력해 주세요.", "error");
					return;
				}
				amount.value = String(next);
				set_message("participant_message", "입찰 금액을 " + format_money(next) + "으로 설정했습니다.", "success");
			});
		});
		if (requested_room) {
			const saved = localStorage.getItem("auction_player_" + requested_room);
			if (saved) {
				try { const record = JSON.parse(saved); participant_token = record.token; participant_id = record.id; await start_room(requested_room); }
				catch (error) { set_message("join_message", error.message, "error"); }
			}
		}
	}
	function setup_item_picker() {
		const picker = by_id("item_picker");
		values.forEach(function (item, index) {
			const label = document.createElement("label"); label.className = "item_choice";
			const input = document.createElement("input"); input.type = "checkbox"; input.value = String(item.id); input.checked = index < 12;
			const name = document.createElement("span"); name.textContent = item.name;
			label.append(input, name); picker.append(label);
		});
	}
	async function moderator_init() {
		setup_item_picker();
		const params = new URLSearchParams(window.location.search);
		if (params.has("room_code")) by_id("resume_room").value = params.get("room_code");
		by_id("create_game_form").addEventListener("submit", async function (event) {
			event.preventDefault(); set_message("moderator_message", "", "");
			try {
				moderator_password = by_id("moderator_password").value;
				room_code = await rpc("auction_create_game", { p_moderator_password: moderator_password });
				sessionStorage.setItem("auction_moderator_password_" + room_code, moderator_password);
				await start_room(room_code);
			} catch (error) { set_message("moderator_message", error.message, "error"); }
		});
		by_id("resume_game_form").addEventListener("submit", async function (event) {
			event.preventDefault(); set_message("moderator_message", "", "");
			try {
				room_code = by_id("resume_room").value.trim().toUpperCase(); moderator_password = by_id("resume_password").value;
				const stored_password = sessionStorage.getItem("auction_moderator_password_" + room_code);
				if (stored_password) moderator_password = stored_password;
				await rpc("auction_moderator_check", { p_room_code: room_code, p_moderator_password: moderator_password });

				await start_room(room_code); sessionStorage.setItem("auction_moderator_password_" + room_code, moderator_password);
			} catch (error) { set_message("moderator_message", error.message, "error"); }
		});
		by_id("start_game_button").addEventListener("click", async function () {
			try {
				const selected = Array.from(document.querySelectorAll("#item_picker input:checked")).map(function (input) { return values.find(function (item) { return item.id === Number(input.value); }); }).filter(Boolean);
				if (!selected.length) throw new Error("경매 품목을 하나 이상 선택해 주세요.");
				await rpc("auction_start_game", { p_room_code: room_code, p_moderator_password: moderator_password, p_selected_items: selected }); await refresh_state();
			} catch (error) { set_message("moderator_message", error.message, "error"); }
		});
		by_id("open_next_button").addEventListener("click", async function () { await admin_action("auction_open_next", "다음 품목을 열었습니다."); });
		by_id("close_item_button").addEventListener("click", async function () { await admin_action("auction_close_item", "낙찰 결과를 저장했습니다."); });
		by_id("finish_game_button").addEventListener("click", async function () {
			if (!window.confirm("게임을 종료할까요? 종료 후에는 다시 입찰할 수 없습니다.")) return;
			await admin_action("auction_finish_game", "게임을 종료했습니다.");
		});
		by_id("copy_share_link").addEventListener("click", async function () {
			const url = by_id("share_url").textContent;
			try { await navigator.clipboard.writeText(url); set_message("moderator_message", "입장 링크를 복사했습니다.", "success"); }
			catch (error) { window.prompt("참가자에게 이 입장 링크를 공유해 주세요.", url); }
		});
	}
	async function admin_action(name, message) {
		try { await rpc(name, { p_room_code: room_code, p_moderator_password: moderator_password }); set_message("moderator_message", message, "success"); await refresh_state(); }
		catch (error) { set_message("moderator_message", error.message, "error"); }
	}
	async function display_init() {
		const params = new URLSearchParams(window.location.search);
		room_code = (params.get("room_code") || "").trim().toUpperCase();
		if (!room_code) { show_connection("error", "방 코드가 링크에 없습니다."); return; }
		try { await rpc("auction_authorize_display", { p_room_code: room_code }); await start_room(room_code); }
		catch (error) { show_connection("error", error.message); }
	}
	async function init() {
		try {
			get_client();
			await ensure_anonymous_session();
			show_connection("error", "게임 방 연결 중");
			if (role === "participant") await participant_init();
			if (role === "moderator") await moderator_init();
			if (role === "display") await display_init();
		} catch (error) {
			show_connection("error", "설정이 필요합니다");
			const message_id = role === "participant" ? "join_message" : role === "moderator" ? "moderator_message" : null;
			if (message_id) set_message(message_id, error.message, "error");
			if (role === "display") by_id("display_status").textContent = error.message;
		}
	}
	document.addEventListener("DOMContentLoaded", init);
}());
