// 공통 데이터 저장소: 데모 모드(localStorage)와 서버 모드(API)를 같은 함수로 쓴다.
// 화면 코드는 이 파일의 함수만 호출하고, 저장 방식은 여기서만 결정한다.

const today = new Date();
const iso_date = (date) => date.toISOString().slice(0, 10);

function seed_state() {
	const visitors = [
		["김민준", "1988-03-14", "010-1234-1001", "approved"],
		["이서연", "1992-07-02", "010-1234-1002", "approved"],
		["박지호", "1975-11-20", "010-1234-1003", "approved"],
		["최하은", "2016-05-09", "010-1234-1004", "approved"],
		["정우성", "1969-01-30", "010-1234-1005", "approved"],
		["한지민", "2001-09-17", "010-1234-1006", "pending"],
		["오태양", "1958-12-01", "010-1234-1007", "approved"],
		["윤아름", "1997-04-25", "010-1234-1008", "approved"],
	].map(([name, birth_date, phone, approval_status], index) => ({
		id: `visitor_${index + 1}`,
		name,
		birth_date,
		phone,
		approval_status,
		qr_token: `demo-token-${String(index + 1).padStart(4, "0")}`,
		attendance_count: [12, 9, 21, 4, 17, 0, 26, 7][index],
		deleted_at: null,
	}));
	return {
		version: 2,
		organization: {
			name: app_config.organization_name,
				duplicate_scan_minutes: app_config.duplicate_scan_minutes,
		},
		visitors,
		events: [
			// 천원궁 천승대교회에서 쓰는 이름(주일 오전 3·4층 대성전 '대예배', 천심원 특별철야정성(월~금 밤 10시~새벽 1시), 효정 청년모임).
			// 출처는 docs/decisions_ios_demo.md '예배 명칭'을 보세요.
			{ id: "event_1", name: "대예배", date: iso_date(today) },
			{ id: "event_2", name: "천심원 특별철야정성", date: iso_date(today) },
			{ id: "event_3", name: "효정 청년모임", date: iso_date(today) },
		],
		logs: [],
		audit_logs: [],
	};
}

let state = load_state();

/* 관리자가 실제 계정으로 로그인한 관리자 화면인지: 이때만 서버 명단을 씁니다.
   식구 화면(내 QR 등)은 언제나 시연 데이터를 씁니다. */
function uses_server_data() {
	return typeof admin_session_is_server === "function" && admin_session_is_server()
		&& typeof admin_page_rule === "function" && Boolean(admin_page_rule());
}

/* 서버 전화번호(E.164, +8210...)를 화면 형식(010-...)으로 바꿉니다. */
function phone_from_e164(phone) {
	if (!phone) return "";
	const digits = String(phone).replace(/\D/g, "");
	if (digits.indexOf("82") === 0) {
		const local = "0" + digits.slice(2);
		if (local.length === 11) return `${local.slice(0, 3)}-${local.slice(3, 7)}-${local.slice(7)}`;
		return local;
	}
	return String(phone);
}

/* 서버 시각(UTC)을 한국 시간 글자로: "2027-01-03T14:00…" */
function kst_text(iso) { return new Date(new Date(iso).getTime() + 9 * 3600000).toISOString(); }

