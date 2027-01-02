/* 잔액·낙찰 기록과 입장 권한을 지키는 최소 테스트. 실행: server 폴더에서 npm test (실제 서버에는 접속하지 않습니다) */
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const { Miniflare, convertV4MiniflareOptions } = require("miniflare");

const origin = "https://grape4842.github.io";
const server_root = path.join(__dirname, "..");
let mf;
let room_number = 0;

test.before(async function () {
	mf = new Miniflare(convertV4MiniflareOptions({
		modulesRoot: server_root,
		modules: ["test/worker.js", "src/index.js", "src/auction_values.js"].map(function (file) { return { type: "ESModule", path: path.join(server_root, file) }; }),
		compatibilityDate: "2026-11-01",
		bindings: { ALLOWED_ORIGINS: origin },
		durableObjects: {
			AUCTION_ROOM: { className: "AuctionRoom", useSQLite: true },
			GAME_LOBBY: { className: "GameLobby", useSQLite: true },
			RATE_LIMITER: { className: "RateLimiter", useSQLite: true }
		}
	}));
	await mf.ready;
});
test.after(function () { return mf.dispose(); });

async function api(action, body) {
	const response = await mf.dispatchFetch("http://localhost/api/" + action, { method: "POST", headers: { Origin: origin, "CF-Connecting-IP": "10.0.0." + room_number }, body: JSON.stringify(body || {}) });
	return Object.assign(await response.json(), { http_status: response.status });
}
async function ok(action, body) {
	const result = await api(action, body);
	assert.equal(result.error, undefined, action + ": " + result.error);
	return result;
}
async function denied(action, body, pattern) {
	const result = await api(action, body);
	assert.match(result.error || "(거절되지 않음)", pattern, action);
	return result;
}
async function sql(room_code, query) {
	return (await mf.dispatchFetch("http://localhost/test_sql?room=" + room_code, { method: "POST", body: query })).json();
}
/* 사회자(host)와 참가자 두 명이 있는 방 */
async function make_room() {
	room_number += 1;
	const title = "시험 방 " + room_number;
	const created = await ok("create_game", { title: title, host_name: "사회자", password: "host-pass-1", entry_password: "1234" });
	const host = { room_code: created.room_code, moderator_token: created.moderator_token };
	const join = async function (name) { const joined = await ok("join_by_name", { room_name: title, password: "1234", name: name }); return { room_code: created.room_code, token: joined.token, id: joined.participant_id }; };
	return { title: title, host: host, amy: await join("에이미"), bob: await join("밥") };
}
function as(host, body) { return Object.assign({}, host, body); }
async function sell(room, value_id, bids) {
	await ok("open_next", as(room.host, { value_id: value_id }));
	for (const bid of bids) await ok("place_bid", { room_code: bid[0].room_code, token: bid[0].token, amount: bid[1] });
	await ok("close_item", room.host);
}
const find_item = function (state, id) { return state.items.find(function (item) { return item.id === id; }); };

test("입찰, 낙찰, 낙찰 취소가 잔액에 맞게 반영된다", async function () {
	const room = await make_room();
	await ok("start_game", room.host);
	await ok("open_next", as(room.host, { value_id: 3 }));
	await ok("place_bid", as(room.amy, { amount: 100000 }));
	await denied("place_bid", as(room.bob, { amount: 100000 }), /금액/);
	await denied("place_bid", as(room.bob, { amount: 1010000 }), /잔액/);
	await denied("place_bid", as(room.amy, { amount: 200000 }), /최고 입찰자/);
	await ok("place_bid", as(room.bob, { amount: 300000 }));
	await ok("close_item", room.host);
	assert.equal((await ok("state", room.bob)).my_balance, 700000);
	assert.equal((await ok("state", room.amy)).my_balance, 1000000);
	await ok("undo_close", as(room.host, { mode: "keep" }));
	const reopened = await ok("state", room.bob);
	assert.equal(reopened.my_balance, 1000000);
	assert.equal(reopened.active_item.highest_bid, 300000);
	await ok("close_item", room.host);
	assert.equal((await ok("state", room.bob)).my_balance, 700000);
});

test("재입장은 한 번만 되고, 잔액과 낙찰을 이어 가며 예전 기기를 끊는다", async function () {
	const room = await make_room();
	await ok("start_game", room.host);
	await sell(room, 5, [[room.amy, 250000]]);
	await denied("issue_reentry", { room_code: room.host.room_code, moderator_token: room.amy.token, participant_id: room.amy.id }, /사회자 인증/);
	const live = await mf.dispatchFetch("http://localhost/api/live?room_code=" + room.host.room_code, { headers: { Upgrade: "websocket", Origin: origin } });
	const closed = new Promise(function (resolve) { live.webSocket.addEventListener("close", function (event) { resolve(event.code); }); });
	const authed = new Promise(function (resolve) { live.webSocket.addEventListener("message", resolve, { once: true }); });
	live.webSocket.accept();
	live.webSocket.send(JSON.stringify({ type: "auth", role: "participant", token: room.amy.token }));
	await authed;
	const issued = await ok("issue_reentry", as(room.host, { participant_id: room.amy.id }));
	assert.match(issued.code, /^\d{6}$/);
	const back = await ok("reenter_by_name", { room_name: room.title, code: issued.code.slice(0, 3) + " " + issued.code.slice(3) });
	assert.equal(await closed, 4006);
	const state = await ok("state", { room_code: back.room_code, token: back.token });
	assert.equal(state.my_balance, 750000);
	assert.equal(find_item(state, 5).winner, "에이미");
	assert.equal((await denied("state", room.amy, /인증/)).http_status, 403);
	await denied("reenter", { room_code: back.room_code, code: issued.code }, /재입장 번호/);

	const late = await ok("issue_reentry", as(room.host, { participant_id: room.bob.id }));
	await sql(back.room_code, "UPDATE reentry_codes SET expires_at = 1");
	await denied("reenter", { room_code: back.room_code, code: late.code }, /시간이 지났/);
	const guessed = await ok("issue_reentry", as(room.host, { participant_id: room.bob.id }));
	await sql(back.room_code, "UPDATE reentry_codes SET failures = 19");
	await denied("reenter", { room_code: back.room_code, code: "틀림" }, /재입장 번호/);
	await denied("reenter", { room_code: back.room_code, code: guessed.code }, /재입장 번호/);
	assert.equal((await ok("state", room.bob)).my_balance, 1000000);
});

