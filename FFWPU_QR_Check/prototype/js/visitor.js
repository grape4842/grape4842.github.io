// 내 출석 QR 화면 동작. 화면 문구와 모양은 visitor.html 과 css/components/pass_card.css 에서 고칩니다.
// 출석 기록은 원본 앱처럼 달력 형태에 도장이 찍힌 디자인으로 보여 줍니다.
(function () {
	if (is_admin_account_page()) return;
	// 화면이 나뉘어 패스 선택이 없는 화면에서는, 보이지 않는 선택 요소로 현재 패스만 정합니다.
	var select = document.getElementById("pass_select") || document.createElement("select");
	function on(id, event_name, handler) {
		var node = document.getElementById(id);
		if (node) node.addEventListener(event_name, handler);
	}
	var state = get_state();
	state.visitors.filter(function (v) { return !v.deleted_at; }).forEach(function (visitor) {
		var option = document.createElement("option");
		option.value = visitor.id;
		option.textContent = visitor.name;
		select.appendChild(option);
	});
	try {
		var my_pass_id = localStorage.getItem("my_pass_id");
		if (my_pass_id && select.querySelector('option[value="' + my_pass_id + '"]')) select.value = my_pass_id;
	} catch (error) {}

	// 도장 그림은 common.js의 stamp_logo_catalog(가정연합·천일국 로고)에서 고릅니다.
	var chosen_stamp = stamp_logo_of(read_chosen_stamp()).id;
	function read_chosen_stamp() {
		try { return localStorage.getItem("qr_stamp_shape") || "logo"; } catch (error) { return "logo"; }
	}

	function open_dialog(id) {
		var dialog = document.getElementById(id);
		if (typeof dialog.showModal === "function") dialog.showModal();
		else dialog.setAttribute("open", "");
	}

	var cursor = new Date();
	cursor.setDate(1);

	function stamp_img(id) {
		return '<img class="stamp_mark stamp_mark_logo" src="' + stamp_logo_of(id).src + '" alt="" aria-hidden="true">';
	}

	function esc_attr(text) {
		return String(text == null ? "" : text).replace(/[&<>"']/g, function (c) {
			return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
		});
	}

	/* 행사별 도장: 로그의 stamp_id(없으면 행사의 stamp_id)로 관리자 도장 목록을 찾습니다. */
	function admin_stamp_of(log) {
		var aux = load_admin_aux();
		var stamp_id = log.stamp_id || "";
		if (!stamp_id && log.event_id) {
			var event_item = (get_state().events || []).find(function (item) { return item.id === log.event_id; })
				|| (Array.isArray(aux.events) ? aux.events.find(function (item) { return item.id === log.event_id; }) : null);
			if (event_item) stamp_id = event_item.stamp_id || "";
		}
		if (get_state().source === "member") {
			var logo = stamp_logo_catalog.find(function (item) { return item.id === stamp_id; });
			return logo ? { logo_id: logo.id, name: logo.name } : null;
		}
		if (!stamp_id || !Array.isArray(aux.stamps)) return null;
		return aux.stamps.find(function (stamp) { return stamp.id === stamp_id; }) || null;
	}

	function stamp_html_for_log(log) {
		var stamp = admin_stamp_of(log);
		if (!stamp) return { html: stamp_img(chosen_stamp), name: "" };
		/* 관리자가 직접 올린 그림만 그대로 쓰고, 예전 기본 그림 경로(FFWPU/img)는 로고 목록으로 바꿉니다. */
		if (stamp.image_url && !/FFWPU\/img\//.test(stamp.image_url)) {
			return {
				html: '<img class="stamp_mark stamp_mark_image" src="' + esc_attr(stamp.image_url) + '" alt="" aria-hidden="true">',
				name: stamp.name || ""
			};
		}
		return { html: stamp_img(stamp.logo_id || stamp.shape), name: stamp.name || "" };
	}

	// 실제 출석 기록(logs, 취소 제외)과 데모 누적 횟수를 합쳐 출석한 날짜를 만듭니다.
	// 날짜마다 그날 찍힌 도장(행사 도장 우선, 없으면 고른 도장)을 함께 돌려줍니다.
	function attended_dates(visitor) {
		var dates = {};
		var real_count = 0;
		get_state().logs.filter(function (log) { return log.visitor_id === visitor.id && !log.cancelled_at; }).forEach(function (log) {
			/* 달력은 현지 날짜 기준입니다(UTC 날짜로 자르면 아침 출석이 전날로 밀립니다). */
			var when = new Date(log.checked_in_at || log.checked_at || log.created_at || "");
			if (isNaN(when.getTime())) return;
			var key = when.getFullYear() + "-" + String(when.getMonth() + 1).padStart(2, "0") + "-" + String(when.getDate()).padStart(2, "0");
			real_count++;
			if (!dates[key]) dates[key] = { count: 0, stamp: stamp_html_for_log(log) };
			dates[key].count++;
			/* 같은 날 여러 건이면 행사 도장이 있는 쪽을 보여 줍니다. */
			if (!dates[key].stamp.name) dates[key].stamp = stamp_html_for_log(log);
		});
		if (get_state().source === "member") return dates; // 실제 기록에는 예시 도장을 채우지 않습니다.
		// 데모 데이터: 실제 로그를 뺀 나머지 누적 횟수만큼 지난 주일(대예배)에 출석한 것으로 보여 줍니다.
		var remaining = Math.max(0, visitor.attendance_count - real_count);
		var day = new Date();
		var guard = 0;
		while (remaining > 0 && guard < 3650) {
			guard++;
			if (day.getDay() === 0) {
				var key = day.getFullYear() + "-" + String(day.getMonth() + 1).padStart(2, "0") + "-" + String(day.getDate()).padStart(2, "0");
				if (!dates[key]) {
					dates[key] = { count: 1, stamp: { html: stamp_img(chosen_stamp), name: "" } };
					remaining--;
				}
			}
			day.setDate(day.getDate() - 1);
		}
		return dates;
	}

	function render_calendar(visitor) {
		if (!document.getElementById("calendar_table")) return;
		var year = cursor.getFullYear();
		var month = cursor.getMonth();
		/* 제목: 양력을 먼저 크게, 그 아래 줄에 이 달의 천력 범위(1일 ~ 말일)를 작게 보여 줍니다. */
		var title = document.getElementById("calendar_title");
		title.textContent = new Intl.DateTimeFormat(tts_language[current_language()] || "ko-KR", { year: "numeric", month: "long" }).format(cursor);
		var cheon_range = format_cheonryeok_range(new Date(year, month, 1), new Date(year, month + 1, 0));
		if (cheon_range) {
			var sub = document.createElement("span");
			sub.className = "calendar_title_sub";
			sub.textContent = cheon_range;
			title.appendChild(sub);
		}
		var dates = attended_dates(visitor);
		var first_day = new Date(year, month, 1).getDay();
		var last_date = new Date(year, month + 1, 0).getDate();
		var weekday_format = new Intl.DateTimeFormat(tts_language[current_language()] || "ko-KR", { weekday: "short" });
		var weekdays = [0, 1, 2, 3, 4, 5, 6].map(function (day) { return weekday_format.format(new Date(2024, 0, 7 + day)); });
		var html = "<caption class=\"a11y-txt\">" + year + "년 " + (month + 1) + "월 출석 달력</caption><thead><tr>"
			+ weekdays.map(function (w) { return "<th scope=\"col\">" + w + "</th>"; }).join("") + "</tr></thead><tbody><tr>";
		for (var i = 0; i < first_day; i++) html += "<td></td>";
		var now = new Date();
		var today_date = now.getFullYear() === year && now.getMonth() === month ? now.getDate() : 0;
		for (var date = 1; date <= last_date; date++) {
			var key = year + "-" + String(month + 1).padStart(2, "0") + "-" + String(date).padStart(2, "0");
			var is_today = date === today_date;
			var entry = dates[key];
			var count = entry ? entry.count : 0;
			var label = (is_today ? "오늘, " : "") + (month + 1) + "월 " + date + "일" + (count ? ", 출석 " + count + "건" : "")
				+ (entry && entry.stamp.name ? ", " + entry.stamp.name + " 도장" : "");
			/* 오늘: iOS 캘린더처럼 날짜 숫자를 채운 원으로 표시하고, 화면 낭독기에는 aria-current="date"로 알립니다. */
			html += "<td class=\"calendar_day" + (count ? " calendar_day_attended" : "") + (is_today ? " calendar_today" : "") + "\""
				+ (is_today ? " aria-current=\"date\"" : "") + " aria-label=\"" + esc_attr(label) + "\">"
				+ "<span class=\"calendar_date\">" + date + "</span>"
				/* 도장 자리는 도장이 없어도 같은 크기로 둡니다(모든 날짜 칸 크기 일관, css/components/calendar.css). */
				+ "<span class=\"calendar_stamp_slot\"" + (count ? " data-tooltip=\"" + esc_attr(entry.stamp.name || stamp_label(chosen_stamp)) + "\"" : "") + ">" + (count ? entry.stamp.html : "") + "</span>"
				+ (count > 1 ? "<span class=\"calendar_badge\">" + count + "</span>" : "")
				+ "</td>";
			if ((first_day + date) % 7 === 0 && date < last_date) html += "</tr><tr>";
		}
		/* 마지막 주의 빈 칸도 채워 주(週) 사이 구분선이 끝까지 이어지게 합니다. */
		for (var pad = (first_day + last_date) % 7; pad !== 0 && pad < 7; pad++) html += "<td></td>";
		html += "</tr></tbody>";
		document.getElementById("calendar_table").innerHTML = html;
	}

	function stamp_label(id) {
		return id === "logo" ? t("stamp_logo") : stamp_logo_of(id).name;
	}

	function show_chosen_stamp_name() {
		var node = document.getElementById("stamp_choice_current");
		if (node) node.textContent = stamp_label(chosen_stamp);
	}

	function render_stamp_choice() {
		var group = document.getElementById("stamp_choice_group");
		if (!group) return;
		group.innerHTML = stamp_logo_catalog.map(function (item) {
			/* 화면에는 로고만 보이고, 이름은 화면 낭독기용으로 숨깁니다. 고른 도장 이름은 아래 한 줄에 보입니다. */
			return "<label class=\"stamp_tile\"><input type=\"radio\" name=\"stamp_shape\" value=\"" + item.id + "\""
				+ (item.id === chosen_stamp ? " checked" : "") + ">" + stamp_img(item.id)
				+ "<span class=\"stamp_tile_name\">" + esc_attr(stamp_label(item.id)) + "</span></label>";
		}).join("");
		show_chosen_stamp_name();
		group.querySelectorAll("input").forEach(function (input) {
			input.addEventListener("change", function () {
				chosen_stamp = input.value;
				localStorage.setItem("qr_stamp_shape", chosen_stamp);
				show_chosen_stamp_name();
				render();
				announce("출석 도장을 " + stamp_label(chosen_stamp) + "(으)로 바꿨습니다. 행사 도장이 정해진 날은 그 도장이 찍힙니다.");
			});
		});
	}

	function render() {
		var visitor = get_state().visitors.find(function (v) { return v.id === select.value; });
		if (!visitor) return;
		if (document.getElementById("pass_name")) document.getElementById("pass_name").textContent = visitor.name;
		/* 예시 화면의 QR은 언제나 서버에 「테스터」로 등록된 한 개입니다(server/scripts/tester_visitor.sql). */
		var pass_token = member_uses_server() && !member_link() ? "demo-token-0001" : visitor.qr_token;
		if (document.getElementById("pass_qr")) draw_qr_with_logo(document.getElementById("pass_qr"), pass_token, stamp_logo_catalog[0].src, 1024);
		var group_label = format_group_label(visitor_profile_value(visitor, "f_group"), visitor_profile_value(visitor, "f_zone"));
		var blessing_label = visitor_profile_value(visitor, "f_blessing");
		if (document.getElementById("pass_meta")) document.getElementById("pass_meta").textContent = t("attendance_count", { count: visitor.attendance_count })
			+ (group_label ? " · " + group_label : "")
			+ (blessing_label ? " · " + blessing_label : "");
		render_calendar(visitor);
		render_profile(visitor);
		render_change_state(visitor);
		render_family(visitor);
		render_bio_status(visitor);
	}

	on("calendar_prev","click", function () {
		cursor.setMonth(cursor.getMonth() - 1);
		render();
		announce(document.getElementById("calendar_title").textContent + " 달력을 보여 줍니다.");
	});
	on("calendar_next","click", function () {
		cursor.setMonth(cursor.getMonth() + 1);
		render();
		announce(document.getElementById("calendar_title").textContent + " 달력을 보여 줍니다.");
	});
	on("guide_open","click", function () {
		open_dialog("guide_dialog");
	});
	select.addEventListener("change", function () {
		render();
		var visitor = current_visitor();
		if (visitor) announce(visitor.name + " 님의 패스를 보여 줍니다. " + t("attendance_count", { count: visitor.attendance_count }));
	});

	/* ---------- 축복·구역 입력 (방문자) ---------- */
	function current_visitor() {
		return get_state().visitors.find(function (v) { return v.id === select.value; }) || null;
	}

	function fill_group_select(node, value) {
		node.innerHTML = '<option value="">' + t("zone_none") + "</option>" + group_options.map(function (option) {
			return '<option value="' + option + '"' + (option === value ? " selected" : "") + ">" + option + "</option>";
		}).join("");
	}

	function blessing_choices_html(name, choice) {
		var options = [
			["blessed", "축복가정"], ["none", blessing_none], ["peace", blessing_peace], ["guest", blessing_guest]
		];
		return options.map(function (option) {
			return '<label class="choice_item"><input type="radio" name="' + name + '" value="' + option[0] + '"'
				+ (option[0] === choice ? " checked" : "") + "><span>" + option[1] + "</span></label>";
		}).join("");
	}

	function fill_blessing_name_select(node, value, birth_year) {
		var options = blessing_options(birth_year);
		if (value && value !== blessing_unnamed && options.indexOf(value) === -1) options = [value].concat(options);
		node.innerHTML = '<option value="' + blessing_unnamed + '">' + blessing_unnamed + "</option>" + options.map(function (option) {
			/* 저장된 값(value)이 목록에 섞여 들어오므로 이스케이프합니다. */
			return '<option value="' + esc_attr(option) + '"' + (option === value ? " selected" : "") + ">" + esc_attr(option) + "</option>";
		}).join("");
		if (value) node.value = value;
	}

	function render_profile(visitor) {
		var group_node = document.getElementById("profile_group");
		if (!group_node || !visitor) return;
		var group = visitor_profile_value(visitor, "f_group");
		var zone = visitor_profile_value(visitor, "f_zone");
		var blessing = visitor_profile_value(visitor, "f_blessing");
		var name_input = document.getElementById("profile_name");
		if (name_input && document.activeElement !== name_input) name_input.value = visitor.name || "";
		var birth_input = document.getElementById("profile_birth");
		if (birth_input && document.activeElement !== birth_input) birth_input.value = visitor.birth_date || "";
		if (birth_input) {
			var today = new Date();
			birth_input.max = today.getFullYear() + "-" + String(today.getMonth() + 1).padStart(2, "0") + "-" + String(today.getDate()).padStart(2, "0");
		}
		var phone_hint = document.getElementById("profile_phone_hint");
		if (phone_hint) phone_hint.textContent = visitor.phone ? t("profile_phone_now", { phone: mask_phone(visitor.phone) }) : t("profile_phone_none");
		mount_church_field(document.getElementById("profile_phone").closest(".field"), "profile_church", visitor_profile_value(visitor, "f_church"));
		mount_person_fields(document.getElementById("profile_church_box"), "profile_person", visitor_profile_value(visitor, "f_gender"), visitor_profile_value(visitor, "f_citizen_no"), true);
		fill_group_select(group_node, group);
		render_zone_choices(document.getElementById("profile_zone"), "profile_zone_choice", zone, t("zone_none"));
		document.getElementById("profile_zone_field").hidden = !can_pick_zone(group);
		var choice = blessing_choice_of(blessing);
		document.getElementById("profile_blessing_choices").innerHTML = blessing_choices_html("profile_blessing_choice", choice);
		var birth_year = visitor.birth_date ? Number(String(visitor.birth_date).slice(0, 4)) : null;
		fill_blessing_name_select(document.getElementById("profile_blessing_name"), choice === "blessed" ? blessing : "", birth_year);
		var generation_field = mount_generation_field(document.getElementById("profile_blessing_choices").closest("fieldset"), "profile_generation", blessing);
		document.getElementById("profile_blessing_name_field").hidden = choice !== "blessed";
		document.querySelectorAll('input[name="profile_blessing_choice"]').forEach(function (radio) {
			radio.addEventListener("change", function () {
				document.getElementById("profile_blessing_name_field").hidden = radio.value !== "blessed";
				generation_field.hidden = radio.value !== "none";
			});
		});
	}

	on("profile_group","change", function (event) {
		document.getElementById("profile_zone_field").hidden = !can_pick_zone(event.target.value);
	});

	/* 식구님이 고친 정보는 바로 바뀌지 않고, 관리자 승인 후에 반영됩니다. */
	function read_profile_form() {
		var checked = document.querySelector('input[name="profile_blessing_choice"]:checked');
		var choice = checked ? checked.value : "";
		var blessing = choice === "blessed" ? document.getElementById("profile_blessing_name").value
			: choice === "none" ? unblessed_value(checked_radio_value("profile_generation"))
			: choice === "peace" ? blessing_peace
			: choice === "guest" ? blessing_guest : "";
		var group = document.getElementById("profile_group").value;
		var name_node = document.getElementById("profile_name");
		var result = {
			f_group: group,
			f_zone: can_pick_zone(group) ? checked_radio_value("profile_zone_choice") : "",
			f_blessing: blessing
		};
		var church = read_church("profile_church");
		if (church) result.f_church = church;
		var person = read_person_fields("profile_person");
		result.f_gender = person.f_gender;
		if (person.f_citizen_no) result.f_citizen_no = person.f_citizen_no; /* 비어 있으면 바꾸지 않습니다 */
		/* 이름이 비어 있으면 바꾸지 않습니다(이름은 지울 수 없음). */
		if (name_node && name_node.value.trim()) result.f_name = name_node.value.replace(/\s+/g, " ").trim().slice(0, 40);
		/* 생년월일·전화번호도 비어 있으면 바꾸지 않습니다. */
		var birth = document.getElementById("profile_birth").value;
		var phone = document.getElementById("profile_phone").value.trim();
		if (birth) result.birth_date = birth;
		if (phone) result.contact_phone = phone;
		return result;
	}

	var change_field_i18n = { f_name: "label_name", birth_date: "admin_birth", contact_phone: "admin_phone", f_gender: "label_gender", f_citizen_no: "label_citizen_no", f_church: "label_church", f_group: "label_group", f_zone: "zone_label", f_blessing: "label_blessing" };

	function format_request_time(iso) {
		var date = new Date(iso);
		if (isNaN(date.getTime())) return "";
		return new Intl.DateTimeFormat(tts_language[current_language()] || "ko-KR", {
			month: "long", day: "numeric", hour: "numeric", minute: "2-digit"
		}).format(date);
	}

	function render_change_state(visitor) {
		var box = document.getElementById("profile_change_state");
		if (!box || !visitor || typeof latest_change_for !== "function") return;
		var request = latest_change_for(visitor.id);
		box.hidden = !request;
		if (!request) return;
		var title_key = request.status === "pending" ? "change_pending"
			: request.status === "approved" ? "change_approved" : "change_rejected";
		box.setAttribute("data-change-status", request.status);
		document.getElementById("profile_change_heading").textContent = t(title_key);
		document.getElementById("profile_change_list").innerHTML = Object.keys(request.changes || {}).map(function (key) {
			var value = (key === "contact_phone" ? mask_phone(request.changes[key]) : key === "f_gender" ? gender_text(request.changes[key]) : request.changes[key]) || "—";
			return "<li><span class=\"change_state_key\">" + esc_attr(t(change_field_i18n[key] || key)) + "</span> " + esc_attr(value) + "</li>";
		}).join("");
		var meta = t("change_requested_at", { time: format_request_time(request.created_at) });
		if (request.status === "rejected" && request.reject_reason) meta += " · " + t("change_reason", { reason: request.reject_reason });
		document.getElementById("profile_change_meta").textContent = meta;
		document.getElementById("profile_change_cancel").hidden = request.status !== "pending";
	}

	on("profile_save","click", function () {
		var visitor = current_visitor();
		if (!visitor) return;
		if (read_church("profile_church") === null) {
			document.getElementById("profile_status").textContent = t("church_required");
			document.getElementById("profile_church_name").focus();
			return;
		}
		if (get_state().source === "member") {
			var form = read_profile_form();
			send_change("POST", { profile_data: form, birth_date: form.birth_date, contact_phone: form.contact_phone }, "change_sent");
			return;
		}
		var result = request_profile_change(visitor.id, read_profile_form());
		var status_node = document.getElementById("profile_status");
		status_node.textContent = result.status === "ok" ? t("change_sent")
			: result.status === "no_changes" ? t("change_no_changes")
			: result.status === "withdrawn" ? t("change_withdrawn") : t("find_error_title");
		if (result.status === "ok") document.getElementById("profile_phone").value = "";
		render_change_state(visitor);
	});

	/* 정보 수정 요청을 서버로 보내거나 취소합니다. */
	function send_change(method, body, done_key) {
		var status_node = document.getElementById("profile_status");
		status_node.textContent = t("mb_sending");
		member_api("/api/pass/me/change-request", { method: method, body: body }).then(function (result) {
			status_node.textContent = t(method === "POST" && !result.request ? "change_withdrawn" : done_key);
			document.getElementById("profile_phone").value = "";
			return member_refresh().catch(function () {});
		}).catch(function (error) {
			status_node.textContent = error.code === "NO_CHANGES" ? t("change_no_changes") : error.message;
		});
	}

	on("profile_change_cancel","click", function () {
		var visitor = current_visitor();
		if (!visitor) return;
		if (get_state().source === "member") {
			send_change("DELETE", undefined, "change_canceled");
			return;
		}
		if (cancel_profile_change(visitor.id)) document.getElementById("profile_status").textContent = t("change_canceled");
		render_change_state(visitor);
		var save_button = document.getElementById("profile_save");
		if (save_button) save_button.focus();
	});

	/* ---------- 가족 동반 출석 ---------- */
	function render_family(visitor) {
		var node = document.getElementById("family_choices");
		if (!node || !visitor) return;
		if (get_state().source === "member") {
			/* 연결된 가족만 보입니다. 전체 명단은 식구님 화면에 내려오지 않습니다. */
			var family = get_state().family.filter(function (item) { return item.id !== visitor.id; });
			node.innerHTML = family.length ? family.map(function (item) {
				return '<label class="choice_item"><input type="checkbox" name="family_companion" value="' + esc_attr(item.id) + '"'
					+ (item.is_companion ? " checked" : "") + "><span>" + esc_attr(item.name) + "</span></label>";
			}).join("") : "<p>" + esc_attr(t("mb_family_none")) + "</p>";
			node.querySelectorAll(".choice_item").forEach(function (row, index) {
				row.insertBefore(make_avatar(avatar_person(family[index], get_state().avatar_images)), row.lastChild);
			});
			document.getElementById("family_save").hidden = !family.length;
			document.getElementById("family_link").hidden = false;
			document.getElementById("family_join_form").hidden = family.length > 0;
			document.getElementById("family_leave").hidden = !family.length;
			return;
		}
		/* 동반 목록과 관리자 가족 묶기(family_id) 양쪽을 합쳐 체크 상태로 보여 줍니다. */
		var chosen = Array.isArray(visitor.family_companion_ids) ? visitor.family_companion_ids.slice() : [];
		if (visitor.family_id) {
			get_state().visitors.forEach(function (v) {
				if (!v.deleted_at && v.id !== visitor.id && v.family_id === visitor.family_id && chosen.indexOf(v.id) === -1) {
					chosen.push(v.id);
				}
			});
		}
		node.innerHTML = get_state().visitors.filter(function (v) {
			return !v.deleted_at && v.id !== visitor.id;
		}).map(function (v) {
			/* 이름은 식구가 직접 입력한 값이라 반드시 이스케이프합니다(XSS 방지). */
			return '<label class="choice_item"><input type="checkbox" name="family_companion" value="' + esc_attr(v.id) + '"'
				+ (chosen.indexOf(v.id) !== -1 ? " checked" : "") + "><span>" + esc_attr(v.name) + "</span></label>";
		}).join("");
	}

	on("family_save","click", function () {
		var visitor = current_visitor();
		if (!visitor) return;
		var ids = [];
		document.querySelectorAll('input[name="family_companion"]:checked').forEach(function (node) { ids.push(node.value); });
		if (get_state().source === "member") {
			family_request("PATCH", { companion_ids: ids }, function () { return t("family_saved"); });
			return;
		}
		var previous = Array.isArray(visitor.family_companion_ids) ? visitor.family_companion_ids.slice() : [];
		if (visitor.family_id) {
			get_state().visitors.forEach(function (v) {
				if (v.id !== visitor.id && v.family_id === visitor.family_id && previous.indexOf(v.id) === -1) previous.push(v.id);
			});
		}
		visitor.family_companion_ids = ids;
		if (ids.length) {
			visitor.family_id = visitor.family_id || ("family_" + visitor.id);
			get_state().visitors.forEach(function (v) {
				if (ids.indexOf(v.id) !== -1) {
					/* 상대 쪽 동반 목록에도 나를 넣어 양방향으로 맞춥니다. */
					v.family_id = visitor.family_id;
					var theirs = Array.isArray(v.family_companion_ids) ? v.family_companion_ids.slice() : [];
					[visitor.id].concat(ids).forEach(function (id) {
						if (id !== v.id && theirs.indexOf(id) === -1) theirs.push(id);
					});
					v.family_companion_ids = theirs;
				}
			});
		} else {
			visitor.family_id = "";
		}
		/* 체크를 푼 가족은 상대 목록에서도 나를 빼고, 혼자 남으면 묶음을 풉니다. */
		previous.filter(function (id) { return ids.indexOf(id) === -1; }).forEach(function (id) {
			var other = get_state().visitors.find(function (v) { return v.id === id; });
			if (!other) return;
			other.family_companion_ids = (Array.isArray(other.family_companion_ids) ? other.family_companion_ids : [])
				.filter(function (other_id) { return other_id !== visitor.id; });
			if (!other.family_companion_ids.length) other.family_id = "";
		});
		save_state();
		document.getElementById("family_status").textContent = t("family_saved");
		announce(t("family_saved") + (ids.length ? " 동반 " + ids.length + "명입니다." : " 동반 가족이 없습니다."));
		render_family(visitor);
	});

	/* ---------- 내 정보 찾기 (생년월일·전화, 시도 제한) ---------- */
	var find_guard_key = "ffwpu_qr_check_find_guard_v1";
	function load_find_guard() {
		try { return JSON.parse(localStorage.getItem(find_guard_key) || "{}"); } catch (error) { return {}; }
	}
	function save_find_guard(guard) {
		try { localStorage.setItem(find_guard_key, JSON.stringify(guard)); } catch (error) {}
	}
	function normalize_name(value) {
		return String(value || "").normalize("NFC").replace(/\s+/g, "").toLowerCase();
	}

	document.querySelectorAll('input[name="find_method"]').forEach(function (radio) {
		radio.addEventListener("change", function () {
			var by_birth = document.querySelector('input[name="find_method"]:checked').value === "birth";
			document.getElementById("find_phone_field").hidden = by_birth;
			document.getElementById("find_birth_field").hidden = !by_birth;
		});
	});

	function show_found_pass(visitor) {
		select.value = visitor.id;
		render();
		document.getElementById("find_status").textContent = t("find_found", { name: visitor.name });
		announce(t("find_found", { name: visitor.name }));
		try { localStorage.setItem("my_pass_id", visitor.id); } catch (error) {}
		location.href = "visitor.html";
	}

	var human = typeof human_check_mount === "function" && document.getElementById("member_human_check")
		? human_check_mount(document.getElementById("member_human_check"), document.getElementById("find_form") ? "pass_lookup" : "pass_claim")
		: null;
	var is_sending = false;

	/* 찾기·옮기기를 서버로 보내고, 성공하면 이 기기에 연결해 내 QR로 갑니다. on_other는 못 찾은 경우의 안내입니다. */
	function link_on_server(path, body, status, on_other) {
		if (is_sending) return;
		if (human && !human.ready_for_submit(function (text) { status.textContent = text; })) return;
		is_sending = true;
		status.textContent = t("mb_sending");
		body.device = member_device();
		body.turnstile_token = human ? human.token() : "";
		member_api(path, { method: "POST", body: body }).then(function (result) {
			if (result.device_secret) {
				member_link_start(result);
				location.href = "visitor.html";
				return;
			}
			status.textContent = on_other(result);
		}).catch(function (error) {
			status.textContent = error.message;
		}).then(function () {
			is_sending = false;
			if (human) human.reset();
		});
	}

	function find_on_server(body, status) {
		/* 정보가 맞아도 바로 연결하지 않고 담당자에게 확인을 요청합니다(js/member_connect.js). */
		link_on_server("/api/pass/link-request", body, status, member_link_requested);
	}

	on("find_form","submit", function (event) {
		event.preventDefault();
		var status = document.getElementById("find_status");
		var guard = member_uses_server() ? {} : load_find_guard(); // 서버를 쓸 때는 서버가 시도 횟수를 셉니다.
		var now = Date.now();
		if (guard.locked_until && guard.locked_until > now) {
			status.textContent = t("lock_body", { count: 5, seconds: Math.ceil((guard.locked_until - now) / 1000) });
			return;
		}
		var name = document.getElementById("find_name").value.trim();
		if (!name) { status.textContent = t("find_name_required"); return; }
		var by_birth = document.querySelector('input[name="find_method"]:checked').value === "birth";
		var phone_last4 = document.getElementById("find_phone").value.replace(/\D/g, "");
		var birth = document.getElementById("find_birth").value;
		if (!by_birth && phone_last4.length !== 4) { status.textContent = t("find_phone_invalid"); return; }
		if (by_birth && !birth) { status.textContent = t("find_birth_invalid"); return; }
		if (member_uses_server()) {
			find_on_server({ name: name, method: by_birth ? "birth" : "phone", digits: phone_last4, birth_date: birth }, status);
			return;
		}
		var matched = get_state().visitors.filter(function (v) {
			if (v.deleted_at || normalize_name(v.name) !== normalize_name(name)) return false;
			return by_birth ? v.birth_date === birth : String(v.phone || "").replace(/\D/g, "").slice(-4) === phone_last4;
		});
		if (matched.length === 1) {
			save_find_guard({ failures: 0, locked_until: null });
			show_found_pass(matched[0]);
			return;
		}
		if (matched.length > 1) {
			save_find_guard({ failures: 0, locked_until: null });
			status.textContent = t("find_many");
			return;
		}
		var failures = (guard.locked_until && guard.locked_until <= now ? 0 : (guard.failures || 0)) + 1;
		if (failures >= 5) {
			save_find_guard({ failures: failures, locked_until: now + 30000 });
			status.textContent = t("lock_body", { count: 5, seconds: 30 });
		} else {
			save_find_guard({ failures: failures, locked_until: null });
			status.textContent = t("find_error_title") + " " + t("find_error_body") + " " + t("find_attempts_left", { count: 5 - failures });
		}
	});

	/* ---------- 패스 옮기기 (코드 발급/입력, 10분·1회용) ---------- */
	var claim_key = "ffwpu_qr_check_claim_v1";
	function load_claims() {
		try {
			var parsed = JSON.parse(localStorage.getItem(claim_key) || "[]");
			return Array.isArray(parsed) ? parsed : [];
		} catch (error) { return []; }
	}
	function save_claims(claims) {
		try { localStorage.setItem(claim_key, JSON.stringify(claims)); } catch (error) {}
	}

	function code_time_text(expires_at) {
		return new Date(expires_at).toLocaleTimeString(tts_language[current_language()] || "ko-KR", { hour: "2-digit", minute: "2-digit" });
	}

	/* 가족 연결(실제 정보): 한 사람이 코드를 만들고 상대가 자기 휴대폰에 입력하면 연결됩니다. */
	function family_request(method, body, done_text) {
		var status = document.getElementById("family_status");
		status.textContent = t("mb_sending");
		member_api("/api/pass/me/family", { method: method, body: body }).then(function (result) {
			return member_refresh().catch(function () {}).then(function () { status.textContent = done_text(result); });
		}).catch(function (error) { status.textContent = error.message; });
	}
	on("family_code_issue", "click", function () {
		var status = document.getElementById("family_status");
		status.textContent = t("mb_sending");
		member_api("/api/pass/me/family-code", { method: "POST", body: {} }).then(function (result) {
			document.getElementById("family_code").textContent = result.code.slice(0, 4) + "-" + result.code.slice(4);
			status.textContent = t("claim_issued", { time: code_time_text(result.expires_at) });
		}).catch(function (error) { status.textContent = error.message; });
	});
	on("family_join_form", "submit", function (event) {
		event.preventDefault();
		var input = document.getElementById("family_code_input");
		if (!input.value.trim()) { input.focus(); return; }
		family_request("POST", { code: input.value }, function (result) {
			input.value = "";
			return t("mb_family_joined", { name: result.name });
		});
	});
	on("family_leave", "click", function () { document.getElementById("family_leave_dialog").showModal(); });
	on("family_leave_cancel", "click", function () { document.getElementById("family_leave_dialog").close(); });
	on("family_leave_confirm", "click", function () {
		document.getElementById("family_leave_dialog").close();
		family_request("DELETE", undefined, function () { return t("mb_family_left"); });
	});

	on("claim_issue","click", function () {
		var visitor = current_visitor();
		if (!visitor) return;
		if (member_uses_server()) {
			var claim_status = document.getElementById("claim_status");
			if (!member_link()) { claim_status.textContent = t("mb_sample_body"); return; }
			claim_status.textContent = t("mb_sending");
			member_api("/api/pass/me/claim-code", { method: "POST", body: {} }).then(function (result) {
				document.getElementById("claim_code").textContent = result.code.slice(0, 4) + "-" + result.code.slice(4);
				claim_status.textContent = t("claim_issued", { time: code_time_text(result.expires_at) });
			}).catch(function (error) { claim_status.textContent = error.message; });
			return;
		}
		var alphabet = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
		var raw = "";
		var bytes = crypto.getRandomValues(new Uint8Array(8));
		bytes.forEach(function (byte) { raw += alphabet[byte % alphabet.length]; });
		var code = raw.slice(0, 4) + "-" + raw.slice(4);
		var expires_at = Date.now() + 10 * 60 * 1000;
		var claims = load_claims().filter(function (claim) { return claim.expires_at > Date.now() && !claim.used_at; });
		claims.push({ code: code, visitor_id: visitor.id, expires_at: expires_at, used_at: null });
		save_claims(claims);
		document.getElementById("claim_code").textContent = code;
		document.getElementById("claim_status").textContent = t("claim_issued", {
			time: new Date(expires_at).toLocaleTimeString(tts_language[current_language()] || "ko-KR", { hour: "2-digit", minute: "2-digit" })
		});
	});

	on("claim_form","submit", function (event) {
		event.preventDefault();
		var status = document.getElementById("claim_status");
		var input = document.getElementById("claim_input").value.trim().toUpperCase().replace(/\s+/g, "");
		if (member_uses_server()) {
			link_on_server("/api/pass/claim", { code: input.replace(/-/g, "") }, status, function (result) {
				return t(result.status === "used" ? "claim_used" : result.status === "expired" ? "claim_expired" : "claim_unknown");
			});
			return;
		}
		if (input.length === 8 && input.indexOf("-") === -1) input = input.slice(0, 4) + "-" + input.slice(4);
		var claims = load_claims();
		var claim = claims.find(function (item) { return item.code === input; });
		if (!claim) { status.textContent = t("claim_unknown"); return; }
		if (claim.used_at) { status.textContent = t("claim_used"); return; }
		if (claim.expires_at <= Date.now()) { status.textContent = t("claim_expired"); return; }
		var visitor = get_state().visitors.find(function (v) { return v.id === claim.visitor_id && !v.deleted_at; });
		if (!visitor) { status.textContent = t("claim_unknown"); return; }
		claim.used_at = Date.now();
		save_claims(claims);
		select.value = visitor.id;
		render();
		status.textContent = t("claim_ok");
		announce(t("claim_ok"));
	});

	/* ---------- 생체인증 등록/해제/찾기 ---------- */
	function render_bio_status(visitor) {
		var status = document.getElementById("bio_status");
		if (!status) return;
		is_biometric_available().then(function (available) {
			/* 내 출석 QR 화면의 등록 권유는 지문을 쓸 수 있고 아직 등록하지 않았을 때만 보입니다. */
			var offer = document.getElementById("bio_offer");
			if (offer) offer.hidden = !available || !visitor || has_biometric_link(visitor.id);
			sync_bio_buttons(visitor ? visitor.id : null, available);
			if (!available) {
				status.textContent = t("bio_unsupported");
			} else if (visitor && has_biometric_link(visitor.id)) {
				status.textContent = "✓ " + t("bio_setup_on");
			} else {
				status.textContent = t("bio_none") + " " + t("bio_find_hint");
			}
		});
	}

	on("bio_register","click", function () {
		var visitor = current_visitor();
		var status = document.getElementById("bio_status");
		if (!visitor) return;
		is_biometric_available().then(function (available) {
			if (!available) { status.textContent = t("bio_unsupported"); return; }
			register_biometric(visitor.id, visitor.name).then(function (ok) {
				status.textContent = ok ? t("bio_setup_done") : t("bio_setup_failed");
				if (ok) {
					announce(t("bio_setup_done"));
					render_bio_status(visitor);
				}
			});
		});
	});

	on("bio_unregister","click", function () {
		var visitor = current_visitor();
		unregister_biometric(visitor ? visitor.id : null);
		document.getElementById("bio_status").textContent = t("bio_unregistered");
		is_biometric_available().then(function (available) {
			sync_bio_buttons(visitor ? visitor.id : null, available);
			var register = document.getElementById("bio_register");
			if (register && !register.hidden) register.focus(); /* 누른 버튼이 사라지므로 초점을 옮깁니다. */
		});
	});

	/* 이 휴대폰에 저장된 시연 명단에서만 찾습니다. 실제 정보는 서버 로그인(find.html)으로 엽니다. */
	if (member_uses_server() && document.getElementById("bio_find")) document.getElementById("bio_find").hidden = true;
	on("bio_find","click", function () {
		var status = document.getElementById("find_status");
		/* 아직 등록 전이면 어디서 등록하는지 알려 줍니다. */
		if (!has_biometric_link()) { status.textContent = t("bio_find_none"); return; }
		authenticate_biometric().then(function (visitor_id) {
			var visitor = get_state().visitors.find(function (v) { return v.id === visitor_id && !v.deleted_at; });
			if (visitor) show_found_pass(visitor);
			else status.textContent = t("bio_failed");
		});
	});

	/* ---------- 환영 음성 다시 듣기 ---------- */
	on("welcome_listen","click", function () {
		var visitor = current_visitor();
		if (visitor) speak_welcome(visitor.name, visitor.attendance_count, false, []);
	});

	/* ---------- QR 볼 때 화면 밝게: WakeLock + 밝기 안내 ----------
	   웹에서는 화면 밝기 자체를 올릴 수 없어, 화면 꺼짐 방지(WakeLock)를 걸고
	   밝기를 높여 달라고 안내합니다. 배터리 20% 미만이면 걸지 않습니다. */
	var wake_lock = null;
	function request_wake_lock() {
		var note = document.getElementById("boost_note");
		if (!load_prefs().boost_brightness) { if (note) note.textContent = ""; return; }
		var apply = function () {
			if (!("wakeLock" in navigator) || document.visibilityState !== "visible") {
				if (note) note.textContent = t("brightness_hint");
				return;
			}
			navigator.wakeLock.request("screen").then(function (lock) {
				wake_lock = lock;
				if (note) note.textContent = t("boost_on") + " " + t("brightness_hint");
			}).catch(function () {
				if (note) note.textContent = t("brightness_hint");
			});
		};
		if (navigator.getBattery) {
			navigator.getBattery().then(function (battery) {
				if (battery.level < 0.2 && !battery.charging) {
					if (note) note.textContent = t("boost_low_battery") + " " + t("brightness_hint");
					return;
				}
				apply();
			}).catch(apply);
		} else {
			apply();
		}
	}
	if (document.getElementById("pass_qr")) request_wake_lock();
	document.addEventListener("visibilitychange", function () {
		if (document.visibilityState === "visible") request_wake_lock();
	});
	window.addEventListener("pagehide", function () {
		if (wake_lock) wake_lock.release().catch(function () {});
	});

	/* 신규 방문자 등록: store 명단에 실제로 등록하고, 그 패스를 바로 보여 줍니다. */
	render_stamp_choice();
	render();
	document.addEventListener("member_updated", render);

	var params = new URLSearchParams(location.search);
	if (params.get("register") === "1") {
		location.replace("register.html");
	}
})();