/* 서버 bootstrap 응답을 화면이 쓰는 모양으로 바꿉니다. */
function state_from_server(data) {
	const organization = data.organization || {};
	return {
		version: 2,
		source: "server",
		organization: {
			name: organization.name || app_config.organization_name,
			duplicate_scan_minutes: organization.duplicate_scan_minutes ?? app_config.duplicate_scan_minutes,
			phone_masking: organization.phone_masking || "partial",
		},
		visitors: (data.visitors || []).map((visitor) => ({
			id: visitor.id,
			created_at: visitor.created_at,
			is_admin: (data.admin_visitor_ids || []).includes(visitor.id),
			name: (visitor.profile_data && visitor.profile_data.f_name) || "(이름 없음)",
			birth_date: visitor.birth_date || "",
			phone: phone_from_e164(visitor.contact_phone),
			contact_phone_alt: phone_from_e164(visitor.contact_phone_alt),
			contact_note: visitor.contact_note || "",
			approval_status: visitor.approval_status,
			qr_token: visitor.qr_token,
			attendance_count: visitor.attendance_count || 0,
			last_checked_in_at: visitor.last_checked_in_at || "",
			deleted_at: visitor.deleted_at,
			profile_data: visitor.profile_data || {},
			family_id: visitor.family_id || "",
			care_stage: visitor.care_stage || "",
			avatar_icon: visitor.avatar_icon || "",
			avatar_color: visitor.avatar_color || "",
			avatar_icon_color: visitor.avatar_icon_color || "",
			avatar_image: (data.avatar_images || {})[visitor.avatar_icon] || "",
			deletion_requested_at: visitor.deletion_requested_at || null,
		})),
		events: (data.events || []).map((event) => ({
			id: event.id,
			name: event.name,
			date: event.starts_at ? kst_text(event.starts_at).slice(0, 10) : "",
			stamp_id: event.stamp_id || "",
		})),
		logs: (data.logs || []).map((log) => ({
			id: log.id,
			visitor_id: log.visitor_id,
			event_id: log.event_id,
			stamp_id: log.stamp_id || "",
			checked_in_at: log.checked_in_at,
			method: log.method,
		})),
		audit_logs: data.audit_logs || [],
		consents: data.consents || [],
		devices: data.devices || [],
		cancel_requests: data.cancel_requests || [],
	};
}

function load_server_state() {
	try {
		const raw = sessionStorage.getItem(admin_data_key);
		if (raw) return state_from_server(JSON.parse(raw));
	} catch {
		// 아래에서 다시 받습니다.
	}
	// 아직 받지 않았으면 받아 온 뒤 화면을 다시 그립니다.
	admin_load_server_data().then(() => location.reload(), () => {});
	return state_from_server({});
}

// 예전 데모 행사 이름을 교회에서 쓰는 이름으로 바꿉니다. 이름이 예전 기본값 그대로일 때만 바꿉니다.
// 주의: 이 함수는 파일 위쪽의 load_state()에서 바로 불리므로, 표를 함수 안에 둡니다
// (파일 아래쪽 const 로 두면 아직 만들어지기 전이라 오류가 나고 저장값이 초기화됩니다).
function rename_demo_events(saved) {
	const demo_event_renames = {
		event_1: [["주일예배"], "대예배"],
		event_2: [["수요예배", "기념예배"], "천심원 특별철야정성"],
		event_3: [["청년 모임"], "효정 청년모임"],
	};
	(saved.events || []).forEach((event_item) => {
		const rename = demo_event_renames[event_item.id];
		if (rename && rename[0].indexOf(event_item.name) !== -1) event_item.name = rename[1];
	});
	return saved;
}

function load_state() {
	if (uses_server_data()) return load_server_state();
	if (typeof uses_member_data === "function" && uses_member_data()) return member_state();
	try {
		const raw = localStorage.getItem(app_config.storage_key);
		if (raw) {
			const parsed = JSON.parse(raw);
			if (parsed.version === 2) return rename_demo_events(parsed);
		}
	} catch {
		// 저장값이 깨졌으면 데모 데이터로 시작한다.
	}
	return seed_state();
}

/* 관리자 화면에서 서버에 저장하고 새 자료를 받아 옵니다. 저장에 실패하면 화면의 자료는 그대로입니다. */
function save_on_server(path, method, body) {
	return admin_api(path, { method: method, body: body || {} }).then(function (result) {
		return admin_load_server_data().then(function () {
			state = load_server_state();
			return result;
		});
	});
}

/* 서버에서 내 정보를 새로 받은 뒤 상태를 바꿉니다(js/member_server.js). */
function reload_member_state() {
	if (uses_member_data()) state = member_state();
}

function save_state() {
	if (state.source === "member") return; // 내 실제 정보는 서버가 기준입니다.
	if (uses_server_data()) {
		// 실제 데이터는 이 웹 화면에서 바꾸지 않습니다(브라우저에 개인정보를 남기지 않기 위함).
		if (typeof admin_notice_readonly === "function") admin_notice_readonly();
		return;
	}
	try {
		localStorage.setItem(app_config.storage_key, JSON.stringify(state));
		if (typeof show_menu_badges === "function") show_menu_badges();
	} catch {
		// 저장 공간이 없어도 화면 동작은 계속한다.
	}
}

function get_state() {
	return state;
}

