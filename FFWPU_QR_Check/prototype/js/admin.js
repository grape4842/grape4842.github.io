// 관리자 화면 동작: 명단 검색·필터·정렬, 수정·삭제·승인, 휴지통, 감사 로그,
// 행사·장소·반복 일정, 등록 항목 빌더, 로고·테마·계절 테마, 인쇄.
// 식구 본 데이터는 store.js 함수(get_state, register_visitor, update_visitor,
// delete_visitor, restore_visitor, reissue_token, export_visitors_csv 등)를 쓰고,
// store.js 에 없는 행사 장소·반복, 등록 항목, 가정명, 브랜딩은 이 파일의
// 보조 저장(localStorage)에 둡니다. 화면 문구는 admin.html, 모양은 css/components/admin.css 입니다.
(function () {
	"use strict";

	var aux_key = app_config.storage_key + "_admin_aux_v1";
	var default_logo_src = "img/logo_church.png";
	var weekday_labels = ["일", "월", "화", "수", "목", "금", "토"];
	var audit_labels = {
		"visitor.create": "식구 등록",
		"visitor.update": "식구 수정",
		"visitor.delete": "식구 삭제",
		"visitor.restore": "휴지통에서 복구",
		"visitor.merge": "중복 등록 합치기",
		"visitor.purge": "식구 완전 삭제",
		"visitor.approve": "승인",
		"visitor.unapprove": "승인 대기로 되돌림",
		"qr.reissue": "QR 다시 발급",
		"organization.update": "기관 정보 수정",
		"csv.export": "CSV 내려받기",
		"event.create": "행사 추가",
		"event.update": "행사 수정",
		"event.delete": "행사 삭제",
		"place.create": "장소 추가",
		"place.update": "장소 수정",
		"place.delete": "장소 삭제",
		"place.any_time_on": "예배 시간 외 출석 허용 켬",
		"place.any_time_off": "예배 시간 외 출석 허용 끔",
		"field.update": "등록 항목 변경",
		"branding.update": "로고·테마 저장",
		"print.create": "인쇄 미리보기 만들기",
		"stamp.create": "도장 추가", "stamp.update": "도장 수정", "stamp.delete": "도장 삭제",
		"event.stamp": "행사 도장 지정", "family.link": "가족 묶기", "family.unlink": "가족 묶음에서 빼기",
		"consent.record": "동의 기록", "consent.withdraw": "동의 철회", "device.revoke": "기기 연결 해제",
		"season_band.update": "계절 테마 띠 저장(없어진 기능)", "theme_palette.update": "테마 색 목록 변경",
		"icon.update": "앱 아이콘 모양 변경",
		"flag.update": "국기 관리 변경", "operation.update": "운영 설정 저장",
		"attendance.cancel": "출석 취소 승인", "attendance.cancel_request": "출석 취소 신청", "attendance.cancel_reject": "출석 취소 반려",
		"visitor.import": "엑셀 가져오기", "profile_icon.create": "프로필 그림 추가", "profile_icon.update": "프로필 그림 켜고 끄기", "profile_icon.order": "프로필 그림 순서 변경", "profile_icon.delete": "프로필 그림 삭제", "backup.read": "전체 백업 자료 읽기", "backup.done": "전체 백업 파일 저장", "visitor.stage": "정착 단계 변경", "visitor.deletion_request": "삭제 요청 접수", "visitor.deletion_cancel": "삭제 요청 취소",
		"visit.create": "심방 신청", "visit.done": "심방 완료", "guardian.check": "어린이 보호자 확인",
		"visitor.change_request": "정보 수정 요청 (식구 본인)",
		"visitor.change_cancel": "정보 수정 요청 취소 (식구 본인)",
		"pass.link_approve": "새 휴대폰 연결 승인",
		"pass.link_reject": "새 휴대폰 연결 거절",
		"pass.link_use": "새 휴대폰 연결 (담당자 확인)",
		"pass.social_use": "새 휴대폰 연결 (Google·카카오)", "pass.admin_use": "내 패스 열기 (관리자)", "pass.logout": "식구님 로그아웃", "admin.member_link": "관리자·식구 정보 연결",
		"pass.social_link": "Google·카카오 계정 연결 (식구 본인)",
		"pass.social_unlink": "Google·카카오 계정 끊기 (식구 본인)",
		"visitor.change_approve": "정보 수정 요청 승인",
		"visitor.change_reject": "정보 수정 요청 거절",
		"admin.rename": "관리자 이름 변경",
		"admin.session_minutes": "자동 로그아웃 시간 변경",
		"admin.create": "관리자 지정", "admin.update": "관리자 역할·상태 변경", "admin.reset_login": "관리자 로그인 초기화",
		"org.update": "교회 설정 변경", "org.login_methods": "로그인 방식 변경", "org.setup": "서버 초기 설정",
		"admin.password_set": "비밀번호 설정", "admin.passkey_add": "패스키 등록", "admin.google_link": "Google 연결", "admin.google_unlink": "Google 연결 끊기", "admin.kakao_link": "카카오 연결", "admin.kakao_unlink": "카카오 연결 끊기"
	};
	/* 감사 로그 상세에 적힌 항목 키를 사람이 읽는 이름으로 바꿉니다. */
	var audit_detail_labels = { f_name: "이름", birth_date: "생년월일", contact_phone: "전화번호", f_gender: "성별", f_citizen_no: "천일국 국민증번호", f_position: "직분", f_church: "소속 교회", f_group: "소속", f_zone: "구역", f_blessing: "축복", f_family_name: "가정명", personal_info: "개인정보", sensitive_info: "민감정보", guardian: "보호자" };
	function audit_detail_text(detail) {
		return String(detail || "").split(", ").map(function (part) { return audit_detail_labels[part] || part; }).join(", ");
	}

	function default_fields() {
		return [
			{ id: "name", label: "이름", type: "text", required: true, options: "", builtin: true, locked: true },
			{ id: "birth_date", label: "생년월일", type: "date", required: false, options: "", builtin: true, locked: false },
			{ id: "phone", label: "전화번호", type: "tel", required: false, options: "", builtin: true, locked: false },
			{ id: "family_name", label: "가정명", type: "text", required: false, options: "", builtin: true, locked: false }
		];
	}

	function default_branding() {
		/* 테마 색은 모든 화면이 같이 읽는 공용 저장값(saved_theme_hex)이 기준입니다. */
		return { logo_type: "default", logo_data_url: "", theme_hex: typeof church_theme_hex === "function" ? church_theme_hex() : "#B03A9D" };
	}


	var consent_labels = { personal_info: "개인정보", sensitive_info: "민감정보", guardian: "보호자" };

	// 기본 도장: 모두 가정연합·천일국 로고입니다(common.js stamp_logo_catalog).
	// 첫째가 기본 도장이고, 나머지는 행사에 정해 줄 수 있는 예시입니다.
	function default_stamps() {
		return [
			{ id: "stamp_logo", name: "천원궁 천승대교회 로고", logo_id: "logo", image_url: "" },
			{ id: "stamp_cheonilguk", name: "천일국 로고", logo_id: "cheonilguk", image_url: "" },
			{ id: "stamp_ffwp", name: "가정연합 로고", logo_id: "ffwpu", image_url: "" },
			{ id: "stamp_ffwp_gold", name: "가정연합 로고 (금색)", logo_id: "ffwpu_gold", image_url: "" },
			{ id: "stamp_ffwp_purple", name: "가정연합 로고 (보라)", logo_id: "ffwpu_purple", image_url: "" },
			{ id: "stamp_sun", name: "대예배", logo_id: "ffwpu_gold_purple", image_url: "" },
			{ id: "stamp_star", name: "훈독회", logo_id: "cheonilguk", image_url: "" },
			{ id: "stamp_dove", name: "청년대학부", logo_id: "ffwpu_blue", image_url: "" },
			{ id: "stamp_heart", name: "영아부", logo_id: "ffwpu_gold_blue", image_url: "" }
		];
	}
	// 예전 기본 도장 중 가정연합·천일국 로고가 아닌 것(통일 마크·일화·천원궁·동그라미)은 뺍니다.
	var removed_default_stamp_ids = ["stamp_cheonwongung", "stamp_tongil", "stamp_ilhwa", "stamp_seal"];
	// 저장된 도장을 새 기준에 맞춥니다: 기본 도장은 로고로, 모양 도장은 로고로 바꿉니다.
	function migrate_saved_stamps(saved) {
		var defaults = default_stamps();
		var list = saved.filter(function (item) {
			return item && removed_default_stamp_ids.indexOf(item.id) === -1;
		}).map(function (item) {
			var preset = defaults.find(function (d) { return d.id === item.id; });
			var is_old_preset_image = /FFWPU\/img\/|img\/logo_stamp\.svg/.test(item.image_url || "");
			if (preset && (!item.image_url || is_old_preset_image)) {
				item.logo_id = preset.logo_id;
				item.image_url = "";
			}
			if (!item.image_url && !item.logo_id) item.logo_id = stamp_logo_of(item.shape).id;
			if (item.id === "stamp_sun" && item.name === "주일예배") item.name = "대예배";
			delete item.shape;
			delete item.color_hex;
			return item;
		});
		defaults.forEach(function (item) {
			if (!list.some(function (saved_item) { return saved_item.id === item.id; })) list.push(item);
		});
		return list;
	}
	function default_operation() {
		return { duplicate_scan_minutes: app_config.duplicate_scan_minutes || 30, max_passes_per_device: 4 };
	}

	function default_aux() {
		return {
			visitor_meta: {},
			events: [],
			/* 데모 장소(3층 대성전·2층 강당)와 일정은 common.js demo_places·demo_event_schedules 한 곳에 있습니다. */
			places: JSON.parse(JSON.stringify(demo_places)),
			fields: default_fields(),
			branding: default_branding(),
			stamps: default_stamps(),
			app_icon_preset: "rounded",
			operation: default_operation(),
			consents: [],
			devices: [],
			demo_seeded: false
		};
	}

	var aux = load_aux();
	var editing_visitor_id = null;
	var editing_event_id = null;
	var editing_place_id = null;
	var confirm_callback = null;
	var last_opener = null;
	var is_server = uses_server_data();
	var is_owner = !is_server || (admin_session_get() || { admin: {} }).admin.role === "owner"; /* 시연은 소유자처럼 봅니다 */
	var print_ready = false;

	/* 실제 데이터로 로그인했으면 보조 설정도 이 탭에만 둡니다(시연 데이터와 섞지 않음). */
	function aux_storage() {
		return typeof uses_server_data === "function" && uses_server_data() ? sessionStorage : localStorage;
	}
	// 예전 기본 장소(본당·주일 예배 출석)를 교회에서 쓰는 이름으로 바꿉니다. 고친 적 없는 값만 바꿉니다.
	function rename_demo_place(place) {
		if (place && place.id === "place_1") {
			if (place.name === "본당") place.name = "3층 대성전";
			if (place.title === "주일 예배 출석") place.title = "대예배 출석";
		}
		return place;
	}

	function load_aux() {
		var base = default_aux();
		try {
			var raw = aux_storage().getItem(aux_key);
			if (raw) {
				var parsed = JSON.parse(raw);
				if (parsed && typeof parsed === "object") {
					if (parsed.visitor_meta) base.visitor_meta = parsed.visitor_meta;
					if (Array.isArray(parsed.events)) base.events = parsed.events;
					if (Array.isArray(parsed.places)) base.places = parsed.places.map(rename_demo_place);
					base.schedule_seeded_v2 = !!parsed.schedule_seeded_v2;
					base.schedule_seeded_v3 = !!parsed.schedule_seeded_v3;
					base.schedule_seeded_v4 = !!parsed.schedule_seeded_v4;
					if (Array.isArray(parsed.fields) && parsed.fields.length) base.fields = parsed.fields;
					if (Array.isArray(parsed.stamps) && parsed.stamps.length) {
				base.stamps = migrate_saved_stamps(parsed.stamps);
			}
					if (parsed.app_icon_preset) base.app_icon_preset = parsed.app_icon_preset;
					if (parsed.operation) { for (var ok in base.operation) if (parsed.operation[ok] !== undefined) base.operation[ok] = parsed.operation[ok]; }
					if (Array.isArray(parsed.consents)) base.consents = parsed.consents;
					if (Array.isArray(parsed.devices)) base.devices = parsed.devices;
					base.demo_seeded = !!parsed.demo_seeded;
					if (parsed.branding) {
						for (var key in base.branding) {
							if (parsed.branding[key] !== undefined) base.branding[key] = parsed.branding[key];
						}
					}
					if (typeof church_theme_hex === "function") base.branding.theme_hex = church_theme_hex();
				}
			}
		} catch (error) {
			// 저장값이 깨졌으면 기본값으로 시작합니다.
		}
		return base;
	}

	function save_aux() {
		try {
			aux_storage().setItem(aux_key, JSON.stringify(aux));
		} catch (error) {
			set_status("브라우저 저장 공간이 부족해 일부 설정을 저장하지 못했습니다. 로고 이미지를 줄여 주세요.", "error");
		}
	}

	/* 실제 계정: 등록 항목·운영 설정·아이콘·로고는 교회 공용이라 서버 값을 씁니다. */
	function aux_from_server() {
		var org = server_admin_data().organization;
		if (!is_server || !org) return;
		var fields = (org.field_schemas || []).map(function (item) {
			return { id: item.key === "f_name" ? "name" : item.key, label: item.label, type: item.type, required: Boolean(item.required), options: item.options || "", builtin: Boolean(item.builtin), locked: Boolean(item.locked) };
		});
		aux.fields = fields.some(function (field) { return field.id === "name"; }) ? fields : default_fields();
		aux.operation = { duplicate_scan_minutes: org.duplicate_scan_minutes, max_passes_per_device: org.max_passes_per_device };
		aux.app_icon_preset = org.app_icon_preset || "rounded";
		aux.branding.logo_type = org.logo_url ? "custom" : "default";
		aux.branding.logo_data_url = org.logo_url || "";
	}
	/* 서버에 저장한 뒤에만 「했습니다」라고 알립니다. 실패하면 이유를 알리고 화면은 서버 값으로 둡니다. */
	function server_change(path, method, body, message, after) {
		return save_on_server(path, method, body).then(function () {
			aux_from_server();
			render_all();
			if (after) after();
			set_status(message);
		}).catch(function (error) {
			aux_from_server();
			render_all();
			set_status("저장하지 못했습니다. " + error.message, "error");
		});
	}
	function visitor_path(visitor_id, action) {
		return "/api/admin/visitors/" + encodeURIComponent(visitor_id) + (action ? "/" + action : "");
	}
	/* 양식 값을 서버 모양으로: 이름·가정명·추가 항목은 profile_data, 생년월일·전화번호는 따로 보냅니다. */
	function visitor_body(values) {
		var body = { profile_data: { f_name: values.name } };
		aux.fields.forEach(function (field) {
			var value = values[field.id];
			if (value === undefined || field.id === "name") return;
			if (field.id === "birth_date") body.birth_date = value;
			else if (field.id === "phone") body.contact_phone = value;
			else body.profile_data[field.id === "family_name" ? "f_family_name" : field.id] = value === true ? "예" : (value || "");
		});
		if (values.church) body.profile_data.f_church = values.church;
		Object.assign(body.profile_data, values.person);
		return body;
	}

	// 데모 명단에 가정명을 한 번만 채워 가정 필터를 바로 시험할 수 있게 합니다.
	function seed_family_meta() {
		if (is_server) return;
		var seed = {
			visitor_1: "김민준 가정",
			visitor_4: "김민준 가정",
			visitor_2: "이서연 가정",
			visitor_8: "이서연 가정",
			visitor_3: "박지호 가정",
			visitor_5: "정우성 가정",
			visitor_6: "정우성 가정",
			visitor_7: "오태양 가정"
		};
		var changed = false;
		get_state().visitors.forEach(function (visitor) {
			if (seed[visitor.id] && !aux.visitor_meta[visitor.id]) {
				aux.visitor_meta[visitor.id] = { family_name: seed[visitor.id], custom: {} };
				changed = true;
			}
		});
		if (changed) save_aux();
	}


	// 동의·기기 데모 기록을 한 번만 채웁니다. 실제 상태(state)에 기록이 있으면 그쪽을 씁니다.
	function seed_consent_devices() {
		if (aux.demo_seeded || (typeof uses_server_data === "function" && uses_server_data())) return;
		aux.demo_seeded = true;
		var now = new Date().toISOString();
		get_state().visitors.forEach(function (visitor, index) {
			if (visitor.deleted_at) return;
			if (index !== 5) {
				aux.consents.push({ id: "consent_" + visitor.id + "_personal", visitor_id: visitor.id, consent_type: "personal_info", policy_version: "2026-12-01", agreed_at: now, withdrawn_at: null });
				aux.consents.push({ id: "consent_" + visitor.id + "_sensitive", visitor_id: visitor.id, consent_type: "sensitive_info", policy_version: "2026-12-01", agreed_at: now, withdrawn_at: null });
			}
			if (visitor.birth_date && new Date().getFullYear() - Number(visitor.birth_date.slice(0, 4)) < 14) {
				aux.consents.push({ id: "consent_" + visitor.id + "_guardian", visitor_id: visitor.id, consent_type: "guardian", policy_version: "2026-12-01", agreed_at: now, withdrawn_at: null });
			}
		});
		aux.devices = [
			{ id: "device_1", visitor_id: "visitor_1", device_name: "Galaxy S25 Ultra", platform: "android", os_version: "Android 16", app_version: "1.0.0", last_seen_at: now, revoked_at: null },
			{ id: "device_2", visitor_id: "visitor_2", device_name: "iPhone 15 Pro Max", platform: "ios", os_version: "iOS 26.1", app_version: "1.0.0", last_seen_at: now, revoked_at: null },
			{ id: "device_3", visitor_id: "visitor_5", device_name: "Galaxy S24", platform: "android", os_version: "Android 16", app_version: "1.0.0", last_seen_at: now, revoked_at: null }
		];
		save_aux();
	}
	function consent_source() {
		var state = get_state();
		return is_server || (Array.isArray(state.consents) && state.consents.length) ? state.consents : aux.consents;
	}
	function device_source() {
		var state = get_state();
		return is_server || (Array.isArray(state.devices) && state.devices.length) ? state.devices : aux.devices;
	}
	function visitor_name(visitor_id) {
		var visitor = get_state().visitors.find(function (item) { return item.id === visitor_id; });
		return visitor ? visitor.name : "(삭제된 식구)";
	}

	function meta_of(visitor_id) {
		if (!aux.visitor_meta[visitor_id]) {
			aux.visitor_meta[visitor_id] = { family_name: "", custom: {} };
		}
		if (!aux.visitor_meta[visitor_id].custom) aux.visitor_meta[visitor_id].custom = {};
		return aux.visitor_meta[visitor_id];
	}

	function family_of(visitor) {
		if (is_server) return (visitor.profile_data || {}).f_family_name || "";
		var meta = aux.visitor_meta[visitor.id];
		return meta && meta.family_name ? meta.family_name : "";
	}

	function log_admin(action, target_label) {
		if (is_server) {
			/* 저장하는 일은 서버가 스스로 기록합니다. 이 화면에서만 끝나는 내려받기·인쇄만 따로 알립니다. */
			if (action === "print.create") admin_api("/api/admin/audit", { method: "POST", body: { action: action, target_label: target_label } }).catch(function () {});
			return;
		}
		if (typeof add_audit === "function") {
			add_audit(action, target_label);
			if (typeof save_state === "function") save_state();
		}
		render_audit();
	}

	function el(tag_name, class_name, text) {
		var node = document.createElement(tag_name);
		if (class_name) node.className = class_name;
		if (text !== undefined && text !== null) node.textContent = text;
		return node;
	}

	/* 빈 상태 + 바로 고치러 가기: 「없습니다」만 알리지 않고, 그 자리에서 할 일을 링크로 붙입니다.
	   actions: [{ label, href }] 또는 [{ label, focus_id }](같은 화면의 입력칸으로 이동) */
	function empty_with_links(tag_name, class_name, text, actions) {
		var node = el(tag_name, class_name);
		node.appendChild(el("span", "", text));
		(actions || []).forEach(function (action) {
			var link = el("a", "empty_action_link", action.label);
			link.href = action.href || ("#" + action.focus_id);
			if (action.focus_id) {
				link.addEventListener("click", function (event) {
					var target = document.getElementById(action.focus_id);
					if (!target) return;
					event.preventDefault();
					target.scrollIntoView({ block: "center" });
					target.focus();
				});
			}
			node.appendChild(document.createTextNode(" "));
			node.appendChild(link);
		});
		return node;
	}

	/* 목록 한 줄·표 칸의 버튼 묶음(부품). 버튼은 항상 여기에 넣고, 간격·줄 바꿈은 .row_actions 한 곳에서 정합니다. */
	function row_actions(parent) {
		return parent.querySelector(":scope > .row_actions") || parent.appendChild(el("div", "inline_button_row row_actions"));
	}

	function make_button(label, class_name, aria_label, handler) {
		var button = el("button", class_name, label);
		button.type = "button";
		/* 보이는 글자로 시작하는 접근 가능한 이름 (WCAG 2.5.3 Label in Name) */
		if (aria_label) {
			button.setAttribute("aria-label",
				aria_label.indexOf(label) === 0 ? aria_label : label + ": " + aria_label);
		}
		button.addEventListener("click", handler);
		return button;
	}

	function today_parts() {
		var now = new Date();
		return { year: now.getFullYear(), month: now.getMonth() + 1, day: now.getDate() };
	}

	function parse_date_parts(value) {
		if (!value) return null;
		var parts = String(value).split("-");
		if (parts.length !== 3) return null;
		var year = Number(parts[0]);
		var month = Number(parts[1]);
		var day = Number(parts[2]);
		if (!year || !month || !day) return null;
		return { year: year, month: month, day: day };
	}

	function format_date_ko(value) {
		var parts = parse_date_parts(value);
		if (!parts) return value || "-";
		return parts.year + "년 " + parts.month + "월 " + parts.day + "일";
	}

	function format_datetime_ko(value) {
		if (!value) return "-";
		var date = new Date(value);
		if (isNaN(date.getTime())) return String(value);
		return date.toLocaleString("ko-KR", {
			year: "numeric", month: "long", day: "numeric",
			hour: "numeric", minute: "2-digit"
		});
	}

	// 다음 생일까지 남은 날수. 생년월일이 없으면 큰 값을 돌려 뒤로 보냅니다.
	function days_until_birthday(birth_date) {
		var parts = parse_date_parts(birth_date);
		if (!parts) return 9999;
		var now = new Date();
		var today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
		var next = new Date(now.getFullYear(), parts.month - 1, parts.day);
		if (next < today) next = new Date(now.getFullYear() + 1, parts.month - 1, parts.day);
		return Math.round((next - today) / 86400000);
	}

	function status_text(visitor) {
		return visitor.approval_status === "approved" ? "승인" : "승인 대기";
	}

	// 1. 명단 검색·상태/생일/가정 필터·정렬 ---------------------------------
	var search_input = document.getElementById("search_input");
	var status_filter = document.getElementById("status_filter");
	var birthday_filter = document.getElementById("birthday_filter");
	var family_filter = document.getElementById("family_filter");
	var sort_select = document.getElementById("sort_select");

	var roster_page = 0;
	var roster_page_size = 50;
	var group_filter = document.getElementById("group_filter");
	/* 명단에 실제로 있는 소속·구역만 인원수와 함께 고르게 합니다. */
	function refresh_name_options(select, all_label, none_label, read) {
		var selected = select.value || "all";
		var counts = {};
		get_state().visitors.forEach(function (visitor) {
			if (visitor.deleted_at || is_tester(visitor)) return;
			var name = read(visitor) || "__none__";
			counts[name] = (counts[name] || 0) + 1;
		});
		select.innerHTML = "";
		var all_option = el("option", "", all_label);
		all_option.value = "all";
		select.appendChild(all_option);
		Object.keys(counts).sort().forEach(function (name) {
			var option = el("option", "", (name === "__none__" ? none_label : name) + " (" + counts[name] + "명)");
			option.value = name;
			select.appendChild(option);
		});
		select.value = counts[selected] ? selected : "all";
	}
	function group_of(visitor) { return visitor_profile_value(visitor, "f_group"); }
	function refresh_family_options() {
		refresh_name_options(group_filter, "전체 소속", "소속 미지정", group_of);
		refresh_name_options(family_filter, "전체 구역", "구역 미지정", visitor_zone);
	}

	function filtered_visitors() {
		var query = search_input.value.trim().toLowerCase();
		var query_digits = query.replace(/\D/g, "");
		var today = today_parts();
		var list = get_state().visitors.filter(function (visitor) {
			if (visitor.deleted_at) return false;
			if (status_filter.value !== "all" && visitor.approval_status !== status_filter.value) return false;
			var family = family_of(visitor);
			var zone = visitor_zone(visitor) || "__none__";
			if (family_filter.value !== "all" && zone !== family_filter.value) return false;
			if (group_filter.value !== "all" && (group_of(visitor) || "__none__") !== group_filter.value) return false;
			var birth = parse_date_parts(visitor.birth_date);
			if (birthday_filter.value === "today") {
				if (!birth || birth.month !== today.month || birth.day !== today.day) return false;
			} else if (birthday_filter.value === "this_month") {
				if (!birth || birth.month !== today.month) return false;
			} else if (birthday_filter.value === "next_30") {
				if (days_until_birthday(visitor.birth_date) > 30) return false;
			} else if (birthday_filter.value === "missing") {
				if (birth) return false;
			}
			if (query) {
				var phone_digits = String(visitor.phone || "").replace(/\D/g, "");
				var matched = visitor.name.toLowerCase().indexOf(query) !== -1 ||
					family.toLowerCase().indexOf(query) !== -1 ||
					visitor_zone(visitor).toLowerCase().indexOf(query) !== -1 ||
					visitor_profile_value(visitor, "f_group").toLowerCase().indexOf(query) !== -1 ||
					(query_digits && phone_digits.indexOf(query_digits) !== -1);
				if (!matched) return false;
			}
			return true;
		});
		var sort_value = sort_select.value;
		list.sort(function (a, b) {
			if (sort_value === "name_desc") return b.name.localeCompare(a.name, "ko");
			if (sort_value === "birth_asc" || sort_value === "birth_desc") {
				var a_birth = a.birth_date || "9999-12-31";
				var b_birth = b.birth_date || "9999-12-31";
				if (sort_value === "birth_asc") return a_birth < b_birth ? -1 : (a_birth > b_birth ? 1 : 0);
				var a_desc = a.birth_date || "0000-01-01";
				var b_desc = b.birth_date || "0000-01-01";
				return a_desc > b_desc ? -1 : (a_desc < b_desc ? 1 : 0);
			}
			if (sort_value === "birthday_soon") {
				return days_until_birthday(a.birth_date) - days_until_birthday(b.birth_date);
			}
			if (sort_value === "attendance_desc") return b.attendance_count - a.attendance_count;
			if (sort_value === "attendance_asc") return a.attendance_count - b.attendance_count;
			if (sort_value === "status") {
				var a_rank = a.approval_status === "approved" ? 1 : 0;
				var b_rank = b.approval_status === "approved" ? 1 : 0;
				if (a_rank !== b_rank) return a_rank - b_rank;
			}
			return a.name.localeCompare(b.name, "ko");
		});
		return list;
	}

	function render_roster() {
		refresh_family_options();
		var tbody = document.getElementById("visitor_rows");
		var list = filtered_visitors();
		var total = get_state().visitors.filter(function (v) { return !v.deleted_at && !is_tester(v); }).length;
		var counted = list.filter(function (v) { return !is_tester(v); }).length;
		var page_count = Math.max(1, Math.ceil(list.length / roster_page_size));
		if (roster_page >= page_count) roster_page = page_count - 1;
		if (roster_page < 0) roster_page = 0;
		var page_list = list.slice(roster_page * roster_page_size, (roster_page + 1) * roster_page_size);
		document.getElementById("result_count").textContent =
			"전체 " + total + "명 중 " + counted + "명" + (counted < list.length ? "(테스터 별도)" : "") + ", " + (roster_page + 1) + "/" + page_count + "쪽을 보여 줍니다.";
		var prev_button = document.getElementById("roster_prev");
		var next_button = document.getElementById("roster_next");
		if (prev_button) prev_button.disabled = roster_page === 0;
		if (next_button) next_button.disabled = roster_page >= page_count - 1;
		tbody.innerHTML = "";
		if (!list.length) {
			var empty_row = el("tr");
			var empty_cell = empty_with_links("td", "", "조건에 맞는 식구가 없습니다. 검색어나 필터를 바꿔 보세요.", [{ label: "검색·필터 초기화로 이동", focus_id: "filter_reset_button" }, { label: "새로 등록", href: "admin_register.html" }]);
			empty_cell.colSpan = 7;
			empty_row.appendChild(empty_cell);
			tbody.appendChild(empty_row);
			return;
		}
		page_list.forEach(function (visitor) {
			var row = el("tr");
			var name_cell = el("th");
			var name_line = name_cell.appendChild(el("span", "name_with_avatar"));
			name_line.append(make_avatar(avatar_person(visitor)), el("span", "", visitor.name));
			name_cell.scope = "row";
			row.appendChild(name_cell);
			row.appendChild(el("td", "cell_nowrap", visitor.birth_date ? format_date_ko(visitor.birth_date) : "미입력"));
			/* 개인정보 가리기 옵션(전부/일부/그대로)을 관리자 명단에도 적용합니다. */
			row.appendChild(el("td", "cell_nowrap", mask_phone_by_level(visitor.phone) || "미입력"));
			row.appendChild(el("td", "", family_of(visitor) || "미지정"));
			var status_cell = el("td");
			var chip = el("span",
				"status_chip" + (visitor.approval_status === "approved" ? " status_chip_approved" : ""),
				status_text(visitor));
			status_cell.appendChild(chip);
			row.appendChild(status_cell);
			row.appendChild(el("td", "", visitor.attendance_count + "회"));
			var action_cell = el("td");
			row_actions(action_cell).appendChild(make_button("수정", "row_button",
				visitor.name + " 정보 수정", function (event) {
					open_edit_dialog(visitor.id, event.currentTarget);
				}));
			if (visitor.approval_status !== "approved") {
				row_actions(action_cell).appendChild(make_button("승인하기", "row_button row_button_accent",
					visitor.name + " 승인하기", function () { set_approval(visitor.id, "approved"); }));
			} else {
				row_actions(action_cell).appendChild(make_button("승인 취소", "row_button",
					visitor.name + " 승인 대기로 되돌리기", function () { set_approval(visitor.id, "pending"); }));
			}
			/* 관리자 지정은 소유자만: 고른 분을 관리자 계정 화면으로 넘깁니다. */
			if (is_owner && visitor.approval_status === "approved" && !is_tester(visitor)) {
				var admin_label = visitor.is_admin ? "관리자 계정" : "관리자로 지정";
				row_actions(action_cell).appendChild(make_button(admin_label, "row_button", visitor.name + " " + admin_label, function () {
					location.href = "admin_accounts.html" + (visitor.is_admin ? "" : "#member=" + encodeURIComponent(visitor.id));
				}));
			}
			row_actions(action_cell).appendChild(make_button("삭제", "row_button row_button_danger",
				visitor.name + " 삭제", function (event) { ask_delete(visitor, event.currentTarget); }));
			row.appendChild(action_cell);
			tbody.appendChild(row);
		});
	}

	// 2. 승인 처리 -----------------------------------------------------------
	function focus_result() {
		var is_newcomer = !document.getElementById("newcomer_section").hidden;
		document.getElementById(is_newcomer ? "newcomer_count" : "result_count").focus();
	}

	// 신규 등록 확인: 승인을 기다리는 분만 최근 순으로 (admin_newcomer.html)
	function render_newcomers() {
		var list = document.getElementById("newcomer_list");
		var waiting = get_state().visitors.filter(function (v) { return !v.deleted_at && v.approval_status !== "approved" && !is_tester(v); })
			.sort(function (a, b) { return String(b.created_at || "").localeCompare(String(a.created_at || "")); });
		document.getElementById("newcomer_count").textContent = waiting.length ? "승인을 기다리는 분 " + waiting.length + "명" : "승인을 기다리는 분이 없습니다.";
		list.innerHTML = "";
		waiting.forEach(function (visitor) {
			var item = el("li", "admin_list_item");
			var title = el("p", "admin_list_title name_with_avatar");
			title.append(make_avatar(avatar_person(visitor)), el("span", "", visitor.name));
			item.appendChild(title);
			[["성별", visitor_profile_value(visitor, "f_gender") || "미입력"],
				["생년월일", visitor.birth_date ? format_date_ko(visitor.birth_date) : "미입력"],
				["전화번호", mask_phone_by_level(visitor.phone) || "미입력"],
				["소속 교회", visitor_profile_value(visitor, "f_church") || "미입력"]].forEach(function (pair) {
				item.appendChild(el("p", "admin_list_meta", pair[0] + ": " + pair[1]));
			});
			if (visitor.created_at) item.appendChild(el("p", "admin_list_meta", "등록 " + format_datetime_ko(visitor.created_at)));
			row_actions(item).appendChild(make_button("승인", "row_button row_button_accent", visitor.name + " 등록 승인", function () { set_approval(visitor.id, "approved"); }));
			row_actions(item).appendChild(make_button("거절", "row_button row_button_danger", visitor.name + " 등록 거절", function (event) { ask_delete(visitor, event.currentTarget, "등록을 거절하고 휴지통으로 보낼까요?"); }));
			list.appendChild(item);
		});
	}
	/* 휴지통으로 보내기: 식구 명단의 삭제와 신규 등록 거절이 함께 씁니다. */
	function ask_delete(visitor, opener, question) {
		ask_confirm(
			visitor.name + " 님" + (question ? "의 " + question : "을 휴지통으로 보낼까요?") + " 휴지통에서 다시 되돌릴 수 있습니다.",
			"휴지통으로 보내기",
			opener,
			function () {
				if (is_server) { server_change(visitor_path(visitor.id, "delete"), "POST", {}, visitor.name + " 님을 휴지통으로 보냈습니다. 30일 뒤 완전히 지워집니다.", focus_result); return; }
				delete_visitor(visitor.id);
				render_all();
				focus_result();
				set_status(visitor.name + " 님을 휴지통으로 보냈습니다.");
			});
	}
	function has_consent(visitor_id) {
		return consent_source().some(function (c) { return c.visitor_id === visitor_id && c.consent_type === "personal_info" && !c.withdrawn_at; });
	}
	function set_approval(visitor_id, approval_status) {
		var visitor = get_state().visitors.find(function (item) { return item.id === visitor_id; });
		if (!visitor) return;
		if (is_server) {
			var approve = approval_status === "approved";
			var send = function () {
				server_change(visitor_path(visitor_id, approve ? "approve" : "unapprove"), "POST", {},
					visitor.name + (approve ? " 님을 승인했습니다." : " 님을 승인 대기로 되돌렸습니다."), focus_result);
			};
			/* 엑셀로 넣은 분처럼 동의 기록이 없으면 한 번 더 확인합니다. */
			if (approve && !has_consent(visitor_id)) {
				ask_confirm(visitor.name + " 님은 개인정보 동의 기록이 없습니다. 동의를 받으셨으면 「동의 현황」에 먼저 기록해 주세요. 그래도 승인할까요?", "승인하기", document.activeElement, send, true);
				return;
			}
			send();
			return;
		}
		visitor.approval_status = approval_status;
		if (typeof save_state === "function") save_state();
		log_admin(approval_status === "approved" ? "visitor.approve" : "visitor.unapprove", visitor.name);
		render_roster();
		render_newcomers();
		focus_result();
		set_status(approval_status === "approved"
			? visitor.name + " 님을 승인했습니다."
			: visitor.name + " 님을 승인 대기로 되돌렸습니다.");
	}

	// 등록 항목 정의대로 입력 칸을 만듭니다. 등록 양식과 수정 대화상자가 함께 씁니다.
	function field_input_id(prefix, field) {
		return prefix + "_" + field.id;
	}

	function build_field_control(prefix, field, value) {
		var wrap = el("div", "field");
		var input_id = field_input_id(prefix, field);
		var label_text = field.label + (field.required ? " (필수)" : "");
		if (field.type === "checkbox") {
			var switch_label = el("label");
			switch_label.htmlFor = input_id;
			switch_label.appendChild(el("span", "", label_text));
			var checkbox = el("input");
			checkbox.type = "checkbox";
			checkbox.id = input_id;
			checkbox.name = field.id;
			checkbox.checked = value === true || value === "예";
			switch_label.appendChild(checkbox);
			wrap.appendChild(switch_label);
			return wrap;
		}
		var label = el("label", "", label_text);
		label.htmlFor = input_id;
		wrap.appendChild(label);
		var control;
		if (field.type === "select") {
			control = el("select");
			var blank = el("option", "", "고르지 않음");
			blank.value = "";
			control.appendChild(blank);
			String(field.options || "").split(",").forEach(function (option_text) {
				var trimmed = option_text.trim();
				if (!trimmed) return;
				var option = el("option", "", trimmed);
				option.value = trimmed;
				control.appendChild(option);
			});
			control.value = value || "";
		} else {
			control = el("input");
			control.type = field.type === "date" ? "date" : (field.type === "tel" ? "tel" : "text");
			control.value = value || "";
			if (field.id === "name") control.autocomplete = "name";
			if (field.id === "birth_date") control.autocomplete = "bday";
			if (field.id === "phone") {
				control.autocomplete = "tel";
				control.inputMode = "tel";
			}
		}
		control.id = input_id;
		control.name = field.id;
		if (field.required) control.required = true;
		wrap.appendChild(control);
		return wrap;
	}

	function read_field_values(prefix) {
		var values = {};
		aux.fields.forEach(function (field) {
			var control = document.getElementById(field_input_id(prefix, field));
			if (!control) return;
			values[field.id] = field.type === "checkbox" ? control.checked : control.value.trim();
		});
		return values;
	}

	/* 성별·국민증번호와, 관리자만 적는 직분 */
	function mount_admin_person(prefix, visitor) {
		var value = function (key) { return visitor ? visitor_profile_value(visitor, key) : ""; };
		mount_person_fields(document.getElementById(prefix + "_church_box"), prefix + "_person", value("f_gender"), value("f_citizen_no"));
		var field = el("div", "field");
		var label = el("label", "", "직분 (선택)");
		var input = el("input");
		var hint = el("p", "field_hint", "관리자만 적습니다. 예: 구역장, 부서장");
		input.type = "text";
		input.maxLength = 40;
		input.autocomplete = "off";
		label.htmlFor = input.id = prefix + "_position";
		hint.id = input.id + "_hint";
		input.setAttribute("aria-describedby", hint.id);
		input.value = value("f_position");
		field.append(label, input, hint);
		document.getElementById(prefix + "_person_box").appendChild(field);
	}
	function read_admin_person(prefix) {
		return Object.assign(read_person_fields(prefix + "_person"), { f_position: document.getElementById(prefix + "_position").value.trim() });
	}

	function render_register_fields() {
		var container = document.getElementById("register_fields");
		container.innerHTML = "";
		aux.fields.forEach(function (field) {
			container.appendChild(build_field_control("register", field, ""));
		});
		mount_church_field(container, "register_church");
		mount_admin_person("register", null);
	}

	document.getElementById("register_form").addEventListener("submit", function (event) {
		event.preventDefault();
		var values = read_field_values("register");
		values.church = read_church("register_church");
		values.person = read_admin_person("register");
		if (!values.name) {
			set_status("이름을 입력해 주세요.", "error");
			var name_input = document.getElementById("register_name");
			if (name_input) name_input.focus();
			return;
		}
		if (is_server) {
			var register_form = event.target;
			server_change("/api/admin/visitors", "POST", visitor_body(values), values.name + " 님을 등록했습니다.", function () { register_form.reset(); render_register_fields(); });
			return;
		}
		var visitor = register_visitor({
			name: values.name,
			birth_date: values.birth_date || "",
			phone: values.phone || ""
		});
		Object.assign(visitor, { f_church: values.church }, values.person);
		if (typeof save_state === "function") save_state();
		var meta = meta_of(visitor.id);
		meta.family_name = values.family_name || "";
		aux.fields.forEach(function (field) {
			if (!field.builtin && values[field.id] !== undefined) {
				meta.custom[field.id] = values[field.id];
			}
		});
		save_aux();
		event.target.reset();
		render_register_fields();
		render_all();
		set_status(visitor.name + " 님을 등록했습니다.");
	});

	// 2. 행 수정 대화상자 -----------------------------------------------------
	var edit_dialog = document.getElementById("edit_dialog");

	function open_dialog(dialog, opener) {
		last_opener = opener || document.activeElement;
		if (typeof dialog.showModal === "function") {
			if (!dialog.open) dialog.showModal();
		} else {
			dialog.setAttribute("open", "");
		}
		var first = dialog.querySelector("input, select, button");
		if (first) first.focus();
	}

	function close_dialog(dialog) {
		if (typeof dialog.close === "function" && dialog.open) {
			dialog.close();
		} else {
			dialog.removeAttribute("open");
		}
		if (last_opener && document.contains(last_opener)) last_opener.focus();
	}

	function open_edit_dialog(visitor_id, opener) {
		var visitor = get_state().visitors.find(function (item) { return item.id === visitor_id; });
		if (!visitor) return;
		editing_visitor_id = visitor_id;
		document.getElementById("edit_dialog_title").textContent = visitor.name + " 님 정보 수정";
		var container = document.getElementById("edit_fields");
		container.innerHTML = "";
		var meta = meta_of(visitor.id);
		aux.fields.forEach(function (field) {
			var value = "";
			if (field.id === "name") value = visitor.name;
			else if (field.id === "birth_date") value = visitor.birth_date;
			else if (field.id === "phone") value = visitor.phone;
			else if (field.id === "family_name") value = family_of(visitor);
			else if (is_server) value = (visitor.profile_data || {})[field.id];
			else value = meta.custom[field.id];
			container.appendChild(build_field_control("edit", field, value));
		});
		mount_church_field(container, "edit_church", visitor_profile_value(visitor, "f_church"));
		mount_admin_person("edit", visitor);
		document.getElementById("edit_status").value = visitor.approval_status;
		open_dialog(edit_dialog, opener);
	}

	document.getElementById("edit_form").addEventListener("submit", function (event) {
		event.preventDefault();
		var visitor = get_state().visitors.find(function (item) { return item.id === editing_visitor_id; });
		if (!visitor) return;
		var values = read_field_values("edit");
		values.church = read_church("edit_church");
		values.person = read_admin_person("edit");
		if (!values.name) {
			set_status("이름을 입력해 주세요.", "error");
			return;
		}
		var new_status = document.getElementById("edit_status").value;
		var status_changed = new_status !== visitor.approval_status;
		if (is_server) {
			var is_approve = new_status === "approved";
			var body = visitor_body(values);
			var finish = function () {
				close_dialog(edit_dialog);
				server_change(visitor_path(visitor.id), "PATCH", body, visitor.name + " 님 정보를 저장했습니다.", function () {
					focus_result();
					if (status_changed) set_approval(visitor.id, is_approve ? "approved" : "pending");
				});
			};
			finish();
			return;
		}
		update_visitor(visitor.id, Object.assign({}, values.person, {
			name: values.name,
			birth_date: values.birth_date !== undefined ? values.birth_date : visitor.birth_date,
			phone: values.phone !== undefined ? values.phone : visitor.phone,
			f_church: values.church || visitor.f_church,
			approval_status: new_status
		}));
		var meta = meta_of(visitor.id);
		if (values.family_name !== undefined) meta.family_name = values.family_name;
		aux.fields.forEach(function (field) {
			if (!field.builtin && values[field.id] !== undefined) {
				meta.custom[field.id] = values[field.id];
			}
		});
		save_aux();
		if (status_changed) {
			log_admin(new_status === "approved" ? "visitor.approve" : "visitor.unapprove", visitor.name);
		}
		close_dialog(edit_dialog);
		render_all();
		document.getElementById("result_count").focus();
		set_status(visitor.name + " 님 정보를 저장했습니다.");
	});

	document.getElementById("edit_cancel_button").addEventListener("click", function () {
		close_dialog(edit_dialog);
	});

	document.getElementById("edit_reissue_button").addEventListener("click", function (event) {
		var visitor = get_state().visitors.find(function (item) { return item.id === editing_visitor_id; });
		if (!visitor) return;
		ask_confirm(
			visitor.name + " 님의 QR을 새로 발급할까요? 예전 QR은 더 이상 쓸 수 없습니다.",
			"QR 다시 발급하기",
			event.currentTarget,
			function () {
				reissue_token(visitor.id);
				render_audit();
				set_status(visitor.name + " 님의 QR을 새로 발급했습니다.");
			});
	});

	// Esc 키로 닫아도 초점이 열었던 버튼으로 돌아갑니다.
	edit_dialog.addEventListener("close", function () {
		if (last_opener && document.contains(last_opener)) last_opener.focus();
	});

	// 중복 등록 합치기 --------------------------------------------------------
	/* 이름이 같고 생년월일이 어긋나지 않는 두 분씩 짝지어 보여 줍니다. 서버도 같은 기준으로 다시 확인합니다. */
	function merge_pairs() {
		var by_name = {};
		get_state().visitors.forEach(function (visitor) {
			if (visitor.deleted_at || is_tester(visitor)) return;
			var key = visitor.name.replace(/\s/g, "").toLowerCase();
			(by_name[key] = by_name[key] || []).push(visitor);
		});
		var pairs = [];
		Object.keys(by_name).sort().forEach(function (key) {
			by_name[key].forEach(function (a, i) {
				by_name[key].slice(i + 1).forEach(function (b) {
					if (a.birth_date && b.birth_date && a.birth_date !== b.birth_date) return;
					pairs.push(b.attendance_count > a.attendance_count ? [b, a] : [a, b]);
				});
			});
		});
		return pairs;
	}

	function merge_done() {
		var title = document.querySelector("main h1"); /* 구역 제목은 이 화면에서 숨겨져 초점을 받지 못합니다. */
		title.tabIndex = -1;
		title.focus();
	}

	function merge_visitors(keep, drop) {
		if (is_server) {
			server_change(visitor_path(keep.id, "merge"), "POST", { from_id: drop.id }, keep.name + " 님의 등록을 하나로 합쳤습니다.", merge_done);
			return;
		}
		get_state().logs.forEach(function (log) { if (log.visitor_id === drop.id) log.visitor_id = keep.id; });
		keep.attendance_count += drop.attendance_count;
		drop.attendance_count = 0;
		keep.birth_date = keep.birth_date || drop.birth_date;
		keep.phone = keep.phone || drop.phone;
		log_admin("visitor.merge", keep.name);
		delete_visitor(drop.id);
		render_all();
		merge_done();
		set_status(keep.name + " 님의 등록을 하나로 합쳤습니다.");
	}

	function render_merge() {
		var list = document.getElementById("merge_list");
		list.innerHTML = "";
		var pairs = merge_pairs();
		if (!pairs.length) {
			list.appendChild(el("p", "admin_hint", "중복으로 보이는 등록이 없습니다."));
			return;
		}
		pairs.forEach(function (pair, index) {
			var same_birth = pair[0].birth_date && pair[0].birth_date === pair[1].birth_date;
			var card = el("fieldset", "admin_card");
			card.appendChild(el("legend", "", pair[0].name));
			card.appendChild(el("p", "admin_hint", same_birth ? "이름과 생년월일이 같습니다. 남길 쪽을 고르세요." : "이름만 같습니다. 동명이인일 수 있으니 본인에게 확인한 뒤 합쳐 주세요."));
			pair.forEach(function (visitor, side) {
				var label = el("label", "choice_item");
				var radio = el("input");
				radio.type = "radio";
				radio.name = "merge_keep_" + index;
				radio.value = visitor.id;
				radio.checked = side === 0;
				label.appendChild(radio);
				label.appendChild(el("span", "", [
					"생년월일 " + (visitor.birth_date || "없음"),
					"전화번호 " + (visitor.phone ? mask_phone_by_level(visitor.phone) : "없음"),
					[group_of(visitor), visitor_zone(visitor)].filter(function (x, i, all) { return x && all.indexOf(x) === i; }).join(" ") || "소속 없음",
					"출석 " + visitor.attendance_count + "회",
					visitor.approval_status === "approved" ? "승인" : "승인 대기"
				].join(" · ")));
				card.appendChild(label);
			});
			var buttons = el("div", "button_row");
			buttons.appendChild(make_button("하나로 합치기", "primary_button", pair[0].name + " 님의 두 등록을 하나로 합치기", function (event) {
				var keep_first = card.querySelector("input:checked").value === pair[0].id;
				var keep = pair[keep_first ? 0 : 1], drop = pair[keep_first ? 1 : 0];
				ask_confirm(keep.name + " 님의 두 등록을 합칠까요? 출석 " + keep.attendance_count + "회인 쪽을 남기고, 출석 " + drop.attendance_count + "회인 쪽은 휴지통으로 옮깁니다. 합친 출석 기록은 다시 나눌 수 없습니다.",
					"합치기", event.currentTarget, function () { merge_visitors(keep, drop); });
			}));
			card.appendChild(buttons);
			list.appendChild(card);
		});
	}

	// 공통 확인 대화상자 ------------------------------------------------------
	var confirm_dialog = document.getElementById("confirm_dialog");

	/* is_safe: 승인처럼 지우거나 끊는 일이 아니면 true. 빨간 버튼은 되돌리기 어려운 일에만 씁니다. */
	function ask_confirm(message, yes_label, opener, callback, is_safe) {
		document.getElementById("confirm_yes_button").classList.toggle("danger_button", !is_safe);
		document.getElementById("confirm_yes_button").classList.toggle("primary_button", Boolean(is_safe));
		document.getElementById("confirm_message").textContent = message;
		document.getElementById("confirm_yes_button").textContent = yes_label;
		confirm_callback = callback;
		open_dialog(confirm_dialog, opener);
		document.getElementById("confirm_no_button").focus();
	}

	document.getElementById("confirm_yes_button").addEventListener("click", function () {
		var callback = confirm_callback;
		confirm_callback = null;
		close_dialog(confirm_dialog);
		if (callback) callback();
	});

	confirm_dialog.addEventListener("close", function () {
		if (last_opener && document.contains(last_opener)) last_opener.focus();
	});

	document.getElementById("confirm_no_button").addEventListener("click", function () {
		confirm_callback = null;
		close_dialog(confirm_dialog);
	});

	// 3. 휴지통 복구 ----------------------------------------------------------
	function render_trash() {
		var tbody = document.getElementById("trash_rows");
		var deleted = get_state().visitors.filter(function (v) { return v.deleted_at; });
		tbody.innerHTML = "";
		if (!deleted.length) {
			var empty_row = el("tr");
			var empty_cell = el("td", "", "휴지통이 비어 있습니다.");
			empty_cell.colSpan = 4;
			empty_row.appendChild(empty_cell);
			tbody.appendChild(empty_row);
			return;
		}
		deleted.forEach(function (visitor) {
			var row = el("tr");
			var name_cell = el("th", "", visitor.name);
			name_cell.scope = "row";
			row.appendChild(name_cell);
			row.appendChild(el("td", "", family_of(visitor) || "미지정"));
			row.appendChild(el("td", "", format_datetime_ko(visitor.deleted_at)));
			var action_cell = el("td");
			row_actions(action_cell).appendChild(make_button("복구하기", "row_button row_button_accent",
				visitor.name + " 복구하기", function () {
					if (is_server) { server_change(visitor_path(visitor.id, "restore"), "POST", {}, visitor.name + " 님을 명단으로 되돌렸습니다."); return; }
					restore_visitor(visitor.id);
					render_all();
					document.getElementById("result_count").focus();
					set_status(visitor.name + " 님을 명단으로 되돌렸습니다.");
				}));
			row_actions(action_cell).appendChild(make_button("완전 삭제", "row_button row_button_danger",
				visitor.name + " 완전 삭제", function (event) {
					ask_confirm(
						visitor.name + " 님을 완전히 삭제할까요? 이 작업은 되돌릴 수 없습니다.",
						"완전히 삭제하기",
						event.currentTarget,
						function () {
							if (is_server) { server_change(visitor_path(visitor.id), "DELETE", {}, visitor.name + " 님을 완전히 삭제했습니다."); return; }
							var visitors = get_state().visitors;
							var index = visitors.findIndex(function (item) { return item.id === visitor.id; });
							if (index !== -1) visitors.splice(index, 1);
							delete aux.visitor_meta[visitor.id];
							save_aux();
							if (typeof save_state === "function") save_state();
							log_admin("visitor.purge", visitor.name);
							render_all();
							set_status(visitor.name + " 님을 완전히 삭제했습니다.");
						});
				}));
			row.appendChild(action_cell);
			tbody.appendChild(row);
		});
	}

	// 4. 감사 로그 보기 -------------------------------------------------------
	function audit_group(action) {
		if (action.indexOf("event.") === 0 || action.indexOf("place.") === 0) return "event";
		if (action === "org.login_methods" || action === "org.setup") return "account";
		if (action.indexOf("org.") === 0) return "branding";
		if (action.indexOf("field.") === 0) return "field";
		if (action.indexOf("branding.") === 0 || action.indexOf("stamp.") === 0 || action.indexOf("season_band.") === 0 || action.indexOf("theme_palette.") === 0 || action.indexOf("icon.") === 0 || action.indexOf("flag.") === 0 || action.indexOf("operation.") === 0 || action === "organization.update") return "branding";
		if (action.indexOf("print.") === 0) return "print";
		if (action.indexOf("csv.") === 0) return "csv";
		if (action === "visitor.approve" || action === "visitor.unapprove" || action.indexOf("visitor.change_") === 0) return "approval";
		if (action.indexOf("admin.") === 0) return "account";
		return "visitor";
	}

	function render_audit() {
		var tbody = document.getElementById("audit_rows");
		if (!tbody) return;
		var group = document.getElementById("audit_filter").value;
		var query = document.getElementById("audit_search").value.trim().toLowerCase();
		var logs = (get_state().audit_logs || []).filter(function (log) {
			if (group !== "all" && audit_group(log.action) !== group) return false;
			if (query && String(log.target_label || "").toLowerCase().indexOf(query) === -1) return false;
			return true;
		});
		tbody.innerHTML = "";
		/* 기록이 없으면 가로로 넓은 표 대신 안내 한 줄만 보여 줍니다(좁은 화면에서 안내 글이 표 밖으로 잘리던 문제). */
		var audit_wrap = tbody.closest(".table_wrap");
		if (audit_wrap) audit_wrap.hidden = !logs.length;
		document.getElementById("audit_count").textContent = logs.length
			? "기록 " + logs.length + "건을 보여 줍니다."
			: "아직 기록이 없습니다. 등록·수정 같은 작업을 하면 여기에 남습니다.";
		if (!logs.length) return;
		logs.forEach(function (log) {
			var row = el("tr");
			row.appendChild(el("td", "cell_nowrap", format_datetime_ko(log.created_at)));
			row.appendChild(el("td", "", audit_labels[log.action] || log.action));
			row.appendChild(el("td", "", (log.target_label || "-") + (log.detail ? " · " + audit_detail_text(log.detail) : "")));
			row.appendChild(el("td", "", log.actor_name || "관리자"));
			tbody.appendChild(row);
		});
	}

	// 5. 행사·장소·반복 일정 관리 ---------------------------------------------
	// 행사 본 목록은 스캐너도 볼 수 있게 store.js 상태(events)에도 함께 맞춥니다.
	function sync_events_to_store() {
		var state = get_state();
		state.events = aux.events.map(function (event_item) {
			return {
				id: event_item.id, name: event_item.name, date: event_item.date, stamp_id: event_item.stamp_id || "",
				time: event_item.time || "", end_time: event_item.end_time || "", place_id: event_item.place_id || "",
				repeat: event_item.repeat || "none", repeat_until: event_item.repeat_until || "", weekdays: event_item.weekdays || []
			};
		});
		if (typeof save_state === "function") save_state();
	}

	function merge_store_events() {
		var known = {};
		aux.events.forEach(function (event_item) { known[event_item.id] = true; });
		(get_state().events || []).forEach(function (event_item) {
			if (!known[event_item.id]) {
				aux.events.push({
					id: event_item.id,
					name: event_item.name,
					date: event_item.date,
					time: event_item.time || "",
					end_time: event_item.end_time || "",
					place_id: event_item.place_id !== undefined ? event_item.place_id : (aux.places.length ? aux.places[0].id : ""),
					repeat: "none",
					repeat_until: "",
					weekdays: [],
					stamp_id: event_item.stamp_id || ""
				});
			}
		});
	}

	function place_name(place_id) {
		var place = aux.places.find(function (item) { return item.id === place_id; });
		return place ? place.name : "장소 미지정";
	}

	function repeat_text(event_item) {
		if (event_item.repeat === "daily") return "매일 반복";
		if (event_item.repeat === "monthly") return "매월 같은 날 반복";
		if (event_item.repeat === "weekly") {
			var days = (event_item.weekdays || []).slice().sort().map(function (day) {
				return weekday_labels[day] + "요일";
			});
			return days.length ? "매주 " + days.join("·") + " 반복" : "매주 반복";
		}
		return "반복 없음";
	}

	// 오늘 이후 다음 일정 날짜를 최대 개수만큼 계산합니다.
	function next_occurrences(event_item, limit) {
		var start = parse_date_parts(event_item.date);
		if (!start) return [];
		var until = parse_date_parts(event_item.repeat_until);
		var until_date = until ? new Date(until.year, until.month - 1, until.day) : null;
		var now = new Date();
		var today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
		var results = [];
		var cursor = new Date(start.year, start.month - 1, start.day);
		var guard = 0;
		while (results.length < limit && guard < 400) {
			guard++;
			if (until_date && cursor > until_date) break;
			var matches = true;
			if (event_item.repeat === "weekly" && event_item.weekdays && event_item.weekdays.length) {
				matches = event_item.weekdays.indexOf(cursor.getDay()) !== -1;
			}
			if (matches && cursor >= today) results.push(new Date(cursor));
			if (event_item.repeat === "none") break;
			if (event_item.repeat === "daily") cursor.setDate(cursor.getDate() + 1);
			else if (event_item.repeat === "weekly") cursor.setDate(cursor.getDate() + 1);
			else if (event_item.repeat === "monthly") cursor.setMonth(cursor.getMonth() + 1);
			else break;
		}
		return results;
	}

	function format_occurrence(date, time) {
		var text = date.getFullYear() + "년 " + (date.getMonth() + 1) + "월 " + date.getDate() +
			"일 (" + weekday_labels[date.getDay()] + ")";
		if (time) text += " " + time;
		return text;
	}

	/* 고를 수 있는 장소. 실제 계정이면 서버의 장소만 쓰고, 인쇄용 QR에는 서버가 아는 장소 토큰을 담습니다. */
	function selectable_places() {
		if (!admin_session_is_server()) return aux.places;
		return (server_admin_data().places || []).map(function (place) {
			return { id: place.id, name: place.name, title: place.qr_title || "", notice: place.qr_notice || "", qr_text: place_checkin_url(place.place_token),
				address: place.address || "", note: place.note || "", allow_any_time: place.allow_any_time === true };
		});
	}

	function refresh_place_selects() {
		["event_place", "print_place"].forEach(function (select_id) {
			var select = document.getElementById(select_id);
			var selected = select.value;
			select.innerHTML = "";
			if (select_id === "event_place") {
				var blank = el("option", "", "장소 미지정");
				blank.value = "";
				select.appendChild(blank);
			}
			var choices = selectable_places();
			choices.forEach(function (place) {
				var option = el("option", "", place.name);
				option.value = place.id;
				select.appendChild(option);
			});
			select.value = selected;
			if (select_id === "print_place" && !select.value && choices.length) {
				select.value = choices[0].id;
			}
		});
		var event_select = document.getElementById("print_event");
		var selected_event = event_select.value;
		event_select.innerHTML = "";
		var no_event = el("option", "", "행사 표시 없음");
		no_event.value = "";
		event_select.appendChild(no_event);
		aux.events.forEach(function (event_item) {
			var option = el("option", "", event_item.name + " · " + format_date_ko(event_item.date));
			option.value = event_item.id;
			event_select.appendChild(option);
		});
		event_select.value = selected_event;
	}

	/* 실제 계정: 예배 일정·행사를 서버에 저장합니다. 스캐너의 행사 목록과 장소 QR 출석이 이 일정을 씁니다. */
	function server_admin_data() {
		try { return JSON.parse(sessionStorage.getItem(admin_data_key) || "{}"); } catch (error) { return {}; }
	}

	function render_server_events(list) {
		var data = server_admin_data();
		var schedules = data.schedules || [];
		var events = (data.events || []).filter(function (item) { return !item.schedule_id; });
		var places = data.places || [];
		/* 저장된 도장을 고르는 칸. 고르면 바로 서버에 저장합니다. */
		var add_stamp_field = function (item, row, save) {
			var wrap = el("div", "field event_stamp_field");
			var label = el("label", "", row.name + " 출석 도장");
			label.htmlFor = "event_stamp_" + row.id;
			var select = el("select");
			select.id = "event_stamp_" + row.id;
			fill_stamp_options(select, row.stamp_id || "");
			select.addEventListener("change", function () {
				var stamp_id = select.value;
				save(stamp_id).then(admin_load_server_data).then(function () {
					render_events();
					set_status("「" + row.name + "」 도장을 " + stamp_name(stamp_id) + "(으)로 정했습니다.");
				}).catch(function (error) {
					select.value = row.stamp_id || "";
					set_status(error.message, "error");
				});
			});
			wrap.append(label, select);
			item.appendChild(wrap);
		};
		var place_text = function (id) {
			var place = places.find(function (item) { return item.id === id; });
			return place ? place.name : "장소 미지정";
		};
		if (!schedules.length && !events.length) {
			list.appendChild(empty_with_links("li", "admin_list_empty", "서버에 등록된 예배·행사가 없습니다.", [{ label: "행사 추가 양식으로", focus_id: "event_name" }]));
			return;
		}
		schedules.forEach(function (row) {
			var item = el("li", "admin_list_item");
			item.appendChild(el("p", "admin_list_title", row.name));
			item.appendChild(el("p", "admin_list_meta", schedule_text(row) + " " + row.start_time + "~" + row.end_time + " · " + place_text(row.place_id)
				+ (row.starts_on ? " · " + format_date_ko(row.starts_on) + "부터" : "") + (row.ends_on ? " · " + format_date_ko(row.ends_on) + "까지" : "")));
			add_stamp_field(item, row, function (stamp_id) {
				return admin_api("/api/admin/schedules", { method: "POST", body: Object.assign({}, row, { stamp_id: stamp_id || null }) });
			});
			row_actions(item).appendChild(make_button("수정", "row_button", row.name + " " + schedule_text(row) + " 일정 수정", function () { start_edit_schedule(row); }));
			row_actions(item).appendChild(make_button("삭제", "row_button row_button_danger", row.name + " " + schedule_text(row) + " 일정 삭제", function (event) {
				ask_confirm("「" + row.name + "」 " + schedule_text(row) + " 일정을 삭제할까요? 지난 출석 기록은 남습니다.", "일정 삭제하기", event.currentTarget, function () {
					admin_api("/api/admin/schedules/" + encodeURIComponent(row.id), { method: "DELETE" }).then(admin_load_server_data).then(function () {
						render_events();
						set_status("「" + row.name + "」 일정을 삭제했습니다.");
					}).catch(function (error) { set_status(error.message, "error"); });
				});
			}));
			list.appendChild(item);
		});
		events.forEach(function (row) {
			var item = el("li", "admin_list_item");
			item.appendChild(el("p", "admin_list_title", row.name));
			item.appendChild(el("p", "admin_list_meta", format_datetime_ko(row.starts_at) + " · " + place_text(row.place_id) + " · 반복 없음"));
			add_stamp_field(item, row, function (stamp_id) {
				return admin_api("/api/admin/events/" + encodeURIComponent(row.id) + "/stamp", { method: "PATCH", body: { stamp_id: stamp_id || null } });
			});
			row_actions(item).appendChild(make_button("수정", "row_button", row.name + " 행사 수정", function () { start_edit_server_event(row); }));
			row_actions(item).appendChild(make_button("삭제", "row_button row_button_danger", row.name + " 행사 삭제", function (event) {
				ask_confirm("「" + row.name + "」 행사를 삭제할까요? 지난 출석 기록은 남습니다.", "행사 삭제하기", event.currentTarget, function () {
					admin_api("/api/admin/events/" + encodeURIComponent(row.id), { method: "DELETE" }).then(admin_load_server_data).then(function () {
						render_events();
						set_status("「" + row.name + "」 행사를 삭제했습니다.");
					}).catch(function (error) { set_status(error.message, "error"); });
				});
			}));
			list.appendChild(item);
		});
	}

	function schedule_text(row) {
		return row.repeat_kind === "monthly" ? "매월 " + row.month_day + "일" : "매주 " + weekday_labels[row.weekday] + "요일";
	}

	/* 한 번만 있는 행사를 양식으로 불러와 고칩니다(한국 시간). */
	var editing_server_event = null;
	function start_edit_server_event(row) {
		reset_event_form();
		editing_server_event = row;
		var kst_text = function (iso) { return new Date(new Date(iso).getTime() + 9 * 3600000).toISOString(); };
		document.getElementById("event_name").value = row.name;
		document.getElementById("event_date").value = kst_text(row.starts_at).slice(0, 10);
		document.getElementById("event_time").value = kst_text(row.starts_at).slice(11, 16);
		document.getElementById("event_end_time").value = row.ends_at ? kst_text(row.ends_at).slice(11, 16) : "";
		document.getElementById("event_place").value = row.place_id || "";
		document.getElementById("event_repeat").value = "none";
		document.getElementById("event_repeat").disabled = true;
		fill_stamp_options(document.getElementById("event_stamp"), row.stamp_id || "");
		document.getElementById("event_form_legend").textContent = "행사 수정";
		document.getElementById("event_submit_button").textContent = "수정 저장하기";
		document.getElementById("event_cancel_button").hidden = false;
		document.getElementById("event_name").focus();
	}

	/* 반복 일정 하나를 양식으로 불러와 고칩니다. 반복 방식은 바꿀 수 없습니다. */
	var editing_schedule = null;
	var editing_schedule_date = "";
	function start_edit_schedule(row) {
		reset_event_form();
		editing_schedule = row;
		var today = new Date();
		if (row.repeat_kind === "monthly") {
			for (var guard = 0; guard < 62 && today.getDate() !== row.month_day; guard++) today.setDate(today.getDate() + 1);
		} else {
			today.setDate(today.getDate() + (row.weekday - today.getDay() + 7) % 7);
		}
		var two = function (number) { return String(number).padStart(2, "0"); };
		document.getElementById("event_name").value = row.name;
		/* 시작일을 정하지 않은 일정은 다음 회차 날짜를 보여 주고, 그대로 두면 시작일 없이 저장합니다. */
		editing_schedule_date = row.starts_on || today.getFullYear() + "-" + two(today.getMonth() + 1) + "-" + two(today.getDate());
		document.getElementById("event_date").value = editing_schedule_date;
		document.getElementById("event_repeat_until").value = row.ends_on || "";
		document.getElementById("event_time").value = row.start_time;
		document.getElementById("event_end_time").value = row.end_time;
		document.getElementById("event_place").value = row.place_id || "";
		document.getElementById("event_repeat").value = row.repeat_kind === "monthly" ? "monthly" : "weekly";
		document.getElementById("event_repeat").disabled = true;
		fill_stamp_options(document.getElementById("event_stamp"), row.stamp_id || "");
		document.querySelectorAll("input[name='event_weekday']").forEach(function (checkbox) {
			checkbox.type = "radio"; // 일정 하나는 요일도 하나입니다.
			checkbox.checked = row.repeat_kind !== "monthly" && Number(checkbox.value) === row.weekday;
		});
		document.getElementById("event_form_legend").textContent = "일정 수정";
		document.getElementById("event_submit_button").textContent = "수정 저장하기";
		document.getElementById("event_cancel_button").hidden = false;
		document.getElementById("event_name").focus();
	}

	function save_server_event(data) {
		if (!data.time || (data.repeat !== "none" && !data.end_time)) {
			set_status(data.repeat === "none" ? "시작 시각을 입력해 주세요." : "시작 시각과 끝 시각을 입력해 주세요.", "error");
			document.getElementById(data.time ? "event_end_time" : "event_time").focus();
			return;
		}
		var button = document.getElementById("event_submit_button");
		button.disabled = true;
		var saving;
		var day_of_date = new Date(data.date + "T00:00:00Z");
		if (editing_schedule) {
			saving = admin_api("/api/admin/schedules", { method: "POST", body: Object.assign({}, editing_schedule, {
				name: data.name, weekday: data.repeat === "monthly" ? day_of_date.getUTCDay() : data.weekdays[0], start_time: data.time, end_time: data.end_time, place_id: data.place_id || null, stamp_id: data.stamp_id || null,
				month_day: data.repeat === "monthly" ? day_of_date.getUTCDate() : null,
				starts_on: data.date === editing_schedule_date ? editing_schedule.starts_on : data.date, ends_on: data.repeat_until || null
			}) });
		} else if (data.repeat === "none") {
			var starts_at = new Date(data.date + "T" + data.time + ":00+09:00");
			var ends_at = data.end_time ? new Date(data.date + "T" + data.end_time + ":00+09:00") : null;
			if (ends_at && ends_at <= starts_at) ends_at = new Date(ends_at.getTime() + 86400000);
			saving = admin_api("/api/admin/events" + (editing_server_event ? "/" + encodeURIComponent(editing_server_event.id) : ""), { method: editing_server_event ? "PATCH" : "POST", body: {
				name: data.name, starts_at: starts_at.toISOString(), ends_at: ends_at ? ends_at.toISOString() : null, place_id: data.place_id || null, stamp_id: data.stamp_id || null
			} });
		} else {
			/* 서버 일정은 요일마다 하나입니다. 매일이면 일곱 개를 만듭니다. */
			var is_monthly = data.repeat === "monthly";
			var days = is_monthly ? [day_of_date.getUTCDay()] : data.repeat === "daily" ? [0, 1, 2, 3, 4, 5, 6] : data.weekdays;
			saving = days.reduce(function (chain, day) {
				return chain.then(function () {
					return admin_api("/api/admin/schedules", { method: "POST", body: {
						name: data.name, weekday: day, start_time: data.time, end_time: data.end_time, place_id: data.place_id || null, stamp_id: data.stamp_id || null,
						repeat_kind: is_monthly ? "monthly" : "weekly", month_day: is_monthly ? day_of_date.getUTCDate() : null,
						starts_on: data.date, ends_on: data.repeat_until || null
					} });
				});
			}, Promise.resolve());
		}
		var failed = null;
		saving.catch(function (error) { failed = error; }).then(admin_load_server_data).catch(function (error) { failed = failed || error; }).then(function () {
			button.disabled = false;
			render_events(); // 요일 여러 개 가운데 일부만 저장됐어도 실제 서버 내용이 보입니다.
			if (failed) { set_status(failed.message, "error"); return; }
			reset_event_form();
			set_status("「" + data.name + "」을(를) 서버에 저장했습니다. 스캐너에서 고를 수 있습니다.");
		});
	}

	function render_events() {
		refresh_place_selects();
		var list = document.getElementById("event_list");
		list.innerHTML = "";
		if (admin_session_is_server()) { render_server_events(list); return; }
		if (!aux.events.length) {
			list.appendChild(empty_with_links("li", "admin_list_empty", "아직 행사가 없습니다.", [{ label: "행사 추가 양식으로", focus_id: "event_name" }]));
			return;
		}
		aux.events.forEach(function (event_item) {
			var item = el("li", "admin_list_item");
			item.appendChild(el("p", "admin_list_title", event_item.name));
			var meta_text = format_date_ko(event_item.date) +
				(event_item.time ? " " + describe_event_time(event_item) : "") +
				" · " + place_name(event_item.place_id) + " · " + repeat_text(event_item);
			if (event_item.repeat !== "none" && event_item.repeat_until) {
				meta_text += " · " + format_date_ko(event_item.repeat_until) + "까지";
			}
			item.appendChild(el("p", "admin_list_meta", meta_text));
			var upcoming = next_occurrences(event_item, 3);
			item.appendChild(el("p", "admin_list_meta", upcoming.length
				? "다음 일정: " + upcoming.map(function (date) {
					return format_occurrence(date, describe_event_time(event_item));
				}).join(", ")
				: "다음 일정: 없습니다. 날짜나 반복 종료일을 확인해 주세요."));
			var stamp_wrap = el("div", "field event_stamp_field");
			var stamp_label = el("label", "", event_item.name + " 출석 도장");
			stamp_label.htmlFor = "event_stamp_" + event_item.id;
			stamp_wrap.appendChild(stamp_label);
			var stamp_select = el("select");
			stamp_select.id = "event_stamp_" + event_item.id;
			fill_stamp_options(stamp_select, event_item.stamp_id || "");
			stamp_select.addEventListener("change", function () {
				event_item.stamp_id = stamp_select.value;
				save_aux(); sync_events_to_store();
				log_admin("event.stamp", event_item.name + " · " + stamp_name(stamp_select.value));
				set_status("「" + event_item.name + "」 행사 도장을 " + stamp_name(stamp_select.value) + "(으)로 정했습니다.");
				render_events();
			});
			stamp_wrap.appendChild(stamp_select);
			var picked_stamp = aux.stamps.find(function (item2) { return item2.id === event_item.stamp_id; });
			if (picked_stamp) stamp_wrap.appendChild(stamp_preview(picked_stamp));
			item.appendChild(stamp_wrap);
			row_actions(item).appendChild(make_button("수정", "row_button",
				event_item.name + " 행사 수정", function () { start_edit_event(event_item.id); }));
			row_actions(item).appendChild(make_button("삭제", "row_button row_button_danger",
				event_item.name + " 행사 삭제", function (event) {
					ask_confirm(
						"「" + event_item.name + "」 행사를 삭제할까요?",
						"행사 삭제하기",
						event.currentTarget,
						function () {
							aux.events = aux.events.filter(function (item2) { return item2.id !== event_item.id; });
							save_aux();
							sync_events_to_store();
							log_admin("event.delete", event_item.name);
							render_events();
							set_status("「" + event_item.name + "」 행사를 삭제했습니다.");
						});
				}));
			list.appendChild(item);
		});
	}

	function build_weekday_checkboxes() {
		var row = document.getElementById("weekday_row");
		row.innerHTML = "";
		weekday_labels.forEach(function (label, day) {
			var wrap = el("label", "weekday_item");
			var checkbox = el("input");
			checkbox.type = "checkbox";
			checkbox.name = "event_weekday";
			checkbox.value = String(day);
			wrap.appendChild(checkbox);
			wrap.appendChild(el("span", "", label + "요일"));
			row.appendChild(wrap);
		});
	}

	function reset_event_form() {
		editing_event_id = null;
		editing_schedule = null;
		editing_server_event = null;
		document.getElementById("event_repeat").disabled = false;
		document.querySelectorAll("input[name='event_weekday']").forEach(function (input) { input.type = "checkbox"; });
		document.getElementById("event_form").reset();
		document.getElementById("event_form_legend").textContent = "행사 추가";
		document.getElementById("event_submit_button").textContent = "행사 추가하기";
		document.getElementById("event_cancel_button").hidden = true;
		fill_stamp_options(document.getElementById("event_stamp"), "");
	}

	function start_edit_event(event_id) {
		var event_item = aux.events.find(function (item) { return item.id === event_id; });
		if (!event_item) return;
		editing_event_id = event_id;
		document.getElementById("event_name").value = event_item.name;
		document.getElementById("event_date").value = event_item.date;
		document.getElementById("event_time").value = event_item.time || "";
		document.getElementById("event_end_time").value = event_item.end_time || "";
		document.getElementById("event_place").value = event_item.place_id || "";
		document.getElementById("event_repeat").value = event_item.repeat || "none";
		fill_stamp_options(document.getElementById("event_stamp"), event_item.stamp_id || "");
		document.getElementById("event_repeat_until").value = event_item.repeat_until || "";
		document.querySelectorAll("input[name='event_weekday']").forEach(function (checkbox) {
			checkbox.checked = (event_item.weekdays || []).indexOf(Number(checkbox.value)) !== -1;
		});
		document.getElementById("event_form_legend").textContent = "행사 수정";
		document.getElementById("event_submit_button").textContent = "수정 저장하기";
		document.getElementById("event_cancel_button").hidden = false;
		document.getElementById("event_name").focus();
	}

	document.getElementById("event_form").addEventListener("submit", function (event) {
		event.preventDefault();
		var name = document.getElementById("event_name").value.trim();
		var date = document.getElementById("event_date").value;
		var repeat = document.getElementById("event_repeat").value;
		var repeat_until = document.getElementById("event_repeat_until").value;
		if (!name || !date) {
			set_status("행사 이름과 날짜를 입력해 주세요.", "error");
			return;
		}
		if (repeat !== "none" && repeat_until && repeat_until < date) {
			set_status("반복 종료일은 행사 날짜보다 빠를 수 없습니다.", "error");
			document.getElementById("event_repeat_until").focus();
			return;
		}
		var weekdays = [];
		document.querySelectorAll("input[name='event_weekday']:checked").forEach(function (checkbox) {
			weekdays.push(Number(checkbox.value));
		});
		if (repeat === "weekly" && !weekdays.length) {
			var parts = parse_date_parts(date);
			weekdays = [new Date(parts.year, parts.month - 1, parts.day).getDay()];
		}
		var data = {
			name: name,
			date: date,
			time: document.getElementById("event_time").value,
			end_time: document.getElementById("event_end_time").value,
			place_id: document.getElementById("event_place").value,
			repeat: repeat,
			repeat_until: repeat === "none" ? "" : repeat_until,
			weekdays: repeat === "weekly" ? weekdays : [],
			stamp_id: document.getElementById("event_stamp").value
		};
		if (admin_session_is_server()) { save_server_event(data); return; }
		if (editing_event_id) {
			var target = aux.events.find(function (item) { return item.id === editing_event_id; });
			if (target) {
				for (var key in data) target[key] = data[key];
			}
			log_admin("event.update", name);
			set_status("「" + name + "」 행사를 수정했습니다.");
		} else {
			data.id = "event_" + Date.now();
			aux.events.push(data);
			log_admin("event.create", name);
			set_status("「" + name + "」 행사를 추가했습니다.");
		}
		save_aux();
		sync_events_to_store();
		reset_event_form();
		render_events();
	});

	document.getElementById("event_cancel_button").addEventListener("click", reset_event_form);

	function render_places() {
		var list = document.getElementById("place_list");
		list.innerHTML = "";
		var places = selectable_places();
		var uses = admin_session_is_server() ? (server_admin_data().schedules || []).concat((server_admin_data().events || []).filter(function (row) { return !row.schedule_id; })) : aux.events;
		if (!places.length) {
			list.appendChild(empty_with_links("li", "admin_list_empty", "아직 장소가 없습니다.", [{ label: "장소 추가 양식으로", focus_id: "place_name" }]));
		}
		places.forEach(function (place) {
			var item = el("li", "admin_list_item");
			item.appendChild(el("p", "admin_list_title", place.name));
			var meta_parts = [];
			if (place.title) meta_parts.push("QR 제목: " + place.title);
			if (place.address) meta_parts.push(place.address);
			if (place.note) meta_parts.push(place.note);
			if (place.allow_any_time) meta_parts.push("예외: 예배 시간 외 출석 허용 중");
			var used = uses.filter(function (event_item) { return event_item.place_id === place.id; }).length;
			meta_parts.push("행사 " + used + "개에서 사용 중");
			item.appendChild(el("p", "admin_list_meta", meta_parts.join(" · ")));
			row_actions(item).appendChild(make_button("수정", "row_button",
				place.name + " 장소 수정", function () { start_edit_place(place.id); }));
			var qr_link = el("a", "row_button row_link_button", "QR 보기");
			qr_link.href = "field_place.html?place=" + encodeURIComponent(place.id);
			qr_link.setAttribute("aria-label", place.name + " 고정 장소 QR 보기");
			row_actions(item).appendChild(qr_link);
			row_actions(item).appendChild(make_button("삭제", "row_button row_button_danger",
				place.name + " 장소 삭제", function (event) {
					ask_confirm(
						"「" + place.name + "」 장소를 삭제할까요? 이 장소를 쓰는 행사는 장소 미지정이 되고, 인쇄한 장소 QR은 쓸 수 없게 됩니다.",
						"장소 삭제하기",
						event.currentTarget,
						function () {
							if (admin_session_is_server()) {
								admin_api("/api/admin/places/" + encodeURIComponent(place.id), { method: "DELETE" }).then(admin_load_server_data).then(function () {
									reset_place_form();
									render_places();
									render_events();
									set_status("「" + place.name + "」 장소를 삭제했습니다.");
								}).catch(function (error) { set_status(error.message, "error"); });
								return;
							}
							aux.places = aux.places.filter(function (item2) { return item2.id !== place.id; });
							aux.events.forEach(function (event_item) {
								if (event_item.place_id === place.id) event_item.place_id = "";
							});
							save_aux();
							log_admin("place.delete", place.name);
							render_places();
							render_events();
							set_status("「" + place.name + "」 장소를 삭제했습니다.");
						});
				}));
			list.appendChild(item);
		});
		refresh_place_selects();
	}

	function reset_place_form() {
		editing_place_id = null;
		document.getElementById("place_form").reset();
		document.getElementById("place_form_legend").textContent = "장소 추가";
		document.getElementById("place_submit_button").textContent = "장소 추가하기";
		document.getElementById("place_cancel_button").hidden = true;
	}

	function start_edit_place(place_id) {
		var place = selectable_places().find(function (item) { return item.id === place_id; });
		if (!place) return;
		editing_place_id = place_id;
		document.getElementById("place_name").value = place.name;
		document.getElementById("place_address").value = place.address || "";
		document.getElementById("place_note").value = place.note || "";
		document.getElementById("place_title").value = place.title || "";
		document.getElementById("place_notice").value = place.notice || "";
		document.getElementById("place_any_time").checked = place.allow_any_time === true;
		document.getElementById("place_form_legend").textContent = "장소 수정";
		document.getElementById("place_submit_button").textContent = "수정 저장하기";
		document.getElementById("place_cancel_button").hidden = false;
		document.getElementById("place_name").focus();
	}

	document.getElementById("place_form").addEventListener("submit", function (event) {
		event.preventDefault();
		var name = document.getElementById("place_name").value.trim();
		if (!name) {
			set_status("장소 이름을 입력해 주세요.", "error");
			return;
		}
		var data = {
			name: name,
			address: document.getElementById("place_address").value.trim(),
			note: document.getElementById("place_note").value.trim(),
			title: document.getElementById("place_title").value.trim().slice(0, 60),
			notice: document.getElementById("place_notice").value.trim().slice(0, 200),
			allow_any_time: document.getElementById("place_any_time").checked
		};
		if (admin_session_is_server()) {
			var place_button = document.getElementById("place_submit_button");
			place_button.disabled = true;
			var is_edit = Boolean(editing_place_id);
			admin_api("/api/admin/places", { method: "POST", body: {
				id: editing_place_id || undefined, name: name, address: data.address, note: data.note,
				qr_title: data.title, qr_notice: data.notice, allow_any_time: data.allow_any_time
			} }).then(admin_load_server_data).then(function () {
				reset_place_form();
				render_places();
				render_events();
				set_status("「" + name + "」 장소를 서버에 " + (is_edit ? "저장" : "추가") + "했습니다.");
			}).catch(function (error) { set_status(error.message, "error"); }).then(function () { place_button.disabled = false; });
			return;
		}
		if (editing_place_id) {
			var target = aux.places.find(function (item) { return item.id === editing_place_id; });
			var was_any_time = !!(target && target.allow_any_time);
			if (target) {
				for (var key in data) target[key] = data[key];
			}
			log_admin("place.update", name);
			if (was_any_time !== data.allow_any_time) log_admin(data.allow_any_time ? "place.any_time_on" : "place.any_time_off", name);
			set_status("「" + name + "」 장소를 수정했습니다.");
		} else {
			data.id = "place_" + Date.now();
			aux.places.push(data);
			log_admin("place.create", name);
			if (data.allow_any_time) log_admin("place.any_time_on", name);
			set_status("「" + name + "」 장소를 추가했습니다.");
		}
		save_aux();
		reset_place_form();
		render_places();
		render_events();
	});

	document.getElementById("place_cancel_button").addEventListener("click", reset_place_form);

	// 6. 등록 항목 빌더 -------------------------------------------------------
	var field_type_labels = {
		text: "한 줄 글자",
		tel: "전화번호",
		date: "날짜",
		select: "목록에서 고르기",
		checkbox: "예·아니요 (스위치)"
	};

	function fields_changed(message) {
		var active_id = document.activeElement && document.activeElement.id;
		if (is_server) {
			server_change("/api/admin/organization", "PATCH", { field_schemas: aux.fields.map(function (field) {
				return { key: field.id === "name" ? "f_name" : field.id, label: field.label, type: field.type, required: field.required, options: field.options || "", builtin: Boolean(field.builtin), locked: Boolean(field.locked), active: true };
			}) }, message + " 「새로 등록」 양식에 반영했습니다.", function () {
				render_register_fields();
				var same = document.getElementById(active_id);
				if (same) same.focus();
			});
			return;
		}
		save_aux();
		render_register_fields();
		render_fields();
		if (active_id) {
			var restored = document.getElementById(active_id);
			if (restored) restored.focus();
		}
		log_admin("field.update", message);
		set_status(message + " 「새로 등록」 양식에 반영했습니다.");
	}

	function render_fields() {
		var list = document.getElementById("field_list");
		list.innerHTML = "";
		aux.fields.forEach(function (field, index) {
			var item = el("li", "admin_list_item");
			var row = el("div", "field_builder_row");

			var label_field = el("div", "field");
			var label_label = el("label", "", "항목 이름");
			label_label.htmlFor = "builder_label_" + field.id;
			label_field.appendChild(label_label);
			var label_input = el("input");
			label_input.id = "builder_label_" + field.id;
			label_input.value = field.label;
			label_input.autocomplete = "off";
			label_input.addEventListener("change", function () {
				var new_label = label_input.value.trim();
				if (!new_label) {
					label_input.value = field.label;
					set_status("항목 이름은 비울 수 없습니다.", "error");
					return;
				}
				field.label = new_label;
				fields_changed("항목 이름을 「" + new_label + "」로 바꿨습니다.");
			});
			label_field.appendChild(label_input);
			row.appendChild(label_field);

			var type_field = el("div", "field");
			var type_label = el("label", "", "입력 방식");
			type_label.htmlFor = "builder_type_" + field.id;
			type_field.appendChild(type_label);
			if (field.builtin) {
				var type_text = el("input");
				type_text.id = "builder_type_" + field.id;
				type_text.value = field_type_labels[field.type] || field.type;
				type_text.readOnly = true;
				type_field.appendChild(type_text);
			} else {
				var type_select = el("select");
				type_select.id = "builder_type_" + field.id;
				Object.keys(field_type_labels).forEach(function (type_value) {
					var option = el("option", "", field_type_labels[type_value]);
					option.value = type_value;
					type_select.appendChild(option);
				});
				type_select.value = field.type;
				type_select.addEventListener("change", function () {
					field.type = type_select.value;
					fields_changed("「" + field.label + "」 입력 방식을 바꿨습니다.");
				});
				type_field.appendChild(type_select);
			}
			row.appendChild(type_field);

			if (field.type === "select" && !field.builtin) {
				var options_field = el("div", "field");
				var options_label = el("label", "", "목록 선택지 (쉼표로 구분)");
				options_label.htmlFor = "builder_options_" + field.id;
				options_field.appendChild(options_label);
				var options_input = el("input");
				options_input.id = "builder_options_" + field.id;
				options_input.value = field.options || "";
				options_input.autocomplete = "off";
				options_input.addEventListener("change", function () {
					field.options = options_input.value.trim();
					fields_changed("「" + field.label + "」 선택지를 바꿨습니다.");
				});
				options_field.appendChild(options_input);
				row.appendChild(options_field);
			}

			var required_field = el("div", "field");
			var required_label = el("label");
			required_label.htmlFor = "builder_required_" + field.id;
			required_label.appendChild(el("span", "", field.locked ? "필수 항목 (고정)" : "필수 항목으로 하기"));
			var required_input = el("input");
			required_input.type = "checkbox";
			required_input.id = "builder_required_" + field.id;
			required_input.checked = !!field.required;
			required_input.disabled = !!field.locked;
			required_input.addEventListener("change", function () {
				field.required = required_input.checked;
				fields_changed("「" + field.label + "」 항목을 " +
					(field.required ? "필수로" : "선택으로") + " 바꿨습니다.");
			});
			required_label.appendChild(required_input);
			required_field.appendChild(required_label);
			row.appendChild(required_field);
			item.appendChild(row);

			var actions = el("div", "inline_button_row");
			var up_button = make_button("위로", "row_button",
				"「" + field.label + "」 항목을 위로 이동", function () {
					if (index === 0) return;
					var moved = aux.fields.splice(index, 1)[0];
					aux.fields.splice(index - 1, 0, moved);
					fields_changed("「" + field.label + "」 항목 순서를 바꿨습니다.");
				});
			up_button.disabled = index === 0;
			actions.appendChild(up_button);
			var down_button = make_button("아래로", "row_button",
				"「" + field.label + "」 항목을 아래로 이동", function () {
					if (index >= aux.fields.length - 1) return;
					var moved = aux.fields.splice(index, 1)[0];
					aux.fields.splice(index + 1, 0, moved);
					fields_changed("「" + field.label + "」 항목 순서를 바꿨습니다.");
				});
			down_button.disabled = index >= aux.fields.length - 1;
			actions.appendChild(down_button);
			if (!field.locked) {
				actions.appendChild(make_button("항목 삭제", "row_button row_button_danger",
					"「" + field.label + "」 항목 삭제", function (event) {
						ask_confirm(
							"「" + field.label + "」 항목을 등록 양식에서 지울까요? 이미 입력된 값은 지우지 않습니다.",
							"항목 삭제하기",
							event.currentTarget,
							function () {
								aux.fields = aux.fields.filter(function (item2) { return item2.id !== field.id; });
								fields_changed("「" + field.label + "」 항목을 삭제했습니다.");
							});
					}));
			}
			item.appendChild(actions);
			list.appendChild(item);
		});
	}

	document.getElementById("new_field_type").addEventListener("change", function (event) {
		document.getElementById("new_field_options_field").hidden = event.target.value !== "select";
	});

	document.getElementById("field_form").addEventListener("submit", function (event) {
		event.preventDefault();
		var label = document.getElementById("new_field_label").value.trim();
		var type = document.getElementById("new_field_type").value;
		var options = document.getElementById("new_field_options").value.trim();
		if (!label) {
			set_status("항목 이름을 입력해 주세요.", "error");
			return;
		}
		var duplicated = aux.fields.some(function (field) { return field.label === label; });
		if (duplicated) {
			set_status("같은 이름의 항목이 이미 있습니다. 다른 이름을 써 주세요.", "error");
			document.getElementById("new_field_label").focus();
			return;
		}
		if (type === "select" && !options) {
			set_status("목록에서 고르기 항목은 선택지를 쉼표로 구분해 입력해 주세요.", "error");
			document.getElementById("new_field_options").focus();
			return;
		}
		aux.fields.push({
			id: "custom_" + Date.now(),
			label: label,
			type: type,
			required: document.getElementById("new_field_required").checked,
			options: type === "select" ? options : "",
			builtin: false,
			locked: false
		});
		event.target.reset();
		document.getElementById("new_field_options_field").hidden = true;
		fields_changed("「" + label + "」 항목을 추가했습니다.");
	});

	document.getElementById("field_reset_button").addEventListener("click", function (event) {
		ask_confirm(
			"등록 항목을 기본값(이름·생년월일·전화번호·가정명)으로 되돌릴까요? 직접 추가한 항목은 양식에서 사라집니다.",
			"기본 항목으로 되돌리기",
			event.currentTarget,
			function () {
				aux.fields = default_fields();
				fields_changed("등록 항목을 기본값으로 되돌렸습니다.");
			});
	});

	// 7. 로고·테마 색 ---------------------------------------------------------
	var branding_draft = null;

	function theme_result(hex) {
		if (typeof accessible_theme === "function" && /^#[0-9A-Fa-f]{6}$/.test(hex)) {
			return accessible_theme(hex.toUpperCase());
		}
		return { background_hex: "#B03A9D", foreground_hex: "#FFFFFF", ratio: 9.79 };
	}

	function build_branding_choices() {
		var swatch_list = document.getElementById("theme_swatch_list");
		swatch_list.innerHTML = "";
		/* 맨 앞은 늘 기본 색(천심원 퍼플 #B03A9D), 그 뒤에 테마 색 목록(기관 색). 같은 색은 한 번만 보입니다. */
		var church_choices = [{ name_key: "theme_name_default", name: "", hex: theme_default_hex }].concat(
			theme_palette_list().filter(function (item) { return item.hex !== theme_default_hex; }));
		church_choices.forEach(function (preset) {
			var name = theme_palette_label(preset);
			var label = el("label", "swatch_item");
			var color = el("span", "swatch_color");
			color.style.background = preset.hex;
			color.setAttribute("aria-hidden", "true");
			label.appendChild(color);
			label.appendChild(el("span", "", name));
			label.appendChild(el("span", "", preset.hex));
			var radio = el("input");
			radio.type = "radio";
			radio.name = "theme_preset";
			radio.value = preset.hex;
			radio.setAttribute("aria-label", name + " " + preset.hex);
			radio.addEventListener("change", function () {
				branding_draft.theme_hex = preset.hex;
				sync_branding_inputs();
				render_branding_preview();
			});
			label.appendChild(radio);
			swatch_list.appendChild(label);
		});
	}

	function sync_branding_inputs() {
		document.querySelectorAll("input[name='logo_type']").forEach(function (radio) {
			radio.checked = radio.value === branding_draft.logo_type;
		});
		document.querySelectorAll("input[name='theme_preset']").forEach(function (radio) {
			radio.checked = radio.value.toUpperCase() === String(branding_draft.theme_hex).toUpperCase();
		});
		if (/^#[0-9A-Fa-f]{6}$/.test(branding_draft.theme_hex)) {
			document.getElementById("theme_color_input").value = branding_draft.theme_hex;
			document.getElementById("theme_color_input_name").textContent = color_name(branding_draft.theme_hex);
			document.getElementById("theme_hex_input").value = branding_draft.theme_hex.toUpperCase();
		}
	}

	function logo_src_for(branding) {
		if (branding.logo_type === "custom" && branding.logo_data_url) return branding.logo_data_url;
		if (branding.logo_type === "none") return "";
		return default_logo_src;
	}

	function render_branding_preview() {
		var result = theme_result(branding_draft.theme_hex);
		var preview = document.getElementById("branding_preview");
		preview.style.setProperty("--admin_preview_accent", result.background_hex);
		preview.style.setProperty("--admin_preview_accent_fg", result.foreground_hex);
		var logo = document.getElementById("preview_logo");
		var src = logo_src_for(branding_draft);
		logo.hidden = !src;
		if (src) logo.src = src;
		document.getElementById("preview_org_name").textContent = app_config.organization_name;
		var chosen = String(branding_draft.theme_hex).toUpperCase();
		var palette = typeof theme_palette === "function" ? theme_palette(chosen) : { light: chosen, dark: chosen };
		var notes = [];
		if (palette.light !== chosen) notes.push("밝은 모드에서는 바탕과 구분되도록 " + palette.light);
		if (palette.dark !== chosen) notes.push("어두운 모드에서는 " + palette.dark);
		document.getElementById("theme_contrast_text").textContent =
			"저장하면 탭·스위치·아이콘·선택 표시 등 앱 전체가 고른 색 " + chosen + "(으)로 바뀝니다." +
			(notes.length ? " 다만 " + notes.join(", ") + "(으)로 조금 조정합니다(표시 대비 3:1)." : "") +
			" 글자와 흰 글자 버튼은 같은 색 계열에서 읽기 쉬운 진하기(대비 7:1)로 맞춥니다." +
			" 식구님이 설정 › 화면 › 테마 색에서 자기 기기 색을 따로 고르면 그 기기에서는 그 색이 먼저입니다.";
	}

	// 저장된 브랜딩을 이 화면(헤더 로고와 강조 색)에 적용합니다.
	function apply_branding() {
		var result = theme_result(aux.branding.theme_hex);
		/* 저장한 테마 색을 이 화면 전체(버튼·탭·스위치·아이콘·옅은 바탕)에 바로 반영합니다. */
		if (typeof apply_theme_color === "function") apply_theme_color(typeof saved_theme_hex === "function" ? saved_theme_hex() : aux.branding.theme_hex);
		
		var header_logo = document.querySelector(".org_logo");
		if (header_logo) {
			var src = logo_src_for(aux.branding);
			header_logo.hidden = !src;
			if (src) header_logo.src = src;
		}
	}

	document.querySelectorAll("input[name='logo_type']").forEach(function (radio) {
		radio.addEventListener("change", function () {
			branding_draft.logo_type = radio.value;
			render_branding_preview();
		});
	});

	document.getElementById("logo_file").addEventListener("change", function (event) {
		var file = event.target.files && event.target.files[0];
		if (!file) return;
		if (file.size > 1024 * 1024) {
			set_status("로고 이미지는 1MB 이하로 올려 주세요.", "error");
			event.target.value = "";
			return;
		}
		var reader = new FileReader();
		reader.addEventListener("load", function () {
			branding_draft.logo_data_url = String(reader.result || "");
			branding_draft.logo_type = "custom";
			sync_branding_inputs();
			render_branding_preview();
			set_status("로고 이미지를 불러왔습니다. 저장하기를 눌러야 적용됩니다.");
		});
		reader.addEventListener("error", function () {
			set_status("로고 이미지를 읽지 못했습니다. 다른 파일로 다시 시도해 주세요.", "error");
		});
		reader.readAsDataURL(file);
	});

	document.getElementById("theme_color_input").addEventListener("input", function (event) {
		branding_draft.theme_hex = event.target.value.toUpperCase();
		sync_branding_inputs();
		render_branding_preview();
	});

	document.getElementById("theme_hex_input").addEventListener("change", function (event) {
		var value = event.target.value.trim();
		if (!/^#[0-9A-Fa-f]{6}$/.test(value)) {
			set_status("색 코드는 #B03A9D처럼 # 뒤에 여섯 자리로 입력해 주세요.", "error");
			event.target.value = branding_draft.theme_hex;
			return;
		}
		branding_draft.theme_hex = value.toUpperCase();
		sync_branding_inputs();
		render_branding_preview();
	});

	document.getElementById("branding_form").addEventListener("submit", function (event) {
		event.preventDefault();
		if (branding_draft.logo_type === "custom" && !branding_draft.logo_data_url) {
			set_status("직접 올린 로고를 쓰려면 먼저 이미지 파일을 골라 주세요.", "error");
			document.getElementById("logo_file").focus();
			return;
		}
		if (is_server) {
			if (branding_draft.logo_type === "none") { set_status("실제 계정에서는 로고를 없앨 수 없습니다. 기본 로고나 올린 로고를 골라 주세요.", "error"); return; }
			server_change("/api/admin/organization", "PATCH", {
				theme_hex: branding_draft.theme_hex,
				logo_url: branding_draft.logo_type === "custom" ? branding_draft.logo_data_url : null
			}, "로고와 테마를 저장했습니다.", apply_branding);
			return;
		}
		aux.branding = {
			logo_type: branding_draft.logo_type,
			logo_data_url: branding_draft.logo_data_url,
			theme_hex: branding_draft.theme_hex.toUpperCase()
		};
		save_aux();
		/* 모든 화면·앱이 같이 읽는 공용 저장값에 테마 색을 남깁니다. */
		if (typeof save_theme_hex === "function") save_theme_hex(aux.branding.theme_hex);
		apply_branding();
		// 다른 화면 통합을 위해 기관 정보에도 테마 값을 남깁니다(로고 이미지 본문 제외).
		if (typeof update_organization === "function") {
			update_organization({
				theme_hex: aux.branding.theme_hex,
				logo_type: aux.branding.logo_type
			});
		}
		log_admin("branding.update", "테마 " + aux.branding.theme_hex);
		set_status("로고와 테마를 저장했습니다.");
	});

	document.getElementById("branding_reset_button").addEventListener("click", function (event) {
		ask_confirm(
			"로고와 테마를 기본값으로 되돌릴까요?",
			"기본값으로 되돌리기",
			event.currentTarget,
			function () {
				if (is_server) {
					server_change("/api/admin/organization", "PATCH", { theme_hex: "#B03A9D", logo_url: null }, "로고와 테마를 기본값으로 되돌렸습니다.", function () {
						branding_draft = Object.assign({}, aux.branding, { theme_hex: "#B03A9D" });
						apply_branding(); sync_branding_inputs(); render_branding_preview();
					});
					return;
				}
				if (typeof save_theme_hex === "function") save_theme_hex("#B03A9D");
				branding_draft = default_branding();
				aux.branding = default_branding();
				save_aux();
				apply_branding();
				sync_branding_inputs();
				render_branding_preview();
				log_admin("branding.update", "기본값으로 되돌림");
				set_status("로고와 테마를 기본값으로 되돌렸습니다.");
			});
	});

	// 8. 인쇄: 이름표·장소 QR ------------------------------------------
	function print_kind() {
		var checked = document.querySelector("input[name='print_kind']:checked");
		return checked ? checked.value : "name_tag";
	}

	function sync_print_fields() {
		var kind = print_kind();
		var is_place = kind === "place_qr";
		document.getElementById("print_target_field").hidden = is_place;
		document.getElementById("print_visitor_field").hidden =
			is_place || document.getElementById("print_target").value !== "single";
		document.getElementById("print_place_field").hidden = !is_place;
		document.getElementById("print_event_field").hidden = !is_place;
	}

	function refresh_print_visitors() {
		var select = document.getElementById("print_visitor");
		var selected = select.value;
		select.innerHTML = "";
		get_state().visitors.filter(function (v) { return !v.deleted_at; }).forEach(function (visitor) {
			var option = el("option", "", visitor.name + (family_of(visitor) ? " · " + family_of(visitor) : ""));
			option.value = visitor.id;
			select.appendChild(option);
		});
		select.value = selected;
	}

	function append_qr_card(area, card) {
		area.appendChild(card);
		var canvas = card.querySelector("canvas.print_qr");
		if (canvas && typeof draw_qr === "function") {
			try {
				draw_qr(canvas, canvas.getAttribute("data-qr-text"));
			} catch (error) {
				canvas.replaceWith(el("p", "print_meta", "QR을 만들지 못했습니다."));
			}
		}
	}

	function make_qr_canvas(qr_text, label) {
		var canvas = el("canvas", "print_qr");
		canvas.setAttribute("data-qr-text", qr_text);
		canvas.setAttribute("role", "img");
		canvas.setAttribute("aria-label", label);
		return canvas;
	}

	function build_print_preview() {
		var kind = print_kind();
		var copies = Math.min(50, Math.max(1, Number(document.getElementById("print_copies").value) || 1));
		var area = document.getElementById("print_area");
		area.innerHTML = "";
		var made = 0;
		if (kind === "place_qr") {
			var place = selectable_places().find(function (item) {
				return item.id === document.getElementById("print_place").value;
			});
			if (!place) {
				area.appendChild(el("p", "admin_hint", "먼저 장소를 추가해 주세요."));
				print_ready = false;
				return;
			}
			var event_item = aux.events.find(function (item) {
				return item.id === document.getElementById("print_event").value;
			});
			for (var i = 0; i < copies; i++) {
				var place_card = el("article", "print_card print_place_qr");
				place_card.appendChild(el("p", "print_org", app_config.organization_name));
				if (place.title) place_card.appendChild(el("p", "print_title", place.title));
				place_card.appendChild(el("p", "print_name", place.name));
				if (event_item) {
					place_card.appendChild(el("p", "print_meta",
						event_item.name + " · " + format_date_ko(event_item.date) +
						(event_item.time ? " " + describe_event_time(event_item) : "")));
				}
				if (place.address) place_card.appendChild(el("p", "print_meta", place.address));
				place_card.appendChild(make_qr_canvas(
					place.qr_text || place_checkin_url(place.id), place.name + " 장소 QR 코드"));
				place_card.appendChild(el("p", "print_notice", place.notice || place_notice_default));
				append_qr_card(area, place_card);
				made++;
			}
			log_admin("print.create", "장소 QR · " + place.name + " " + made + "장");
		} else {
			var targets;
			if (document.getElementById("print_target").value === "single") {
				var single = get_state().visitors.find(function (item) {
					return item.id === document.getElementById("print_visitor").value && !item.deleted_at;
				});
				targets = single ? [single] : [];
			} else {
				targets = filtered_visitors();
			}
			if (!targets.length) {
				area.appendChild(empty_with_links("p", "admin_hint", "인쇄할 식구가 없습니다.", [{ label: "식구 명단에서 필터 확인", href: "admin_roster.html" }, { label: "새로 등록", href: "admin_register.html" }]));
				print_ready = false;
				return;
			}
			targets.forEach(function (visitor) {
				for (var copy = 0; copy < copies; copy++) {
					var card = el("article",
						"print_card print_name_tag");
					if (kind === "name_tag") {
						card.appendChild(el("p", "print_org", app_config.organization_name));
					}
					card.appendChild(el("p", "print_name", visitor.name));
					if (kind === "name_tag" && family_of(visitor)) {
						card.appendChild(el("p", "print_family", family_of(visitor)));
					}
					card.appendChild(make_qr_canvas(
						visitor.qr_token, visitor.name + " 님 출석 QR 코드"));
					append_qr_card(area, card);
					made++;
				}
			});
			log_admin("print.create",
				"이름표 " + made + "장");
		}
		print_ready = made > 0;
		set_status("인쇄 미리보기 " + made + "장을 만들었습니다. 인쇄하기를 누르면 이 영역만 인쇄됩니다.");
	}

	document.querySelectorAll("input[name='print_kind']").forEach(function (radio) {
		radio.addEventListener("change", sync_print_fields);
	});
	document.getElementById("print_target").addEventListener("change", sync_print_fields);

	document.getElementById("print_form").addEventListener("submit", function (event) {
		event.preventDefault();
		build_print_preview();
	});

	document.getElementById("print_button").addEventListener("click", function () {
		if (!print_ready) build_print_preview();
		if (print_ready) window.print();
	});

	// 9. 도장·계절 띠·아이콘·운영·동의·기기·가족 -------------------------
	/* 실제 계정은 모든 기기에 있는 기본 로고만 고릅니다(직접 올린 그림은 이 기기에만 있습니다). */
	function stamp_choices() {
		return admin_session_is_server() ? stamp_logo_catalog : aux.stamps;
	}
	function stamp_name(stamp_id) {
		var stamp = stamp_choices().find(function (item) { return item.id === stamp_id; });
		return stamp ? stamp.name : "정하지 않음 (식구가 고른 도장)";
	}
	function fill_stamp_options(select, selected) {
		if (!select) return;
		select.innerHTML = "";
		var blank = el("option", "", "정하지 않음 (식구가 고른 도장)");
		blank.value = "";
		select.appendChild(blank);
		stamp_choices().forEach(function (stamp) {
			var option = el("option", "", stamp.name);
			option.value = stamp.id;
			select.appendChild(option);
		});
		select.value = selected || "";
		if (select.value !== (selected || "")) select.value = "";
	}
	function stamp_src(stamp) {
		return stamp.image_url || stamp_logo_of(stamp.logo_id).src;
	}
	function stamp_preview(stamp) {
		var wrap = el("span", "stamp_preview");
		wrap.setAttribute("aria-hidden", "true");
		var img = el("img", "stamp_preview_image");
		img.src = stamp_src(stamp);
		img.alt = "";
		img.width = 56; img.height = 56;
		wrap.appendChild(img);
		return wrap;
	}
	function fill_logo_options(select, selected) {
		if (!select) return;
		select.innerHTML = "";
		stamp_logo_catalog.forEach(function (item) {
			var option = el("option", "", item.name);
			option.value = item.id;
			select.appendChild(option);
		});
		select.value = stamp_logo_of(selected).id;
	}
	// 도장에 맞게 자동 편집: 투명 여백 자르기, 가운데 정사각형 맞추기, 256px로 줄이기.
	// 띠 이미지(options.wide)는 원형으로 자르지 않고 가로 비율 그대로 줄이기만 합니다.
	function auto_edit_stamp_image(data_url, callback, options) {
		var img = new Image();
		img.addEventListener("load", function () {
			try {
				if (options && options.wide) {
					var max_w = 1200, max_h = 600;
					var ratio = Math.min(1, max_w / img.naturalWidth, max_h / img.naturalHeight);
					var wide = document.createElement("canvas");
					wide.width = Math.max(1, Math.round(img.naturalWidth * ratio));
					wide.height = Math.max(1, Math.round(img.naturalHeight * ratio));
					wide.getContext("2d").drawImage(img, 0, 0, wide.width, wide.height);
					callback(wide.toDataURL("image/png"));
					return;
				}
				var src = document.createElement("canvas");
				src.width = img.naturalWidth; src.height = img.naturalHeight;
				var sctx = src.getContext("2d", { willReadFrequently: true });
				sctx.drawImage(img, 0, 0);
				var data = sctx.getImageData(0, 0, src.width, src.height).data;
				var min_x = src.width, min_y = src.height, max_x = -1, max_y = -1;
				for (var y = 0; y < src.height; y++) for (var x = 0; x < src.width; x++) {
					if (data[(y * src.width + x) * 4 + 3] > 8) {
						if (x < min_x) min_x = x; if (x > max_x) max_x = x;
						if (y < min_y) min_y = y; if (y > max_y) max_y = y;
					}
				}
				if (max_x < 0) { callback(data_url); return; }
				// 배경 지우기: 모서리 색과 가까운 픽셀을 투명하게
				var corner = [data[0], data[1], data[2]];
				if (data[3] > 8) {
					var img_data = sctx.getImageData(0, 0, src.width, src.height);
					for (var i = 0; i < img_data.data.length; i += 4) {
						var dr = img_data.data[i] - corner[0], dg = img_data.data[i + 1] - corner[1], db = img_data.data[i + 2] - corner[2];
						if (dr * dr + dg * dg + db * db < 1600) img_data.data[i + 3] = 0;
					}
					sctx.putImageData(img_data, 0, 0);
				}
				var w = max_x - min_x + 1, h = max_y - min_y + 1, side = Math.max(w, h);
				var out = document.createElement("canvas"); out.width = 256; out.height = 256;
				var octx = out.getContext("2d");
				var scale = 256 / side;
				// 원형으로 자르기
				octx.beginPath(); octx.arc(128, 128, 128, 0, Math.PI * 2); octx.clip();
				octx.drawImage(src, min_x, min_y, w, h, (256 - w * scale) / 2, (256 - h * scale) / 2, w * scale, h * scale);
				callback(out.toDataURL("image/png"));
			} catch (e) { callback(data_url); }
		});
		img.addEventListener("error", function () { callback(data_url); });
		img.src = data_url;
	}
	function read_image_file(file, max_bytes, callback, options) {
		if (!file) { callback(""); return; }
		if (!/^image\//.test(file.type) && !/\.(png|svg|jpe?g|webp|gif)$/i.test(file.name)) {
			set_status("그림 파일만 올릴 수 있습니다.", "error");
			return;
		}
		var reader = new FileReader();
		reader.addEventListener("load", function () {
			var url = String(reader.result || "");
			if (/svg/i.test(file.type) || /\.svg$/i.test(file.name)) { callback(url); return; }
			auto_edit_stamp_image(url, function (edited) {
				if (edited.length > max_bytes * 1.4) { set_status("그림이 너무 큽니다. 더 작은 그림으로 올려 주세요.", "error"); return; }
				set_status(options && options.wide
					? "띠 이미지를 가로 비율 그대로 크기를 맞췄습니다."
					: "도장에 맞게 배경을 지우고 원형으로 잘라 크기를 맞췄습니다.");
				callback(edited);
			}, options);
		});
		reader.addEventListener("error", function () { set_status("그림을 읽지 못했습니다. 다른 파일로 다시 시도해 주세요.", "error"); });
		reader.readAsDataURL(file);
	}
	/* 도장 목록: iOS 설정 앱처럼 한 줄(도장 그림 + 이름 + ›)씩 보여 주고,
	   줄을 누르면 도장 고치기 시트(stamp_dialog)에서 이름·로고·그림을 바꿉니다. */
	var stamp_dialog = document.getElementById("stamp_dialog");
	var editing_stamp_id = "";

	function render_stamps() {
		fill_stamp_options(document.getElementById("event_stamp"), document.getElementById("event_stamp").value);
		var list = document.getElementById("stamp_list");
		if (!list) return;
		list.innerHTML = "";
		aux.stamps.forEach(function (stamp, index) {
			var item = el("li", "stamp_admin_item");
			var row = el("button", "stamp_row");
			row.type = "button";
			row.id = "stamp_row_" + stamp.id;
			row.setAttribute("aria-haspopup", "dialog");
			row.appendChild(stamp_preview(stamp));
			var text = el("span", "stamp_row_text");
			text.appendChild(el("span", "stamp_row_name", stamp.name));
			text.appendChild(el("span", "stamp_row_value", (index === 0 ? "기본 도장 · " : "") + (stamp.image_url ? "올린 그림" : stamp_logo_of(stamp.logo_id).name)));
			row.appendChild(text);
			var chevron = el("span", "settings_chevron", "›");
			chevron.setAttribute("aria-hidden", "true");
			row.appendChild(chevron);
			row.addEventListener("click", function () { open_stamp_editor(stamp.id, row); });
			item.appendChild(row);
			list.appendChild(item);
		});
		if (stamp_dialog && stamp_dialog.open && editing_stamp_id) fill_stamp_editor(editing_stamp_id);
	}

	/* 실제 계정의 도장은 모든 기기에 있는 기본 로고만 씁니다(행사 화면에서 고릅니다). 저장되지 않는 것을 저장했다고 알리지 않습니다. */
	function stamp_blocked() {
		if (is_server) { aux.stamps = default_stamps(); render_stamps(); }
		if (is_server) set_status("실제 계정에서는 기본 도장만 씁니다. 행사마다 쓸 도장은 「행사·장소·반복 일정」에서 골라 주세요.", "error");
		return is_server;
	}
	function stamp_changed(stamp, message) {
		if (stamp_blocked()) return;
		save_aux(); log_admin("stamp.update", stamp.name);
		render_stamps(); render_events();
		if (message) set_status(message);
	}

	function fill_stamp_editor(stamp_id) {
		var index = aux.stamps.findIndex(function (item) { return item.id === stamp_id; });
		var stamp = aux.stamps[index];
		var body = document.getElementById("stamp_dialog_body");
		if (!stamp || !body) return;
		body.innerHTML = "";
		var head = el("div", "stamp_head");
		head.appendChild(stamp_preview(stamp));
		head.appendChild(el("p", "admin_list_title", stamp.name + (index === 0 ? " (기본 도장)" : "")));
		body.appendChild(head);
		function field(label_text, control) {
			var wrap = el("div", "field");
			var label = el("label", "", label_text);
			label.htmlFor = control.id;
			wrap.appendChild(label); wrap.appendChild(control);
			return wrap;
		}
		var name_input = el("input"); name_input.id = "stamp_edit_name"; name_input.value = stamp.name;
		name_input.maxLength = 30;
		name_input.addEventListener("change", function () {
			stamp.name = name_input.value.trim() || stamp_logo_of(stamp.logo_id).name;
			stamp_changed(stamp, "도장 이름을 저장했습니다.");
		});
		body.appendChild(field("이름", name_input));
		var logo_select = el("select"); logo_select.id = "stamp_edit_logo";
		fill_logo_options(logo_select, stamp.logo_id);
		logo_select.addEventListener("change", function () {
			stamp.logo_id = logo_select.value; stamp.image_url = "";
			stamp_changed(stamp, "도장 로고를 바꿨습니다.");
		});
		body.appendChild(field("로고", logo_select));
		var file_input = el("input"); file_input.type = "file"; file_input.id = "stamp_edit_file";
		file_input.accept = "image/png,image/svg+xml,.png,.svg";
		file_input.addEventListener("change", function () {
			var file = file_input.files && file_input.files[0];
			read_image_file(file, 300 * 1024, function (data_url) {
				if (!data_url) return;
				stamp.image_url = data_url;
				stamp_changed(stamp, "「" + stamp.name + "」 도장 그림을 저장했습니다.");
			});
		});
		var file_field = field(stamp.image_url ? "그림 바꾸기 (PNG·SVG)" : "그림 올리기 (PNG·SVG)", file_input);
		body.appendChild(file_field);
		if (typeof enhance_file_inputs === "function") enhance_file_inputs(file_field);
		var actions = el("div", "inline_button_row");
		if (stamp.image_url) {
			actions.appendChild(make_button("그림 삭제", "secondary_button", stamp.name + " 그림 삭제", function () {
				stamp.image_url = "";
				stamp_changed(stamp, "올린 그림을 지웠습니다. 고른 로고로 찍힙니다.");
			}));
		}
		if (aux.stamps.length > 1) {
			actions.appendChild(make_button("도장 삭제", "danger_button", stamp.name + " 도장 삭제", function () {
				var row = document.getElementById("stamp_row_" + stamp.id);
				close_dialog(stamp_dialog);
				if (stamp_blocked()) return;
				ask_confirm("「" + stamp.name + "」 도장을 삭제할까요? 이 도장을 정한 행사는 도장 미지정이 됩니다.", "도장 삭제하기", row, function () {
					aux.stamps = aux.stamps.filter(function (item2) { return item2.id !== stamp.id; });
					aux.events.forEach(function (event_item) { if (event_item.stamp_id === stamp.id) event_item.stamp_id = ""; });
					save_aux(); sync_events_to_store(); log_admin("stamp.delete", stamp.name);
					render_stamps(); render_events(); set_status("「" + stamp.name + "」 도장을 삭제했습니다.");
					var list_title = document.getElementById("stamp_list");
					if (list_title) { var first = list_title.querySelector("button"); if (first) first.focus(); }
				});
			}));
		}
		if (actions.childNodes.length) body.appendChild(actions);
	}

	function open_stamp_editor(stamp_id, opener) {
		if (!stamp_dialog) return;
		editing_stamp_id = stamp_id;
		fill_stamp_editor(stamp_id);
		open_dialog(stamp_dialog, opener);
	}

	if (stamp_dialog) {
		document.getElementById("stamp_dialog_close").addEventListener("click", function () {
			close_dialog(stamp_dialog);
		});
		stamp_dialog.addEventListener("close", function () {
			// 고치는 동안 목록을 다시 그리면 처음 누른 줄이 새 줄로 바뀌므로 아이디로 다시 찾습니다.
			var row = document.getElementById("stamp_row_" + editing_stamp_id);
			editing_stamp_id = "";
			if (row) row.focus();
			else if (last_opener && document.contains(last_opener)) last_opener.focus();
		});
	}

	fill_logo_options(document.getElementById("stamp_logo"), "logo");
	document.getElementById("stamp_form").addEventListener("submit", function (event) {
		event.preventDefault();
		if (stamp_blocked()) return;
		var name = document.getElementById("stamp_name").value.trim();
		if (!name) { set_status("도장 이름을 입력해 주세요.", "error"); return; }
		var file_input = document.getElementById("stamp_file");
		var file = file_input.files && file_input.files[0];
		read_image_file(file, 300 * 1024, function (data_url) {
			aux.stamps.push({
				id: "stamp_" + Date.now(), name: name,
				logo_id: document.getElementById("stamp_logo").value,
				image_url: data_url || ""
			});
			save_aux(); log_admin("stamp.create", name);
			document.getElementById("stamp_form").reset();
			fill_logo_options(document.getElementById("stamp_logo"), "logo");
			render_stamps(); render_events();
			set_status("「" + name + "」 도장을 추가했습니다.");
		});
	});

	// 프로필 그림 관리 (admin_profile_icon.html) -------------------------------
	/* 실제 계정은 서버에 저장합니다. 시연 중에는 이 화면에서만 바뀝니다. */
	var profile_icons = [];
	function render_profile_icons(focus_key) {
		var list = document.getElementById("profile_icon_list");
		list.textContent = "";
		profile_icons.forEach(function (icon, index) {
			var item = el("li", "admin_list_item profile_icon_row");
			item.appendChild(make_avatar({ name: icon.name, icon: icon.id, image: icon.image, color: "" }));
			var text = el("div", "profile_icon_text");
			text.appendChild(el("p", "admin_list_title", icon.name));
			text.appendChild(el("p", "admin_list_meta", (icon.is_active ? "켜짐" : "꺼짐") + " · " + icon.used + "명이 씁니다"));
			item.appendChild(text);
			function add(key, label, class_name, handler, disabled) {
				var button = make_button(label, class_name, "「" + icon.name + "」 " + label, handler);
				button.disabled = Boolean(disabled);
				button.setAttribute("data-focus_key", key + "_" + icon.id);
				row_actions(item).appendChild(button);
			}
			add("up", "위로", "row_button", function () { move_profile_icon(index, -1); }, index === 0);
			add("down", "아래로", "row_button", function () { move_profile_icon(index, 1); }, index === profile_icons.length - 1);
			add("toggle", icon.is_active ? "끄기" : "켜기", "row_button", function () {
				var next = !icon.is_active;
				change_profile_icons("/" + icon.id, "PATCH", { is_active: next }, function () { icon.is_active = next; },
					next ? "「" + icon.name + "」 그림을 켰습니다." : "「" + icon.name + "」 그림을 껐습니다. 이미 쓰는 분은 그대로 보입니다.", "toggle_" + icon.id);
			});
			add("delete", "삭제", "row_button row_button_danger", function (event) {
				ask_confirm("「" + icon.name + "」 그림을 지울까요? " + (icon.used ? "지금 " + icon.used + "명이 쓰고 있고, 지우면 이름 첫 글자로 바뀝니다. " : "") + "되돌릴 수 없습니다.", "삭제하기", event.currentTarget, function () {
					change_profile_icons("/" + icon.id, "DELETE", undefined, function () { profile_icons.splice(index, 1); }, "「" + icon.name + "」 그림을 지웠습니다.", "");
				});
			});
			list.appendChild(item);
		});
		if (focus_key === undefined) return;
		var target = focus_key && list.querySelector('[data-focus_key="' + focus_key + '"]:not(:disabled)');
		(target || document.getElementById("profile_icon_list_title")).focus();
	}
	function move_profile_icon(index, step) {
		var next = profile_icons.slice();
		var icon = next.splice(index, 1)[0];
		next.splice(index + step, 0, icon);
		change_profile_icons("/order", "PUT", { ids: next.map(function (item) { return item.id; }) }, function () { profile_icons = next; },
			"「" + icon.name + "」 그림을 " + (index + step + 1) + "번째로 옮겼습니다.", (step < 0 ? "up_" : "down_") + icon.id);
	}
	function change_profile_icons(path, method, body, demo_change, message, focus_key) {
		var saving = is_server ? admin_api("/api/admin/profile-icons" + path, { method: method, body: body }).then(function (result) {
			profile_icons = result.icons;
			admin_load_server_data().catch(function () {}); /* 명단에 보이는 그림도 새로 받아 둡니다. */
		}) : Promise.resolve().then(demo_change);
		return saving.then(function () { render_profile_icons(focus_key); set_status(message); return true; }, function (error) { set_status(error.message, "error"); return false; });
	}
	/* 가운데 정사각형으로 잘라 160px로 줄입니다. 서버는 40,000자까지 받습니다. */
	function shrink_profile_image(file) {
		return createImageBitmap(file).then(function (bitmap) {
			var side = Math.min(bitmap.width, bitmap.height);
			var canvas = el("canvas");
			canvas.width = canvas.height = 160;
			var context = canvas.getContext("2d");
			var draw = function () { context.drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, 160, 160); };
			draw();
			var url = canvas.toDataURL("image/png");
			if (url.length <= 40000) return url;
			url = canvas.toDataURL("image/webp", 0.85);
			if (url.indexOf("data:image/webp") === 0 && url.length <= 40000) return url;
			context.fillStyle = "#FFFFFF";
			context.fillRect(0, 0, 160, 160);
			draw();
			return canvas.toDataURL("image/jpeg", 0.8);
		}, function () { throw new Error("그림을 열지 못했습니다. PNG, JPG, WebP 파일을 골라 주세요."); });
	}
	(function () {
		var form = document.getElementById("profile_icon_form");
		if (!form || document.body.getAttribute("data-admin-screen") !== "profile_icon_section") return;
		if (is_server) admin_api("/api/admin/profile-icons").then(function (result) { profile_icons = result.icons; render_profile_icons(); }, function (error) { set_status(error.message, "error"); });
		else {
			profile_icons = Object.keys(profile_icon_paths).map(function (id) { return { id: id, name: profile_icon_names[id], image: null, is_active: true, used: get_state().visitors.filter(function (v) { return !v.deleted_at && v.avatar_icon === id; }).length }; });
			render_profile_icons();
		}
		form.addEventListener("submit", function (event) {
			event.preventDefault();
			var name = document.getElementById("profile_icon_name").value.trim();
			var file = document.getElementById("profile_icon_file").files[0];
			var button = form.querySelector("button[type=submit]");
			if (!name || !file) { set_status(name ? "그림 파일을 골라 주세요." : "그림 이름을 입력해 주세요.", "error"); document.getElementById(name ? "profile_icon_file" : "profile_icon_name").focus(); return; }
			button.disabled = true;
			shrink_profile_image(file).then(function (image) {
				return change_profile_icons("", "POST", { name: name, image: image }, function () { profile_icons.push({ id: "demo_" + Date.now(), name: name, image: image, is_active: true, used: 0 }); }, "「" + name + "」 그림을 추가했습니다.");
			}).then(function (saved) { if (saved) form.reset(); }, function (error) { set_status(error.message, "error"); }).then(function () { button.disabled = false; });
		});
	})();

	// 추가한 테마 색 (추가·수정·삭제) ------------------------------------------
	/* 저장하면 위 ‘테마 색’ 견본과 식구님 설정 › 화면 › 테마 색이 같은 목록을 씁니다.
	   기본 색(천심원 퍼플·기관 색)은 보여 주기만 하고 고치거나 지울 수 없습니다(js/common.js theme_color_presets).
	   추가한 색의 규칙(최대 12개·이름 필수 20자·#RRGGBB·같은 색 중복 금지)은 서버 clean_theme_palette와 같습니다.
	   이름·색 수정은 ‘변경 내용 저장하기’로, 추가·삭제는 누르는 즉시 목록 전체를 저장합니다. */
	var palette_draft = [];
	var palette_hex_pattern = /^#[0-9A-Fa-f]{6}$/;

	function palette_copy(list) {
		return list.map(function (item) { return { id: item.id, name: item.name, hex: item.hex.toUpperCase() }; });
	}

	function palette_new_id(hex) {
		var base_id = "color_" + hex.slice(1).toLowerCase();
		var id = base_id;
		var suffix = 2;
		while (palette_draft.some(function (item) { return item.id === id; })) {
			id = base_id + "_" + suffix;
			suffix += 1;
		}
		return id;
	}

	/* 문제가 있으면 { text, focus_id }를, 없으면 null을 돌려줍니다. */
	function palette_problem(list) {
		if (list.length > theme_palette_max) return { text: "추가한 색은 " + theme_palette_max + "개까지 둘 수 있습니다.", focus_id: "" };
		var seen = {};
		for (var index = 0; index < list.length; index += 1) {
			var item = list[index];
			var number = index + 1;
			if (!String(item.name || "").trim()) {
				return { text: number + "번 색의 이름을 입력해 주세요.", focus_id: "palette_name_" + item.id };
			}
			if (!palette_hex_pattern.test(item.hex)) {
				return { text: number + "번 색의 색 코드를 #B03A9D처럼 # 뒤에 여섯 자리로 입력해 주세요.", focus_id: "palette_hex_" + item.id };
			}
			var hex = item.hex.toUpperCase();
			if (is_fixed_theme_hex(hex)) {
				return { text: number + "번 색(" + hex + ")은 기본 색에 이미 있습니다. 다른 색으로 바꿔 주세요.", focus_id: "palette_hex_" + item.id };
			}
			if (seen[hex]) {
				return { text: seen[hex] + "번 색과 " + number + "번 색이 같은 색(" + hex + ")입니다. 한 가지만 남겨 주세요.", focus_id: "palette_hex_" + item.id };
			}
			seen[hex] = number;
		}
		return null;
	}

	function palette_field(id, label_text, input) {
		var field = el("div", "field");
		var label = el("label", "", label_text);
		label.htmlFor = id;
		input.id = id;
		field.appendChild(label);
		field.appendChild(input);
		return field;
	}

	/* 기본 색: 입력 칸 없이 견본·이름·색 코드만 보여 줍니다. */
	function draw_fixed_palette() {
		var list_node = document.getElementById("theme_fixed_list");
		list_node.textContent = "";
		[{ name_key: "theme_name_default", hex: theme_default_hex }].concat(default_theme_palette()).forEach(function (item) {
			var row = el("li", "admin_list_item theme_fixed_row");
			var swatch = el("span", "swatch_color");
			swatch.setAttribute("aria-hidden", "true");
			swatch.style.background = item.hex;
			row.appendChild(swatch);
			var text = el("span", "theme_fixed_text");
			text.appendChild(el("span", "", theme_palette_label(item)));
			text.appendChild(el("span", "theme_fixed_hex", item.hex));
			row.appendChild(text);
			list_node.appendChild(row);
		});
	}

	function draw_palette_rows(focus_id) {
		var list_node = document.getElementById("theme_palette_list");
		list_node.innerHTML = "";
		document.getElementById("theme_palette_empty").hidden = palette_draft.length > 0;
		document.getElementById("theme_palette_actions").hidden = !palette_draft.length;
		palette_draft.forEach(function (item, index) {
			var row = el("li", "admin_list_item theme_palette_row");
			var fieldset = el("fieldset");
			var legend = el("legend", "theme_palette_legend");
			var swatch = el("span", "swatch_color");
			swatch.setAttribute("aria-hidden", "true");
			swatch.style.background = item.hex;
			var legend_text = el("span", "", (index + 1) + "번 색 · " + theme_palette_label(item));
			legend.appendChild(swatch);
			legend.appendChild(legend_text);
			fieldset.appendChild(legend);

			var grid = el("div", "filter_grid theme_palette_fields");
			var name_input = el("input");
			name_input.maxLength = theme_palette_name_max;
			name_input.autocomplete = "off";
			name_input.value = theme_palette_label(item);
			var color_input = el("input");
			color_input.type = "color";
			color_input.value = item.hex.toLowerCase();
			var hex_input = el("input");
			hex_input.autocomplete = "off";
			hex_input.spellcheck = false;
			hex_input.value = item.hex;
			hex_input.setAttribute("pattern", "#[0-9A-Fa-f]{6}");
			grid.appendChild(palette_field("palette_name_" + item.id, "색 이름 (20자 이하)", name_input));
			grid.appendChild(palette_field("palette_color_" + item.id, "색 고르기", color_input));
			grid.appendChild(palette_field("palette_hex_" + item.id, "색 코드 (HEX)", hex_input));
			fieldset.appendChild(grid);

			name_input.addEventListener("input", function () {
				var value = name_input.value;
				item.name = value;
				legend_text.textContent = (index + 1) + "번 색 · " + (value.trim() || "이름 없음");
			});
			function set_row_hex(hex) {
				item.hex = hex.toUpperCase();
				swatch.style.background = item.hex;
				color_input.value = item.hex.toLowerCase();
				hex_input.value = item.hex;
			}
			color_input.addEventListener("input", function () { set_row_hex(color_input.value); });
			hex_input.addEventListener("change", function () {
				var value = hex_input.value.trim();
				if (!palette_hex_pattern.test(value)) {
					set_status("색 코드는 #B03A9D처럼 # 뒤에 여섯 자리로 입력해 주세요.", "error");
					hex_input.value = item.hex;
					return;
				}
				set_row_hex(value);
			});

			var actions = el("div", "inline_button_row");
			var delete_button = el("button", "danger_button", "삭제하기");
			delete_button.type = "button";
			delete_button.setAttribute("aria-label", "「" + theme_palette_label(item) + "」 색 삭제하기");
			delete_button.addEventListener("click", function () {
				var label = theme_palette_label(item);
				ask_confirm(
					"「" + label + "」(" + item.hex + ") 색을 목록에서 지울까요? 이미 이 색을 고른 기기는 그 색을 계속 씁니다.",
					"삭제하기",
					delete_button,
					function () {
						var position = palette_draft.indexOf(item);
						palette_draft.splice(position, 1);
						var next = palette_draft[Math.min(position, palette_draft.length - 1)];
						commit_palette("「" + label + "」 색을 목록에서 지웠습니다.", "삭제 · " + label + " " + item.hex,
							next ? "palette_name_" + next.id : "palette_new_name");
					});
			});
			actions.appendChild(delete_button);
			fieldset.appendChild(actions);
			row.appendChild(fieldset);
			list_node.appendChild(row);
		});
		var add_button = document.querySelector("#theme_palette_add_form button[type='submit']");
		if (add_button) add_button.disabled = palette_draft.length >= theme_palette_max;
		if (focus_id && document.getElementById(focus_id)) document.getElementById(focus_id).focus();
	}

	/* 관리자 견본·이 기기 저장값·서버 기관 정보를 함께 맞추고 감사 로그를 남깁니다. */
	function commit_palette(message, log_label, focus_id) {
		var problem = palette_problem(palette_draft);
		if (problem) {
			set_status(problem.text, "error");
			if (problem.focus_id && document.getElementById(problem.focus_id)) document.getElementById(problem.focus_id).focus();
			return false;
		}
		var saved = save_theme_palette(palette_draft);
		palette_draft = palette_copy(saved);
		if (admin_session_is_server()) {
			admin_api("/api/admin/organization", { method: "PATCH", body: { theme_palette: saved } })
				.catch(function (error) { set_status("테마 색 목록을 서버에 저장하지 못했습니다: " + error.message, "error"); });
		}
		log_admin("theme_palette.update", log_label);
		build_branding_choices();
		sync_branding_inputs();
		draw_palette_rows(focus_id);
		set_status(message);
		return true;
	}

	function render_theme_palette_editor() {
		palette_draft = palette_copy(custom_theme_palette());
		draw_fixed_palette();
		draw_palette_rows();
	}

	document.getElementById("theme_palette_form").addEventListener("submit", function (event) {
		event.preventDefault();
		commit_palette("추가한 테마 색을 저장했습니다.", "수정 · 색 " + palette_draft.length + "개");
	});

	document.getElementById("theme_palette_reset_button").addEventListener("click", function (event) {
		ask_confirm(
			"추가한 테마 색 " + palette_draft.length + "개를 모두 지울까요? 기본 색은 그대로 남습니다. 이미 고른 기기는 그 색을 계속 씁니다.",
			"모두 지우기",
			event.currentTarget,
			function () {
				palette_draft = [];
				commit_palette("추가한 테마 색을 모두 지웠습니다.", "추가한 색 모두 삭제", "palette_new_name");
			});
	});

	var palette_new_color = document.getElementById("palette_new_color");
	var palette_new_hex = document.getElementById("palette_new_hex");
	palette_new_color.addEventListener("input", function () {
		palette_new_hex.value = palette_new_color.value.toUpperCase();
	});
	palette_new_hex.addEventListener("change", function () {
		var value = palette_new_hex.value.trim();
		if (palette_hex_pattern.test(value)) palette_new_color.value = value.toLowerCase();
	});

	document.getElementById("theme_palette_add_form").addEventListener("submit", function (event) {
		event.preventDefault();
		var name_input = document.getElementById("palette_new_name");
		var name = name_input.value.trim();
		var hex = palette_new_hex.value.trim().toUpperCase();
		if (!name) {
			set_status("추가할 색의 이름을 입력해 주세요.", "error");
			name_input.focus();
			return;
		}
		if (!palette_hex_pattern.test(hex)) {
			set_status("색 코드는 #B03A9D처럼 # 뒤에 여섯 자리로 입력해 주세요.", "error");
			palette_new_hex.focus();
			return;
		}
		if (palette_draft.length >= theme_palette_max) {
			set_status("추가한 색은 " + theme_palette_max + "개까지 둘 수 있습니다. 쓰지 않는 색을 먼저 지워 주세요.", "error");
			return;
		}
		if (is_fixed_theme_hex(hex)) {
			set_status("기본 색에 이미 있는 색(" + hex + ")입니다. 다른 색을 골라 주세요.", "error");
			palette_new_hex.focus();
			return;
		}
		var same = palette_draft.filter(function (item) { return item.hex.toUpperCase() === hex; })[0];
		if (same) {
			set_status(hex + "는 이미 「" + theme_palette_label(same) + "」(으)로 목록에 있습니다.", "error");
			palette_new_hex.focus();
			return;
		}
		palette_draft.push({ id: palette_new_id(hex), name: name.slice(0, theme_palette_name_max), hex: hex });
		if (commit_palette("「" + name + "」 색을 목록에 추가했습니다.", "추가 · " + name + " " + hex, "palette_new_name")) {
			name_input.value = "";
		} else {
			palette_draft.pop();
		}
	});

	// 앱 아이콘 모양
	function render_app_icon() {
		document.querySelectorAll("input[name='app_icon_preset']").forEach(function (radio) {
			radio.checked = radio.value === aux.app_icon_preset;
		});
	}
	document.getElementById("icon_flag_form").addEventListener("submit", function (event) {
		event.preventDefault();
		var checked = document.querySelector("input[name='app_icon_preset']:checked");
		if (is_server) {
			if (checked) server_change("/api/admin/organization", "PATCH", { app_icon_preset: checked.value }, "앱 아이콘 모양을 저장했습니다.");
			return;
		}
		if (checked) aux.app_icon_preset = checked.value;
		save_aux();
		if (typeof update_organization === "function") {
			update_organization({ app_icon_preset: aux.app_icon_preset });
		}
		log_admin("icon.update", aux.app_icon_preset);
		render_app_icon();
		set_status("앱 아이콘 모양을 저장했습니다.");
	});

	// 운영 설정
	function render_operation() {
		document.getElementById("duplicate_scan_minutes").value = aux.operation.duplicate_scan_minutes;
		document.getElementById("max_passes_per_device").value = aux.operation.max_passes_per_device;
	}
	document.getElementById("operation_form").addEventListener("submit", function (event) {
		event.preventDefault();
		var dup = Math.max(0, Math.min(1440, Number(document.getElementById("duplicate_scan_minutes").value) || 0));
		var max_passes = Math.max(1, Math.min(10, Number(document.getElementById("max_passes_per_device").value) || 1));
		if (is_server) {
			server_change("/api/admin/organization", "PATCH", { duplicate_scan_minutes: dup, max_passes_per_device: max_passes }, "운영 설정을 저장했습니다.");
			return;
		}
		aux.operation = { duplicate_scan_minutes: dup, max_passes_per_device: max_passes };
		save_aux();
		if (typeof update_organization === "function") update_organization(aux.operation);
		log_admin("operation.update", "중복 " + dup + "분 · 패스 " + max_passes + "개");
		render_operation();
		set_status("운영 설정을 저장했습니다.");
	});

	// 동의 현황
	function fill_visitor_options(select, selected) {
		if (!select) return;
		select.innerHTML = "";
		get_state().visitors.filter(function (v) { return !v.deleted_at; }).forEach(function (visitor) {
			var option = el("option", "", visitor.name + (family_of(visitor) ? " · " + family_of(visitor) : ""));
			option.value = visitor.id;
			select.appendChild(option);
		});
		if (selected) select.value = selected;
	}
	function render_consents() {
		fill_visitor_options(document.getElementById("consent_visitor"), document.getElementById("consent_visitor").value);
		var consents = consent_source().filter(function (c) { return !c.withdrawn_at; });
		var visitors = get_state().visitors.filter(function (v) { return !v.deleted_at && !is_tester(v); });
		var missing = visitors.filter(function (visitor) {
			return !consents.some(function (c) { return c.visitor_id === visitor.id && c.consent_type === "personal_info"; });
		}).length;
		document.getElementById("consent_summary").textContent =
			"동의 기록 " + consents.length + "건 · 개인정보 동의가 없는 식구 " + missing + "명";
		var tbody = document.getElementById("consent_rows");
		tbody.innerHTML = "";
		visitors.forEach(function (visitor) {
			var row = el("tr");
			row.appendChild(el("td", "", visitor.name));
			["personal_info", "sensitive_info", "guardian"].forEach(function (type) {
				var record = consents.find(function (c) { return c.visitor_id === visitor.id && c.consent_type === type; });
				row.appendChild(el("td", "", record ? "동의 · " + format_date_ko(String(record.agreed_at || "").slice(0, 10)) : "기록 없음"));
			});
			tbody.appendChild(row);
		});
	}
	function change_consent(withdraw) {
		var visitor_id = document.getElementById("consent_visitor").value;
		var type = document.getElementById("consent_type").value;
		if (!visitor_id) { set_status("식구를 골라 주세요.", "error"); return; }
		if (is_server) {
			server_change(visitor_path(visitor_id, "consent"), "POST", { consent_type: type, withdraw: withdraw },
				visitor_name(visitor_id) + " 님의 " + consent_labels[type] + " 동의를 " + (withdraw ? "철회했습니다." : "기록했습니다."));
			return;
		}
		var list = consent_source();
		if (withdraw) {
			list.forEach(function (c) {
				if (c.visitor_id === visitor_id && c.consent_type === type && !c.withdrawn_at) c.withdrawn_at = new Date().toISOString();
			});
		} else if (!list.some(function (c) { return c.visitor_id === visitor_id && c.consent_type === type && !c.withdrawn_at; })) {
			list.push({ id: "consent_" + Date.now(), visitor_id: visitor_id, consent_type: type, policy_version: "2026-12-01", agreed_at: new Date().toISOString(), withdrawn_at: null });
		}
		if (list === aux.consents) save_aux(); else if (typeof save_state === "function") save_state();
		log_admin(withdraw ? "consent.withdraw" : "consent.record", visitor_name(visitor_id) + " · " + consent_labels[type]);
		render_consents();
		set_status(visitor_name(visitor_id) + " 님의 " + consent_labels[type] + " 동의를 " + (withdraw ? "철회했습니다." : "기록했습니다."));
	}
	document.getElementById("consent_form").addEventListener("submit", function (event) { event.preventDefault(); change_consent(false); });
	document.getElementById("consent_withdraw_button").addEventListener("click", function () { change_consent(true); });

	// 연결 기기
	function render_devices() {
		var devices = device_source().filter(function (d) { return !d.revoked_at; });
		document.getElementById("device_summary").textContent = "연결된 기기 " + devices.length + "대";
		var tbody = document.getElementById("device_rows");
		tbody.innerHTML = "";
		if (!devices.length) {
			var empty_row = el("tr");
			var empty_cell = el("td", "", "연결된 기기가 없습니다.");
			empty_cell.colSpan = 5;
			empty_row.appendChild(empty_cell); tbody.appendChild(empty_row);
			return;
		}
		devices.forEach(function (device) {
			var row = el("tr");
			row.appendChild(el("td", "", visitor_name(device.visitor_id)));
			row.appendChild(el("td", "", device.device_name || device.device_model || device.platform || "기기"));
			row.appendChild(el("td", "", [device.os_version, device.app_version ? "앱 " + device.app_version : ""].filter(Boolean).join(" · ") || "-"));
			row.appendChild(el("td", "", format_datetime_ko(device.last_seen_at)));
			var action = el("td");
			row_actions(action).appendChild(make_button("연결 해제", "row_button row_button_danger",
				visitor_name(device.visitor_id) + " 님의 " + (device.device_name || "기기") + " 연결 해제", function (event) {
					ask_confirm("이 기기 연결을 해제할까요? 그 기기에서는 패스를 쓸 수 없게 됩니다.", "연결 해제하기", event.currentTarget, function () {
						if (is_server) { server_change("/api/admin/devices/" + encodeURIComponent(device.id) + "/revoke", "POST", {}, "기기 연결을 해제했습니다."); return; }
						device.revoked_at = new Date().toISOString();
						if (device_source() === aux.devices) save_aux(); else if (typeof save_state === "function") save_state();
						log_admin("device.revoke", visitor_name(device.visitor_id) + " · " + (device.device_name || "기기"));
						render_devices();
						set_status("기기 연결을 해제했습니다.");
					});
				}));
			row.appendChild(action);
			tbody.appendChild(row);
		});
	}

	// 가족 묶기: 가정명(aux)과 방문자 본 데이터의 family_id·동반 목록을 함께 맞춥니다.
	// 스캐너 동반 출석은 family_id/동반 목록을 읽으므로, 관리자 묶기가 그쪽에도 반영돼야 합니다.
	function family_members_of(base) {
		var family = family_of(base);
		if (family) {
			return get_state().visitors.filter(function (v) { return !v.deleted_at && family_of(v) === family; });
		}
		if (base.family_id) {
			return get_state().visitors.filter(function (v) { return !v.deleted_at && v.family_id === base.family_id; });
		}
		return [base];
	}
	function sync_family_group(family_name) {
		if (!family_name) return;
		var members = get_state().visitors.filter(function (v) { return !v.deleted_at && family_of(v) === family_name; });
		if (members.length < 2) return;
		var family_id = "";
		members.forEach(function (member) { if (!family_id && member.family_id) family_id = member.family_id; });
		if (!family_id) family_id = "family_" + members[0].id;
		members.forEach(function (member) {
			member.family_id = family_id;
			member.family_companion_ids = members.filter(function (v) { return v.id !== member.id; })
				.map(function (v) { return v.id; });
		});
		if (typeof save_state === "function") save_state();
	}
	function clear_family_link(visitor) {
		visitor.family_id = "";
		visitor.family_companion_ids = [];
		/* 남은 가족들의 동반 목록에서도 이분을 뺍니다. */
		get_state().visitors.forEach(function (v) {
			if (Array.isArray(v.family_companion_ids)) {
				v.family_companion_ids = v.family_companion_ids.filter(function (id) { return id !== visitor.id; });
			}
		});
		if (typeof save_state === "function") save_state();
	}
	function sync_all_family_groups() {
		var names = {};
		get_state().visitors.forEach(function (v) {
			var family = family_of(v);
			if (family && !v.deleted_at) names[family] = true;
		});
		Object.keys(names).forEach(sync_family_group);
	}
	function family_base() {
		var id = document.getElementById("family_base_visitor").value;
		return get_state().visitors.find(function (v) { return v.id === id && !v.deleted_at; }) || null;
	}
	/* 실제 계정: 가족 묶음과 관계를 서버에 저장합니다. 가정명은 서버에 없어 쓰지 않습니다. */
	function render_server_family(base, member_list, candidate_list) {
		var rows = server_admin_data().visitors || [];
		var row_of = function (id) { return rows.find(function (row) { return row.id === id; }) || {}; };
		var family_id = row_of(base.id).family_id;
		var save = function (path, options, message) {
			admin_api(path, options).then(admin_load_server_data).then(function () {
				document.getElementById("family_search").value = "";
				render_family();
				set_status(message);
			}).catch(function (error) { set_status(error.message, "error"); });
		};
		document.getElementById("family_name_input").closest(".field").hidden = true;
		document.getElementById("family_save_button").textContent = "가족 관계 저장하기";
		document.getElementById("family_relation").value = row_of(base.id).family_relation || "";
		var people = get_state().visitors.filter(function (v) { return !v.deleted_at; });
		var is_member = function (v) { return Boolean(family_id) && row_of(v.id).family_id === family_id; };
		var members = people.filter(is_member);
		if (members.length < 2) {
			member_list.appendChild(empty_with_links("li", "admin_list_empty", "아직 가족으로 묶인 분이 없습니다.", [{ label: "아래에서 식구 찾기", focus_id: "family_search" }]));
		} else {
			members.forEach(function (member) {
				var relation = row_of(member.id).family_relation;
				var item = el("li", "admin_list_item");
				item.appendChild(el("p", "admin_list_title", member.name + (relation ? " · " + relation : "") + (member.id === base.id ? " (기준 식구)" : "")));
				row_actions(item).appendChild(make_button("묶음에서 빼기", "row_button", member.name + " 님을 가족 묶음에서 빼기", function () {
					save("/api/admin/visitors/" + encodeURIComponent(member.id) + "/family", { method: "DELETE" }, member.name + " 님을 가족 묶음에서 뺐습니다.");
				}));
				member_list.appendChild(item);
			});
		}
		var query = document.getElementById("family_search").value.trim().toLowerCase();
		var candidates = people.filter(function (v) {
			return v.id !== base.id && !is_member(v) && v.name.toLowerCase().indexOf(query) !== -1;
		}).sort(function (x, y) { return x.name.localeCompare(y.name, "ko"); });
		if (!candidates.length) {
			candidate_list.appendChild(el("li", "admin_list_empty", query ? "검색 결과가 없습니다." : "묶을 수 있는 분이 없습니다."));
			return;
		}
		candidates.forEach(function (candidate) {
			var item = el("li", "admin_list_item");
			item.appendChild(el("p", "admin_list_title", candidate.name));
			row_actions(item).appendChild(make_button("가족으로 묶기", "row_button row_button_accent", candidate.name + " 님을 가족으로 묶기", function () {
				save("/api/admin/visitors/" + encodeURIComponent(base.id) + "/family", { method: "POST", body: { other_id: candidate.id } },
					candidate.name + " 님을 " + base.name + " 님의 가족으로 묶었습니다.");
			}));
			candidate_list.appendChild(item);
		});
	}
	function render_family() {
		var select = document.getElementById("family_base_visitor");
		fill_visitor_options(select, select.value);
		var base = family_base();
		var member_list = document.getElementById("family_member_list");
		var candidate_list = document.getElementById("family_candidate_list");
		member_list.innerHTML = ""; candidate_list.innerHTML = "";
		if (!base) return;
		if (admin_session_is_server()) { render_server_family(base, member_list, candidate_list); return; }
		var meta = meta_of(base.id);
		if (document.activeElement !== document.getElementById("family_name_input")) {
			document.getElementById("family_name_input").value = meta.family_name || "";
		}
		document.getElementById("family_relation").value = meta.family_relation || "";
		var family = family_of(base);
		var members = family_members_of(base);
		if (members.length < 2) {
			member_list.appendChild(empty_with_links("li", "admin_list_empty", "아직 가족으로 묶인 분이 없습니다.", [{ label: "아래에서 식구 찾기", focus_id: "family_search" }]));
		} else {
			members.forEach(function (member) {
				var item = el("li", "admin_list_item");
				var relation = meta_of(member.id).family_relation;
				item.appendChild(el("p", "admin_list_title", member.name + (relation ? " · " + relation : "") + (member.id === base.id ? " (기준 식구)" : "")));
				row_actions(item).appendChild(make_button("묶음에서 빼기", "row_button", member.name + " 님을 가족 묶음에서 빼기", function () {
					meta_of(member.id).family_name = "";
					meta_of(member.id).family_relation = "";
					clear_family_link(member);
					// 한 명만 남으면 그분도 묶음을 풉니다.
					var left = family ? get_state().visitors.filter(function (v) { return !v.deleted_at && family_of(v) === family; }) : [];
					if (left.length === 1) {
						meta_of(left[0].id).family_name = "";
						clear_family_link(left[0]);
					} else if (left.length >= 2) {
						sync_family_group(family);
					}
					save_aux(); log_admin("family.unlink", member.name);
					render_family(); render_roster(); refresh_print_visitors();
					set_status(member.name + " 님을 가족 묶음에서 뺐습니다.");
				}));
				member_list.appendChild(item);
			});
		}
		/* 검색 전에는 묶을 수 있는 분 전체를 보여 주고, 검색하면 결과만 남깁니다. */
		var query = document.getElementById("family_search").value.trim().toLowerCase();
		var candidates = get_state().visitors.filter(function (v) {
			return !v.deleted_at && v.id !== base.id && !(family && family_of(v) === family) && v.name.toLowerCase().indexOf(query) !== -1;
		}).sort(function (x, y) { return x.name.localeCompare(y.name, "ko"); });
		if (!candidates.length) {
			candidate_list.appendChild(el("li", "admin_list_empty", query ? "검색 결과가 없습니다." : "묶을 수 있는 분이 없습니다."));
			return;
		}
		candidates.forEach(function (candidate) {
			var item = el("li", "admin_list_item");
			item.appendChild(el("p", "admin_list_title", candidate.name + (family_of(candidate) ? " · " + family_of(candidate) : "")));
			row_actions(item).appendChild(make_button("가족으로 묶기", "row_button row_button_accent", candidate.name + " 님을 가족으로 묶기", function () {
				var name = document.getElementById("family_name_input").value.trim() || family || base.name + " 가정";
				/* 기준 식구가 다른 가정명이었다면 기존 가족 전체를 새 이름으로 옮깁니다. */
				if (family && name !== family) {
					get_state().visitors.forEach(function (v) { if (family_of(v) === family) meta_of(v.id).family_name = name; });
				}
				meta_of(base.id).family_name = name;
				meta_of(candidate.id).family_name = name;
				sync_family_group(name);
				save_aux(); log_admin("family.link", base.name + " · " + candidate.name);
				document.getElementById("family_search").value = "";
				render_family(); render_roster(); refresh_print_visitors();
				set_status(candidate.name + " 님을 「" + name + "」 가족으로 묶었습니다.");
			}));
			candidate_list.appendChild(item);
		});
	}
	document.getElementById("family_base_visitor").addEventListener("change", render_family);
	document.getElementById("family_search").addEventListener("input", render_family);
	document.getElementById("family_save_button").addEventListener("click", function () {
		var base = family_base();
		if (!base) return;
		if (admin_session_is_server()) {
			admin_api("/api/admin/visitors/" + encodeURIComponent(base.id), { method: "PATCH", body: { family_relation: document.getElementById("family_relation").value } })
				.then(admin_load_server_data).then(function () {
					render_family();
					set_status("가족 관계를 저장했습니다.");
				}).catch(function (error) { set_status(error.message, "error"); });
			return;
		}
		var old_family = family_of(base);
		var name = document.getElementById("family_name_input").value.trim();
		if (old_family && name && name !== old_family) {
			get_state().visitors.forEach(function (v) { if (family_of(v) === old_family) meta_of(v.id).family_name = name; });
			sync_family_group(name);
		} else if (old_family && !name) {
			/* 가정명을 비우면 기준 식구만 묶음에서 빠지고, 남은 가족은 다시 맞춥니다. */
			meta_of(base.id).family_name = "";
			clear_family_link(base);
			var left = get_state().visitors.filter(function (v) { return !v.deleted_at && family_of(v) === old_family; });
			if (left.length === 1) {
				meta_of(left[0].id).family_name = "";
				clear_family_link(left[0]);
			} else if (left.length >= 2) {
				sync_family_group(old_family);
			}
		} else {
			meta_of(base.id).family_name = name;
			if (name) sync_family_group(name);
		}
		meta_of(base.id).family_relation = document.getElementById("family_relation").value;
		save_aux(); log_admin("family.link", base.name + " · " + (name || "가정명 비움"));
		render_family(); render_roster(); refresh_print_visitors();
		set_status("가정명과 가족 관계를 저장했습니다.");
	});

	// CSV와 데모 초기화 --------------------------------------------------------
	/* 실제 명단은 서버가 본인 확인을 마치고 감사 로그를 남긴 뒤에만 파일로 만듭니다. */
	document.getElementById("csv_button").addEventListener("click", function () {
		var count = filtered_visitors().filter(function (v) { return !is_tester(v); }).length;
		if (!is_server) { log_admin("csv.export", "방문자 " + count + "명"); download_csv(); return; }
		admin_api("/api/admin/audit", { method: "POST", body: { action: "csv.export", target_label: "방문자 " + count + "명" } })
			.then(download_csv, function (error) { set_status("명단을 내려받지 않았습니다. " + error.message, "error"); });
	});
	function download_csv() {
		var list = filtered_visitors().filter(function (v) { return !is_tester(v); });
		var csv_text;
		if (typeof build_csv === "function") {
			var rows = [["이름", "생년월일", "가정", "상태", "누적 출석"]];
			list.forEach(function (visitor) {
				rows.push([
					visitor.name,
					visitor.birth_date || "",
					family_of(visitor),
					status_text(visitor),
					visitor.attendance_count
				]);
			});
			csv_text = build_csv(rows);
		} else {
			csv_text = export_visitors_csv();
			render_audit();
		}
		var blob = new Blob([csv_text], { type: "text/csv;charset=utf-8" });
		var link = document.createElement("a");
		link.href = URL.createObjectURL(blob);
		link.download = "visitors.csv";
		link.click();
		URL.revokeObjectURL(link.href);
		set_status("명단 " + list.length + "명을 CSV로 내려받았습니다. 전화번호는 들어가지 않았습니다.");
	}

	document.getElementById("reset_button").addEventListener("click", function (event) {
		ask_confirm(
			"데모 데이터를 처음 상태로 되돌릴까요? 등록한 식구와 행사·장소·등록 항목·테마 설정이 모두 초기화됩니다.",
			"데모 데이터 초기화하기",
			event.currentTarget,
			function () {
				reset_demo();
				aux = default_aux();
				seed_family_meta();
				sync_all_family_groups();
				seed_consent_devices();
				merge_store_events();
				apply_demo_schedule(aux);
				save_aux();
				sync_events_to_store();
				branding_draft = default_branding();
				apply_branding();
				sync_branding_inputs();
				render_branding_preview();
				reset_event_form();
				reset_place_form();
				print_ready = false;
				document.getElementById("print_area").innerHTML =
					"<p class=\"admin_hint\">아직 만든 미리보기가 없습니다.</p>";
				render_all();
				set_status("데모 데이터를 초기화했습니다.");
			});
	});

	// 검색·필터·정렬 입력 연결 -------------------------------------------------
	var search_timer = null;
	[search_input, status_filter, birthday_filter, group_filter, family_filter, sort_select].forEach(function (control) {
		control.addEventListener("input", function () {
			roster_page = 0;
			clearTimeout(search_timer);
			search_timer = setTimeout(render_roster, 150);
		});
		/* 검색 칸의 change는 칸을 벗어날 때 일어나, 다시 그리면 그때 누른 명단 버튼이 사라져 눌리지 않습니다. */
		if (control !== search_input) control.addEventListener("change", function () { roster_page = 0; render_roster(); });
	});
	var roster_prev = document.getElementById("roster_prev");
	var roster_next = document.getElementById("roster_next");
	if (roster_prev) roster_prev.addEventListener("click", function () { roster_page--; render_roster(); });
	if (roster_next) roster_next.addEventListener("click", function () { roster_page++; render_roster(); });
	document.getElementById("filter_reset_button").addEventListener("click", function () {
		roster_page = 0;
		search_input.value = "";
		status_filter.value = "all";
		birthday_filter.value = "all";
		family_filter.value = "all";
		group_filter.value = "all";
		sort_select.value = "name_asc";
		render_roster();
		set_status("검색과 필터를 초기화했습니다.");
		search_input.focus();
	});
	document.getElementById("audit_filter").addEventListener("change", render_audit);
	document.getElementById("audit_search").addEventListener("input", render_audit);

	// 감사 로그 무결성 확인 (소유자, 실제 서버): 기록마다 앞 기록의 해시를 이어 두었으므로
	// 서버가 다시 계산해 고쳐지거나 지워진 기록을 찾아 줍니다.
	var audit_verify_kind_labels = {
		altered: "내용이 바뀜",
		previous_missing: "바로 앞 기록이 지워짐",
		previous_mismatch: "바로 앞 기록이 바뀜",
		key_missing: "서버 비밀 키가 없어 확인 못 함"
	};
	function render_audit_verify_card() {
		var card = document.getElementById("audit_verify_card");
		if (!card) return;
		var session = typeof admin_session_get === "function" ? admin_session_get() : null;
		// 서버 모드에서는 소유자만 확인할 수 있습니다(서버도 소유자만 받습니다).
		card.hidden = Boolean(session && session.mode === "server" && session.admin.role !== "owner");
	}
	function audit_verify_message(result) {
		if (!result.problems.length) {
			return "기록 " + result.checked + "건을 확인했습니다. 해시로 이어진 " + result.chained + "건 모두 고치거나 지운 흔적이 없습니다."
				+ (result.checked > result.chained ? " (해시 기능을 넣기 전 기록 " + (result.checked - result.chained) + "건은 확인 대상이 아닙니다.)" : "");
		}
		var list = result.problems.slice(0, 10).map(function (problem) {
			return "#" + problem.id + " " + (audit_verify_kind_labels[problem.kind] || problem.kind);
		}).join(", ");
		return "문제가 있는 기록 " + result.problems.length + "건을 찾았습니다: " + list
			+ (result.problems.length > 10 ? " 외" : "") + ". 교회장님과 서버 관리자에게 알려 주세요.";
	}
	var audit_verify_button = document.getElementById("audit_verify_button");
	if (audit_verify_button) {
		render_audit_verify_card();
		audit_verify_button.addEventListener("click", function () {
			var result_node = document.getElementById("audit_verify_result");
			if (typeof admin_session_is_server !== "function" || !admin_session_is_server()) {
				var demo_text = "시연 데이터는 이 브라우저에만 있어 서버 기록 확인 대상이 아닙니다. 실제 서버에 로그인하면 확인할 수 있습니다.";
				result_node.textContent = demo_text;
				set_status(demo_text);
				return;
			}
			audit_verify_button.disabled = true;
			result_node.textContent = "확인하고 있습니다…";
			admin_api("/api/admin/audit/verify").then(function (result) {
				var text = audit_verify_message(result);
				result_node.textContent = text;
				set_status(text, result.problems.length ? "error" : "");
			}, function (error) {
				result_node.textContent = error.message;
				set_status(error.message, "error");
			}).then(function () { audit_verify_button.disabled = false; });
		});
	}

	function render_all() {
		render_roster();
		render_newcomers();
		render_trash();
		render_merge();
		render_audit();
		render_events();
		render_places();
		render_fields();
		refresh_print_visitors();
		sync_print_fields();
		render_stamps();
		render_app_icon();
		render_operation();
		render_consents();
		render_devices();
		render_family();
	}

	// 시작 ---------------------------------------------------------------------
	if (is_server) {
		aux_from_server();
		document.getElementById("reset_button").hidden = true; /* 시연 자료 전용 */
	} else {
		seed_family_meta();
		sync_all_family_groups();
	}
	seed_consent_devices();
	merge_store_events();
	apply_demo_schedule(aux);
	save_aux();
	build_weekday_checkboxes();
	document.getElementById("new_field_options_field").hidden = true;
	branding_draft = {
		logo_type: aux.branding.logo_type,
		logo_data_url: aux.branding.logo_data_url,
		theme_hex: aux.branding.theme_hex
	};
	render_theme_palette_editor();
	build_branding_choices();
	sync_branding_inputs();
	render_branding_preview();
	apply_branding();
	render_register_fields();
	render_all();
	render_change_requests();
	open_from_related_link();

	// 다른 화면의 바로가기(예: 고정 장소 QR → 「이 장소 고치기」)로 들어오면 해당 양식을 바로 엽니다.
	// ?edit_place=장소id : 장소 수정 양식 / ?event_place=장소id : 그 장소로 새 행사 추가
	function open_from_related_link() {
		var params = new URLSearchParams(location.search);
		var edit_place = params.get("edit_place");
		var event_place = params.get("event_place");
		var form = null;
		if (edit_place && document.getElementById("place_form")) {
			start_edit_place(edit_place);
			form = document.getElementById("place_form");
		} else if (event_place && document.getElementById("event_form")) {
			var select = document.getElementById("event_place");
			if (select && Array.prototype.some.call(select.options, function (option) { return option.value === event_place; })) select.value = event_place;
			form = document.getElementById("event_form");
			document.getElementById("event_name").focus();
		}
		if (form && form.scrollIntoView) form.scrollIntoView({ block: "start" });
	}

	// 식구님 본인 정보 수정 요청 (admin_change.html) -------------------------------
	// 시연: store.js 상태에서 처리 / 실제 서버: /api/admin/change-requests 로 처리. 승인해야 실제 정보에 반영됩니다.
	function change_field_label(key) {
		return audit_detail_labels[key] || key;
	}
	/* 바뀐 항목 한 줄: "생년월일: 이전 → 이후". 서버의 +82 번호는 010 모양으로 보입니다. */
	function change_line(key, before, after) {
		var show = function (value) { return key === "contact_phone" ? String(value || "").replace(/^\+82(\d{2})(\d{3,4})(\d{4})$/, "0$1-$2-$3") : value; };
		var line = el("p", "admin_list_meta", change_field_label(key) + ": ");
		/* 날짜·전화번호는 가운데에서 줄이 바뀌지 않게 묶습니다. */
		var value_class = key === "birth_date" || key === "contact_phone" ? "cell_nowrap" : "";
		if (before) {
			line.appendChild(el("span", value_class, show(before[key]) || "(비어 있음)"));
			line.appendChild(document.createTextNode(" → "));
		}
		line.appendChild(el("span", value_class, show(after[key]) || "(비움)"));
		return line;
	}
	/* 처리한 요청: 바꾸기 전 값을 다시 확인할 때 씁니다. */
	var change_history = [];
	function render_change_history() {
		var list = document.getElementById("change_history");
		if (!list) return;
		document.getElementById("change_history_block").hidden = !change_history.length;
		list.innerHTML = "";
		change_history.forEach(function (request) {
			var item = el("li", "admin_list_item");
			item.appendChild(el("p", "admin_list_title", request.name + " · " + (request.status === "approved" ? "승인" : "거절")));
			Object.keys(request.changes).forEach(function (key) { item.appendChild(change_line(key, request.before, request.changes)); });
			item.appendChild(el("p", "admin_list_meta", [request.decided_by_name, format_datetime_ko(request.decided_at)].filter(Boolean).join(" · ")));
			list.appendChild(item);
		});
	}
	/* 새 휴대폰 연결 요청: 실제 서버에만 있습니다. */
	var link_requests = [];
	function decide_link(request, approve) {
		admin_api("/api/admin/link-requests/" + encodeURIComponent(request.id) + "/" + (approve ? "approve" : "reject"), { method: "POST", body: {} }).then(function () {
			set_status("「" + request.name + "」 님의 휴대폰 연결을 " + (approve ? "승인했습니다. 그분 휴대폰에 곧 QR이 나옵니다." : "거절했습니다."));
			render_change_requests();
		}, function (error) { set_status(error.message, "error"); render_change_requests(); });
	}
	function render_link_requests() {
		var list = document.getElementById("link_list");
		if (!list || !admin_session_is_server()) return;
		document.getElementById("link_block").hidden = false;
		document.getElementById("link_count").textContent = link_requests.length ? "확인을 기다리는 연결 요청 " + link_requests.length + "건" : "기다리는 연결 요청이 없습니다.";
		list.innerHTML = "";
		link_requests.forEach(function (request) {
			var item = el("li", "admin_list_item");
			item.appendChild(el("p", "admin_list_title", request.name + " · 확인 번호 " + request.confirm_code));
			if (request.match_kind === "one") {
				item.appendChild(el("p", "admin_list_meta", [request.group, request.birth_date ? "생년월일 " + request.birth_date : ""].filter(Boolean).join(" · ") || "소속·생년월일 없음"));
			} else {
				item.appendChild(el("p", "admin_list_meta", request.match_kind === "many"
					? "같은 정보로 등록된 분이 여러 명입니다. 식구 명단에서 그분의 옮기기 코드를 만들어 주세요."
					: "입력한 정보와 맞는 분이 명단에 없습니다. 본인에게 이름과 생년월일을 다시 확인해 주세요."));
			}
			item.appendChild(el("p", "admin_list_meta", "요청 " + format_datetime_ko(request.created_at)));
			if (request.match_kind === "one") row_actions(item).appendChild(make_button("승인", "row_button row_button_accent", request.name + " 휴대폰 연결 승인", function (event) {
				ask_confirm("「" + request.name + "」 님이 맞고, 그분 휴대폰의 확인 번호가 " + request.confirm_code + " 인가요? 승인하면 그 휴대폰에서 QR과 출석 기록을 볼 수 있습니다.", "맞습니다, 승인하기", event.currentTarget, function () { decide_link(request, true); }, true);
			}));
			row_actions(item).appendChild(make_button("거절", "row_button row_button_danger", request.name + " 휴대폰 연결 거절", function () { decide_link(request, false); }));
			list.appendChild(item);
		});
	}
	function load_change_requests() {
		if (admin_session_is_server()) {
			return admin_api("/api/admin/change-requests").then(function (data) { link_requests = data.link_requests || []; change_history = data.history || []; return data.requests || []; });
		}
		var state = get_state();
		var list = (state.change_requests || []).filter(function (item) { return item.status === "pending"; }).map(function (item) {
			var visitor = state.visitors.find(function (v) { return v.id === item.visitor_id && !v.deleted_at; });
			if (!visitor) return null;
			var before = {};
			Object.keys(item.changes).forEach(function (key) {
				before[key] = visitor_profile_current(visitor, key);
			});
			return { id: item.id, visitor_id: item.visitor_id, name: visitor.name, changes: item.changes, before: before, created_at: item.created_at };
		}).filter(Boolean);
		change_history = (state.change_requests || []).filter(function (item) { return item.status === "approved" || item.status === "rejected"; }).map(function (item) {
			var visitor = state.visitors.find(function (v) { return v.id === item.visitor_id && !v.deleted_at; });
			return visitor ? Object.assign({ name: visitor.name }, item) : null;
		}).filter(Boolean).reverse().slice(0, 50);
		return Promise.resolve(list);
	}
	function decide_change(request, approve) {
		var done = function () {
			set_status("「" + request.name + "」 님의 정보 수정 요청을 " + (approve ? "승인해 반영했습니다." : "거절했습니다."));
			if (!admin_session_is_server()) render_all();
			render_audit();
			render_change_requests();
		};
		if (admin_session_is_server()) {
			admin_api("/api/admin/change-requests/" + encodeURIComponent(request.id) + "/" + (approve ? "approve" : "reject"), { method: "POST", body: {} })
				.then(done, function (error) { set_status(error.message, "error"); });
			return;
		}
		var result = decide_change_request(request.id, approve, "");
		if (result.status !== "ok") { set_status("이미 처리된 요청입니다. 목록을 새로 고쳤습니다.", "error"); render_change_requests(); return; }
		done();
	}
	function render_change_requests() {
		var counters = document.querySelectorAll("[data-change-count]");
		var list = document.getElementById("change_list");
		if (!list && !counters.length) return;
		load_change_requests().then(function (requests) {
			counters.forEach(function (node) { var total = requests.length + link_requests.length; node.textContent = total ? "승인 대기 " + total + "건" : "대기 없음"; });
			if (!list) return;
			render_link_requests();
			render_change_history();
			var count = document.getElementById("change_count");
			if (count) count.textContent = requests.length ? "승인을 기다리는 요청 " + requests.length + "건" : "기다리는 요청이 없습니다.";
			list.innerHTML = "";
			requests.forEach(function (request) {
				var item = el("li", "admin_list_item");
				var title = el("p", "admin_list_title name_with_avatar");
				title.append(make_avatar(avatar_person(get_state().visitors.find(function (v) { return v.id === request.visitor_id; }) || request)), el("span", "", request.name));
				item.appendChild(title);
				Object.keys(request.changes).forEach(function (key) {
					item.appendChild(change_line(key, request.before, request.changes));
				});
				item.appendChild(el("p", "admin_list_meta", "요청 " + format_datetime_ko(request.created_at)));
				row_actions(item).appendChild(make_button("승인", "row_button row_button_accent", request.name + " 정보 수정 승인", function (event) {
					/* 생년월일·전화번호는 새 휴대폰을 연결할 때 본인 확인에 쓰이므로 한 번 더 묻습니다. */
					if (request.changes.birth_date === undefined && request.changes.contact_phone === undefined) { decide_change(request, true); return; }
					ask_confirm("생년월일·전화번호는 새 휴대폰을 연결할 때 본인 확인에 쓰입니다. 「" + request.name + "」 님 본인이 요청한 것이 맞나요?", "맞습니다, 승인하기", event.currentTarget, function () { decide_change(request, true); }, true);
				}));
				row_actions(item).appendChild(make_button("거절", "row_button row_button_danger", request.name + " 정보 수정 거절", function (event) {
					ask_confirm("「" + request.name + "」 님의 정보 수정 요청을 거절할까요? 식구님 앱에 거절됐다고 보입니다.", "거절하기", event.currentTarget, function () { decide_change(request, false); });
				}));
				list.appendChild(item);
			});
		}, function (error) {
			counters.forEach(function (node) { node.textContent = ""; });
			if (list) set_status(error.message, "error");
		});
	}
})();

// 목적별 카테고리 탭 (명단·행사·통계·돌봄·꾸미기·운영)
(function () {
	function show_group(group) {
		document.querySelectorAll("[data-admin-tab]").forEach(function (tab) {
			tab.setAttribute("aria-selected", tab.dataset.adminTab === group ? "true" : "false");
		});
		document.querySelectorAll("[data-admin-group]").forEach(function (section) {
			section.hidden = section.dataset.adminGroup !== group;
		});
	}
	// 기능별 화면(body[data-admin-screen])은 그 화면의 기능(.screen_only) 하나만 보여 줍니다.
	// 탭으로 숨기면 그 기능까지 숨겨져 본문이 비므로, 이때는 탭 전환을 쓰지 않습니다.
	if (document.body.hasAttribute("data-admin-screen")) {
		document.querySelectorAll("[data-admin-group]").forEach(function (section) {
			section.hidden = !section.classList.contains("screen_only");
		});
		return;
	}
	document.querySelectorAll("[data-admin-tab]").forEach(function (tab) {
		tab.addEventListener("click", function () { show_group(tab.dataset.adminTab); });
	});
	show_group("roster");
})();
