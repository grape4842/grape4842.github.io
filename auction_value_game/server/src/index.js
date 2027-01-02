/* 가치관 경매 온라인 게임 서버: Cloudflare Workers + Durable Objects(SQLite)
 * - 방 하나 = Durable Object 하나. 모든 입찰과 낙찰은 이 객체 안에서 한 번에 하나씩 처리되어 동시 입찰도 순서가 꼬이지 않습니다.
 * - 브라우저는 이 서버의 정해진 기능만 호출할 수 있고, 데이터베이스에 직접 접근할 수 없습니다.
 * - 방 목록(로비)은 GameLobby 객체 하나가 관리합니다. 방을 만든 사람이 그 방의 사회자가 됩니다.
 * - 게임 기록은 방을 만든 뒤 7일이 지나면 자동으로 지워집니다. */
import { DurableObject } from "cloudflare:workers";
import { value_names } from "./auction_values.js";

const game_rules = {
	starting_balance: 1000000,
	bid_step: 10000,
	/* 방을 만들 때 고를 수 있는 총 예산과 그에 맞는 입찰 단위(예산의 1/100) */
	budgets: { 1000000: 10000, 10000000: 100000, 100000000: 1000000, 1000000000: 10000000 },
	record_lifetime_ms: 7 * 24 * 60 * 60 * 1000,
	max_participants: 150,
	max_bids: 5000,
	max_sockets: 400,
	/* 실시간 연결 뒤 이 시간 안에 인증하지 않으면 다음 연결이 들어올 때 끊습니다. */
	auth_wait_ms: 15000,
	lobby_visible_ms: 12 * 60 * 60 * 1000,
	/* 마지막 입찰 뒤 자동 낙찰까지의 시간(초). 0은 끄기 */
	auto_close_choices: [0, 30, 60, 90],
	default_auto_close: 60,
	/* 사회자가 누르는 마감 카운트다운(초) */
	countdown_choices: [5, 10],
	/* 게임이 끝난 뒤 전광판 화면: best(베스트 3), talk(함께 이야기 나누기), words(한 단어 구름) */
	finish_views: ["best", "talk", "words"],
	share_question: "오늘 나에게 가장 소중했던 가치를 한 단어로 적어 주세요.",
	max_word_length: 10,
	/* 재입장 번호: 만든 뒤 5분 동안 한 번만 쓸 수 있고, 방에서 20번 틀리면 번호를 버립니다. */
	reentry_lifetime_ms: 5 * 60 * 1000,
	reentry_max_failures: 20,
	/* 게임을 끝낸 뒤 '게임 다시 이어 하기'를 누를 수 있는 시간 */
	resume_window_ms: 10 * 60 * 1000
};
const room_code_pattern = /^[0-9A-F]{12}$/;
const token_pattern = /^[0-9a-f]{64}$/;
const pbkdf2_iterations = 100000;
const display_link_message = "전광판 링크가 맞지 않습니다. 사회자 화면의 '전광판 열기'로 다시 열어 주세요.";

class GameError extends Error {
	constructor(message, status) { super(message); this.status = status || 400; }
}

function to_hex(buffer) {
	return Array.from(new Uint8Array(buffer), function (byte) { return byte.toString(16).padStart(2, "0"); }).join("");
}
function random_hex(byte_count) {
	return to_hex(crypto.getRandomValues(new Uint8Array(byte_count)));
}
async function sha256_hex(text) {
	return to_hex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)));
}
async function pbkdf2_hex(password, salt_hex) {
	const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
	const salt = Uint8Array.from(salt_hex.match(/../g), function (pair) { return parseInt(pair, 16); });
	return to_hex(await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: salt, iterations: pbkdf2_iterations }, key, 256));
}
async function entry_hash_hex(password, salt_hex) {
	return sha256_hex("entry:" + salt_hex + ":" + String(password).normalize("NFC"));
}
function same_text(left, right) {
	if (typeof left !== "string" || typeof right !== "string" || left.length !== right.length) return false;
	let difference = 0;
	for (let index = 0; index < left.length; index += 1) difference |= left.charCodeAt(index) ^ right.charCodeAt(index);
	return difference === 0;
}
/* 눈에 안 보이는 글자(제어 문자, 폭 없는 글자, 한글 채움 문자)를 지웁니다. 빈 이름이나 똑같아 보이는 다른 이름을 막습니다. */
function clean_name(value) {
	return String(value || "").normalize("NFC").replace(/[\u0000-\u001f\u007f-\u009f\u00ad\u115f\u1160\u200b-\u200f\u2028-\u202e\u2060-\u2069\u3164\ufeff\uffa0]/g, "").trim();
}
/* 방 이름으로 방을 찾을 때 쓰는 키입니다. 띄어쓰기 개수와 영문 대소문자는 구분하지 않습니다. */
function room_name_key(value) {
	return clean_name(value).replace(/\s+/g, " ").toLocaleLowerCase("ko-KR");
}
/* 사회자가 보낸 진행 설정을 확인합니다. 빠진 값은 지금 값(fallback)을 그대로 씁니다. */
function read_settings(settings, fallback) {
	const input = settings && typeof settings === "object" ? settings : {};
	const result = Object.assign({}, fallback);

	if (input.join_notice !== undefined) result.join_notice = input.join_notice === true;
	if (input.auto_close_s !== undefined) {
		const seconds = Number(input.auto_close_s);
		if (game_rules.auto_close_choices.indexOf(seconds) < 0) throw new GameError("자동 낙찰 시간을 목록에서 골라 주세요.");
		result.auto_close_s = seconds;
	}
	return result;
}
/* 여섯 자리 숫자. 나머지 연산의 치우침이 없도록 범위를 넘는 난수는 버립니다. */
function random_digits() {
	const box = new Uint32Array(1);
	do { crypto.getRandomValues(box); } while (box[0] >= 4294000000);
	return String(box[0] % 1000000).padStart(6, "0");
}
function read_value_ids(value_ids) {
	if (!Array.isArray(value_ids) || value_ids.length < 1 || value_ids.length > value_names.length) throw new GameError("경매 품목을 하나 이상 선택해 주세요.");
	const ids = Array.from(new Set(value_ids.map(Number)));
	if (ids.length !== value_ids.length || ids.some(function (id) { return !Number.isInteger(id) || id < 1 || id > value_names.length; })) throw new GameError("경매 품목 정보가 올바르지 않습니다.");
	return ids.sort(function (a, b) { return a - b; });
}
function read_token(value) {
	return typeof value === "string" && token_pattern.test(value) ? value : null;
}

/* 같은 방에서 짧은 시간에 너무 많이 요청하면 거절합니다. 객체가 잠들면 초기화되는 가벼운 제한입니다. */
class request_window {
	constructor() { this.records = new Map(); }
	allow(key, max_requests, window_ms) {
		const now = Date.now();
		const record = this.records.get(key);
		if (!record || now - record.started_at >= window_ms) { this.records.set(key, { started_at: now, count: 1 }); return true; }
		record.count += 1;
		if (this.records.size > 5000) this.records.clear();
		return record.count <= max_requests;
	}
}

