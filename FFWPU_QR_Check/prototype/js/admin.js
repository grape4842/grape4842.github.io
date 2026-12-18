// 관리자 화면 동작: 명단 검색·필터·정렬, 수정·삭제·승인, 휴지통, 감사 로그,
// 행사·장소·반복 일정, 등록 항목 빌더, 로고·테마·계절 테마, 인쇄.
// 식구 본 데이터는 store.js 함수(get_state, register_visitor, update_visitor,
// delete_visitor, restore_visitor, reissue_token, export_visitors_csv 등)를 쓰고,
// store.js 에 없는 행사 장소·반복, 등록 항목, 가정명, 브랜딩은 이 파일의
// 보조 저장(localStorage)에 둡니다. 화면 문구는 admin.html, 모양은 css/admin.css 입니다.
(function () {
	"use strict";

	var aux_key = app_config.storage_key + "_admin_aux_v1";
	var default_logo_src = "../../FFWPU/img/Cheonwongung_Logo.png";
	var weekday_labels = ["일", "월", "화", "수", "목", "금", "토"];
	var theme_presets = [
		{ name: "보라", hex: "#B03A9D" },
		{ name: "남색", hex: "#1B3A6B" },
		{ name: "청록", hex: "#0B4F6C" },
		{ name: "초록", hex: "#14532D" },
		{ name: "갈색", hex: "#7A3B00" },
		{ name: "자주", hex: "#7A1F4D" },
		{ name: "검정", hex: "#1C1C1E" }
	];
	var season_presets = [
		{ value: "none", name: "계절 테마 없음", hex: "" },
		{ value: "auto", name: "지금 계절에 맞추기", hex: "" },
		{ value: "spring", name: "봄", hex: "#7A1F4D" },
		{ value: "summer", name: "여름", hex: "#0B4F6C" },
		{ value: "autumn", name: "가을", hex: "#7A3B00" },
		{ value: "winter", name: "겨울", hex: "#1B3A6B" }
	];
	var audit_labels = {
		"visitor.create": "식구 등록",
		"visitor.update": "식구 수정",
		"visitor.delete": "식구 삭제",
		"visitor.restore": "휴지통에서 복구",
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
		"field.update": "등록 항목 변경",
		"branding.update": "로고·테마 저장",
		"print.create": "인쇄 미리보기 만들기"
	};

	function default_fields() {
		return [
			{ id: "name", label: "이름", type: "text", required: true, options: "", builtin: true, locked: true },
			{ id: "birth_date", label: "생년월일", type: "date", required: false, options: "", builtin: true, locked: false },
			{ id: "phone", label: "전화번호", type: "tel", required: false, options: "", builtin: true, locked: false },
			{ id: "family_name", label: "가정명", type: "text", required: false, options: "", builtin: true, locked: false }
		];
	}

	function default_branding() {
		return { logo_type: "default", logo_data_url: "", theme_hex: "#B03A9D", season: "none" };
	}

	function default_aux() {
		return {
			visitor_meta: {},
			events: [],
			places: [{ id: "place_1", name: "본당", address: "", note: "데모 장소입니다. 실제 장소로 바꿔 주세요." }],
			fields: default_fields(),
			branding: default_branding()
		};
	}

	var aux = load_aux();
	var editing_visitor_id = null;
	var editing_event_id = null;
	var editing_place_id = null;
	var confirm_callback = null;
	var last_opener = null;
	var print_ready = false;

	function load_aux() {
		var base = default_aux();
		try {
			var raw = localStorage.getItem(aux_key);
			if (raw) {
				var parsed = JSON.parse(raw);
				if (parsed && typeof parsed === "object") {
					if (parsed.visitor_meta) base.visitor_meta = parsed.visitor_meta;
					if (Array.isArray(parsed.events)) base.events = parsed.events;
					if (Array.isArray(parsed.places)) base.places = parsed.places;
					if (Array.isArray(parsed.fields) && parsed.fields.length) base.fields = parsed.fields;
					if (parsed.branding) {
						for (var key in base.branding) {
							if (parsed.branding[key] !== undefined) base.branding[key] = parsed.branding[key];
						}
					}
				}
			}
		} catch (error) {
			// 저장값이 깨졌으면 기본값으로 시작합니다.
		}
		return base;
	}

	function save_aux() {
		try {
			localStorage.setItem(aux_key, JSON.stringify(aux));
		} catch (error) {
			set_status("브라우저 저장 공간이 부족해 일부 설정을 저장하지 못했습니다. 로고 이미지를 줄여 주세요.");
		}
	}

	// 데모 명단에 가정명을 한 번만 채워 가정 필터를 바로 시험할 수 있게 합니다.
	function seed_family_meta() {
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

	function meta_of(visitor_id) {
		if (!aux.visitor_meta[visitor_id]) {
			aux.visitor_meta[visitor_id] = { family_name: "", custom: {} };
		}
		if (!aux.visitor_meta[visitor_id].custom) aux.visitor_meta[visitor_id].custom = {};
		return aux.visitor_meta[visitor_id];
	}

	function family_of(visitor) {
		var meta = aux.visitor_meta[visitor.id];
		return meta && meta.family_name ? meta.family_name : "";
	}

	function log_admin(action, target_label) {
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

	function make_button(label, class_name, aria_label, handler) {
		var button = el("button", class_name, label);
		button.type = "button";
		if (aria_label) button.setAttribute("aria-label", aria_label);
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

	function refresh_family_options() {
		var selected = family_filter.value;
		var families = [];
		get_state().visitors.forEach(function (visitor) {
			var family = family_of(visitor);
			if (family && families.indexOf(family) === -1) families.push(family);
		});
		families.sort(function (a, b) { return a.localeCompare(b, "ko"); });
		family_filter.innerHTML = "";
		var all_option = el("option", "", "전체 가정");
		all_option.value = "all";
		family_filter.appendChild(all_option);
		var none_option = el("option", "", "가정 미지정");
		none_option.value = "__none__";
		family_filter.appendChild(none_option);
		families.forEach(function (family) {
			var option = el("option", "", family);
			option.value = family;
			family_filter.appendChild(option);
		});
		var exists = false;
		for (var i = 0; i < family_filter.options.length; i++) {
			if (family_filter.options[i].value === selected) exists = true;
		}
		family_filter.value = exists ? selected : "all";
	}

	function filtered_visitors() {
		var query = search_input.value.trim().toLowerCase();
		var query_digits = query.replace(/\D/g, "");
		var today = today_parts();
		var list = get_state().visitors.filter(function (visitor) {
			if (visitor.deleted_at) return false;
			if (status_filter.value !== "all" && visitor.approval_status !== status_filter.value) return false;
			var family = family_of(visitor);
			if (family_filter.value === "__none__" && family) return false;
			if (family_filter.value !== "all" && family_filter.value !== "__none__" && family !== family_filter.value) return false;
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
		var total = get_state().visitors.filter(function (v) { return !v.deleted_at; }).length;
		document.getElementById("result_count").textContent =
			"전체 " + total + "명 중 " + list.length + "명을 보여 줍니다.";
		tbody.innerHTML = "";
		if (!list.length) {
			var empty_row = el("tr");
			var empty_cell = el("td", "", "조건에 맞는 식구가 없습니다. 검색어나 필터를 바꿔 보세요.");
			empty_cell.colSpan = 7;
			empty_row.appendChild(empty_cell);
			tbody.appendChild(empty_row);
			return;
		}
		list.forEach(function (visitor) {
			var row = el("tr");
			var name_cell = el("th", "", visitor.name);
			name_cell.scope = "row";
			row.appendChild(name_cell);
			row.appendChild(el("td", "", visitor.birth_date ? format_date_ko(visitor.birth_date) : "미입력"));
			row.appendChild(el("td", "", mask_phone(visitor.phone) || "미입력"));
			row.appendChild(el("td", "", family_of(visitor) || "미지정"));
			var status_cell = el("td");
			var chip = el("span",
				"status_chip" + (visitor.approval_status === "approved" ? " status_chip_approved" : ""),
				status_text(visitor));
			status_cell.appendChild(chip);
			row.appendChild(status_cell);
			row.appendChild(el("td", "", visitor.attendance_count + "회"));
			var action_cell = el("td");
			action_cell.appendChild(make_button("수정", "row_button",
				visitor.name + " 정보 수정", function (event) {
					open_edit_dialog(visitor.id, event.currentTarget);
				}));
			if (visitor.approval_status !== "approved") {
				action_cell.appendChild(make_button("승인하기", "row_button row_button_accent",
					visitor.name + " 승인하기", function () { set_approval(visitor.id, "approved"); }));
			} else {
				action_cell.appendChild(make_button("승인 취소", "row_button",
					visitor.name + " 승인 대기로 되돌리기", function () { set_approval(visitor.id, "pending"); }));
			}
			action_cell.appendChild(make_button("삭제", "row_button row_button_danger",
				visitor.name + " 삭제", function (event) {
					ask_confirm(
						visitor.name + " 님을 휴지통으로 보낼까요? 휴지통에서 다시 되돌릴 수 있습니다.",
						"휴지통으로 보내기",
						event.currentTarget,
						function () {
							delete_visitor(visitor.id);
							render_all();
							document.getElementById("result_count").focus();
							set_status(visitor.name + " 님을 휴지통으로 보냈습니다.");
						});
				}));
			row.appendChild(action_cell);
			tbody.appendChild(row);
		});
	}

	// 2. 승인 처리 -----------------------------------------------------------
	function set_approval(visitor_id, approval_status) {
		var visitor = get_state().visitors.find(function (item) { return item.id === visitor_id; });
		if (!visitor) return;
		visitor.approval_status = approval_status;
		if (typeof save_state === "function") save_state();
		log_admin(approval_status === "approved" ? "visitor.approve" : "visitor.unapprove", visitor.name);
		render_roster();
		document.getElementById("result_count").focus();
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

	function render_register_fields() {
		var container = document.getElementById("register_fields");
		container.innerHTML = "";
		aux.fields.forEach(function (field) {
			container.appendChild(build_field_control("register", field, ""));
		});
	}

	document.getElementById("register_form").addEventListener("submit", function (event) {
		event.preventDefault();
		var values = read_field_values("register");
		if (!values.name) {
			set_status("이름을 입력해 주세요.");
			var name_input = document.getElementById("register_name");
			if (name_input) name_input.focus();
			return;
		}
		var visitor = register_visitor({
			name: values.name,
			birth_date: values.birth_date || "",
			phone: values.phone || ""
		});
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
			else if (field.id === "family_name") value = meta.family_name;
			else value = meta.custom[field.id];
			container.appendChild(build_field_control("edit", field, value));
		});
		document.getElementById("edit_status").value = visitor.approval_status;
		open_dialog(edit_dialog, opener);
	}

	document.getElementById("edit_form").addEventListener("submit", function (event) {
		event.preventDefault();
		var visitor = get_state().visitors.find(function (item) { return item.id === editing_visitor_id; });
		if (!visitor) return;
		var values = read_field_values("edit");
		if (!values.name) {
			set_status("이름을 입력해 주세요.");
			return;
		}
		var new_status = document.getElementById("edit_status").value;
		var status_changed = new_status !== visitor.approval_status;
		update_visitor(visitor.id, {
			name: values.name,
			birth_date: values.birth_date !== undefined ? values.birth_date : visitor.birth_date,
			phone: values.phone !== undefined ? values.phone : visitor.phone,
			approval_status: new_status
		});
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

	// 공통 확인 대화상자 ------------------------------------------------------
	var confirm_dialog = document.getElementById("confirm_dialog");

	function ask_confirm(message, yes_label, opener, callback) {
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
			action_cell.appendChild(make_button("복구하기", "row_button row_button_accent",
				visitor.name + " 복구하기", function () {
					restore_visitor(visitor.id);
					render_all();
					document.getElementById("result_count").focus();
					set_status(visitor.name + " 님을 명단으로 되돌렸습니다.");
				}));
			action_cell.appendChild(make_button("완전 삭제", "row_button row_button_danger",
				visitor.name + " 완전 삭제", function (event) {
					ask_confirm(
						visitor.name + " 님을 완전히 삭제할까요? 이 작업은 되돌릴 수 없습니다.",
						"완전히 삭제하기",
						event.currentTarget,
						function () {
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
		if (action.indexOf("field.") === 0) return "field";
		if (action.indexOf("branding.") === 0 || action === "organization.update") return "branding";
		if (action.indexOf("print.") === 0) return "print";
		if (action.indexOf("csv.") === 0) return "csv";
		if (action === "visitor.approve" || action === "visitor.unapprove") return "approval";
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
		document.getElementById("audit_count").textContent = "기록 " + logs.length + "건을 보여 줍니다.";
		tbody.innerHTML = "";
		if (!logs.length) {
			var empty_row = el("tr");
			var empty_cell = el("td", "", "아직 기록이 없습니다. 등록·수정 같은 작업을 하면 여기에 남습니다.");
			empty_cell.colSpan = 4;
			empty_row.appendChild(empty_cell);
			tbody.appendChild(empty_row);
			return;
		}
		logs.forEach(function (log) {
			var row = el("tr");
			row.appendChild(el("td", "", format_datetime_ko(log.created_at)));
			row.appendChild(el("td", "", audit_labels[log.action] || log.action));
			row.appendChild(el("td", "", log.target_label || "-"));
			row.appendChild(el("td", "", log.actor_name || "관리자"));
			tbody.appendChild(row);
		});
	}

	// 5. 행사·장소·반복 일정 관리 ---------------------------------------------
	// 행사 본 목록은 스캐너도 볼 수 있게 store.js 상태(events)에도 함께 맞춥니다.
	function sync_events_to_store() {
		var state = get_state();
		state.events = aux.events.map(function (event_item) {
			return { id: event_item.id, name: event_item.name, date: event_item.date };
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
					time: "",
					place_id: aux.places.length ? aux.places[0].id : "",
					repeat: "none",
					repeat_until: "",
					weekdays: []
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
			aux.places.forEach(function (place) {
				var option = el("option", "", place.name);
				option.value = place.id;
				select.appendChild(option);
			});
			select.value = selected;
			if (select_id === "print_place" && !select.value && aux.places.length) {
				select.value = aux.places[0].id;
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

	function render_events() {
		refresh_place_selects();
		var list = document.getElementById("event_list");
		list.innerHTML = "";
		if (!aux.events.length) {
			list.appendChild(el("li", "admin_list_empty", "아직 행사가 없습니다. 위에서 행사를 추가해 주세요."));
			return;
		}
		aux.events.forEach(function (event_item) {
			var item = el("li", "admin_list_item");
			item.appendChild(el("p", "admin_list_title", event_item.name));
			var meta_text = format_date_ko(event_item.date) +
				(event_item.time ? " " + event_item.time : "") +
				" · " + place_name(event_item.place_id) + " · " + repeat_text(event_item);
			if (event_item.repeat !== "none" && event_item.repeat_until) {
				meta_text += " · " + format_date_ko(event_item.repeat_until) + "까지";
			}
			item.appendChild(el("p", "admin_list_meta", meta_text));
			var upcoming = next_occurrences(event_item, 3);
			item.appendChild(el("p", "admin_list_meta", upcoming.length
				? "다음 일정: " + upcoming.map(function (date) {
					return format_occurrence(date, event_item.time);
				}).join(", ")
				: "다음 일정: 없습니다. 날짜나 반복 종료일을 확인해 주세요."));
			item.appendChild(make_button("수정", "row_button",
				event_item.name + " 행사 수정", function () { start_edit_event(event_item.id); }));
			item.appendChild(make_button("삭제", "row_button row_button_danger",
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
		document.getElementById("event_form").reset();
		document.getElementById("event_form_legend").textContent = "행사 추가";
		document.getElementById("event_submit_button").textContent = "행사 추가하기";
		document.getElementById("event_cancel_button").hidden = true;
	}

	function start_edit_event(event_id) {
		var event_item = aux.events.find(function (item) { return item.id === event_id; });
		if (!event_item) return;
		editing_event_id = event_id;
		document.getElementById("event_name").value = event_item.name;
		document.getElementById("event_date").value = event_item.date;
		document.getElementById("event_time").value = event_item.time || "";
		document.getElementById("event_place").value = event_item.place_id || "";
		document.getElementById("event_repeat").value = event_item.repeat || "none";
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
			set_status("행사 이름과 날짜를 입력해 주세요.");
			return;
		}
		if (repeat !== "none" && repeat_until && repeat_until < date) {
			set_status("반복 종료일은 행사 날짜보다 빠를 수 없습니다.");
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
			place_id: document.getElementById("event_place").value,
			repeat: repeat,
			repeat_until: repeat === "none" ? "" : repeat_until,
			weekdays: repeat === "weekly" ? weekdays : []
		};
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
		if (!aux.places.length) {
			list.appendChild(el("li", "admin_list_empty", "아직 장소가 없습니다. 위에서 장소를 추가해 주세요."));
		}
		aux.places.forEach(function (place) {
			var item = el("li", "admin_list_item");
			item.appendChild(el("p", "admin_list_title", place.name));
			var meta_parts = [];
			if (place.address) meta_parts.push(place.address);
			if (place.note) meta_parts.push(place.note);
			var used = aux.events.filter(function (event_item) { return event_item.place_id === place.id; }).length;
			meta_parts.push("행사 " + used + "개에서 사용 중");
			item.appendChild(el("p", "admin_list_meta", meta_parts.join(" · ")));
			item.appendChild(make_button("수정", "row_button",
				place.name + " 장소 수정", function () { start_edit_place(place.id); }));
			item.appendChild(make_button("삭제", "row_button row_button_danger",
				place.name + " 장소 삭제", function (event) {
					ask_confirm(
						"「" + place.name + "」 장소를 삭제할까요? 이 장소를 쓰는 행사는 장소 미지정이 됩니다.",
						"장소 삭제하기",
						event.currentTarget,
						function () {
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
		var place = aux.places.find(function (item) { return item.id === place_id; });
		if (!place) return;
		editing_place_id = place_id;
		document.getElementById("place_name").value = place.name;
		document.getElementById("place_address").value = place.address || "";
		document.getElementById("place_note").value = place.note || "";
		document.getElementById("place_form_legend").textContent = "장소 수정";
		document.getElementById("place_submit_button").textContent = "수정 저장하기";
		document.getElementById("place_cancel_button").hidden = false;
		document.getElementById("place_name").focus();
	}

	document.getElementById("place_form").addEventListener("submit", function (event) {
		event.preventDefault();
		var name = document.getElementById("place_name").value.trim();
		if (!name) {
			set_status("장소 이름을 입력해 주세요.");
			return;
		}
		var data = {
			name: name,
			address: document.getElementById("place_address").value.trim(),
			note: document.getElementById("place_note").value.trim()
		};
		if (editing_place_id) {
			var target = aux.places.find(function (item) { return item.id === editing_place_id; });
			if (target) {
				for (var key in data) target[key] = data[key];
			}
			log_admin("place.update", name);
			set_status("「" + name + "」 장소를 수정했습니다.");
		} else {
			data.id = "place_" + Date.now();
			aux.places.push(data);
			log_admin("place.create", name);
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
					set_status("항목 이름은 비울 수 없습니다.");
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

			var actions = el("div");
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
			set_status("항목 이름을 입력해 주세요.");
			return;
		}
		var duplicated = aux.fields.some(function (field) { return field.label === label; });
		if (duplicated) {
			set_status("같은 이름의 항목이 이미 있습니다. 다른 이름을 써 주세요.");
			document.getElementById("new_field_label").focus();
			return;
		}
		if (type === "select" && !options) {
			set_status("목록에서 고르기 항목은 선택지를 쉼표로 구분해 입력해 주세요.");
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

	// 7. 로고·테마·계절 테마 ---------------------------------------------------
	var branding_draft = null;

	function current_season_value() {
		var month = new Date().getMonth() + 1;
		if (month >= 3 && month <= 5) return "spring";
		if (month >= 6 && month <= 8) return "summer";
		if (month >= 9 && month <= 11) return "autumn";
		return "winter";
	}

	function season_preset(value) {
		var resolved = value === "auto" ? current_season_value() : value;
		return season_presets.find(function (preset) { return preset.value === resolved; }) || season_presets[0];
	}

	function theme_result(hex) {
		if (typeof accessible_theme === "function" && /^#[0-9A-Fa-f]{6}$/.test(hex)) {
			return accessible_theme(hex.toUpperCase());
		}
		return { background_hex: "#B03A9D", foreground_hex: "#FFFFFF", ratio: 9.79 };
	}

	function build_branding_choices() {
		var swatch_list = document.getElementById("theme_swatch_list");
		swatch_list.innerHTML = "";
		theme_presets.forEach(function (preset) {
			var label = el("label", "swatch_item");
			var color = el("span", "swatch_color");
			color.style.background = preset.hex;
			color.setAttribute("aria-hidden", "true");
			label.appendChild(color);
			label.appendChild(el("span", "", preset.name));
			label.appendChild(el("span", "", preset.hex));
			var radio = el("input");
			radio.type = "radio";
			radio.name = "theme_preset";
			radio.value = preset.hex;
			radio.setAttribute("aria-label", preset.name + " " + preset.hex);
			radio.addEventListener("change", function () {
				branding_draft.theme_hex = preset.hex;
				sync_branding_inputs();
				render_branding_preview();
			});
			label.appendChild(radio);
			swatch_list.appendChild(label);
		});
		var season_list = document.getElementById("season_choice_list");
		season_list.innerHTML = "";
		season_presets.forEach(function (preset) {
			var label = el("label", "choice_item");
			var radio = el("input");
			radio.type = "radio";
			radio.name = "season_theme";
			radio.value = preset.value;
			radio.addEventListener("change", function () {
				branding_draft.season = preset.value;
				var resolved = season_preset(preset.value);
				if (resolved.hex) branding_draft.theme_hex = resolved.hex;
				sync_branding_inputs();
				render_branding_preview();
			});
			label.appendChild(radio);
			var text = preset.name;
			if (preset.value === "auto") {
				text += " (지금은 " + season_preset("auto").name + ")";
			}
			label.appendChild(el("span", "", text));
			season_list.appendChild(label);
		});
	}

	function sync_branding_inputs() {
		document.querySelectorAll("input[name='logo_type']").forEach(function (radio) {
			radio.checked = radio.value === branding_draft.logo_type;
		});
		document.querySelectorAll("input[name='theme_preset']").forEach(function (radio) {
			radio.checked = radio.value.toUpperCase() === String(branding_draft.theme_hex).toUpperCase();
		});
		document.querySelectorAll("input[name='season_theme']").forEach(function (radio) {
			radio.checked = radio.value === branding_draft.season;
		});
		if (/^#[0-9A-Fa-f]{6}$/.test(branding_draft.theme_hex)) {
			document.getElementById("theme_color_input").value = branding_draft.theme_hex;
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
		var season = season_preset(branding_draft.season);
		var season_badge = document.getElementById("preview_season");
		season_badge.hidden = branding_draft.season === "none";
		season_badge.textContent = season.name + " 테마";
		var adjusted = result.background_hex.toUpperCase() !== String(branding_draft.theme_hex).toUpperCase();
		document.getElementById("theme_contrast_text").textContent =
			"고른 색 " + String(branding_draft.theme_hex).toUpperCase() +
			(adjusted ? "은(는) 대비를 맞추려고 " + result.background_hex + "로 보정해 씁니다. " : "을(를) 그대로 씁니다. ") +
			"버튼 글자와의 대비는 " + result.ratio.toFixed(2) + ":1입니다.";
	}

	// 저장된 브랜딩을 이 화면(헤더 로고와 강조 색)에 적용합니다.
	function apply_branding() {
		var result = theme_result(aux.branding.theme_hex);
		/* 승인 버튼도 다른 주요 버튼과 같은 브랜드 컬러를 씁니다. */
		document.documentElement.style.setProperty("--qr_theme_base", aux.branding.theme_hex);
		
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
			set_status("로고 이미지는 1MB 이하로 올려 주세요.");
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
			set_status("로고 이미지를 읽지 못했습니다. 다른 파일로 다시 시도해 주세요.");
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
			set_status("색 코드는 #B03A9D처럼 # 뒤에 여섯 자리로 입력해 주세요.");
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
			set_status("직접 올린 로고를 쓰려면 먼저 이미지 파일을 골라 주세요.");
			document.getElementById("logo_file").focus();
			return;
		}
		aux.branding = {
			logo_type: branding_draft.logo_type,
			logo_data_url: branding_draft.logo_data_url,
			theme_hex: branding_draft.theme_hex.toUpperCase(),
			season: branding_draft.season
		};
		save_aux();
		apply_branding();
		// 다른 화면 통합을 위해 기관 정보에도 테마 값을 남깁니다(로고 이미지 본문 제외).
		if (typeof update_organization === "function") {
			update_organization({
				theme_hex: aux.branding.theme_hex,
				season_theme: aux.branding.season,
				logo_type: aux.branding.logo_type
			});
		}
		log_admin("branding.update",
			"테마 " + aux.branding.theme_hex + " · " + season_preset(aux.branding.season).name);
		set_status("로고와 테마를 저장했습니다.");
	});

	document.getElementById("branding_reset_button").addEventListener("click", function (event) {
		ask_confirm(
			"로고와 테마를 기본값으로 되돌릴까요?",
			"기본값으로 되돌리기",
			event.currentTarget,
			function () {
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

	// 8. 인쇄: 이름표·스티커·장소 QR ------------------------------------------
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
			var place = aux.places.find(function (item) {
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
				place_card.appendChild(el("p", "print_name", place.name));
				if (event_item) {
					place_card.appendChild(el("p", "print_meta",
						event_item.name + " · " + format_date_ko(event_item.date) +
						(event_item.time ? " " + event_item.time : "")));
				}
				if (place.address) place_card.appendChild(el("p", "print_meta", place.address));
				place_card.appendChild(make_qr_canvas(
					"ffwpu-place:" + place.id, place.name + " 장소 QR 코드"));
				place_card.appendChild(el("p", "print_meta", "입구에서 QR을 보여 주세요."));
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
				area.appendChild(el("p", "admin_hint", "인쇄할 식구가 없습니다. 명단 필터를 확인해 주세요."));
				print_ready = false;
				return;
			}
			targets.forEach(function (visitor) {
				for (var copy = 0; copy < copies; copy++) {
					var card = el("article",
						"print_card " + (kind === "sticker" ? "print_sticker" : "print_name_tag"));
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
				(kind === "sticker" ? "스티커" : "이름표") + " " + made + "장");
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

	// CSV와 데모 초기화 --------------------------------------------------------
	document.getElementById("csv_button").addEventListener("click", function () {
		var list = filtered_visitors();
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
			log_admin("csv.export", "방문자 " + list.length + "명");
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
	});

	document.getElementById("reset_button").addEventListener("click", function (event) {
		ask_confirm(
			"데모 데이터를 처음 상태로 되돌릴까요? 등록한 식구와 행사·장소·등록 항목·테마 설정이 모두 초기화됩니다.",
			"데모 데이터 초기화하기",
			event.currentTarget,
			function () {
				reset_demo();
				aux = default_aux();
				seed_family_meta();
				merge_store_events();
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
	[search_input, status_filter, birthday_filter, family_filter, sort_select].forEach(function (control) {
		control.addEventListener("input", render_roster);
		control.addEventListener("change", render_roster);
	});
	document.getElementById("audit_filter").addEventListener("change", render_audit);
	document.getElementById("audit_search").addEventListener("input", render_audit);

	function render_all() {
		render_roster();
		render_trash();
		render_audit();
		render_events();
		render_places();
		render_fields();
		refresh_print_visitors();
		sync_print_fields();
	}

	// 시작 ---------------------------------------------------------------------
	seed_family_meta();
	merge_store_events();
	save_aux();
	build_weekday_checkboxes();
	document.getElementById("new_field_options_field").hidden = true;
	branding_draft = {
		logo_type: aux.branding.logo_type,
		logo_data_url: aux.branding.logo_data_url,
		theme_hex: aux.branding.theme_hex,
		season: aux.branding.season
	};
	build_branding_choices();
	sync_branding_inputs();
	render_branding_preview();
	apply_branding();
	render_register_fields();
	render_all();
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
	document.querySelectorAll("[data-admin-tab]").forEach(function (tab) {
		tab.addEventListener("click", function () { show_group(tab.dataset.adminTab); });
	});
	show_group("roster");
})();