test("종료를 10분 안에만 되돌리고, 낸 단어는 숨겼다가 다시 보여 준다", async function () {
	const room = await make_room();
	await ok("start_game", room.host);
	await sell(room, 1, [[room.bob, 400000]]);
	await ok("finish_game", room.host);
	await ok("set_share", as(room.host, { open: true, question: "질문", review: true }));
	await ok("submit_word", as(room.amy, { word: "가족" }));
	let host_state = await ok("state", room.host);
	assert.deepEqual(host_state.share.words, []);
	assert.equal(host_state.share.pending[0].word, "가족");
	const bob_state = await ok("state", room.bob);
	assert.equal(bob_state.share.pending, undefined);
	assert.ok(!JSON.stringify(bob_state).includes("가족"));
	await ok("approve_word", as(room.host, { word_id: host_state.share.pending[0].id }));
	assert.equal((await ok("state", room.bob)).share.words[0].word, "가족");

	await ok("resume_game", room.host);
	const running = await ok("state", room.bob);
	assert.equal(running.status, "running");
	assert.equal(running.my_balance, 600000);
	assert.deepEqual(running.share.words, []);
	await ok("undo_close", as(room.host, { mode: "reset" }));
	assert.equal((await ok("state", room.bob)).my_balance, 1000000);
	await ok("close_item", room.host);
	await ok("finish_game", room.host);
	assert.equal((await ok("state", room.bob)).share.words[0].word, "가족");
	await sql(room.host.room_code, "UPDATE game SET finished_at = 1");
	await denied("resume_game", room.host, /10분/);
});

test("이름을 바꾸면 낙찰 기록도 바뀌고, 시작 뒤에는 사회자만 바꾼다", async function () {
	const room = await make_room();
	await ok("rename_self", as(room.amy, { name: "에이미2" }));
	await denied("rename_self", as(room.amy, { name: "밥" }), /이미 사용/);
	await ok("start_game", room.host);
	await sell(room, 7, [[room.amy, 100000]]);
	await denied("rename_self", as(room.amy, { name: "다른이름" }), /사회자/);
	await ok("rename_participant", as(room.host, { participant_id: room.amy.id, name: "새이름" }));
	const state = await ok("state", room.amy);
	assert.equal(find_item(state, 7).winner, "새이름");
	assert.equal(state.my_balance, 900000);
});

test("고른 품목만 경매한다", async function () {
	const room = await make_room();
	await denied("set_items", as(room.host, { value_ids: [] }), /하나 이상/);
	await denied("set_items", as(room.host, { value_ids: [1, 1] }), /올바르지/);
	await denied("set_items", as(room.host, { value_ids: [37] }), /올바르지/);
	await ok("set_items", as(room.host, { value_ids: [30, 2, 14] }));
	assert.deepEqual((await ok("state", room.amy)).value_ids, [2, 14, 30]);
	await ok("start_game", room.host);
	assert.deepEqual((await ok("state", room.amy)).items.map(function (item) { return item.id; }), [2, 14, 30]);
	await denied("open_next", as(room.host, { value_id: 5 }), /없는 품목/);
	await denied("set_items", as(room.host, { value_ids: [1] }), /시작된 뒤/);
});

test("방 번호만으로는 방 내용을 볼 수 없다", async function () {
	const room = await make_room();
	const code = room.host.room_code;
	assert.equal((await denied("state", { room_code: code }, /전광판 링크/)).http_status, 403);
	await denied("state", { room_code: code, display_key: "0".repeat(32) }, /전광판 링크/);
	const info = await ok("room_info", { room_code: code });
	assert.deepEqual(Object.keys(info).sort(), ["http_status", "status", "title"]);
	const key = (await ok("state", room.host)).display_key;
	assert.match(key, /^[0-9a-f]{32}$/);
	assert.equal((await ok("state", room.amy)).display_key, undefined);
	const shown = await ok("state", { room_code: code, display_key: key });
	assert.equal(shown.display_key, undefined);
	assert.equal(shown.my_balance, null);
	const list = (await ok("list_rooms")).rooms.find(function (entry) { return entry.title === room.title; });
	assert.equal(list.room_code, null);
	const known = (await ok("list_rooms", { known: [code] })).rooms.find(function (entry) { return entry.title === room.title; });
	assert.equal(known.room_code, code);
});

test("틀린 사회자 요청이 많아도 진짜 사회자는 막히지 않는다", async function () {
	const room = await make_room();
	for (let count = 0; count < 65; count += 1) await api("set_paused", { room_code: room.host.room_code, moderator_token: "0".repeat(64), paused: true });
	await ok("start_game", room.host);
});

test("눈에 안 보이는 글자로 같은 이름을 만들 수 없다", async function () {
	const room = await make_room();
	await denied("join_by_name", { room_name: room.title, password: "1234", name: "에이\u200b미" }, /이름/);
	await denied("join_by_name", { room_name: room.title, password: "1234", name: "\u3164\u200b" }, /이름/);
});