export class AuctionRoom extends DurableObject {
	constructor(ctx, env) {
		super(ctx, env);
		this.sql = ctx.storage.sql;
		this.limits = new request_window();
		/* 연결 유지용 "ping"에는 객체를 깨우지 않고 바로 "pong"으로 답해 무료 사용량을 아낍니다. */
		ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair("ping", "pong"));
		/* 표는 방을 만들 때만 생성합니다. 없는 방 코드로 조회해도 저장 공간이 생기지 않습니다. */
		ctx.blockConcurrencyWhile(async () => {
			this.tables_ready = this.sql.exec("SELECT COUNT(*) AS total FROM sqlite_master WHERE type = 'table' AND name = 'game'").toArray()[0].total === 1;
			if (this.tables_ready) this.add_columns();
		});
	}

	migrate() {
		this.tables_ready = true;
		this.sql.exec(`
			CREATE TABLE IF NOT EXISTS game (
				id INTEGER PRIMARY KEY CHECK (id = 1), room_code TEXT NOT NULL, status TEXT NOT NULL,
				title TEXT NOT NULL, host_name TEXT NOT NULL, listed INTEGER NOT NULL,
				moderator_salt TEXT NOT NULL, moderator_hash TEXT NOT NULL, created_at INTEGER NOT NULL, expires_at INTEGER NOT NULL,
				active_order INTEGER, highest_bid INTEGER, highest_bidder TEXT
			);
			CREATE TABLE IF NOT EXISTS participants (
				id TEXT PRIMARY KEY, name TEXT NOT NULL, name_key TEXT NOT NULL UNIQUE, token_hash TEXT NOT NULL UNIQUE,
				balance INTEGER NOT NULL, joined_at INTEGER NOT NULL
			);
			CREATE TABLE IF NOT EXISTS items (
				item_order INTEGER PRIMARY KEY, value_id INTEGER NOT NULL, value_name TEXT NOT NULL,
				completed INTEGER NOT NULL DEFAULT 0, winner_name TEXT, amount INTEGER NOT NULL DEFAULT 0, closed_at INTEGER
			);
			CREATE TABLE IF NOT EXISTS bids (
				id INTEGER PRIMARY KEY AUTOINCREMENT, item_order INTEGER NOT NULL, participant_id TEXT NOT NULL,
				amount INTEGER NOT NULL, created_at INTEGER NOT NULL
			);
			CREATE TABLE IF NOT EXISTS moderator_sessions (token_hash TEXT PRIMARY KEY, created_at INTEGER NOT NULL);
			CREATE TABLE IF NOT EXISTS login_failures (client_key TEXT PRIMARY KEY, started_at INTEGER NOT NULL, count INTEGER NOT NULL);
		`);
		this.make_share_table();
	}
	/* 게임이 끝난 뒤 '한 단어 나눔'에 낸 단어. 한 사람이 한 단어만 내고, 다시 내면 바뀝니다. */
	make_share_table() {
		this.sql.exec(`CREATE TABLE IF NOT EXISTS share_words (
			id INTEGER PRIMARY KEY AUTOINCREMENT, participant_id TEXT NOT NULL UNIQUE, word TEXT NOT NULL, created_at INTEGER NOT NULL
		)`);
		/* approved: 사회자 확인을 켰을 때 0으로 들어오고, 사회자가 띄우면 1이 됩니다. */
		const columns = this.sql.exec("PRAGMA table_info(share_words)").toArray().map(function (column) { return column.name; });
		if (columns.indexOf("approved") < 0) this.sql.exec("ALTER TABLE share_words ADD COLUMN approved INTEGER NOT NULL DEFAULT 1");
		/* 재입장 번호는 참가자마다 하나만 두고, 원문 대신 해시로 저장합니다. */
		this.sql.exec(`CREATE TABLE IF NOT EXISTS reentry_codes (
			participant_id TEXT PRIMARY KEY, code_hash TEXT NOT NULL, expires_at INTEGER NOT NULL, failures INTEGER NOT NULL DEFAULT 0
		)`);
	}

	/* 예전에 만든 방에도 새 칸을 더합니다.
	 * - starting_balance: 비어 있으면 1,000,000원으로 봅니다.
	 * - entry_salt·entry_hash: 입장 비밀번호. 비어 있으면(예전 방) 비밀번호 없이 들어올 수 있습니다. */
	add_columns() {
		const columns = this.sql.exec("PRAGMA table_info(game)").toArray().map(function (column) { return column.name; });
		if (columns.indexOf("starting_balance") < 0) this.sql.exec("ALTER TABLE game ADD COLUMN starting_balance INTEGER");
		if (columns.indexOf("entry_salt") < 0) this.sql.exec("ALTER TABLE game ADD COLUMN entry_salt TEXT");
		if (columns.indexOf("entry_hash") < 0) this.sql.exec("ALTER TABLE game ADD COLUMN entry_hash TEXT");
		/* 진행 설정과 마감 타이머
		 * - late_join: 예전 '게임 중 입장 허용'(이제 쓰지 않고 join_locked로 대신합니다), join_notice: 전광판에 입장 안내 패널 띄우기
		 * - auto_close_s: 마지막 입찰 뒤 자동 낙찰 시간(0은 끄기)
		 * - deadline_at·deadline_kind: 지금 도는 마감 시각과 종류(idle: 마지막 입찰 뒤 자동 낙찰, countdown: 사회자 카운트다운)
		 * - paused·paused_left: 일시정지 여부와 멈췄을 때 남아 있던 시간
		 * - last_closed_order: 낙찰을 취소할 수 있는 품목(다음 품목을 열면 비웁니다), reopened: 취소되어 다시 열린 품목인지
		 * - look_notice: 사회자가 '공통 화면 봐 주세요'를 켰는지(참가자 휴대폰에 안내가 뜹니다. 다음 품목을 열면 자동으로 꺼집니다) */
		const extra = {
			late_join: "INTEGER NOT NULL DEFAULT 0", join_notice: "INTEGER NOT NULL DEFAULT 0", auto_close_s: "INTEGER NOT NULL DEFAULT 0",
			deadline_at: "INTEGER", deadline_kind: "TEXT", paused: "INTEGER NOT NULL DEFAULT 0", paused_left: "INTEGER",
			last_closed_order: "INTEGER", reopened: "INTEGER NOT NULL DEFAULT 0", look_notice: "INTEGER NOT NULL DEFAULT 0",
			/* - join_locked: 사회자가 입장을 잠갔는지(대기실·게임 중 모두)
			 * - sold_screen: 전광판에 낙찰 화면을 띄워 두는 중인지(사회자가 닫거나 다음 품목을 열 때까지)
			 * - finish_view: 게임이 끝난 뒤 전광판에 보여 줄 화면
			 * - share_open·share_question: 한 단어 나눔을 받는 중인지와 그 질문 */
			join_locked: "INTEGER NOT NULL DEFAULT 0", sold_screen: "INTEGER NOT NULL DEFAULT 0", finish_view: "TEXT NOT NULL DEFAULT 'best'",
			share_open: "INTEGER NOT NULL DEFAULT 0", share_question: "TEXT",
			/* - display_key: 전광판 보기용 열쇠. 사회자 화면에서 연 전광판만 방 내용을 볼 수 있습니다.
			 * - value_ids: 사회자가 고른 품목 번호(JSON). 비어 있으면 모두 경매합니다.
			 * - finished_at: 게임을 끝낸 시각, share_review: 단어를 사회자가 확인한 뒤 띄울지 */
			display_key: "TEXT", value_ids: "TEXT", finished_at: "INTEGER", share_review: "INTEGER NOT NULL DEFAULT 0"
		};
		Object.keys(extra).forEach((name) => { if (columns.indexOf(name) < 0) this.sql.exec("ALTER TABLE game ADD COLUMN " + name + " " + extra[name]); });
		this.make_share_table();
	}
	budget(game) {
		const amount = Number(game && game.starting_balance) || game_rules.starting_balance;
		return { starting_balance: amount, bid_step: game_rules.budgets[amount] || game_rules.bid_step };
	}

	game() {
		if (!this.tables_ready) return null;
		return this.sql.exec("SELECT * FROM game WHERE id = 1").toArray()[0] || null;
	}
	selected_ids(game) {
		return game.value_ids ? JSON.parse(game.value_ids) : value_names.map(function (name, index) { return index + 1; });
	}
	require_game() {
		const game = this.game();
		if (!game || Date.now() >= game.expires_at) throw new GameError("게임 방을 찾을 수 없습니다. 방 이름을 확인해 주세요.", 404);
		return game;
	}
	limit(key, max_requests, window_ms) {
		if (!this.limits.allow(key, max_requests, window_ms)) throw new GameError("요청이 너무 많습니다. 잠시 후 다시 시도해 주세요.", 429);
	}

	/* ---------- 인증 ---------- */
	async participant_from_token(token) {
		const clean = read_token(token);
		if (!clean || !this.tables_ready) return null;
		const hash = await sha256_hex(clean);
		return this.sql.exec("SELECT * FROM participants WHERE token_hash = ?", hash).toArray()[0] || null;
	}
	async is_moderator(token) {
		const clean = read_token(token);
		if (!clean || !this.tables_ready) return false;
		const hash = await sha256_hex(clean);
		return this.sql.exec("SELECT token_hash FROM moderator_sessions WHERE token_hash = ?", hash).toArray().length === 1;
	}
	async require_moderator(token, client_key) {
		/* 같은 와이파이의 다른 사람이 틀린 요청을 쏟아도 진짜 사회자가 막히지 않도록 따로 셉니다. */
		const valid = await this.is_moderator(token);
		this.limit((valid ? "moderator:" : "moderator_fail:") + client_key, 60, 60000);
		if (!valid) throw new GameError("사회자 인증이 만료되었습니다. 방 이름과 사회자 비밀번호로 다시 들어와 주세요.", 403);
	}
	/* 예전에 만든 방에는 열쇠가 없어, 사회자가 처음 볼 때 만듭니다. */
	display_key() {
		const game = this.require_game();
		if (game.display_key) return game.display_key;
		const key = random_hex(16);
		this.sql.exec("UPDATE game SET display_key = ? WHERE id = 1", key);
		return key;
	}
	is_display(key) {
		const game = this.require_game();
		return Boolean(game.display_key) && same_text(key, game.display_key);
	}
	/* 이름 규칙 확인. except_id는 이름을 바꾸는 본인입니다. */
	check_name(name, except_id) {
		const display_name = clean_name(name);
		if (display_name.length < 1 || display_name.length > 20) throw new GameError("이름은 1~20자로 입력해 주세요.");
		const name_key = display_name.toLocaleLowerCase("ko-KR");
		if (this.sql.exec("SELECT id FROM participants WHERE name_key = ? AND id <> ?", name_key, except_id || "").toArray().length) throw new GameError("이미 사용 중인 이름입니다.");
		return { name: display_name, name_key: name_key };
	}
	async new_moderator_session() {
		const token = random_hex(32);
		this.sql.exec("INSERT INTO moderator_sessions (token_hash, created_at) VALUES (?, ?)", await sha256_hex(token), Date.now());
		return token;
	}

	/* ---------- 기능 ---------- */
	async create(room_code, options) {
		if (this.game()) throw new GameError("방 코드가 겹쳤습니다. 다시 시도해 주세요.", 409);
		const settings = options || {};
		const title = clean_name(settings.title).replace(/\s+/g, " ");
		const host_name = clean_name(settings.host_name);
		const password = typeof settings.password === "string" ? settings.password : "";
		const entry_password = typeof settings.entry_password === "string" ? settings.entry_password : "";
		if (title.length < 1 || title.length > 30) throw new GameError("방 이름은 1~30자로 입력해 주세요.");
		if (entry_password.length < 4 || entry_password.length > 20) throw new GameError("입장 비밀번호는 4~20자로 정해 주세요.");
		if (host_name.length < 1 || host_name.length > 20) throw new GameError("사회자 이름은 1~20자로 입력해 주세요.");
		/* 사회자 기기가 꺼져도 다른 기기에서 이어서 진행할 수 있도록 사회자 비밀번호는 반드시 정합니다. */
		if (password.length < 8 || password.length > 64) throw new GameError("사회자 비밀번호는 8~64자로 정해 주세요.");
		if (password === entry_password) throw new GameError("사회자 비밀번호는 입장 비밀번호와 다르게 정해 주세요.");
		const starting_balance = settings.starting_balance === undefined ? game_rules.starting_balance : Number(settings.starting_balance);
		if (!game_rules.budgets[starting_balance]) throw new GameError("총 예산을 목록에서 골라 주세요.");
		const salt = random_hex(16);
		const hash = await pbkdf2_hex(password, salt);
		const entry_salt = random_hex(16);
		const entry_hash = await entry_hash_hex(entry_password, entry_salt);
		const now = Date.now();
		this.migrate();
		this.add_columns();
		this.sql.exec("INSERT INTO game (id, room_code, status, title, host_name, listed, moderator_salt, moderator_hash, created_at, expires_at, starting_balance, entry_salt, entry_hash) VALUES (1, ?, 'lobby', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
			room_code, title, host_name, settings.listed === false ? 0 : 1, salt, hash, now, now + game_rules.record_lifetime_ms, starting_balance, entry_salt, entry_hash);
		await this.ctx.storage.setAlarm(now + game_rules.record_lifetime_ms);
		const moderator_token = await this.new_moderator_session();
		await this.publish_summary();
		return { room_code: room_code, moderator_token: moderator_token, title: title, host_name: host_name };
	}

	/* 방 목록에 보여 줄 요약을 로비에 알립니다. 로비가 잠시 응답하지 않아도 게임 진행은 계속됩니다. */
	async publish_summary() {
		const game = this.game();
		if (!game) return;
		const count = this.sql.exec("SELECT COUNT(*) AS total FROM participants").toArray()[0].total;
		try {
			await this.env.GAME_LOBBY.get(this.env.GAME_LOBBY.idFromName("lobby")).upsert({
				room_code: game.room_code, title: game.title, host_name: game.host_name, status: game.status,
				participant_count: count, listed: Boolean(game.listed), created_at: game.created_at, expires_at: game.expires_at
			});
		} catch (error) { console.error("lobby update failed", error); }
	}

	async moderator_login(password, client_key) {
		const game = this.require_game();
		const now = Date.now();
		if (!game.moderator_hash) throw new GameError("이 방은 사회자 비밀번호 없이 만들어져, 방을 만든 기기에서만 진행할 수 있습니다.", 403);
		const failure = this.sql.exec("SELECT * FROM login_failures WHERE client_key = ?", client_key).toArray()[0];
		const room_failures = this.sql.exec("SELECT COALESCE(SUM(count), 0) AS total FROM login_failures WHERE started_at > ? AND client_key NOT LIKE 'entry:%'", now - 3600000).toArray()[0].total;
		if ((failure && now - failure.started_at < 600000 && failure.count >= 10) || room_failures >= 50) {
			throw new GameError("비밀번호를 여러 번 틀려 잠시 잠겼습니다. 10분 뒤 다시 시도해 주세요.", 429);
		}
		const hash = typeof password === "string" && password.length <= 64 ? await pbkdf2_hex(password, game.moderator_salt) : "";
		if (!same_text(hash, game.moderator_hash)) {
			if (failure && now - failure.started_at < 600000) this.sql.exec("UPDATE login_failures SET count = count + 1 WHERE client_key = ?", client_key);
			else this.sql.exec("INSERT OR REPLACE INTO login_failures (client_key, started_at, count) VALUES (?, ?, 1)", client_key, now);
			throw new GameError("방 이름 또는 사회자 비밀번호가 맞지 않습니다.", 403);
		}
		this.sql.exec("DELETE FROM login_failures WHERE client_key = ?", client_key);
		return { room_code: game.room_code, title: game.title, host_name: game.host_name, moderator_token: await this.new_moderator_session() };
	}

	/* 입장 비밀번호 확인. 교회 와이파이처럼 여러 사람이 같은 IP를 쓰므로 잠금 기준을 넉넉하게 둡니다(10분에 30번). */
	async check_entry_password(game, password, client_key) {
		if (!game.entry_hash) return;
		const key = "entry:" + client_key;
		const now = Date.now();
		const failure = this.sql.exec("SELECT * FROM login_failures WHERE client_key = ?", key).toArray()[0];
		if (failure && now - failure.started_at < 600000 && failure.count >= 30) throw new GameError("비밀번호를 여러 번 틀려 잠시 잠겼습니다. 10분 뒤 다시 시도해 주세요.", 429);
		const hash = typeof password === "string" && password.length <= 20 ? await entry_hash_hex(password, game.entry_salt) : "";
		if (same_text(hash, game.entry_hash)) return;
		if (failure && now - failure.started_at < 600000) this.sql.exec("UPDATE login_failures SET count = count + 1 WHERE client_key = ?", key);
		else this.sql.exec("INSERT OR REPLACE INTO login_failures (client_key, started_at, count) VALUES (?, ?, 1)", key, now);
		throw new GameError("방 이름 또는 입장 비밀번호가 맞지 않습니다.", 403);
	}

	async join(name, password, client_key) {
		/* 교회 와이파이처럼 여러 사람이 같은 IP를 쓰므로, 한꺼번에 입장해도 막히지 않을 만큼 넉넉하게 둡니다. */
		this.limit("join:" + client_key, game_rules.max_participants, 60000);
		const token = random_hex(32);
		const token_hash = await sha256_hex(token);
		const game = this.require_game();
		await this.check_entry_password(game, password, client_key);
		/* 사회자가 입장을 잠그지 않았으면 게임 중에도 처음 예산 그대로 들어올 수 있습니다. */
		if (game.status === "finished") throw new GameError("이미 끝난 게임이라 입장할 수 없습니다.");
		if (game.join_locked) throw new GameError("사회자가 입장을 마감했습니다. 사회자에게 확인해 주세요.");
		const checked = this.check_name(name);
		const count = this.sql.exec("SELECT COUNT(*) AS total FROM participants").toArray()[0].total;
		if (count >= game_rules.max_participants) throw new GameError("참가 인원이 가득 찼습니다.");
		const id = crypto.randomUUID();
		this.sql.exec("INSERT INTO participants (id, name, name_key, token_hash, balance, joined_at) VALUES (?, ?, ?, ?, ?, ?)",
			id, checked.name, checked.name_key, token_hash, this.budget(game).starting_balance, Date.now());
		this.broadcast();
		await this.publish_summary();
		return { room_code: game.room_code, title: game.title, participant_id: id, token: token, name: checked.name };
	}

	/* 입장 링크로 들어온 사람에게는 방 이름만 알려 줍니다. */
	async room_info() {
		const game = this.require_game();
		return { title: game.title, status: game.status };
	}

	/* ---------- 재입장: 휴대폰을 바꿔도 이름·잔액·낙찰을 그대로 이어 갑니다 ---------- */
	async issue_reentry(moderator_token, client_key, participant_id) {
		await this.require_moderator(moderator_token, client_key);
		const code = random_digits();
		const code_hash = await sha256_hex("reentry:" + code);
		this.require_game();
		const now = Date.now();
		const person = this.sql.exec("SELECT id, name FROM participants WHERE id = ?", String(participant_id || "")).toArray()[0];
		if (!person) throw new GameError("이미 나간 참가자입니다.");
		this.sql.exec("DELETE FROM reentry_codes WHERE expires_at <= ?", now);
		/* 같은 번호를 두 사람이 함께 갖지 않게 합니다. */
		if (this.sql.exec("SELECT participant_id FROM reentry_codes WHERE code_hash = ? AND participant_id <> ?", code_hash, person.id).toArray().length) throw new GameError("번호를 만들지 못했습니다. 다시 눌러 주세요.");
		const expires_at = now + game_rules.reentry_lifetime_ms;
		this.sql.exec("INSERT OR REPLACE INTO reentry_codes (participant_id, code_hash, expires_at, failures) VALUES (?, ?, ?, 0)", person.id, code_hash, expires_at);
		return { code: code, name: person.name, expires_at: expires_at };
	}
	async reenter(code, client_key) {
		this.limit("reentry:" + client_key, 20, 60000);
		const code_hash = await sha256_hex("reentry:" + String(code || "").replace(/\s/g, "").slice(0, 12));
		const token = random_hex(32);
		const token_hash = await sha256_hex(token);
		/* 아래부터는 기다림 없이 한 번에 실행되어, 같은 번호를 두 기기가 함께 써도 하나만 들어갑니다. */
		const game = this.require_game();
		const now = Date.now();
		const entry = this.sql.exec("SELECT participant_id FROM reentry_codes WHERE code_hash = ? AND expires_at > ?", code_hash, now).toArray()[0];
		const person = entry ? this.sql.exec("SELECT id, name FROM participants WHERE id = ?", entry.participant_id).toArray()[0] : null;
		if (!person) {
			this.sql.exec("UPDATE reentry_codes SET failures = failures + 1");
			this.sql.exec("DELETE FROM reentry_codes WHERE failures >= ? OR expires_at <= ?", game_rules.reentry_max_failures, now);
			throw new GameError("재입장 번호가 맞지 않거나 시간이 지났습니다. 사회자에게 새 번호를 받아 주세요.", 403);
		}
		this.sql.exec("DELETE FROM reentry_codes WHERE participant_id = ?", person.id);
		this.sql.exec("UPDATE participants SET token_hash = ? WHERE id = ?", token_hash, person.id);
		this.close_participant(person.id, "moved", 4006);
		return { room_code: game.room_code, title: game.title, participant_id: person.id, token: token, name: person.name };
	}
	close_participant(participant_id, reason, code) {
		this.ctx.getWebSockets().forEach(function (socket) {
			const attachment = socket.deserializeAttachment() || {};
			if (attachment.participant_id !== participant_id) return;
			try { socket.send(JSON.stringify({ type: reason })); socket.close(code, reason); } catch (error) { /* 이미 닫힘 */ }
		});
	}

	/* ---------- 이름 바꾸기: 시작 전에는 본인이, 시작 뒤에는 사회자만 ---------- */
	rename_person(person, name) {
		const checked = this.check_name(name, person.id);
		this.sql.exec("UPDATE participants SET name = ?, name_key = ? WHERE id = ?", checked.name, checked.name_key, person.id);
		this.sql.exec("UPDATE items SET winner_name = ? WHERE winner_name = ?", checked.name, person.name);
		this.broadcast();
		return { ok: true, name: checked.name };
	}
	async rename_self(token, name) {
		const person = await this.participant_from_token(token);
		if (!person) throw new GameError("참가자 인증을 확인할 수 없습니다. 방에 다시 입장해 주세요.", 403);
		this.limit("rename:" + person.id, 10, 60000);
		if (this.require_game().status !== "lobby") throw new GameError("게임이 이미 시작되었습니다. 이름을 바꾸려면 사회자에게 말씀해 주세요.");
		return this.rename_person(person, name);
	}
	async rename_participant(moderator_token, client_key, participant_id, name) {
		await this.require_moderator(moderator_token, client_key);
		this.require_game();
		const person = this.sql.exec("SELECT id, name FROM participants WHERE id = ?", String(participant_id || "")).toArray()[0];
		if (!person) throw new GameError("이미 나간 참가자입니다.");
		return this.rename_person(person, name);
	}

	/* 경매할 품목 정하기: 게임 시작 전에만 바꿀 수 있고, 참가자의 입찰 계획표에 바로 반영됩니다. */
	async set_items(moderator_token, client_key, value_ids) {
		await this.require_moderator(moderator_token, client_key);
		if (this.require_game().status !== "lobby") throw new GameError("게임이 시작된 뒤에는 품목을 바꿀 수 없습니다.");
		this.sql.exec("UPDATE game SET value_ids = ? WHERE id = 1", JSON.stringify(read_value_ids(value_ids)));
		this.broadcast();
		return { ok: true };
	}

	/* 게임 시작 전(입장 받는 중)에만 스스로 나갈 수 있습니다. 시작 뒤에는 입찰 기록을 지키기 위해 나갈 수 없습니다. */
	async leave(token) {
		const person = await this.participant_from_token(token);
		if (!person) return { ok: true };
		const game = this.require_game();
		if (game.status !== "lobby") throw new GameError("게임이 이미 시작되어 나갈 수 없습니다.");
		this.sql.exec("DELETE FROM participants WHERE id = ?", person.id);
		this.sql.exec("DELETE FROM reentry_codes WHERE participant_id = ?", person.id);
		this.close_participant(person.id, "left", 4003);
		this.broadcast();
		await this.publish_summary();
		return { ok: true };
	}

	/* 입장 잠그기: 대기실과 게임 중 모두 새 참가자를 막습니다. 잠그면 전광판의 입장 안내도 내립니다. */
	async set_join_locked(moderator_token, client_key, locked) {
		await this.require_moderator(moderator_token, client_key);
		const game = this.require_game();
		if (game.status === "finished") throw new GameError("게임이 끝나서 바꿀 수 없습니다.");
		this.sql.exec("UPDATE game SET join_locked = ?, join_notice = CASE WHEN ? = 1 THEN 0 ELSE join_notice END WHERE id = 1", locked ? 1 : 0, locked ? 1 : 0);
		this.broadcast();
		return { ok: true };
	}

	/* 내보내기: 게임 시작 전 대기실에서만 됩니다. 시작 뒤에는 입찰 기록을 지키기 위해 내보낼 수 없습니다. */
	async kick_participant(moderator_token, client_key, participant_id) {
		await this.require_moderator(moderator_token, client_key);
		const game = this.require_game();
		if (game.status !== "lobby") throw new GameError("게임이 시작된 뒤에는 내보낼 수 없습니다.");
		const person = typeof participant_id === "string" ? this.sql.exec("SELECT id FROM participants WHERE id = ?", participant_id).toArray()[0] : null;
		if (!person) throw new GameError("이미 나간 참가자입니다.");
		this.sql.exec("DELETE FROM participants WHERE id = ?", person.id);
		this.sql.exec("DELETE FROM reentry_codes WHERE participant_id = ?", person.id);
		this.close_participant(person.id, "kicked", 4005);
		this.broadcast();
		await this.publish_summary();
		return { ok: true };
	}

	/* 게임 시작. 사회자가 시작 설정 창에서 고른 자동 낙찰 시간을 저장합니다. 입장 잠금은 대기실 상태를 그대로 이어 갑니다. */
	async start_game(moderator_token, client_key, settings) {
		await this.require_moderator(moderator_token, client_key);
		const game = this.require_game();
		if (game.status !== "lobby") throw new GameError("이미 시작한 게임입니다.");
		if (this.sql.exec("SELECT COUNT(*) AS total FROM participants").toArray()[0].total < 1) throw new GameError("참가자가 한 명 이상 입장해야 시작할 수 있습니다.");
		const options = read_settings(settings, { auto_close_s: game_rules.default_auto_close });
		this.selected_ids(game).forEach((id, index) => {
			this.sql.exec("INSERT INTO items (item_order, value_id, value_name) VALUES (?, ?, ?)", index + 1, id, value_names[id - 1]);
		});
		this.sql.exec("UPDATE game SET status = 'running', auto_close_s = ?, join_notice = 0 WHERE id = 1", options.auto_close_s);
		this.broadcast();
		await this.publish_summary();
		return { ok: true };
	}

	/* 게임 중 설정 바꾸기: 자동 낙찰 시간, 전광판 입장 안내 패널(입장이 열려 있을 때만) */
	async update_settings(moderator_token, client_key, settings) {
		await this.require_moderator(moderator_token, client_key);
		const game = this.require_game();
		if (game.status !== "running") throw new GameError("게임 중에만 진행 설정을 바꿀 수 있습니다.");
		const options = read_settings(settings, { auto_close_s: game.auto_close_s, join_notice: Boolean(game.join_notice) });
		const join_notice = !game.join_locked && options.join_notice;
		this.sql.exec("UPDATE game SET auto_close_s = ?, join_notice = ? WHERE id = 1", options.auto_close_s, join_notice ? 1 : 0);
		/* 자동 낙찰 시간을 바꾸면, 카운트다운이 아닌 대기 타이머는 지금부터 새 시간으로 다시 셉니다. */
		if (options.auto_close_s !== game.auto_close_s && game.active_order !== null && game.deadline_kind !== "countdown" && !game.paused) this.restart_idle_timer();
		await this.schedule_alarm();
		this.broadcast();
		return { ok: true };
	}

	/* 사회자가 고른 품목(value_id)을 엽니다. 고르지 않으면 남은 품목 중 번호가 가장 빠른 것을 엽니다. 이때부터 직전 낙찰은 취소할 수 없습니다. */
	async open_next(moderator_token, value_id, client_key) {
		await this.require_moderator(moderator_token, client_key);
		const game = this.require_game();
		if (game.status !== "running" || game.active_order !== null) throw new GameError("지금은 다음 품목을 열 수 없습니다.");
		const chosen = value_id === undefined || value_id === null ? null : Number(value_id);
		if (chosen !== null && !Number.isInteger(chosen)) throw new GameError("경매할 품목을 다시 골라 주세요.");
		const next = chosen === null
			? this.sql.exec("SELECT item_order FROM items WHERE completed = 0 ORDER BY item_order LIMIT 1").toArray()[0]
			: this.sql.exec("SELECT item_order FROM items WHERE completed = 0 AND value_id = ?", chosen).toArray()[0];
		if (!next) throw new GameError(chosen === null ? "남은 품목이 없습니다. 게임 종료를 눌러 주세요." : "이미 경매를 마친 품목이거나 없는 품목입니다. 다른 품목을 골라 주세요.");
		this.sql.exec(`UPDATE game SET active_order = ?, highest_bid = NULL, highest_bidder = NULL, deadline_at = NULL, deadline_kind = NULL,
			paused = 0, paused_left = NULL, last_closed_order = NULL, reopened = 0, look_notice = 0, sold_screen = 0 WHERE id = 1`, next.item_order);
		await this.schedule_alarm();
		this.broadcast();
		return { ok: true };
	}

	async place_bid(token, amount) {
		const person = await this.participant_from_token(token);
		if (!person) throw new GameError("참가자 인증을 확인할 수 없습니다. 방에 다시 입장해 주세요.", 403);
		this.limit("bid:" + person.id, 30, 60000);
		/* 아래부터는 기다림 없이 한 번에 실행되어, 같은 순간에 들어온 입찰도 차례대로 판정됩니다. */
		const game = this.require_game();
		const current = this.sql.exec("SELECT balance FROM participants WHERE id = ?", person.id).toArray()[0];
		const bid = Number(amount);
		const now = Date.now();
		if (game.status !== "running" || game.active_order === null) throw new GameError("현재 입찰 중인 품목이 없습니다.");
		if (game.paused) throw new GameError("사회자가 잠시 멈췄습니다. 다시 시작하면 입찰할 수 있어요.");
		if (game.deadline_at && now >= game.deadline_at) throw new GameError("시간이 끝나 마감되었습니다.");
		if (person.id === game.highest_bidder) throw new GameError("현재 최고 입찰자입니다. 다른 참가자의 입찰을 기다려 주세요.");
		const bid_step = this.budget(game).bid_step;
		if (!Number.isInteger(bid) || bid < bid_step || bid <= (game.highest_bid || 0) || bid % bid_step !== 0) throw new GameError("다음 입찰 금액을 확인해 주세요.");
		if (bid > current.balance) throw new GameError("보유 잔액보다 높은 금액은 입찰할 수 없습니다.");
		if (this.sql.exec("SELECT COUNT(*) AS total FROM bids").toArray()[0].total >= game_rules.max_bids) throw new GameError("이 방의 입찰 기록이 가득 찼습니다.");
		this.sql.exec("INSERT INTO bids (item_order, participant_id, amount, created_at) VALUES (?, ?, ?, ?)", game.active_order, person.id, bid, now);
		this.sql.exec("UPDATE game SET highest_bid = ?, highest_bidder = ? WHERE id = 1", bid, person.id);
		/* 자동 낙찰 시간은 새 입찰마다 처음부터 다시 셉니다. 사회자 카운트다운은 입찰이 들어와도 그대로 흐릅니다. */
		if (game.deadline_kind !== "countdown") this.restart_idle_timer();
		await this.schedule_alarm();
		this.broadcast();
		return { ok: true };
	}

	/* 마지막 입찰 뒤 자동 낙찰 타이머를 지금부터 다시 셉니다. 입찰이 없거나 자동 낙찰을 껐으면 타이머를 멈춥니다. */
	restart_idle_timer() {
		const game = this.game();
		const seconds = Number(game.auto_close_s) || 0;
		if (game.highest_bid && seconds > 0) this.sql.exec("UPDATE game SET deadline_at = ?, deadline_kind = 'idle' WHERE id = 1", Date.now() + seconds * 1000);
		else this.sql.exec("UPDATE game SET deadline_at = NULL, deadline_kind = NULL WHERE id = 1");
	}

	/* 방의 알람은 하나뿐이라, 마감 시각과 7일 보관 기한 중 빠른 쪽에 맞춥니다. */
	async schedule_alarm() {
		const game = this.game();
		if (!game) return;
		const deadline = game.deadline_at && !game.paused && game.active_order !== null ? game.deadline_at : Infinity;
		await this.ctx.storage.setAlarm(Math.min(deadline, game.expires_at));
	}

	/* 사회자 카운트다운(5초·10초). 그사이 들어온 입찰도 받고, 0이 되는 순간의 최고 입찰자에게 낙찰합니다. 입찰이 없으면 유찰됩니다. */
	async start_countdown(moderator_token, client_key, seconds) {
		await this.require_moderator(moderator_token, client_key);
		const game = this.require_game();
		const length = Number(seconds);
		if (game_rules.countdown_choices.indexOf(length) < 0) throw new GameError("카운트다운 시간을 다시 골라 주세요.");
		if (game.status !== "running" || game.active_order === null) throw new GameError("진행 중인 품목이 없습니다.");
		if (game.paused) throw new GameError("일시정지를 풀고 카운트다운을 시작해 주세요.");
		this.sql.exec("UPDATE game SET deadline_at = ?, deadline_kind = 'countdown' WHERE id = 1", Date.now() + length * 1000);
		await this.schedule_alarm();
		this.broadcast();
		return { ok: true };
	}

	/* 일시정지: 타이머와 입찰을 함께 멈춥니다. 다시 시작하면 멈췄을 때 남은 시간부터 이어서 셉니다. */
	/* 공통 화면 봐 주세요: 켜면 참가자 휴대폰에 '전광판을 봐 주세요' 안내가 뜹니다. 입장 중·게임 중에만 쓸 수 있습니다. */
	async set_look_notice(moderator_token, client_key, on) {
		await this.require_moderator(moderator_token, client_key);
		const game = this.require_game();
		if (game.status === "finished") throw new GameError("게임이 끝나서 안내를 띄울 수 없습니다.");
		this.sql.exec("UPDATE game SET look_notice = ? WHERE id = 1", on ? 1 : 0);
		this.broadcast();
		return { ok: true };
	}

	async set_paused(moderator_token, client_key, paused) {
		await this.require_moderator(moderator_token, client_key);
		const game = this.require_game();
		if (game.status !== "running" || game.active_order === null) throw new GameError("진행 중인 품목이 없습니다.");
		const now = Date.now();
		if (paused && !game.paused) {
			const left = game.deadline_at ? Math.max(game.deadline_at - now, 1000) : null;
			this.sql.exec("UPDATE game SET paused = 1, paused_left = ?, deadline_at = NULL WHERE id = 1", left);
		} else if (!paused && game.paused) {
			this.sql.exec("UPDATE game SET paused = 0, deadline_at = ?, paused_left = NULL WHERE id = 1", game.paused_left ? now + game.paused_left : null);
			if (!game.paused_left) this.sql.exec("UPDATE game SET deadline_kind = NULL WHERE id = 1");
		}
		await this.schedule_alarm();
		this.broadcast();
		return { ok: true };
	}

	/* 지금 품목을 낙찰(입찰이 없으면 유찰)로 마감합니다. 사회자 확정과 타이머 마감이 함께 씁니다. */
	settle_item() {
		const game = this.game();
		if (!game || game.active_order === null) return false;
		let winner_name = null;
		if (game.highest_bidder) {
			const winner = this.sql.exec("SELECT name FROM participants WHERE id = ?", game.highest_bidder).toArray()[0];
			winner_name = winner ? winner.name : null;
			this.sql.exec("UPDATE participants SET balance = balance - ? WHERE id = ?", game.highest_bid, game.highest_bidder);
		}
		this.sql.exec("UPDATE items SET completed = 1, winner_name = ?, amount = ?, closed_at = ? WHERE item_order = ?",
			winner_name, winner_name ? game.highest_bid : 0, Date.now(), game.active_order);
		this.sql.exec(`UPDATE game SET last_closed_order = active_order, active_order = NULL, highest_bid = NULL, highest_bidder = NULL,
			deadline_at = NULL, deadline_kind = NULL, paused = 0, paused_left = NULL, reopened = 0, sold_screen = 1 WHERE id = 1`);
		return true;
	}

	/* 전광판의 낙찰 화면을 닫고 경매판으로 돌아갑니다. 다음 품목을 열어도 저절로 닫힙니다. */
	async hide_sold_screen(moderator_token, client_key) {
		await this.require_moderator(moderator_token, client_key);
		this.require_game();
		this.sql.exec("UPDATE game SET sold_screen = 0 WHERE id = 1");
		this.broadcast();
		return { ok: true };
	}

	async close_item(moderator_token, client_key) {
		await this.require_moderator(moderator_token, client_key);
		const game = this.require_game();
		if (game.active_order === null) throw new GameError("마감할 품목이 없습니다.");
		this.settle_item();
		await this.schedule_alarm();
		this.broadcast();
		return { ok: true };
	}

	/* 낙찰 취소: 다음 품목을 열기 전까지 직전 낙찰을 되돌립니다. 낙찰 금액을 돌려주고 품목을 다시 엽니다.
	 * - keep: 입찰 기록을 살려 최고가와 최고 입찰자를 그대로 두고 그 위로 다시 받습니다.
	 * - reset: 그 품목의 입찰 기록을 지우고 처음부터 다시 받습니다. */
	async undo_close(moderator_token, client_key, mode) {
		await this.require_moderator(moderator_token, client_key);
		const game = this.require_game();
		if (mode !== "keep" && mode !== "reset") throw new GameError("다시 여는 방법을 골라 주세요.");
		if (game.status !== "running" || game.active_order !== null || game.last_closed_order === null) throw new GameError("취소할 수 있는 낙찰이 없습니다. 다음 품목을 열면 직전 낙찰은 취소할 수 없습니다.");
		const order = game.last_closed_order;
		const item = this.sql.exec("SELECT * FROM items WHERE item_order = ?", order).toArray()[0];
		const last_bid = this.sql.exec("SELECT participant_id, amount FROM bids WHERE item_order = ? ORDER BY id DESC LIMIT 1", order).toArray()[0];
		if (item.winner_name && last_bid) this.sql.exec("UPDATE participants SET balance = balance + ? WHERE id = ?", item.amount, last_bid.participant_id);
		this.sql.exec("UPDATE items SET completed = 0, winner_name = NULL, amount = 0, closed_at = NULL WHERE item_order = ?", order);
		if (mode === "reset") this.sql.exec("DELETE FROM bids WHERE item_order = ?", order);
		const keep = mode === "keep" && last_bid;
		this.sql.exec(`UPDATE game SET active_order = ?, highest_bid = ?, highest_bidder = ?, last_closed_order = NULL, reopened = 1, sold_screen = 0,
			deadline_at = NULL, deadline_kind = NULL, paused = 0, paused_left = NULL WHERE id = 1`, order, keep ? last_bid.amount : null, keep ? last_bid.participant_id : null);
		this.restart_idle_timer();
		await this.schedule_alarm();
		this.broadcast();
		return { ok: true };
	}

	async finish_game(moderator_token, client_key) {
		await this.require_moderator(moderator_token, client_key);
		const game = this.require_game();
		if (game.active_order !== null) throw new GameError("진행 중인 품목을 먼저 낙찰 확정해 주세요.");
		if (game.status !== "running") throw new GameError("진행 중인 게임이 아닙니다.");
		/* last_closed_order는 남겨 둡니다. 게임을 다시 이어 하면 마지막 낙찰도 취소할 수 있습니다. */
		this.sql.exec("UPDATE game SET status = 'finished', finished_at = ?, join_notice = 0, look_notice = 0, sold_screen = 0, finish_view = 'best' WHERE id = 1", Date.now());
		this.broadcast();
		await this.publish_summary();
		return { ok: true };
	}

	/* 실수로 끝낸 게임을 10분 안에 되돌립니다. 이미 낸 단어는 지우지 않고, 다시 끝낼 때까지 보이지 않게 둡니다. */
	async resume_game(moderator_token, client_key) {
		await this.require_moderator(moderator_token, client_key);
		const game = this.require_game();
		if (game.status !== "finished") throw new GameError("끝난 게임이 아닙니다.");
		if (!game.finished_at || Date.now() >= game.finished_at + game_rules.resume_window_ms) throw new GameError("종료한 뒤 10분이 지나 다시 이어 할 수 없습니다.");
		this.sql.exec("UPDATE game SET status = 'running', finished_at = NULL, share_open = 0 WHERE id = 1");
		this.broadcast();
		await this.publish_summary();
		return { ok: true };
	}

	/* 게임이 끝난 뒤 전광판에 보여 줄 화면을 고릅니다. */
	async set_finish_view(moderator_token, client_key, view) {
		await this.require_moderator(moderator_token, client_key);
		const game = this.require_game();
		if (game.status !== "finished") throw new GameError("게임이 끝난 뒤에 고를 수 있습니다.");
		if (game_rules.finish_views.indexOf(view) < 0) throw new GameError("전광판 화면을 다시 골라 주세요.");
		this.sql.exec("UPDATE game SET finish_view = ? WHERE id = 1", view);
		this.broadcast();
		return { ok: true };
	}

	/* 한 단어 나눔 열기·닫기. 열면 전광판을 단어 구름 화면으로 바꿉니다. 질문은 사회자가 고칠 수 있습니다. */
	async set_share(moderator_token, client_key, open, question, review) {
		await this.require_moderator(moderator_token, client_key);
		const game = this.require_game();
		if (game.status !== "finished") throw new GameError("게임이 끝난 뒤에 한 단어 나눔을 열 수 있습니다.");
		const text = typeof question === "string" ? clean_name(question.replace(/\s+/g, " ")).slice(0, 60) : "";
		this.sql.exec("UPDATE game SET share_open = ?, share_question = ?, share_review = COALESCE(?, share_review), finish_view = CASE WHEN ? = 1 THEN 'words' ELSE finish_view END WHERE id = 1",
			open ? 1 : 0, text || game.share_question || game_rules.share_question, typeof review === "boolean" ? Number(review) : null, open ? 1 : 0);
		this.broadcast();
		return { ok: true };
	}

	/* 참가자가 한 단어를 냅니다. 다시 내면 앞의 단어를 바꿉니다. 빈 칸으로 내면 지웁니다. */
	async submit_word(token, word) {
		const person = await this.participant_from_token(token);
		if (!person) throw new GameError("참가자 인증을 확인할 수 없습니다.", 403);
		this.limit("word:" + person.id, 20, 60000);
		const game = this.require_game();
		if (game.status !== "finished" || !game.share_open) throw new GameError("지금은 한 단어 나눔을 받지 않습니다.");
		const text = typeof word === "string" ? clean_name(word.replace(/\s+/g, " ")) : "";
		if (Array.from(text).length > game_rules.max_word_length) throw new GameError("한 단어는 " + game_rules.max_word_length + "자 이내로 적어 주세요.");
		if (!text) this.sql.exec("DELETE FROM share_words WHERE participant_id = ?", person.id);
		else this.sql.exec("INSERT INTO share_words (participant_id, word, created_at, approved) VALUES (?, ?, ?, ?) ON CONFLICT(participant_id) DO UPDATE SET word = excluded.word, created_at = excluded.created_at, approved = excluded.approved",
			person.id, text, Date.now(), game.share_review ? 0 : 1);
		this.broadcast();
		return { ok: true };
	}

	/* 사회자 확인을 켰을 때, 확인한 단어를 전광판에 띄웁니다. */
	async approve_word(moderator_token, client_key, word_id) {
		await this.require_moderator(moderator_token, client_key);
		this.require_game();
		this.sql.exec("UPDATE share_words SET approved = 1 WHERE id = ?", Number(word_id) || 0);
		this.broadcast();
		return { ok: true };
	}

	/* 사회자가 알맞지 않은 단어를 지웁니다. */
	async delete_word(moderator_token, client_key, word_id) {
		await this.require_moderator(moderator_token, client_key);
		this.require_game();
		this.sql.exec("DELETE FROM share_words WHERE id = ?", Number(word_id) || 0);
		this.broadcast();
		return { ok: true };
	}

	/* 결과 인쇄와 CSV 내려받기에 쓰는 전체 기록. 사회자만 받을 수 있습니다. */
	async export_results(moderator_token, client_key) {
		await this.require_moderator(moderator_token, client_key);
		const game = this.require_game();
		const iso = function (time) { return time ? new Date(time).toISOString() : null; };
		return {
			title: game.title,
			host_name: game.host_name,
			starting_balance: this.budget(game).starting_balance,
			items: this.sql.exec("SELECT value_id, value_name, completed, winner_name, amount, closed_at FROM items ORDER BY item_order").toArray().map(function (item) {
				return { id: item.value_id, name: item.value_name, completed: Boolean(item.completed), winner: item.winner_name, amount: item.amount, closed_at: iso(item.closed_at) };
			}),
			participants: this.sql.exec("SELECT name, balance FROM participants ORDER BY joined_at").toArray(),
			bids: this.sql.exec(`SELECT bids.created_at, participants.name, items.value_name, bids.amount FROM bids
				LEFT JOIN participants ON participants.id = bids.participant_id LEFT JOIN items ON items.item_order = bids.item_order ORDER BY bids.id`).toArray().map(function (bid) {
				return { created_at: iso(bid.created_at), name: bid.name, item: bid.value_name, amount: bid.amount };
			})
		};
	}

	/* 방 내용은 참가자, 사회자, 열쇠가 있는 전광판에만 보냅니다. */
	async state(token, moderator_token, display_key) {
		if (token) {
			const person = await this.participant_from_token(token);
			if (!person) throw new GameError("참가자 인증을 확인할 수 없습니다. 입장 화면에서 다시 참가해 주세요.", 403);
			return this.build_state(person.id);
		}
		if (moderator_token) {
			if (!await this.is_moderator(moderator_token)) throw new GameError("사회자 인증이 만료되었습니다. 방 이름과 사회자 비밀번호로 다시 들어와 주세요.", 403);
			return this.build_state(null, true);
		}
		if (!this.is_display(display_key)) throw new GameError(display_link_message, 403);
		return this.build_state(null);
	}

	/* 방 내용을 한 번에 읽습니다. 모두에게 보낼 때 사람마다 다시 읽으면 무료 한도(하루 500만 행)를 금방 넘기므로, 한 번 읽어 함께 씁니다. */
	read_room() {
		const game = this.require_game();
		const people = this.sql.exec("SELECT id, name, balance FROM participants ORDER BY joined_at").toArray();
		return {
			game: game,
			people: people,
			names: new Map(people.map(function (person) { return [person.id, person.name]; })),
			items: this.sql.exec("SELECT * FROM items ORDER BY item_order").toArray(),
			words: this.sql.exec("SELECT id, participant_id, word, approved FROM share_words ORDER BY id").toArray(),
			recent_bids: this.sql.exec("SELECT participant_id, amount, created_at FROM bids ORDER BY id DESC LIMIT 20").toArray(),
			bid_count: this.sql.exec("SELECT COUNT(*) AS total FROM bids").toArray()[0].total
		};
	}

	/* 화면에 보낼 상태. 공개 입찰이라 최고 입찰자 이름과 금액은 모두에게 보내고, 잔액은 본인에게만 보냅니다. */
	build_state(participant_id, is_moderator, shared_room) {
		const display_key = is_moderator ? this.display_key() : null;
		const room = shared_room || this.read_room();
		const game = room.game;
		const finished = game.status === "finished";
		const words = room.words;
		const my_word = words.find(function (entry) { return entry.participant_id === participant_id; });
		const list_words = function (approved) {
			return words.filter(function (entry) { return finished && Boolean(entry.approved) === approved; }).map(function (entry) { return { id: entry.id, word: entry.word }; });
		};
		const items = room.items;
		const names = room.names;
		const active = items.find(function (item) { return item.item_order === game.active_order; });
		const me = participant_id ? room.people.find(function (person) { return person.id === participant_id; }) : null;
		const iso = function (time) { return time ? new Date(time).toISOString() : null; };
		const last_closed = game.last_closed_order !== null && game.active_order === null && game.status === "running"
			? items.find(function (item) { return item.item_order === game.last_closed_order; }) : null;
		return {
			/* 기기마다 시계가 조금씩 달라서, 남은 시간은 서버 시각(server_time)을 기준으로 계산합니다. */
			server_time: Date.now(),
			settings: { join_locked: Boolean(game.join_locked), auto_close_s: Number(game.auto_close_s) || 0, join_notice: Boolean(game.join_notice) },
			look_notice: Boolean(game.look_notice),
			sold_screen: Boolean(game.sold_screen) && game.status === "running" && game.active_order === null,
			finish_view: game.finish_view || "best",
			/* 한 단어 나눔: 단어는 이름 없이 보냅니다. my_word는 본인에게만 보냅니다. */
			share: {
				open: Boolean(game.share_open),
				question: game.share_question || game_rules.share_question,
				review: Boolean(game.share_review),
				count: finished ? words.length : 0,
				words: list_words(true),
				/* 확인을 기다리는 단어는 사회자에게만 보냅니다. */
				pending: is_moderator ? list_words(false) : undefined
			},
			my_word: participant_id ? (finished && my_word ? my_word.word : "") : null,
			my_word_pending: Boolean(finished && my_word && !my_word.approved),
			display_key: display_key || undefined,
			value_ids: this.selected_ids(game),
			resume_until: finished && game.finished_at ? game.finished_at + game_rules.resume_window_ms : null,
			timer: active ? {
				kind: game.deadline_kind || null,
				ends_at: game.paused ? null : game.deadline_at || null,
				paused: Boolean(game.paused),
				paused_left: game.paused ? game.paused_left || null : null
			} : null,
			last_closed: last_closed ? { name: last_closed.value_name, winner: last_closed.winner_name, amount: last_closed.amount } : null,
			reopened: Boolean(active && game.reopened),
			room_code: game.room_code,
			title: game.title,
			host_name: game.host_name,
			status: game.status,
			starting_balance: this.budget(game).starting_balance,
			bid_step: this.budget(game).bid_step,
			active_item: active ? {
				id: active.item_order, value_id: active.value_id, name: active.value_name, highest_bid: game.highest_bid,
				highest_bidder_name: game.highest_bidder ? names.get(game.highest_bidder) || null : null,
				next_bid: game.highest_bid === null ? this.budget(game).bid_step : game.highest_bid + this.budget(game).bid_step
			} : null,
			my_balance: me ? me.balance : null,
			is_highest_bidder: me ? participant_id === game.highest_bidder : null,
			participants: room.people.map(function (person) { return { id: person.id, name: person.name }; }),
			bid_count: room.bid_count,
			items: items.map(function (item) {
				return { id: item.value_id, name: item.value_name, completed: Boolean(item.completed), active: item.item_order === game.active_order, winner: item.winner_name, amount: item.amount };
			}),
			recent_bids: room.recent_bids.map(function (bid) { return { name: names.get(bid.participant_id) || null, amount: bid.amount, created_at: iso(bid.created_at) }; }),
			sales: items.filter(function (item) { return item.completed; }).sort(function (a, b) { return b.closed_at - a.closed_at; }).map(function (item) {
				return { name: item.value_name, winner: item.winner_name, amount: item.amount, closed_at: iso(item.closed_at) };
			}),
			expires_at: iso(game.expires_at)
		};
	}

	/* ---------- 실시간 연결 ---------- */
	async fetch(request) {
		if (request.headers.get("Upgrade") !== "websocket") return new Response("WebSocket이 필요합니다.", { status: 426 });
		if (!this.game()) return new Response("게임 방을 찾을 수 없습니다.", { status: 404 });
		/* 인증하지 않고 자리만 차지하는 연결은 끊습니다. */
		const now = Date.now();
		this.ctx.getWebSockets().forEach(function (socket) {
			const attachment = socket.deserializeAttachment() || {};
			if (!attachment.role && now - (attachment.connected_at || 0) > game_rules.auth_wait_ms) { try { socket.close(4003, "unauthorized"); } catch (error) { /* 이미 닫힘 */ } }
		});
		if (this.ctx.getWebSockets().length >= game_rules.max_sockets) return new Response("연결이 너무 많습니다.", { status: 429 });
		const pair = new WebSocketPair();
		this.ctx.acceptWebSocket(pair[1]);
		pair[1].serializeAttachment({ id: random_hex(8), role: null, participant_id: null, connected_at: now });
		return new Response(null, { status: 101, webSocket: pair[0] });
	}

	async webSocketMessage(socket, message) {
		if (typeof message !== "string" || message.length > 1024) { socket.close(1009, "message too large"); return; }
		const attachment = socket.deserializeAttachment() || {};
		if (!this.limits.allow("socket:" + attachment.id, 30, 60000)) { socket.close(1008, "too many messages"); return; }
		let data;
		try { data = JSON.parse(message); } catch (error) { data = null; }
		if (!data || typeof data !== "object") { socket.close(1003, "bad message"); return; }
		try {
			if (data.type === "auth") {
				if (data.role === "participant") {
					const person = await this.participant_from_token(data.token);
					if (!person) throw new GameError("참가자 인증을 확인할 수 없습니다.", 403);
					attachment.role = "participant"; attachment.participant_id = person.id;
				} else if (data.role === "moderator") {
					if (!await this.is_moderator(data.token)) throw new GameError("사회자 인증이 만료되었습니다.", 403);
					attachment.role = "moderator";
				} else {
					if (!this.is_display(data.key)) throw new GameError(display_link_message, 403);
					attachment.role = "display";
				}
				socket.serializeAttachment(attachment);
				socket.send(JSON.stringify({ type: "state", state: this.build_state(attachment.participant_id, attachment.role === "moderator") }));
			} else if (data.type === "refresh" && attachment.role) {
				socket.send(JSON.stringify({ type: "state", state: this.build_state(attachment.participant_id, attachment.role === "moderator") }));
			}
		} catch (error) {
			socket.send(JSON.stringify({ type: "error", error: error instanceof GameError ? error.message : "요청을 처리하지 못했습니다." }));
			if (error instanceof GameError && (error.status === 403 || error.status === 404)) socket.close(4003, "unauthorized");
		}
	}

	async webSocketClose(socket, code) {
		try { socket.close(code === 1005 ? 1000 : code, "closed"); } catch (error) { /* 이미 닫힌 연결 */ }
	}

	broadcast() {
		const game = this.game();
		if (!game) return;
		const sockets = this.ctx.getWebSockets();
		if (!sockets.length) return;
		const room = this.read_room();
		let shared = null;
		sockets.forEach((socket) => {
			const attachment = socket.deserializeAttachment() || {};
			if (!attachment.role) return;
			try {
				if (attachment.role === "participant") socket.send(JSON.stringify({ type: "state", state: this.build_state(attachment.participant_id, false, room) }));
				else if (attachment.role === "moderator") socket.send(JSON.stringify({ type: "state", state: this.build_state(null, true, room) }));
				else {
					if (!shared) shared = JSON.stringify({ type: "state", state: this.build_state(null, false, room) });
					socket.send(shared);
				}
			} catch (error) { /* 끊긴 연결은 다음 접속 때 다시 맞춰집니다. */ }
		});
	}

	/* ---------- 마감 타이머와 7일 후 자동 삭제 ----------
	 * 알람은 방마다 하나라, 마감 시각이 되면 품목을 마감하고 다음 알람(다음 마감 또는 보관 기한)을 다시 맞춥니다. */
	async alarm() {
		const game = this.game();
		if (game && Date.now() < game.expires_at) {
			if (game.status === "running" && game.active_order !== null && !game.paused && game.deadline_at && Date.now() >= game.deadline_at - 50) {
				this.settle_item();
				this.broadcast();
			}
			await this.schedule_alarm();
			return;
		}
		this.ctx.getWebSockets().forEach(function (socket) { try { socket.close(4004, "expired"); } catch (error) { /* 무시 */ } });
		if (game) { try { await this.env.GAME_LOBBY.get(this.env.GAME_LOBBY.idFromName("lobby")).remove(game.room_code); } catch (error) { console.error("lobby remove failed", error); } }
		await this.ctx.storage.deleteAll();
		this.tables_ready = false;
	}
}

