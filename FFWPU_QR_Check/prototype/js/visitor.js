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

	// 실제 출석 기록(logs)과 데모 누적 횟수를 합쳐 출석한 날짜를 만듭니다.
	function attended_dates(visitor) {
		var dates = {};
		get_state().logs.filter(function (log) { return log.visitor_id === visitor.id; }).forEach(function (log) {
			var key = String(log.checked_at || log.created_at || "").slice(0, 10);
			if (key) dates[key] = (dates[key] || 0) + 1;
		});
		// 데모 데이터: 누적 횟수만큼 지난 주일·수요일에 출석한 것으로 보여 줍니다.
		var remaining = visitor.attendance_count;
		var day = new Date();
		while (remaining > 0) {
			if (day.getDay() === 0 || day.getDay() === 3) {
				var key = day.getFullYear() + "-" + String(day.getMonth() + 1).padStart(2, "0") + "-" + String(day.getDate()).padStart(2, "0");
				if (!dates[key]) { dates[key] = 1; remaining--; }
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
			var count = dates[key] || 0;
			var label = (month + 1) + "월 " + date + "일" + (count ? ", 출석 " + count + "건" : "");
			html += "<td class=\"calendar_day" + (count ? " calendar_day_attended" : "") + "\" aria-label=\"" + label + "\">"
				+ "<span class=\"calendar_date\">" + date + "</span>"
				+ (count ? stamp_svg(chosen_stamp) + (count > 1 ? "<span class=\"calendar_badge\">" + count + "</span>" : "") : "")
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
		render_calendar(visitor);
		render_profile(visitor);
		render_family(visitor);
		render_bio_status(visitor);
	}

	document.getElementById("calendar_prev").addEventListener("click", function () {
		cursor.setMonth(cursor.getMonth() - 1);
		render();
	});
	document.getElementById("calendar_next").addEventListener("click", function () {
		cursor.setMonth(cursor.getMonth() + 1);
		render();
	});
	document.getElementById("guide_open").addEventListener("click", function () {
		open_dialog("guide_dialog");
	});
	select.addEventListener("change", render);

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
		var chosen = Array.isArray(visitor.family_companion_ids) ? visitor.family_companion_ids : [];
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
		visitor.family_companion_ids = ids;
		if (ids.length) {
			visitor.family_id = visitor.family_id || ("family_" + visitor.id);
			get_state().visitors.forEach(function (v) {
				if (ids.indexOf(v.id) !== -1) v.family_id = visitor.family_id;
			});
		}
		save_state();
		document.getElementById("family_status").textContent = t("family_saved");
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

	var new_form = document.getElementById("new_visitor_form");
	if (new_form) new_form.addEventListener("submit", function (event) {
		event.preventDefault();
		var name = document.getElementById("new_name").value.trim();
		if (!name) return;
		var list = [];
		try { list = JSON.parse(localStorage.getItem("qr_new_visitors") || "[]"); } catch (e) {}
		list.push({ name: name, birth: document.getElementById("new_birth").value, phone: document.getElementById("new_phone").value.trim(), at: new Date().toISOString() });
		localStorage.setItem("qr_new_visitors", JSON.stringify(list));
		document.getElementById("new_visitor_status").textContent = name + "님, 등록됐습니다. 담당자 확인 후 출석 QR을 쓰실 수 있습니다.";
		new_form.reset();
	});
	render_stamp_choice();
	render();
})();
