// 내 출석 QR 화면 동작. 화면 문구와 모양은 visitor.html 과 css/pages.css 에서 고칩니다.
// 출석 기록은 원본 앱처럼 달력 형태에 도장이 찍힌 디자인으로 보여 줍니다.
(function () {
	var select = document.getElementById("pass_select");
	var state = get_state();
	state.visitors.filter(function (v) { return !v.deleted_at; }).forEach(function (visitor) {
		var option = document.createElement("option");
		option.value = visitor.id;
		option.textContent = visitor.name;
		select.appendChild(option);
	});

	// 초기 도장은 로고 이미지(img/logo_stamp.svg)이고, 그 외 도장은 기존 5종(seal, sun, heart, star, dove)을 유지합니다.
	var logo_stamp_src = "img/logo_stamp.svg";
	var stamp_shapes = {
		seal: '<g fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><circle cx="20" cy="20" r="16"/><circle cx="20" cy="20" r="12" stroke-width="1.5"/><path d="M13 20.5 L18 25.5 L27.5 15"/></g>',
		sun: '<g fill="currentColor"><circle cx="20" cy="20" r="9"/></g>',
		heart: '<path d="M20 34 C8 25 4 19 4 13 C4 8 8 5 12.5 5 C16 5 18.5 7 20 9.5 C21.5 7 24 5 27.5 5 C32 5 36 8 36 13 C36 19 32 25 20 34 Z" fill="currentColor"/>',
		star: '<polygon points="20,3 24.7,14.5 37,15.3 27.5,23.2 30.5,35.3 20,28.7 9.5,35.3 12.5,23.2 3,15.3 15.3,14.5" fill="currentColor"/>',
		dove: '<path d="M5 22 C10 22 13 19 15 15 C16 10 20 7 24 8 C26 6 29 6 31 8 L35 9 L31 11 C31 17 28 24 20 27 L24 33 L19 30 L16 34 L15 28 C10 28 7 26 5 22 Z" fill="currentColor"/>'
	};
	var stamp_names = { logo: "기본 도장", seal: "도장", sun: "해", heart: "하트", star: "별", dove: "비둘기" };
	var chosen_stamp = "logo";
	try { chosen_stamp = localStorage.getItem("qr_stamp_shape") || "logo"; } catch (error) {}
	if (chosen_stamp !== "logo" && !stamp_shapes[chosen_stamp]) chosen_stamp = "logo";

	function open_dialog(id) {
		var dialog = document.getElementById(id);
		if (typeof dialog.showModal === "function") dialog.showModal();
		else dialog.setAttribute("open", "");
	}

	var cursor = new Date();
	cursor.setDate(1);

	function stamp_svg(shape) {
		if (shape === "logo") {
			return '<img class="stamp_mark stamp_mark_logo" src="' + logo_stamp_src + '" alt="" aria-hidden="true">';
		}
		return '<svg class="stamp_mark" viewBox="0 0 40 40" aria-hidden="true" focusable="false">' + stamp_shapes[shape] + "</svg>";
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
		if (!stamp_id || !Array.isArray(aux.stamps)) return null;
		return aux.stamps.find(function (stamp) { return stamp.id === stamp_id; }) || null;
	}

	function stamp_html_for_log(log) {
		var stamp = admin_stamp_of(log);
		if (!stamp) return { html: stamp_svg(chosen_stamp), name: "" };
		if (stamp.image_url) {
			return {
				html: '<img class="stamp_mark stamp_mark_image" src="' + esc_attr(stamp.image_url) + '" alt="" aria-hidden="true">',
				name: stamp.name || ""
			};
		}
		var shape = stamp_shapes[stamp.shape] ? stamp.shape : "seal";
		var color = /^#[0-9A-Fa-f]{6}$/.test(stamp.color_hex || "") ? stamp.color_hex : "";
		return {
			html: '<svg class="stamp_mark" viewBox="0 0 40 40" aria-hidden="true" focusable="false"'
				+ (color ? ' style="color:' + color + '"' : "") + ">" + stamp_shapes[shape] + "</svg>",
			name: stamp.name || ""
		};
	}

	/* 계절 테마 띠: 관리자가 저장한 season_band를 패스 상단에 표시합니다. */
	var season_band_cache = null;
	function render_season_band() {
		var node = document.getElementById("season_band");
		if (!node) return;
		var band = load_admin_aux().season_band;
		var cache_key = JSON.stringify(band || null);
		if (cache_key === season_band_cache) return;
		season_band_cache = cache_key;
		if (!band || (!band.text && !band.image_url && (!band.illustration || band.illustration === "none"))) {
			node.hidden = true;
			node.innerHTML = "";
			return;
		}
		var color = /^#[0-9A-Fa-f]{6}$/.test(band.color_hex || "") ? band.color_hex : "#B03A9D";
		node.style.background = color;
		node.style.color = typeof accessible_theme === "function"
			? accessible_theme(color).foreground_hex : "#FFFFFF";
		var html = "";
		if (band.image_url) {
			html += '<img class="season_band_image" src="' + esc_attr(band.image_url) + '" alt="">';
		} else if (band.illustration && band.illustration !== "none") {
			var c = /^#[0-9A-Fa-f]{6}$/.test(band.illustration_color || "") ? band.illustration_color : "#FFFFFF";
			var art = {
				hills: '<ellipse cx="60" cy="105" rx="90" ry="45" fill="' + c + '" opacity="0.55"/><ellipse cx="260" cy="110" rx="110" ry="50" fill="' + c + '" opacity="0.4"/>',
				blossom: '<g fill="' + c + '"><circle cx="40" cy="30" r="12"/><circle cx="90" cy="55" r="9"/><circle cx="280" cy="35" r="12"/><circle cx="240" cy="65" r="8"/></g>',
				leaves: '<g fill="' + c + '"><ellipse cx="45" cy="35" rx="16" ry="8" transform="rotate(-30 45 35)"/><ellipse cx="275" cy="45" rx="16" ry="8" transform="rotate(25 275 45)"/><ellipse cx="120" cy="75" rx="14" ry="7" transform="rotate(-15 120 75)"/></g>',
				snow: '<g fill="' + c + '"><circle cx="40" cy="25" r="6"/><circle cx="110" cy="50" r="5"/><circle cx="210" cy="30" r="6"/><circle cx="290" cy="60" r="5"/><ellipse cx="160" cy="112" rx="190" ry="28" opacity="0.6"/></g>',
				stars: '<g fill="' + c + '"><polygon points="45,15 50,30 65,30 53,39 57,54 45,45 33,54 37,39 25,30 40,30"/><polygon points="275,20 279,32 292,32 282,40 285,52 275,44 265,52 268,40 258,32 271,32"/></g>'
			};
			if (art[band.illustration]) {
				html += '<span class="season_band_art" aria-hidden="true"><svg viewBox="0 0 320 110" preserveAspectRatio="none" focusable="false">'
					+ art[band.illustration] + "</svg></span>";
			}
		}
		html += '<p class="season_band_text">' + esc_attr(band.text || app_config.organization_name) + "</p>";
		node.innerHTML = html;
		node.hidden = false;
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
		// 데모 데이터: 실제 로그를 뺀 나머지 누적 횟수만큼 지난 주일·수요일에 출석한 것으로 보여 줍니다.
		var remaining = Math.max(0, visitor.attendance_count - real_count);
		var day = new Date();
		var guard = 0;
		while (remaining > 0 && guard < 3650) {
			guard++;
			if (day.getDay() === 0 || day.getDay() === 3) {
				var key = day.getFullYear() + "-" + String(day.getMonth() + 1).padStart(2, "0") + "-" + String(day.getDate()).padStart(2, "0");
				if (!dates[key]) {
					dates[key] = { count: 1, stamp: { html: stamp_svg(chosen_stamp), name: "" } };
					remaining--;
				}
			}
			day.setDate(day.getDate() - 1);
		}
		return dates;
	}

	function render_calendar(visitor) {
		var year = cursor.getFullYear();
		var month = cursor.getMonth();
		document.getElementById("calendar_title").textContent =
			new Intl.DateTimeFormat(tts_language[current_language()] || "ko-KR", { year: "numeric", month: "long" }).format(cursor)
			+ (format_cheonryeok(new Date(year, month, 1)) ? " · " + format_cheonryeok(new Date(year, month, 1), { with_year: false }) : "");
		var dates = attended_dates(visitor);
		var first_day = new Date(year, month, 1).getDay();
		var last_date = new Date(year, month + 1, 0).getDate();
		var weekday_format = new Intl.DateTimeFormat(tts_language[current_language()] || "ko-KR", { weekday: "short" });
		var weekdays = [0, 1, 2, 3, 4, 5, 6].map(function (day) { return weekday_format.format(new Date(2024, 0, 7 + day)); });
		var html = "<caption class=\"a11y-txt\">" + year + "년 " + (month + 1) + "월 출석 달력</caption><thead><tr>"
			+ weekdays.map(function (w) { return "<th scope=\"col\">" + w + "</th>"; }).join("") + "</tr></thead><tbody><tr>";
		for (var i = 0; i < first_day; i++) html += "<td></td>";
		for (var date = 1; date <= last_date; date++) {
			var key = year + "-" + String(month + 1).padStart(2, "0") + "-" + String(date).padStart(2, "0");
			var entry = dates[key];
			var count = entry ? entry.count : 0;
			var label = (month + 1) + "월 " + date + "일" + (count ? ", 출석 " + count + "건" : "")
				+ (entry && entry.stamp.name ? ", " + entry.stamp.name + " 도장" : "");
			html += "<td class=\"calendar_day" + (count ? " calendar_day_attended" : "") + "\" aria-label=\"" + esc_attr(label) + "\">"
				+ "<span class=\"calendar_date\">" + date + "</span>"
				+ (count ? entry.stamp.html + (count > 1 ? "<span class=\"calendar_badge\">" + count + "</span>" : "") : "")
				+ "</td>";
			if ((first_day + date) % 7 === 0 && date < last_date) html += "</tr><tr>";
		}
		html += "</tr></tbody>";
		document.getElementById("calendar_table").innerHTML = html;
	}

	function render_stamp_choice() {
		var group = document.getElementById("stamp_choice_group");
		group.innerHTML = ["logo"].concat(Object.keys(stamp_shapes)).map(function (shape) {
			return "<label class=\"radio_chip stamp_chip\"><input type=\"radio\" name=\"stamp_shape\" value=\"" + shape + "\""
				+ (shape === chosen_stamp ? " checked" : "") + ">" + stamp_svg(shape)
				+ "<span>" + (shape === "logo" ? t("stamp_logo") : stamp_names[shape]) + "</span></label>";
		}).join("");
		group.querySelectorAll("input").forEach(function (input) {
			input.addEventListener("change", function () {
				chosen_stamp = input.value;
				localStorage.setItem("qr_stamp_shape", chosen_stamp);
				render();
				announce("출석 도장을 " + (chosen_stamp === "logo" ? t("stamp_logo") : stamp_names[chosen_stamp]) + "(으)로 바꿨습니다. 행사 도장이 정해진 날은 그 도장이 찍힙니다.");
			});
		});
	}

	function render() {
		var visitor = get_state().visitors.find(function (v) { return v.id === select.value; });
		if (!visitor) return;
		document.getElementById("pass_name").textContent = visitor.name;
		draw_qr_with_logo(document.getElementById("pass_qr"), visitor.qr_token, logo_stamp_src);
		var group_label = format_group_label(visitor_profile_value(visitor, "f_group"), visitor_profile_value(visitor, "f_zone"));
		var blessing_label = visitor_profile_value(visitor, "f_blessing");
		document.getElementById("pass_meta").textContent = t("attendance_count", { count: visitor.attendance_count })
			+ (group_label ? " · " + group_label : "")
			+ (blessing_label ? " · " + blessing_label : "");
		render_season_band();
		render_calendar(visitor);
		render_profile(visitor);
		render_family(visitor);
		render_bio_status(visitor);
	}

	document.getElementById("calendar_prev").addEventListener("click", function () {
		cursor.setMonth(cursor.getMonth() - 1);
		render();
		announce(document.getElementById("calendar_title").textContent + " 달력을 보여 줍니다.");
	});
	document.getElementById("calendar_next").addEventListener("click", function () {
		cursor.setMonth(cursor.getMonth() + 1);
		render();
		announce(document.getElementById("calendar_title").textContent + " 달력을 보여 줍니다.");
	});
	document.getElementById("guide_open").addEventListener("click", function () {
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

	function fill_zone_select(node, value) {
		node.innerHTML = '<option value="">' + t("zone_none") + "</option>" + adult_zones.map(function (zone) {
			return '<option value="' + zone + '"' + (zone === value ? " selected" : "") + ">" + zone + "</option>";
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
			return '<option value="' + option + '"' + (option === value ? " selected" : "") + ">" + option + "</option>";
		}).join("");
		if (value) node.value = value;
	}

	function render_profile(visitor) {
		var group_node = document.getElementById("profile_group");
		if (!group_node || !visitor) return;
		var group = visitor_profile_value(visitor, "f_group");
		var zone = visitor_profile_value(visitor, "f_zone");
		var blessing = visitor_profile_value(visitor, "f_blessing");
		fill_group_select(group_node, group);
		fill_zone_select(document.getElementById("profile_zone"), zone);
		document.getElementById("profile_zone_field").hidden = !can_pick_zone(group);
		var choice = blessing_choice_of(blessing);
		document.getElementById("profile_blessing_choices").innerHTML = blessing_choices_html("profile_blessing_choice", choice);
		var birth_year = visitor.birth_date ? Number(String(visitor.birth_date).slice(0, 4)) : null;
		fill_blessing_name_select(document.getElementById("profile_blessing_name"), blessing, birth_year);
		document.getElementById("profile_blessing_name_field").hidden = choice !== "blessed";
		document.querySelectorAll('input[name="profile_blessing_choice"]').forEach(function (radio) {
			radio.addEventListener("change", function () {
				document.getElementById("profile_blessing_name_field").hidden = radio.value !== "blessed";
			});
		});
	}

	document.getElementById("profile_group").addEventListener("change", function (event) {
		document.getElementById("profile_zone_field").hidden = !can_pick_zone(event.target.value);
	});

	document.getElementById("profile_save").addEventListener("click", function () {
		var visitor = current_visitor();
		if (!visitor) return;
		var checked = document.querySelector('input[name="profile_blessing_choice"]:checked');
		var choice = checked ? checked.value : "";
		var blessing = choice === "blessed" ? document.getElementById("profile_blessing_name").value
			: choice === "none" ? blessing_none
			: choice === "peace" ? blessing_peace
			: choice === "guest" ? blessing_guest : "";
		visitor.f_group = document.getElementById("profile_group").value;
		visitor.f_zone = can_pick_zone(visitor.f_group) ? document.getElementById("profile_zone").value : "";
		visitor.f_blessing = blessing;
		visitor.profile_data = visitor.profile_data || {};
		visitor.profile_data.f_group = visitor.f_group;
		visitor.profile_data.f_zone = visitor.f_zone;
		visitor.profile_data.f_blessing = blessing;
		save_state();
		document.getElementById("profile_status").textContent = t("saved");
		render();
	});

	/* ---------- 가족 동반 출석 ---------- */
	function render_family(visitor) {
		var node = document.getElementById("family_choices");
		if (!node || !visitor) return;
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
			return '<label class="choice_item"><input type="checkbox" name="family_companion" value="' + v.id + '"'
				+ (chosen.indexOf(v.id) !== -1 ? " checked" : "") + "><span>" + v.name + "</span></label>";
		}).join("");
	}

	document.getElementById("family_save").addEventListener("click", function () {
		var visitor = current_visitor();
		if (!visitor) return;
		var ids = [];
		document.querySelectorAll('input[name="family_companion"]:checked').forEach(function (node) { ids.push(node.value); });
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
		document.getElementById("pass_qr").scrollIntoView({ block: "center" });
	}

	document.getElementById("find_form").addEventListener("submit", function (event) {
		event.preventDefault();
		var status = document.getElementById("find_status");
		var guard = load_find_guard();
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

	document.getElementById("claim_issue").addEventListener("click", function () {
		var visitor = current_visitor();
		if (!visitor) return;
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

	document.getElementById("claim_form").addEventListener("submit", function (event) {
		event.preventDefault();
		var status = document.getElementById("claim_status");
		var input = document.getElementById("claim_input").value.trim().toUpperCase().replace(/\s+/g, "");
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
			if (!available) {
				status.textContent = t("bio_unsupported");
			} else if (visitor && has_biometric_link(visitor.id)) {
				status.textContent = "✓ " + t("bio_setup_on");
			} else {
				status.textContent = t("bio_none") + " " + t("bio_find_hint");
			}
		});
	}

	document.getElementById("bio_register").addEventListener("click", function () {
		var visitor = current_visitor();
		var status = document.getElementById("bio_status");
		if (!visitor) return;
		is_biometric_available().then(function (available) {
			if (!available) { status.textContent = t("bio_unsupported"); return; }
			register_biometric(visitor.id, visitor.name).then(function (ok) {
				status.textContent = ok ? t("bio_setup_done") : t("bio_setup_failed");
				if (ok) render_bio_status(visitor);
			});
		});
	});

	document.getElementById("bio_unregister").addEventListener("click", function () {
		var visitor = current_visitor();
		unregister_biometric(visitor ? visitor.id : null);
		document.getElementById("bio_status").textContent = t("bio_unregistered");
	});

	document.getElementById("bio_find").addEventListener("click", function () {
		var status = document.getElementById("find_status");
		if (!has_biometric_link()) { status.textContent = t("bio_none") + " " + t("bio_failed"); return; }
		authenticate_biometric().then(function (visitor_id) {
			var visitor = get_state().visitors.find(function (v) { return v.id === visitor_id && !v.deleted_at; });
			if (visitor) show_found_pass(visitor);
			else status.textContent = t("bio_failed");
		});
	});

	/* ---------- 환영 음성 다시 듣기 ---------- */
	document.getElementById("welcome_listen").addEventListener("click", function () {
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
	request_wake_lock();
	document.addEventListener("visibilitychange", function () {
		if (document.visibilityState === "visible") request_wake_lock();
	});
	window.addEventListener("pagehide", function () {
		if (wake_lock) wake_lock.release().catch(function () {});
	});

	/* 신규 방문자 등록: store 명단에 실제로 등록하고, 그 패스를 바로 보여 줍니다. */
	var new_form = document.getElementById("new_visitor_form");
	if (new_form) new_form.addEventListener("submit", function (event) {
		event.preventDefault();
		var name = document.getElementById("new_name").value.trim();
		var status = document.getElementById("new_visitor_status");
		if (!name) {
			status.textContent = "이름을 입력해 주세요.";
			announce("이름을 입력해 주세요.", true);
			document.getElementById("new_name").focus();
			return;
		}
		var phone = document.getElementById("new_phone").value.trim();
		var digits = phone.replace(/\D/g, "");
		var existing = digits ? get_state().visitors.find(function (v) {
			return !v.deleted_at && String(v.phone || "").replace(/\D/g, "") === digits;
		}) : null;
		if (existing) {
			select.value = existing.id;
			render();
			status.textContent = "이미 등록된 전화번호입니다. " + existing.name + " 님의 패스를 보여 줍니다.";
			announce(status.textContent);
			document.getElementById("pass_qr").scrollIntoView({ block: "center" });
			return;
		}
		var visitor = register_visitor({
			name: name,
			birth_date: document.getElementById("new_birth").value,
			phone: phone
		});
		var option = document.createElement("option");
		option.value = visitor.id;
		option.textContent = visitor.name;
		select.appendChild(option);
		select.value = visitor.id;
		render();
		status.textContent = name + "님, 등록됐습니다. 위 패스의 QR을 입구에서 보여 주세요.";
		announce(status.textContent);
		new_form.reset();
		document.getElementById("pass_qr").scrollIntoView({ block: "center" });
	});

	/* ---------- 패스 온보딩 + ?register=1 ----------
	   처음 방문이면 안내 흐름을 보여 주고, 등록 링크(register=1)로 오면
	   신규 등록 폼으로 이동해 이름 칸에 초점을 둡니다. */
	var onboarding_key = "ffwpu_qr_check_pass_onboarding_v1";
	function onboarding_done() {
		try { return !!localStorage.getItem(onboarding_key); } catch (error) { return true; }
	}
	function finish_onboarding() {
		try { localStorage.setItem(onboarding_key, "1"); } catch (error) {}
		var node = document.getElementById("onboarding");
		if (node) node.hidden = true;
	}
	function goto_new_visitor() {
		var section = document.getElementById("new_visitor_section");
		if (section) section.scrollIntoView({ block: "start" });
		var name_input = document.getElementById("new_name");
		if (name_input) name_input.focus({ preventScroll: true });
		announce("신규 방문자 등록 양식입니다. 이름부터 입력해 주세요.");
	}
	var onboarding = document.getElementById("onboarding");
	if (onboarding) {
		document.getElementById("onboarding_register").addEventListener("click", function () {
			finish_onboarding();
			goto_new_visitor();
		});
		document.getElementById("onboarding_find").addEventListener("click", function () {
			finish_onboarding();
			var find_name = document.getElementById("find_name");
			if (find_name) {
				find_name.scrollIntoView({ block: "center" });
				find_name.focus({ preventScroll: true });
			}
			announce("내 정보 찾기 양식입니다. 이름과 전화번호 끝 4자리를 입력해 주세요.");
		});
		document.getElementById("onboarding_close").addEventListener("click", function () {
			finish_onboarding();
			announce("안내를 닫았습니다. 이용 안내 버튼에서 다시 볼 수 있습니다.");
			document.getElementById("guide_open").focus();
		});
	}

	render_stamp_choice();
	render();

	var params = new URLSearchParams(location.search);
	if (params.get("register") === "1") {
		finish_onboarding();
		goto_new_visitor();
	} else if (onboarding && !onboarding_done()) {
		onboarding.hidden = false;
		announce("처음 오셨나요? 패스 이용 안내가 화면 위에 있습니다.");
	}
})();