/* 방 목록(로비). 공개로 만든 방 중 최근 12시간 안에 움직임이 있는 방만 보여 줍니다.
 * 비공개 방도 여기에 기록해, 방 이름으로 방을 찾을 수 있게 합니다. 진행 중인 방끼리는 이름이 겹치지 않습니다. */
export class GameLobby extends DurableObject {
	constructor(ctx, env) {
		super(ctx, env);
		this.sql = ctx.storage.sql;
		this.sql.exec(`CREATE TABLE IF NOT EXISTS rooms (
			room_code TEXT PRIMARY KEY, title TEXT NOT NULL, host_name TEXT NOT NULL, status TEXT NOT NULL,
			participant_count INTEGER NOT NULL, listed INTEGER NOT NULL, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL, expires_at INTEGER NOT NULL
		)`);
		const columns = this.sql.exec("PRAGMA table_info(rooms)").toArray().map(function (column) { return column.name; });
		if (columns.indexOf("name_key") < 0) this.sql.exec("ALTER TABLE rooms ADD COLUMN name_key TEXT");
	}
	/* 아직 진행 중(입장 받는 중·경매 중)이고 최근 12시간 안에 움직인 방만 이름을 차지합니다. */
	active_room(name_key) {
		const now = Date.now();
		return this.sql.exec(`SELECT room_code FROM rooms WHERE name_key = ? AND status IN ('lobby', 'running') AND expires_at > ? AND updated_at > ?
			ORDER BY created_at DESC LIMIT 1`, name_key, now, now - game_rules.lobby_visible_ms).toArray()[0] || null;
	}
	/* 방을 만들기 전에 이름을 먼저 차지합니다. 같은 이름의 방이 진행 중이면 false. */
	async claim(room) {
		const name_key = room_name_key(room.title);
		if (!name_key) return false;
		const taken = this.active_room(name_key);
		if (taken && taken.room_code !== room.room_code) return false;
		const now = Date.now();
		this.sql.exec(`INSERT OR REPLACE INTO rooms (room_code, title, host_name, status, participant_count, listed, created_at, updated_at, expires_at, name_key)
			VALUES (?, ?, ?, 'lobby', 0, ?, ?, ?, ?, ?)`, room.room_code, clean_name(room.title), clean_name(room.host_name), room.listed ? 1 : 0, now, now, now + game_rules.record_lifetime_ms, name_key);
		return true;
	}
	async find(room_name) {
		const name_key = room_name_key(room_name);
		const room = name_key ? this.active_room(name_key) : null;
		return room ? room.room_code : null;
	}
	async upsert(room) {
		this.sql.exec(`INSERT INTO rooms (room_code, title, host_name, status, participant_count, listed, created_at, updated_at, expires_at, name_key)
			VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
			ON CONFLICT(room_code) DO UPDATE SET title = excluded.title, host_name = excluded.host_name, status = excluded.status,
			participant_count = excluded.participant_count, listed = excluded.listed, updated_at = excluded.updated_at, expires_at = excluded.expires_at, name_key = excluded.name_key`,
			room.room_code, room.title, room.host_name, room.status, room.participant_count, room.listed ? 1 : 0, room.created_at, Date.now(), room.expires_at, room_name_key(room.title));
	}
	async remove(room_code) {
		this.sql.exec("DELETE FROM rooms WHERE room_code = ?", room_code);
	}
	/* 방 번호는 이미 그 방에 들어가 본 기기(known)에만 돌려줍니다. */
	async list(known) {
		const now = Date.now();
		const codes = Array.isArray(known) ? known.slice(0, 50) : [];
		this.sql.exec("DELETE FROM rooms WHERE expires_at <= ? OR updated_at <= ?", now, now - game_rules.record_lifetime_ms);
		return this.sql.exec(`SELECT room_code, title, host_name, status, participant_count FROM rooms
			WHERE listed = 1 AND status IN ('lobby', 'running') AND updated_at > ?
			ORDER BY CASE status WHEN 'lobby' THEN 0 ELSE 1 END, created_at DESC LIMIT 50`, now - game_rules.lobby_visible_ms).toArray().map(function (room) {
				return { room_code: codes.indexOf(room.room_code) >= 0 ? room.room_code : null, title: room.title, host_name: room.host_name, status: room.status, participant_count: room.participant_count };
			});
	}
}