function reset_demo() {
	state = seed_state();
	save_state();
	return state;
}

function mask_phone(phone) {
	if (!phone) return "";
	const digits = phone.replace(/\D/g, "");
	if (digits.length < 8) return phone;
	return `${digits.slice(0, 3)}-****-${digits.slice(-4)}`;
}

/* 감사 로그: 누가(actor_name) 무엇을 했는지 남깁니다. 지정이 없으면 지금 로그인한 관리자 이름을 씁니다.
   detail에는 바뀐 항목 이름 등만 적고 개인정보 원문은 적지 않습니다. */
function add_audit(action, target_label, options) {
	const opts = options || {};
	let actor = opts.actor_name;
	if (!actor) {
		const session = typeof admin_session_get === "function" ? admin_session_get() : null;
		actor = session && session.admin && session.admin.display_name ? session.admin.display_name : "데모 관리자";
	}
	state.audit_logs.unshift({
		id: `audit_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
		actor_name: actor,
		action,
		target_label,
		detail: opts.detail || "",
		created_at: new Date().toISOString(),
	});
}

/* ---------- 식구님 본인 정보 수정 요청 (관리자 승인 후 반영) ----------
   고칠 수 있는 항목은 서버와 같은 허용 목록(이름·성별·국민증번호·생년월일·전화번호·소속 교회·소속·구역·축복)만 받습니다.
   한 식구에 대기 중 요청은 하나: 새로 보내면 앞의 대기 요청은 취소됩니다. */
const self_editable_profile_keys = ["f_name", "f_gender", "f_citizen_no", "f_church", "f_group", "f_zone", "f_blessing", "birth_date", "contact_phone"];

function change_requests() {
	if (!Array.isArray(state.change_requests)) state.change_requests = [];
	return state.change_requests;
}

function visitor_profile_current(visitor, key) {
	const data = visitor.profile_data || {};
	if (key === "f_name") return String(visitor.name || data.f_name || "");
	if (key === "contact_phone") return String(visitor.phone || "");
	return String(visitor[key] !== undefined ? visitor[key] : data[key] || "");
}

function pending_change_for(visitor_id) {
	return change_requests().find((item) => item.visitor_id === visitor_id && item.status === "pending") || null;
}

function latest_change_for(visitor_id) {
	return change_requests().filter((item) => item.visitor_id === visitor_id && item.status !== "canceled")
		.sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)))[0] || null;
}

/* 대기 중인 요청을 취소하고 요청 내용(개인정보)은 지웁니다. 취소한 개수를 돌려줍니다. */
function drop_pending_changes(visitor_id) {
	const pending = change_requests().filter((item) => item.visitor_id === visitor_id && item.status === "pending");
	const now = new Date().toISOString();
	pending.forEach((item) => { item.status = "canceled"; item.decided_at = now; item.changes = {}; });
	return pending.length;
}

function request_profile_change(visitor_id, raw_changes) {
	const visitor = state.visitors.find((item) => item.id === visitor_id && !item.deleted_at);
	if (!visitor) return { status: "not_found" };
	const changes = {};
	self_editable_profile_keys.forEach((key) => {
		if (raw_changes[key] === undefined) return;
		const value = String(raw_changes[key] || "").trim().slice(0, 120);
		const current = visitor_profile_current(visitor, key);
		if (key === "contact_phone" && value.replace(/\D/g, "") === current.replace(/\D/g, "")) return;
		if (value !== current) changes[key] = value;
	});
	/* 마지막 요청만 남깁니다: 앞의 대기 요청은 취소하고 내용을 비웁니다.
	   지금 정보와 똑같이 되돌려 보냈으면 앞 요청만 취소합니다. */
	const replaced = drop_pending_changes(visitor_id);
	if (!Object.keys(changes).length) {
		if (!replaced) return { status: "no_changes" };
		add_audit("visitor.change_cancel", mask_name_label(visitor.name), { actor_name: "식구 본인" });
		save_state();
		return { status: "withdrawn" };
	}
	const now = new Date().toISOString();
	const request = { id: `change_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`, visitor_id, changes, status: "pending", created_at: now };
	change_requests().push(request);
	add_audit("visitor.change_request", mask_name_label(visitor.name), { actor_name: "식구 본인", detail: Object.keys(changes).join(", ") });
	save_state();
	return { status: "ok", request };
}

function cancel_profile_change(visitor_id) {
	const pending = pending_change_for(visitor_id);
	if (!pending) return false;
	const visitor = state.visitors.find((item) => item.id === visitor_id);
	pending.status = "canceled";
	pending.decided_at = new Date().toISOString();
	add_audit("visitor.change_cancel", mask_name_label(visitor ? visitor.name : ""), { actor_name: "식구 본인" });
	save_state();
	return true;
}

function decide_change_request(request_id, approve, reason) {
	const request = change_requests().find((item) => item.id === request_id && item.status === "pending");
	if (!request) return { status: "not_found" };
	const visitor = state.visitors.find((item) => item.id === request.visitor_id && !item.deleted_at);
	if (!visitor) return { status: "not_found" };
	const now = new Date().toISOString();
	const session = typeof admin_session_get === "function" ? admin_session_get() : null;
	request.decided_by_name = session && session.admin ? session.admin.display_name : "데모 관리자";
	request.decided_at = now;
	if (approve) {
		visitor.profile_data = visitor.profile_data || {};
		request.before = {};
		Object.keys(request.changes).forEach((key) => {
			request.before[key] = visitor_profile_current(visitor, key);
			if (key === "birth_date") { visitor.birth_date = request.changes[key]; return; }
			if (key === "contact_phone") { visitor.phone = request.changes[key]; return; }
			if (key === "f_name") visitor.name = request.changes[key];
			else visitor[key] = request.changes[key];
			visitor.profile_data[key] = request.changes[key];
		});
		request.status = "approved";
		add_audit("visitor.change_approve", mask_name_label(visitor.name), { detail: Object.keys(request.changes).join(", ") });
	} else {
		request.status = "rejected";
		request.reject_reason = String(reason || "").trim().slice(0, 120);
		add_audit("visitor.change_reject", mask_name_label(visitor.name), { detail: request.reject_reason });
	}
	save_state();
	return { status: "ok", request };
}

/* 감사 로그에 남기는 이름: 가운데 글자를 가립니다(김민준 → 김*준). */
function mask_name_label(name) {
	const text = String(name || "");
	if (text.length <= 1) return text;
	if (text.length === 2) return text[0] + "*";
	return text[0] + "*".repeat(text.length - 2) + text[text.length - 1];
}

/* 30초 QR(QR1:<식구 id>:…)이면 식구 id, 아니면 빈 글자 */
function live_pass_visitor_id(text) {
	return (/^QR1:([A-Za-z0-9_-]+):/.exec(text) || ["", ""])[1];
}

function find_by_token(token) {
	const clean = String(token || "").trim();
	const live_id = live_pass_visitor_id(clean);
	return state.visitors.find((visitor) => (live_id ? visitor.id === live_id : visitor.qr_token === clean) && !visitor.deleted_at) || null;
}

// 출석 처리: 실제 계정으로 로그인했으면 서버에, 시연 중이면 이 기기에만 기록합니다.
// 서버 주소가 있는데 로그인하지 않았으면 기록하지 않고 오류를 던집니다(성공으로 오해하지 않도록).
// 서버 규칙은 server/src/routes/scanner.ts 의 POST /api/scanner/check-in 입니다.
/* 스캐너 시계와 서버 시계의 차이: 인터넷 없이 찍은 시각을 서버 시각에 맞춰 적습니다. */
const scanner_clock_key = "ffwpu_qr_check_scanner_clock_v1";
function scanned_now() {
	let offset = 0;
	try { offset = Number(localStorage.getItem(scanner_clock_key)) || 0; } catch (error) {}
	return new Date(Date.now() + offset).toISOString();
}

/* scanned_at: 저장해 둔 출석이나 승인한 뒤 다시 보낼 때만, 실제로 찍은 시각 */
async function check_in(token, event_id, scanned_at) {
	if (app_config.api_base_url && !admin_session_is_demo()) {
		if (!admin_session_is_server()) throw admin_api_error(401, "LOGIN_REQUIRED", "관리자 로그인이 필요합니다.");
		const body = { qr_token: token, scanned_at };
		// 시연용 행사(event_1 등)는 서버에 없으므로 보내지 않습니다.
		const has_server_event = Boolean(event_id) && !/^event_\d+$/.test(event_id);
		// 매주 예배는 "schedule:<일정 id>" 로 옵니다. 서버가 오늘 회차를 만들어 기록합니다.
		if (has_server_event) {
			body.target = event_id.indexOf("schedule:") === 0
				? { kind: "schedule", schedule_id: event_id.slice(9) }
				: { kind: "event", event_id };
		}
		const outcome = await admin_api("/api/scanner/check-in", { method: "POST", body, allow_401: true });
		try { localStorage.setItem(scanner_clock_key, String(Date.parse(outcome.checked_in_at) - Date.now())); } catch (error) {}
		if (outcome.visitor) {
			outcome.visitor.name = (outcome.visitor.profile_data && outcome.visitor.profile_data.f_name) || "(이름 없음)";
		}
		return { ...outcome, source: "server", has_event: has_server_event };
	}
	const visitor = find_by_token(token);
	const now = new Date();
	if (!visitor) {
		return { status: "not_found", visitor: null, checked_in_at: now.toISOString() };
	}
	if (visitor.approval_status !== "approved") {
		return { status: "pending", visitor, checked_in_at: now.toISOString() };
	}
	/* 운영 설정의 중복 시간(분)을 실제 판정에 적용합니다.
	   우선순위: 관리자 운영 설정(aux) > 기관 설정 > 기본 설정.
	   같은 행사(행사를 안 골랐으면 행사 무관) 출석이 이 시간 안에 있으면
	   중복으로 보고, 시간이 지났으면 새 출석으로 기록합니다(반복 행사 대응).
	   0분이면 중복으로 보지 않습니다. 취소된 로그는 판정에서 뺍니다. */
	const aux = typeof load_admin_aux === "function" ? load_admin_aux() : {};
	const dup_setting = aux.operation && aux.operation.duplicate_scan_minutes !== undefined
		? aux.operation.duplicate_scan_minutes
		: (state.organization && state.organization.duplicate_scan_minutes !== undefined
			? state.organization.duplicate_scan_minutes
			: app_config.duplicate_scan_minutes);
	const duplicate_minutes = Math.max(0, Math.min(1440, Number(dup_setting) || 0));
	const existing = duplicate_minutes > 0 ? state.logs.find((log) => {
		if (log.visitor_id !== visitor.id || log.cancelled_at) return false;
		if (event_id && log.event_id !== event_id) return false;
		const at = new Date(log.checked_in_at || log.checked_at || log.created_at || "");
		return !isNaN(at.getTime()) && now.getTime() - at.getTime() < duplicate_minutes * 60000;
	}) : null;
	if (existing) {
		return {
			status: "duplicate",
			visitor,
			checked_in_at: now.toISOString(),
			first_checked_in_at: existing.checked_in_at,
		};
	}
	/* 행사별 도장: 행사의 stamp_id를 출석 로그에 함께 기록합니다.
	   행사 목록은 store 상태와 관리자 보조 설정 양쪽에서 찾습니다. */
	const event_item = (state.events || []).find((item) => item.id === event_id)
		|| (Array.isArray(aux.events) ? aux.events.find((item) => item.id === event_id) : null);
	const stamp_id = event_item && event_item.stamp_id ? event_item.stamp_id : "";
	visitor.attendance_count += 1;
	const log = {
		id: `log_${Date.now()}`,
		visitor_id: visitor.id,
		event_id,
		stamp_id,
		checked_in_at: now.toISOString(),
	};
	state.logs.unshift(log);
	save_state();
	return { status: "ok", visitor, checked_in_at: log.checked_in_at, stamp_id };
}

/* 장소 QR 출석(식구님 앱, 시연): 같은 회차(occurrence: "<행사 id>@<시작 날짜>")에는 한 번만 기록합니다.
   실제 앱은 서버 /api/pass/place-check-in 이 같은 규칙으로 처리합니다. */
function record_place_check_in(visitor_id, event_item, occurrence, place_id) {
	const visitor = state.visitors.find((item) => item.id === visitor_id && !item.deleted_at);
	const now = new Date();
	if (!visitor) return { status: "not_found", visitor: null, checked_in_at: now.toISOString() };
	if (visitor.approval_status !== "approved") return { status: "pending", visitor, checked_in_at: now.toISOString() };
	const existing = state.logs.find((log) => log.visitor_id === visitor.id && !log.cancelled_at && log.occurrence === occurrence);
	if (existing) {
		return { status: "duplicate", visitor, checked_in_at: now.toISOString(), first_checked_in_at: existing.checked_in_at };
	}
	visitor.attendance_count += 1;
	const log = {
		id: `log_${Date.now()}`,
		visitor_id: visitor.id,
		event_id: event_item.id,
		stamp_id: event_item.stamp_id || "",
		checked_in_at: now.toISOString(),
		method: "place_qr",
		place_id,
		occurrence,
	};
	state.logs.unshift(log);
	save_state();
	return { status: "ok", visitor, checked_in_at: log.checked_in_at, stamp_id: log.stamp_id };
}

function register_visitor({ name, birth_date, phone, approval_status }) {
	const visitor = {
		id: `visitor_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
		name: name.trim(),
		birth_date,
		phone: (phone || "").trim(),
		approval_status: approval_status === "pending" ? "pending" : "approved",
		qr_token: `demo-token-${Math.random().toString(36).slice(2, 10)}`,
		attendance_count: 0,
		deleted_at: null,
	};
	state.visitors.push(visitor);
	add_audit("visitor.create", visitor.name);
	save_state();
	return visitor;
}

function update_visitor(id, patch) {
	const visitor = state.visitors.find((item) => item.id === id);
	if (!visitor) return null;
	Object.assign(visitor, patch);
	add_audit("visitor.update", visitor.name);
	save_state();
	return visitor;
}

function delete_visitor(id) {
	const visitor = state.visitors.find((item) => item.id === id);
	if (!visitor) return;
	visitor.deleted_at = new Date().toISOString();
	add_audit("visitor.delete", visitor.name);
	save_state();
}

function restore_visitor(id) {
	const visitor = state.visitors.find((item) => item.id === id);
	if (!visitor) return;
	visitor.deleted_at = null;
	add_audit("visitor.restore", visitor.name);
	save_state();
}

function reissue_token(id) {
	const visitor = state.visitors.find((item) => item.id === id);
	if (!visitor) return null;
	visitor.qr_token = `demo-token-${Math.random().toString(36).slice(2, 10)}`;
	add_audit("qr.reissue", visitor.name);
	save_state();
	return visitor;
}

function update_organization(patch) {
	Object.assign(state.organization, patch);
	add_audit("organization.update", state.organization.name);
	save_state();
	return state.organization;
}

// CSV: 수식 주입(=, +, -, @ 시작)을 막고 따옴표를 이스케이프한다. 전화번호는 기본 제외.
/* 예시 QR로 등록한 「테스터」인지(server/scripts/tester_visitor.sql). 명단에는 보이지만 통계와 CSV에서는 뺍니다. */
function is_tester(visitor) {
	return visitor.id === "tester_sample_qr";
}

function build_csv(rows) {
	const escape_cell = (value) => {
		let text = String(value ?? "");
		if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
		return `"${text.replace(/"/g, '""')}"`;
	};
	return "\uFEFF" + rows.map((row) => row.map(escape_cell).join(",")).join("\r\n");
}

function export_visitors_csv() {
	const rows = [["이름", "생년월일", "상태", "누적 출석"]];
	for (const visitor of state.visitors.filter((item) => !item.deleted_at && !is_tester(item))) {
		rows.push([
			visitor.name,
			visitor.birth_date,
			visitor.approval_status === "approved" ? "승인" : "승인 대기",
			visitor.attendance_count,
		]);
	}
	add_audit("csv.export", `방문자 ${rows.length - 1}명`);
	save_state();
	return build_csv(rows);
}

// 테마 색 대비: 선택 색 배경에 흰 글자/검은 글자 중 대비가 높은 쪽을 고르고,
// 7:1에 못 미치면 배경 명도를 조정해 7:1 이상으로 보정한다.
function hex_to_rgb(hex) {
	const clean = hex.replace("#", "");
	return [0, 2, 4].map((i) => parseInt(clean.slice(i, i + 2), 16));
}

function rgb_to_hex([r, g, b]) {
	return "#" + [r, g, b].map((v) => Math.round(v).toString(16).padStart(2, "0")).join("").toUpperCase();
}

function luminance([r, g, b]) {
	const channel = (v) => {
		const s = v / 255;
		return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
	};
	return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

function contrast_ratio(hex_a, hex_b) {
	const la = luminance(hex_to_rgb(hex_a));
	const lb = luminance(hex_to_rgb(hex_b));
	const [high, low] = la >= lb ? [la, lb] : [lb, la];
	return (high + 0.05) / (low + 0.05);
}

function accessible_theme(theme_hex) {
	let rgb = hex_to_rgb(theme_hex);
	const white_ratio = contrast_ratio(theme_hex, "#FFFFFF");
	const black_ratio = contrast_ratio(theme_hex, "#000000");
	const foreground = white_ratio >= black_ratio ? "#FFFFFF" : "#000000";
	for (let step = 0; step < 60; step++) {
		const background = rgb_to_hex(rgb);
		if (contrast_ratio(background, foreground) >= 7) {
			return { background_hex: background, foreground_hex: foreground, ratio: contrast_ratio(background, foreground) };
		}
		rgb = foreground === "#FFFFFF"
			? rgb.map((v) => v * 0.96)
			: rgb.map((v) => v + (255 - v) * 0.04);
	}
	const background = rgb_to_hex(rgb);
	return { background_hex: background, foreground_hex: foreground, ratio: contrast_ratio(background, foreground) };
}

// 출석 취소 승인 반영: 그 날짜 로그를 취소 표시하고 누적 횟수를 그만큼 줄인다.
// 맞는 로그가 없으면(데모 누적분 등) 누적 횟수만 1회 줄이고 취소 기록을 남긴다.
function cancel_attendance(visitor_id, date) {
	const visitor = state.visitors.find((item) => item.id === visitor_id);
	if (!visitor) return { removed: 0, decremented: 0 };
	const day = String(date || "").slice(0, 10);
	let removed = 0;
	state.logs.forEach((log) => {
		/* 취소 날짜는 현지 날짜 기준이므로 로그 시각도 현지 날짜로 바꿔 비교합니다. */
		const when = new Date(log.checked_in_at || log.checked_at || log.created_at || "");
		const at = isNaN(when.getTime()) ? "" : `${when.getFullYear()}-${String(when.getMonth() + 1).padStart(2, "0")}-${String(when.getDate()).padStart(2, "0")}`;
		if (log.visitor_id === visitor_id && !log.cancelled_at && (!day || at === day)) {
			log.cancelled_at = new Date().toISOString();
			removed += 1;
		}
	});
	let decremented = removed;
	if (!removed && visitor.attendance_count > 0) {
		decremented = 1;
		state.logs.unshift({
			id: `log_cancel_${Date.now()}`,
			visitor_id,
			event_id: "",
			stamp_id: "",
			checked_in_at: day ? `${day}T00:00:00.000Z` : new Date().toISOString(),
			cancelled_at: new Date().toISOString(),
		});
	}
	visitor.attendance_count = Math.max(0, visitor.attendance_count - decremented);
	add_audit("attendance.cancel", visitor.name);
	save_state();
	return { removed, decremented };
}

/* 예전 신규 등록(qr_new_visitors에만 쌓이던 값)을 실제 명단으로 옮깁니다.
   이름+전화(또는 생년월일)가 같은 분이 이미 있으면 건너뛰고, 옮긴 뒤에는 지웁니다. */
(function import_legacy_new_visitors() {
	if (state.source === "member") return;
	let list = [];
	try { list = JSON.parse(localStorage.getItem("qr_new_visitors") || "[]"); } catch { list = []; }
	if (!Array.isArray(list) || !list.length) return;
	list.forEach((entry) => {
		const name = String((entry && entry.name) || "").trim();
		if (!name) return;
		const phone = String(entry.phone || "").trim();
		const birth_date = String(entry.birth || entry.birth_date || "");
		const exists = state.visitors.some((visitor) => !visitor.deleted_at
			&& visitor.name === name
			&& ((phone && String(visitor.phone || "").replace(/\D/g, "") === phone.replace(/\D/g, ""))
				|| (!phone && birth_date && visitor.birth_date === birth_date)));
		if (!exists) register_visitor({ name, birth_date, phone });
	});
	try { localStorage.removeItem("qr_new_visitors"); } catch { /* 지우지 못해도 명단 반영은 끝났습니다. */ }
})();
