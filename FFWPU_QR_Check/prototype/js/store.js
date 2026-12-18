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
			{ id: "event_1", name: "주일예배", date: iso_date(today) },
			{ id: "event_2", name: "수요예배", date: iso_date(today) },
			{ id: "event_3", name: "청년 모임", date: iso_date(today) },
		],
		logs: [],
		audit_logs: [],
	};
}

let state = load_state();

function load_state() {
	try {
		const raw = localStorage.getItem(app_config.storage_key);
		if (raw) {
			const parsed = JSON.parse(raw);
			if (parsed.version === 2) return parsed;
		}
	} catch {
		// 저장값이 깨졌으면 데모 데이터로 시작한다.
	}
	return seed_state();
}

function save_state() {
	try {
		localStorage.setItem(app_config.storage_key, JSON.stringify(state));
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

function add_audit(action, target_label) {
	state.audit_logs.unshift({
		id: `audit_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
		actor_name: "데모 관리자",
		action,
		target_label,
		created_at: new Date().toISOString(),
	});
}

function find_by_token(token) {
	const clean = String(token || "").trim();
	return state.visitors.find((visitor) => visitor.qr_token === clean && !visitor.deleted_at) || null;
}

// 출석 처리: 서버 주소가 설정돼 있으면 API를 먼저 시도하고, 실패하면 오류를 알린다.
async function check_in(token, event_id) {
	if (app_config.api_base_url) {
		try {
			const response = await fetch(`${app_config.api_base_url}/api/check-ins`, {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				credentials: "include",
				body: JSON.stringify({ qr_token: token, event_id }),
			});
			if (response.ok) return response.json();
			return { status: "server_error", visitor: null, checked_in_at: new Date().toISOString() };
		} catch {
			return { status: "server_error", visitor: null, checked_in_at: new Date().toISOString() };
		}
	}
	const visitor = find_by_token(token);
	const now = new Date();
	if (!visitor) {
		return { status: "not_found", visitor: null, checked_in_at: now.toISOString() };
	}
	if (visitor.approval_status !== "approved") {
		return { status: "pending", visitor, checked_in_at: now.toISOString() };
	}
	const existing = state.logs.find(
		(log) => log.visitor_id === visitor.id && log.event_id === event_id,
	);
	if (existing) {
		return {
			status: "duplicate",
			visitor,
			checked_in_at: now.toISOString(),
			first_checked_in_at: existing.checked_in_at,
		};
	}
	visitor.attendance_count += 1;
	const log = {
		id: `log_${Date.now()}`,
		visitor_id: visitor.id,
		event_id,
		checked_in_at: now.toISOString(),
	};
	state.logs.unshift(log);
	save_state();
	return { status: "ok", visitor, checked_in_at: log.checked_in_at };
}

function register_visitor({ name, birth_date, phone }) {
	const visitor = {
		id: `visitor_${Date.now()}`,
		name: name.trim(),
		birth_date,
		phone: phone.trim(),
		approval_status: "approved",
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
	for (const visitor of state.visitors.filter((item) => !item.deleted_at)) {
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