/* 방 만들기 요청을 접속 위치(IP)별로 제한합니다. */
export class RateLimiter extends DurableObject {
	constructor(ctx, env) {
		super(ctx, env);
		this.limits = new request_window();
	}
	async hit(key, max_requests, window_ms) {
		return this.limits.allow(key, max_requests, window_ms);
	}
}

/* ---------- 입구(Worker): 출처 확인 후 해당 방으로 전달 ---------- */
function allowed_origins(env) {
	return String(env.ALLOWED_ORIGINS || "").split(",").map(function (origin) { return origin.trim(); }).filter(Boolean);
}
/* 로컬 테스트(npm run local)에서만 ALLOW_LOCAL_ORIGINS가 "true"입니다. 이때는 내 컴퓨터·같은 와이파이 주소에서 연 화면도 받습니다.
   실제 배포 서버에는 이 값이 없으므로 grape4842.github.io만 허용됩니다. */
const local_origin_pattern = /^http:\/\/(localhost|127\.\d+\.\d+\.\d+|\[::1\]|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+)(:\d+)?$/;
function origin_allowed(env, origin) {
	if (allowed_origins(env).includes(origin)) return true;
	return env.ALLOW_LOCAL_ORIGINS === "true" && local_origin_pattern.test(origin);
}
function cors_headers(origin) {
	return {
		"Access-Control-Allow-Origin": origin,
		"Access-Control-Allow-Methods": "POST, OPTIONS",
		"Access-Control-Allow-Headers": "Content-Type",
		"Access-Control-Max-Age": "86400",
		"Vary": "Origin"
	};
}
function json_response(body, status, origin) {
	return new Response(JSON.stringify(body), {
		status: status || 200,
		headers: Object.assign({ "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" }, origin ? cors_headers(origin) : {})
	});
}
function room_stub(env, room_code) {
	return env.AUCTION_ROOM.get(env.AUCTION_ROOM.idFromName(room_code));
}
function lobby_stub(env) {
	return env.GAME_LOBBY.get(env.GAME_LOBBY.idFromName("lobby"));
}
/* 참가자·사회자는 방 이름으로 들어옵니다. 없는 이름과 틀린 비밀번호는 같은 문구로 답해, 비공개 방 이름을 알아낼 수 없게 합니다. */
async function room_code_by_name(env, room_name, client_key, wrong_message) {
	const limiter = env.RATE_LIMITER.get(env.RATE_LIMITER.idFromName("global"));
	if (!await limiter.hit("find:" + client_key, 200, 60000)) throw new GameError("요청이 너무 많습니다. 잠시 후 다시 시도해 주세요.", 429);
	if (!room_name_key(room_name)) throw new GameError("방 이름을 입력해 주세요.");
	const room_code = await lobby_stub(env).find(String(room_name).slice(0, 60));
	if (!room_code) throw new GameError(wrong_message, 403);
	return room_code;
}

export default {
	async fetch(request, env) {
		const url = new URL(request.url);
		const origin = request.headers.get("Origin") || "";
		const origin_ok = origin_allowed(env, origin);
		if (url.pathname === "/" || url.pathname === "/health") return json_response({ ok: true, service: "value-auction-game" }, 200, origin_ok ? origin : null);
		if (!origin_ok) return json_response({ error: "허용되지 않은 사이트에서 온 요청입니다." }, 403, null);
		if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors_headers(origin) });

		if (url.pathname === "/api/live") {
			const room_code = String(url.searchParams.get("room_code") || "").toUpperCase();
			if (!room_code_pattern.test(room_code) || request.headers.get("Upgrade") !== "websocket") return json_response({ error: "연결 정보가 올바르지 않습니다." }, 400, origin);
			return room_stub(env, room_code).fetch(request);
		}

		const action = url.pathname.startsWith("/api/") ? url.pathname.slice(5) : "";
		if (request.method !== "POST") return json_response({ error: "허용되지 않은 요청입니다." }, 405, origin);
		const body_text = await request.text();
		if (body_text.length > 4096) return json_response({ error: "요청이 너무 큽니다." }, 413, origin);
		let body;
		try { body = JSON.parse(body_text || "{}"); } catch (error) { return json_response({ error: "요청 형식이 올바르지 않습니다." }, 400, origin); }
		if (!body || typeof body !== "object") return json_response({ error: "요청 형식이 올바르지 않습니다." }, 400, origin);
		const client_key = await sha256_hex("client:" + (request.headers.get("CF-Connecting-IP") || "unknown"));

		try {
			if (action === "create_game") {
				const limiter = env.RATE_LIMITER.get(env.RATE_LIMITER.idFromName("global"));
				if (!await limiter.hit("create:" + client_key, 5, 3600000)) throw new GameError("게임 생성 요청이 많습니다. 잠시 후 다시 시도해 주세요.", 429);
				if (typeof body.title !== "string" || clean_name(body.title).length < 1 || clean_name(body.title).length > 30) throw new GameError("방 이름은 1~30자로 입력해 주세요.");
				for (let attempt = 0; attempt < 3; attempt += 1) {
					const room_code = random_hex(6).toUpperCase();
					if (!await lobby_stub(env).claim({ room_code: room_code, title: body.title, host_name: body.host_name, listed: body.listed !== false })) {
						throw new GameError("같은 이름의 방이 이미 진행 중입니다. 다른 방 이름을 정해 주세요.", 409);
					}
					try { return json_response(await room_stub(env, room_code).create(room_code, { title: body.title, host_name: body.host_name, password: body.password, entry_password: body.entry_password, listed: body.listed !== false, starting_balance: body.starting_balance }), 200, origin); }
					catch (error) {
						await lobby_stub(env).remove(room_code);
						if (!(error && error.message && error.message.indexOf("방 코드가 겹쳤습니다") >= 0)) throw error;
					}
				}
				throw new GameError("방을 만들지 못했습니다. 다시 시도해 주세요.", 500);
			}
			if (action === "list_rooms") {
				return json_response({ rooms: await lobby_stub(env).list(body.known) }, 200, origin);
			}
			if (action === "join_by_name") {
				const code = await room_code_by_name(env, body.room_name, client_key, "방 이름 또는 입장 비밀번호가 맞지 않습니다.");
				return json_response(await room_stub(env, code).join(body.name, body.password, client_key), 200, origin);
			}
			if (action === "moderator_login_by_name") {
				const code = await room_code_by_name(env, body.room_name, client_key, "방 이름 또는 사회자 비밀번호가 맞지 않습니다.");
				return json_response(await room_stub(env, code).moderator_login(body.password, client_key), 200, origin);
			}
			if (action === "reenter_by_name") {
				const code = await room_code_by_name(env, body.room_name, client_key, "방 이름 또는 재입장 번호가 맞지 않습니다.");
				return json_response(await room_stub(env, code).reenter(body.code, client_key), 200, origin);
			}
			const room_code = String(body.room_code || "").trim().toUpperCase();
			if (!room_code_pattern.test(room_code)) throw new GameError("방 정보가 올바르지 않습니다. 홈에서 방 이름으로 다시 들어와 주세요.");
			const room = room_stub(env, room_code);
			let result;
			if (action === "state") result = await room.state(body.token || null, body.moderator_token || null, body.display_key);
			else if (action === "room_info") result = await room.room_info();
			else if (action === "reenter") result = await room.reenter(body.code, client_key);
			else if (action === "issue_reentry") result = await room.issue_reentry(body.moderator_token, client_key, body.participant_id);
			else if (action === "rename_self") result = await room.rename_self(body.token, body.name);
			else if (action === "rename_participant") result = await room.rename_participant(body.moderator_token, client_key, body.participant_id, body.name);
			else if (action === "set_items") result = await room.set_items(body.moderator_token, client_key, body.value_ids);
			else if (action === "resume_game") result = await room.resume_game(body.moderator_token, client_key);
			else if (action === "approve_word") result = await room.approve_word(body.moderator_token, client_key, body.word_id);
			else if (action === "join") result = await room.join(body.name, body.password, client_key);
			else if (action === "leave") result = await room.leave(body.token);
			else if (action === "moderator_login") result = await room.moderator_login(body.password, client_key);
			else if (action === "start_game") result = await room.start_game(body.moderator_token, client_key, body.settings);
			else if (action === "update_settings") result = await room.update_settings(body.moderator_token, client_key, body.settings);
			else if (action === "start_countdown") result = await room.start_countdown(body.moderator_token, client_key, body.seconds);
			else if (action === "set_look_notice") result = await room.set_look_notice(body.moderator_token, client_key, body.on === true);
			else if (action === "set_paused") result = await room.set_paused(body.moderator_token, client_key, body.paused === true);
			else if (action === "undo_close") result = await room.undo_close(body.moderator_token, client_key, body.mode);
			else if (action === "export_results") result = await room.export_results(body.moderator_token, client_key);
			else if (action === "open_next") result = await room.open_next(body.moderator_token, body.value_id, client_key);
			else if (action === "close_item") result = await room.close_item(body.moderator_token, client_key);
			else if (action === "finish_game") result = await room.finish_game(body.moderator_token, client_key);
			else if (action === "place_bid") result = await room.place_bid(body.token, body.amount);
			else if (action === "set_join_locked") result = await room.set_join_locked(body.moderator_token, client_key, body.locked === true);
			else if (action === "kick_participant") result = await room.kick_participant(body.moderator_token, client_key, body.participant_id);
			else if (action === "hide_sold_screen") result = await room.hide_sold_screen(body.moderator_token, client_key);
			else if (action === "set_finish_view") result = await room.set_finish_view(body.moderator_token, client_key, body.view);
			else if (action === "set_share") result = await room.set_share(body.moderator_token, client_key, body.open === true, body.question, body.review);
			else if (action === "submit_word") result = await room.submit_word(body.token, body.word);
			else if (action === "delete_word") result = await room.delete_word(body.moderator_token, client_key, body.word_id);
			else throw new GameError("지원하지 않는 요청입니다.", 404);
			return json_response(result, 200, origin);
		} catch (error) {
			/* Durable Object에서 던진 오류는 메시지만 전달됩니다. 내부 오류 내용은 화면에 보내지 않습니다. */
			const known = error && typeof error.message === "string" && /[가-힣]/.test(error.message);
			const status = error && error.status ? error.status : (known ? 400 : 500);
			if (!known) console.error(error);
			return json_response({ error: known ? error.message : "서버에서 요청을 처리하지 못했습니다. 잠시 후 다시 시도해 주세요." }, status, origin);
		}
	}
};
