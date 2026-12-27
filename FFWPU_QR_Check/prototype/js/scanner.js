// QR 스캔 화면 동작: 실제 QR 인식, 처음 온 분 등록, 기기 행사 고정,
// 결과 피드백, 오프라인 큐, 장소 QR 방식을 맡습니다.
// 데이터 처리는 store.js의 check_in, register_visitor만 호출합니다.
(function () {
	var device_event_key = "ffwpu_qr_check_scanner_event_v1";
	var queue_key = "ffwpu_qr_check_scanner_queue_v1";
	var sound_key = "ffwpu_qr_check_scanner_sound_v1";
	var auto_mode_key = "ffwpu_qr_check_scanner_auto_v1";
	var auto_scan_count = 0;
	/* Brave Shields 등 외부 CDN 차단에 걸리지 않게 저장소 안 파일을 쓴다. */
	var jsqr_url = "js/jsqr.min.js";

	var state = get_state();
	var event_select = document.getElementById("event_select");
	var demo_select = document.getElementById("demo_select");
	var result = document.getElementById("scan_result");
	var camera_button = document.getElementById("camera_button");
	var video = document.getElementById("camera_video");
	var scan_canvas = document.getElementById("scan_canvas");
	var sound_toggle = document.getElementById("sound_toggle");

	var camera_stream = null;
	var camera_starting = false;
	var scan_timer = null;
	var barcode_detector = null;
	var jsqr_loading = null;
	var is_processing = false;
	var last_scanned_text = "";
	var last_scanned_at = 0;
	var audio_context = null;
	var existing_visitor = null;

	/* ---------- 기본 목록과 기기 행사 고정 (12) ---------- */

	/* 서버에 로그인했으면 서버의 예배 일정·행사, 아니면 시연 행사 */
	var is_server = admin_session_is_server();
	var event_list = is_server ? [] : state.events;
	var server_events_key = "ffwpu_qr_check_scanner_server_events_v1";

	/* 서버 응답(/api/public/org)을 고르기 목록으로 바꿉니다. 매주 예배는 "schedule:<id>" 로 구분합니다. */
	function server_event_list(data) {
		var kst = new Date(Date.now() + 9 * 3600000);
		var now_minutes = kst.getUTCHours() * 60 + kst.getUTCMinutes();
		var weekday_format = new Intl.DateTimeFormat(document.documentElement.lang || "ko", { weekday: "long", timeZone: "UTC" });
		var minutes_of = function (time) { var parts = time.split(":"); return Number(parts[0]) * 60 + Number(parts[1]); };
		var schedules = (data.schedules || []).filter(function (row) {
			/* 끝난 반복은 보여 주지 않습니다(자정을 넘는 마지막 회차를 위해 하루 여유). */
			return !row.ends_on || row.ends_on >= new Date(kst.getTime() - 86400000).toISOString().slice(0, 10);
		}).map(function (row) {
			var start = minutes_of(row.start_time);
			var end = minutes_of(row.end_time);
			if (end <= start) end += 1440;
			var is_open = [0, 1].some(function (days_ago) {
				var at = now_minutes + days_ago * 1440;
				var day = new Date(kst.getTime() - days_ago * 86400000);
				var day_key = day.toISOString().slice(0, 10);
				if ((row.starts_on && day_key < row.starts_on) || (row.ends_on && day_key > row.ends_on)) return false;
				var runs = row.repeat_kind === "monthly" ? day.getUTCDate() === row.month_day : day.getUTCDay() === row.weekday;
				return runs && at >= start - row.grace_before_min && at <= end + row.grace_after_min;
			});
			return {
				id: "schedule:" + row.id, name: row.name, is_open: is_open,
				date: (row.repeat_kind === "monthly" ? t("sc_monthly_day", { day: row.month_day }) : weekday_format.format(new Date(Date.UTC(2024, 0, 7 + row.weekday)))) + " " + row.start_time
			};
		});
		/* 한 번만 있는 행사는 어제부터 앞으로의 것만 보여 줍니다. */
		var events = (data.events || []).filter(function (row) {
			return !row.schedule_id && new Date(row.starts_at).getTime() > Date.now() - 86400000;
		}).map(function (row) {
			var at = new Date(row.starts_at);
			return { id: row.id, name: row.name, is_open: false, date: new Intl.DateTimeFormat(document.documentElement.lang || "ko", { month: "long", day: "numeric", hour: "numeric", minute: "2-digit", timeZone: "Asia/Seoul" }).format(at) };
		});
		return schedules.concat(events);
	}

	function load_server_events() {
		return admin_api("/api/public/org").then(function (data) {
			var kept = { schedules: data.schedules, events: data.events };
			try { localStorage.setItem(server_events_key, JSON.stringify(kept)); } catch (error) {}
			return kept;
		}, function () {
			/* 인터넷이 없으면 마지막으로 받은 일정을 씁니다. */
			try { return JSON.parse(localStorage.getItem(server_events_key) || "{}"); } catch (error) { return {}; }
		}).then(function (data) {
			var selected = event_select.value;
			event_list = server_event_list(data);
			fill_event_options();
			restore_device_event();
			if (selected && event_list.some(function (item) { return item.id === selected; })) event_select.value = selected;
			/* 이 기기에 고정한 행사가 없으면 지금 열린 예배를 골라 둡니다. */
			var open_event = event_list.find(function (item) { return item.is_open; });
			if (!event_select.value && open_event) event_select.value = open_event.id;
			update_event_fixed_note();
		});
	}

	function fill_event_options() {
		event_select.textContent = "";
		if (is_server) {
			var none = document.createElement("option");
			none.value = "";
			none.textContent = t(event_list.length ? "sc_event_none" : "sc_event_empty");
			event_select.appendChild(none);
		}
		event_list.forEach(function (event) {
			var option = document.createElement("option");
			option.value = event.id;
			option.textContent = event.name + " (" + event.date + ")";
			event_select.appendChild(option);
		});
	}

	function fill_visitor_options(keep_value) {
		var selected = keep_value || demo_select.value;
		demo_select.textContent = "";
		state.visitors.filter(function (visitor) { return !visitor.deleted_at; }).forEach(function (visitor) {
			var option = document.createElement("option");
			option.value = visitor.qr_token;
			option.textContent = visitor.name;
			demo_select.appendChild(option);
		});
		if (selected) {
			demo_select.value = selected;
		}
	}

	function selected_event_name() {
		var event = event_list.find(function (item) { return item.id === event_select.value; });
		return event ? event.name + " (" + event.date + ")" : t("sc_event_none");
	}

	function update_event_fixed_note() {
		var note = document.getElementById("event_fixed_note");
		var saved = null;
		try {
			saved = localStorage.getItem(device_event_key);
		} catch (error) {
			saved = null;
		}
		if (saved && saved === event_select.value) {
			note.textContent = t("sc_event_fixed_note", { event: selected_event_name() });
		} else {
			note.textContent = t("sc_event_pick_note");
		}
	}

	function restore_device_event() {
		var saved = null;
		try {
			saved = localStorage.getItem(device_event_key);
		} catch (error) {
			saved = null;
		}
		if (saved && event_list.some(function (event) { return event.id === saved; })) {
			event_select.value = saved;
		}
		update_event_fixed_note();
	}

	event_select.addEventListener("change", function () {
		try {
			localStorage.setItem(device_event_key, event_select.value);
		} catch (error) {
			// 저장 공간이 없어도 이번 화면에서는 선택을 유지합니다.
		}
		update_event_fixed_note();
		set_status(t("sc_event_fixed", { event: selected_event_name() }));
	});

	document.getElementById("event_unfix_button").addEventListener("click", function () {
		try {
			localStorage.removeItem(device_event_key);
		} catch (error) {
			// 지우지 못해도 화면 동작은 계속합니다.
		}
		update_event_fixed_note();
		set_status(t("sc_event_unfixed"));
	});

	/* ---------- 관리자 인증 자리 (9 일부) ---------- */

	function update_admin_auth_status(message) {
		var status = document.getElementById("admin_auth_status");
		var login_link = document.getElementById("admin_login_link");
		if (message) {
			status.textContent = message;
		} else if (app_config.api_base_url && !admin_session_is_demo()) {
			status.textContent = t(admin_session_is_server() ? "sc_auth_signed_in" : "sc_alert_login_body");
		} else {
			status.textContent = t("sc_auth_demo");
		}
		if (app_config.api_base_url && !admin_session_is_server()) {
			login_link.href = login_page_url();
			login_link.hidden = false;
		} else {
			login_link.hidden = true;
		}
	}

	/* 로그인한 뒤 지금 화면으로 돌아옵니다. */
	function login_page_url() {
		return "admin_login.html?next=" + encodeURIComponent(admin_current_file());
	}

	/* ---------- 결과 피드백: 큰 표시, 소리, 진동 (13) ---------- */

	try {
		sound_toggle.checked = localStorage.getItem(sound_key) !== "off";
	} catch (error) {
		sound_toggle.checked = true;
	}

	sound_toggle.addEventListener("change", function () {
		try {
			localStorage.setItem(sound_key, sound_toggle.checked ? "on" : "off");
		} catch (error) {
			// 저장하지 못해도 이번 화면에서는 선택을 유지합니다.
		}
	});

	function unlock_audio() {
		if (!sound_toggle.checked) {
			return;
		}
		try {
			var AudioConstructor = window.AudioContext || window.webkitAudioContext;
			if (!AudioConstructor) {
				return;
			}
			if (!audio_context) {
				audio_context = new AudioConstructor();
			}
			if (audio_context.state === "suspended") {
				audio_context.resume();
			}
		} catch (error) {
			audio_context = null;
		}
	}

	function play_tone(frequency, start_offset, duration) {
		var oscillator = audio_context.createOscillator();
		var gain = audio_context.createGain();
		var start_time = audio_context.currentTime + start_offset;
		oscillator.type = "sine";
		oscillator.frequency.value = frequency;
		gain.gain.setValueAtTime(0.0001, start_time);
		gain.gain.exponentialRampToValueAtTime(0.2, start_time + 0.02);
		gain.gain.exponentialRampToValueAtTime(0.0001, start_time + duration);
		oscillator.connect(gain);
		gain.connect(audio_context.destination);
		oscillator.start(start_time);
		oscillator.stop(start_time + duration + 0.05);
	}

	function play_result_sound(kind) {
		if (!sound_toggle.checked) {
			return;
		}
		unlock_audio();
		if (!audio_context) {
			return;
		}
		try {
			if (kind === "ok") {
				play_tone(880, 0, 0.15);
				play_tone(1320, 0.18, 0.2);
			} else if (kind === "duplicate") {
				play_tone(440, 0, 0.15);
				play_tone(440, 0.2, 0.15);
			} else if (kind === "pending" || kind === "queued") {
				play_tone(660, 0, 0.3);
			} else {
				play_tone(220, 0, 0.35);
			}
		} catch (error) {
			// 소리를 내지 못해도 큰 표시와 상태 문구는 그대로 보여 줍니다.
		}
	}

	function vibrate_result(kind) {
		// 진동은 편의 설정(settings_access)의 vibration 값을 따릅니다.
		if (!load_prefs().vibration) {
			return;
		}
		// 아이폰 사파리 등 진동을 지원하지 않는 브라우저: 소리(play_result_sound)에 더해
		// 화면 가장자리를 한 번 깜빡여 알립니다. 앱에서는 실제로 진동합니다.
		if (!navigator.vibrate) {
			flash_result(kind);
			return;
		}
		if (kind === "ok") {
			navigator.vibrate(120);
		} else if (kind === "duplicate" || kind === "pending" || kind === "queued") {
			navigator.vibrate([80, 60, 80]);
		} else {
			navigator.vibrate([160, 60, 160]);
		}
	}

	// 진동 대체 표시: body에 data-result-flash를 잠깐 붙입니다. 모양은 css/components/scanner.css.
	function flash_result(kind) {
		var tone = kind === "ok" ? "ok" : (kind === "duplicate" || kind === "pending" || kind === "queued") ? "wait" : "error";
		document.body.removeAttribute("data-result-flash");
		void document.body.offsetWidth; // 같은 결과가 이어져도 다시 깜빡이게 합니다.
		document.body.setAttribute("data-result-flash", tone);
		window.setTimeout(function () {
			document.body.removeAttribute("data-result-flash");
		}, 700);
	}

	/* ---------- 기록하지 못한 스캔: 알림창 ----------
	   HIG Alerts: 바로 알아야 하는 중요한 문제는 알림창으로 알립니다. 출석이 기록되지 않은 경우에만 쓰고,
	   성공·중복·대기열 저장은 흐름을 끊지 않도록 결과 카드로 보여 줍니다.
	   모양은 다른 알림창과 같은 .idle_dialog 를 씁니다. 떠 있는 동안에는 다음 QR을 처리하지 않습니다. */
	var scan_alert = document.createElement("dialog");
	scan_alert.className = "idle_dialog";
	scan_alert.id = "scan_alert";
	scan_alert.setAttribute("role", "alertdialog");
	scan_alert.setAttribute("aria-labelledby", "scan_alert_title");
	scan_alert.setAttribute("aria-describedby", "scan_alert_text");
	document.body.appendChild(scan_alert);
	scan_alert.addEventListener("close", function () {
		last_scanned_at = Date.now(); // 닫자마자 같은 QR로 알림창이 다시 뜨지 않게 잠시 쉽니다.
	});

	/* actions: [{ label, run }] 먼저 권하는 동작부터. 닫기 버튼은 항상 맨 뒤에 붙습니다. */
	function show_scan_alert(title, message, actions) {
		if (scan_alert.open) scan_alert.close();
		scan_alert.textContent = "";
		var title_node = document.createElement("h2");
		title_node.id = "scan_alert_title";
		title_node.textContent = title;
		var text_node = document.createElement("p");
		text_node.id = "scan_alert_text";
		text_node.textContent = message;
		var row = document.createElement("div");
		row.className = "button_row";
		actions.concat({ label: t("sc_result_close") }).forEach(function (action, index) {
			var button = document.createElement("button");
			button.type = "button";
			button.className = index === 0 ? "primary_button" : "secondary_button";
			button.textContent = action.label;
			button.addEventListener("click", function () {
				scan_alert.close();
				if (action.run) action.run();
			});
			row.appendChild(button);
		});
		scan_alert.append(title_node, text_node, row);
		// 앞사람의 「출석이 완료되었습니다」 알림이 뒤에 남아 성공으로 오해하지 않게 숨깁니다.
		var toast = document.querySelector(".status_line[data-status]");
		if (toast) toast.setAttribute("data-toast_hidden", "");
		scan_alert.showModal();
	}

	/* 처음 오신 분 등록: 이 화면에 등록 양식이 보이지 않으면 등록 화면으로 갑니다. */
	function go_to_register() {
		if (document.body.getAttribute("data-scanner-screen") === "register") open_register_wizard();
		else location.href = "scanner_register.html";
	}

	/* options.actions: 알림창에 더할 버튼, options.inline: 알림창 대신 카드로(화면을 열 때 저절로 켠 카메라의 실패) */
	function show_result(outcome, detail_text, options) {
		hide_scan_welcome(); // 앞사람의 환영 화면이 다음 결과를 가리지 않게
		var messages = {
			ok: t("welcome_done"),
			duplicate: t("welcome_duplicate"),
			pending: t("sc_result_pending"),
			not_found: t("find_error_title"),
			queued: t("sc_result_queued"),
			error: t("sc_alert_title")
		};
		var kind = outcome.status || "error";
		var name = outcome.visitor ? t("greeting", { name: outcome.visitor.name }) + " " : "";
		var headline = name + (messages[kind] || kind);
		var not_recorded = kind === "not_found" || kind === "error" || kind === "pending";
		if (not_recorded && !(options && options.inline)) {
			result.hidden = true;
			var actions = (options && options.actions) || [];
			if (kind === "not_found") {
				actions = [{ label: t("sc_register_as_new"), run: go_to_register }];
				detail_text = detail_text || t("sc_alert_not_found_body");
			} else if (kind === "pending") {
				/* 서버에 등록한 분은 스캔한 자리에서 승인하고 바로 출석 처리할 수 있습니다. */
				if (outcome.source === "server" && options && options.retry) {
					actions = [{ label: t("sc_approve_and_check_in"), run: function () {
						admin_api("/api/scanner/approve", { method: "POST", body: { visitor_id: outcome.visitor.id }, allow_401: true })
							.then(options.retry, function (error) { handle_check_in_error(error, false, null); });
					} }];
				}
				detail_text = detail_text || t("sc_alert_pending_body");
			}
			show_scan_alert(headline, detail_text || "", actions);
			play_result_sound(kind);
			vibrate_result(kind);
			return;
		}
		result.textContent = "";
		var headline_node = document.createElement("span");
		headline_node.textContent = headline;
		result.appendChild(headline_node);
		if (detail_text) {
			var detail_node = document.createElement("span");
			detail_node.className = "scanner_result_detail";
			detail_node.textContent = detail_text;
			result.appendChild(detail_node);
		}
		result.dataset.resultKind = kind;
		result.hidden = false;
		if (kind !== "error") set_status(headline);
		play_result_sound(kind);
		vibrate_result(kind);
	}

	/* ---------- 오프라인 큐 (14) ---------- */

	function load_queue() {
		try {
			var parsed = JSON.parse(localStorage.getItem(queue_key) || "[]");
			return Array.isArray(parsed) ? parsed : [];
		} catch (error) {
			return [];
		}
	}

	function save_queue(queue) {
		try {
			localStorage.setItem(queue_key, JSON.stringify(queue));
		} catch (error) {
			// 저장 공간이 없어도 화면 동작은 계속합니다.
		}
		update_queue_status();
	}

	function update_queue_status() {
		var count = load_queue().length;
		document.getElementById("queue_count").textContent = t("sc_queue_count", { count: count });
		document.getElementById("connection_status").textContent = navigator.onLine
			? t("sc_online")
			: t("sc_offline");
	}

	function enqueue_check_in(token, event_id, place_id) {
		var queue = load_queue();
		queue.push({
			id: "queue_" + Date.now() + "_" + Math.random().toString(36).slice(2, 7),
			token: token,
			event_id: event_id,
			place_id: place_id || "",
			is_demo: admin_session_is_demo(),
			queued_at: new Date().toISOString()
		});
		save_queue(queue);
		return queue.length;
	}

	var is_flushing_queue = false;

	function flush_queue(is_manual) {
		if (is_flushing_queue) {
			return Promise.resolve();
		}
		if (!navigator.onLine) {
			update_queue_status();
			set_status(t("sc_still_offline"));
			return Promise.resolve();
		}
		/* 시연 기록과 실제 기록을 섞지 않습니다. 실제 출석은 서버에 로그인한 뒤에만 보냅니다. */
		var queue = load_queue().filter(function (item) { return Boolean(item.is_demo) === admin_session_is_demo(); });
		/* 출석은 서버가 받은 시각으로 남습니다. 지난 날 저장된 건을 보내면 오늘 출석이 되므로 보내지 않고 알립니다. */
		var today = new Date().toDateString();
		var expired = queue.filter(function (item) { return new Date(item.queued_at).toDateString() !== today; });
		if (expired.length) {
			queue = queue.filter(function (item) { return expired.indexOf(item) === -1; });
			var expired_ids = expired.map(function (item) { return item.id; });
			save_queue(load_queue().filter(function (saved) { return expired_ids.indexOf(saved.id) === -1; }));
			set_status(t("sc_queue_expired", { count: expired.length }));
		}
		if (queue.length === 0) {
			update_queue_status();
			return Promise.resolve();
		}
		if (!is_manual && app_config.api_base_url && !admin_session_get()) {
			update_queue_status();
			return Promise.resolve();
		}
		is_flushing_queue = true;
		var done_count = 0;
		var last_outcome = null;

		function process_next(index) {
			if (index >= queue.length) {
				is_flushing_queue = false;
				if (last_outcome) {
					show_result(last_outcome, t("sc_queue_done", { count: done_count }));
				}
				return Promise.resolve();
			}
			var item = queue[index];
			return check_in(item.token, item.event_id).then(function (outcome) {
				// 처리한 건만 지웁니다(그 사이 새로 쌓인 건은 그대로 둡니다).
				save_queue(load_queue().filter(function (saved) { return saved.id !== item.id; }));
				done_count += 1;
				last_outcome = outcome;
				return process_next(index + 1);
			}).catch(function (error) {
				// 실패한 건부터는 남겨 두고 다음 연결 때 다시 시도합니다.
				is_flushing_queue = false;
				handle_check_in_error(error, true);
				return Promise.resolve();
			});
		}

		return process_next(0);
	}

	document.getElementById("queue_flush_button").addEventListener("click", function () {
		unlock_audio();
		if (load_queue().length === 0) {
			set_status(t("sc_queue_empty"));
			return;
		}
		flush_queue(true);
	});

	window.addEventListener("online", function () {
		update_queue_status();
		set_status(t("sc_reconnected"));
		flush_queue();
	});

	window.addEventListener("offline", function () {
		update_queue_status();
		set_status(t("sc_disconnected"));
	});

	/* ---------- 토큰 파싱과 출석 처리 (10, 15) ---------- */

	function parse_qr_text(raw_text) {
		var text = String(raw_text || "").trim();
		if (!text) {
			return { kind: "empty", token: "", place_id: "" };
		}
		/* 서버가 만드는 장소 QR 형식: QRCHECK:PLACE:<장소 토큰>[:분 코드] */
		var server_place = /^QRCHECK:PLACE:([A-Za-z0-9_-]{1,64})(?::(\d+))?$/i.exec(text);
		if (server_place) {
			return { kind: "place", token: "", place_id: server_place[1] };
		}
		if (text.toLowerCase().indexOf("ffwpu-place:") === 0) {
			return { kind: "place", token: "", place_id: text.slice(12).trim() };
		}
		if (text.toLowerCase().indexOf("place:") === 0) {
			return { kind: "place", token: "", place_id: text.slice(6).trim() };
		}
		if (text.indexOf("visitor:") === 0 || text.indexOf("token:") === 0) {
			return { kind: "visitor", token: text.slice(text.indexOf(":") + 1).trim(), place_id: "" };
		}
		if (text.charAt(0) === "{") {
			try {
				var parsed = JSON.parse(text);
				var json_token = parsed.qr_token || parsed.token || "";
				if (json_token) {
					return parse_qr_text(json_token);
				}
			} catch (error) {
				// JSON이 아니면 원래 문자열을 토큰으로 봅니다.
			}
		}
		if (/^https?:\/\//i.test(text)) {
			try {
				var url = new URL(text);
				/* 인쇄용 장소 QR(place_checkin.html?place=<id>)을 스캐너로 찍어도 장소로 읽습니다. */
				var url_place = url.searchParams.get("place") || "";
				if (/place_checkin\.html$/.test(url.pathname) && /^[A-Za-z0-9_-]{1,64}$/.test(url_place)) {
					return { kind: "place", token: "", place_id: url_place };
				}
				var url_token = url.searchParams.get("qr_token") || url.searchParams.get("token") || url.searchParams.get("t") || "";
				if (url_token) {
					return parse_qr_text(url_token);
				}
			} catch (error) {
				// 주소로 읽지 못하면 원래 문자열을 토큰으로 봅니다.
			}
		}
		return { kind: "visitor", token: text, place_id: "" };
	}

	function current_scan_mode() {
		var checked = document.querySelector("input[name=\"scan_mode\"]:checked");
		return checked ? checked.value : "visitor";
	}

	/* retry: 시연으로 바꾼 뒤 같은 QR을 다시 처리하는 함수(대기열 처리에서는 없음) */
	function handle_check_in_error(error, from_queue, retry) {
		var message = error && error.message ? error.message : t("sc_unknown_error");
		if (error && error.status === 401) {
			// 만료된 로그인이 남아 있으면 로그인 화면이 곧바로 되돌려 보내므로 지웁니다.
			admin_session_clear();
			update_admin_auth_status("");
			var actions = [{ label: t("sc_alert_login"), run: function () { location.href = login_page_url(); } }];
			if (retry) {
				actions.push({ label: t("sc_alert_demo"), run: function () {
					admin_session_start_demo();
					update_admin_auth_status("");
					retry();
				} });
			}
			show_result({ status: "error", visitor: null }, t("sc_alert_login_body"), { actions: actions });
			return;
		}
		show_result({ status: "error", visitor: null }, from_queue ? t("sc_queue_failed", { message: message }) : message);
	}

	/* 화면 전체 환영. QR을 계속 들고 있던 분이 곧바로 「이미 출석」으로 바뀌면 헷갈리므로 1분 안의 같은 분은 결과 카드로만 알립니다. */
	var last_welcome = { id: "", at: 0 };
	function show_big_welcome(outcome, detail) {
		if (!outcome.visitor || (outcome.status !== "ok" && outcome.status !== "duplicate")) return;
		var is_same_person = last_welcome.id === outcome.visitor.id && Date.now() - last_welcome.at < 60000;
		last_welcome = { id: outcome.visitor.id, at: Date.now() };
		if (outcome.status === "duplicate" && is_same_person) return;
		show_scan_welcome(outcome.visitor.name, outcome.visitor.attendance_count, outcome.status === "duplicate", detail, avatar_person(outcome.visitor, outcome.avatar_images));
	}

	function submit_check_in(token, event_id, place_id) {
		if (!navigator.onLine) {
			var count = enqueue_check_in(token, event_id, place_id);
			var visitor = find_by_token(token);
			show_result(
				{ status: "queued", visitor: visitor },
				(place_id ? t("sc_place_prefix", { place: place_id }) : "") + t("sc_queue_count", { count: count })
			);
			return Promise.resolve();
		}
		return check_in(token, event_id).then(function (outcome) {
			var detail = place_id ? t("sc_place_recorded", { place: place_id }) : "";
			if (outcome.status === "duplicate" && outcome.first_checked_in_at) {
				detail = (detail ? detail + " " : "") + t("sc_first_checkin", { time: new Date(outcome.first_checked_in_at).toLocaleString(document.documentElement.lang || "ko-KR") });
			}
			if (outcome.status === "ok" && app_config.api_base_url) {
				var record_note = outcome.source !== "server" ? t("sc_demo_recorded") : outcome.has_event ? "" : t("sc_no_event_recorded");
				if (record_note) detail = (detail ? detail + " " : "") + record_note;
			}
			/* 가족 동반 출석: 고른 가족(또는 같은 가족의 어린이 부서)을 같은 행사에 함께 처리합니다. */
			var companions_done = [];
			var finish = function () {
				if (companions_done.length) {
					detail = (detail ? detail + " " : "") + t("welcome_companions", { names: companions_done.join(", ") });
				}
				show_result(outcome, detail, { retry: function () { submit_check_in(token, event_id, place_id); } });
				show_big_welcome(outcome, detail);
				/* 환영 음성: 언어별 speechSynthesis (결과 소리 알림이 켜진 경우) */
				if (sound_toggle.checked && outcome.visitor && (outcome.status === "ok" || outcome.status === "duplicate")) {
					speak_welcome(outcome.visitor.name, outcome.visitor.attendance_count, outcome.status === "duplicate", companions_done);
				}
			};
			if (outcome.source === "server") {
				/* 실제 출석: 가족 동반은 서버가 한 번에 처리하고 이름을 알려 줍니다. */
				companions_done = (outcome.companions || []).map(function (item) { return (item.profile_data && item.profile_data.f_name) || ""; }).filter(Boolean);
				finish();
				return;
			}
			if (outcome.status === "ok" && outcome.visitor) {
				var local = state.visitors.find(function (v) { return v.id === outcome.visitor.id; }) || outcome.visitor;
				var companion_ids = Array.isArray(local.family_companion_ids) ? local.family_companion_ids.slice() : [];
				if (local.family_id) {
					state.visitors.forEach(function (v) {
						if (v.id !== local.id && !v.deleted_at && v.family_id === local.family_id
							&& child_departments.indexOf(visitor_profile_value(v, "f_group")) !== -1
							&& companion_ids.indexOf(v.id) === -1) companion_ids.push(v.id);
					});
				}
				var chain = Promise.resolve();
				companion_ids.forEach(function (companion_id) {
					var companion = state.visitors.find(function (v) { return v.id === companion_id && !v.deleted_at; });
					if (!companion) return;
					chain = chain.then(function () {
						return check_in(companion.qr_token, event_id).then(function (companion_outcome) {
							if (companion_outcome.status === "ok") companions_done.push(companion.name);
						}).catch(function () {});
					});
				});
				return chain.then(finish);
			}
			finish();
		}).catch(function (error) {
			// 네트워크 실패면 큐에 넣고, 로그인·서버 오류는 알림창으로 바로 알립니다.
			if (error && error.code === "NETWORK") {
				var queued_count = enqueue_check_in(token, event_id, place_id);
				show_result(
					{ status: "queued", visitor: find_by_token(token) },
					t("sc_queued_on_fail", { count: queued_count })
				);
				return;
			}
			handle_check_in_error(error, false, function () { submit_check_in(token, event_id, place_id); });
		});
	}

	/* 장소 QR은 예배 시작 30분 전부터 끝날 때까지만 출석으로 인정합니다(서버 pass.ts 와 같은 규칙).
	   시연 행사에는 끝 시각이 없어 시작 후 2시간을 예배 시간으로 봅니다. 시작 시각이 없는 행사는 막지 않습니다.
	   출석 가능하면 빈 문자열, 아니면 안내 문구를 돌려줍니다. */
	var place_qr_open_before_min = 30;
	var place_qr_demo_length_min = 120;

	function place_qr_closed_message(event_id, now) {
		var aux = typeof load_admin_aux === "function" ? load_admin_aux() : {};
		var event_item = (Array.isArray(aux.events) ? aux.events : []).find(function (item) { return item.id === event_id; });
		if (!event_item || !/^\d{1,2}:\d{2}$/.test(event_item.time || "")) {
			return "";
		}
		var today_key = now.getFullYear() + "-" + String(now.getMonth() + 1).padStart(2, "0") + "-" + String(now.getDate()).padStart(2, "0");
		var is_today = event_item.repeat === "weekly"
			? (event_item.weekdays || []).indexOf(now.getDay()) !== -1 && event_item.date <= today_key
				&& (!event_item.repeat_until || today_key <= event_item.repeat_until)
			: event_item.date === today_key;
		var parts = event_item.time.split(":");
		var start_min = Number(parts[0]) * 60 + Number(parts[1]);
		var now_min = now.getHours() * 60 + now.getMinutes();
		if (is_today && now_min >= start_min - place_qr_open_before_min && now_min <= start_min + place_qr_demo_length_min) {
			return "";
		}
		return t("sc_not_service_time", { event: event_item.name, time: event_item.time });
	}

	function process_qr_text(raw_text) {
		var parsed = parse_qr_text(raw_text);
		var mode = current_scan_mode();
		if (parsed.kind === "empty") {
			show_result({ status: "error", visitor: null }, t("sc_qr_unreadable"));
			return Promise.resolve();
		}
		if (mode === "place") {
			if (parsed.kind !== "place" || !parsed.place_id) {
				show_result({ status: "error", visitor: null }, t("sc_place_mode_hint"));
				return Promise.resolve();
			}
			if (!demo_select.value) {
				show_result({ status: "error", visitor: null }, t("sc_pick_person_first"));
				return Promise.resolve();
			}
			// 장소 이름이 행사 아이디와 같으면 그 행사로, 아니면 고른 행사로 기록합니다.
			var event_id = state.events.some(function (event) { return event.id === parsed.place_id; })
				? parsed.place_id
				: event_select.value;
			if (event_id !== event_select.value) {
				event_select.value = event_id;
				update_event_fixed_note();
			}
			var closed_message = place_qr_closed_message(event_id, new Date());
			if (closed_message) {
				show_result({ status: "error", visitor: null }, closed_message);
				return Promise.resolve();
			}
			return submit_check_in(demo_select.value, event_id, parsed.place_id);
		}
		if (parsed.kind === "place") {
			show_result({ status: "error", visitor: null }, t("sc_is_place_qr"));
			return Promise.resolve();
		}
		return submit_check_in(parsed.token, event_select.value, "");
	}

	document.querySelectorAll("input[name=\"scan_mode\"]").forEach(function (radio) {
		radio.addEventListener("change", function () {
			document.getElementById("scan_mode_note").textContent = current_scan_mode() === "place"
				? t("sc_mode_note_place")
				: t("sc_mode_note_visitor");
			set_status(current_scan_mode() === "place" ? t("sc_mode_set_place") : t("sc_mode_set_visitor"));
		});
	});

	document.getElementById("demo_scan_button").addEventListener("click", function () {
		unlock_audio();
		if (!demo_select.value) {
			show_result({ status: "error", visitor: null }, t("sc_no_demo_person"));
			return;
		}
		if (current_scan_mode() === "place") {
			process_qr_text("place:main_hall");
		} else {
			submit_check_in(demo_select.value, event_select.value, "");
		}
	});

	document.getElementById("manual_scan_button").addEventListener("click", function () {
		unlock_audio();
		var input = document.getElementById("manual_token_input");
		process_qr_text(input.value).then(function () {
			input.value = "";
		});
	});

	document.getElementById("manual_token_input").addEventListener("keydown", function (event) {
		if (event.key === "Enter") {
			event.preventDefault();
			document.getElementById("manual_scan_button").click();
		}
	});

	/* ---------- 카메라와 QR 인식 (10) ---------- */

	function load_jsqr() {
		if (window.jsQR) {
			return Promise.resolve(window.jsQR);
		}
		if (jsqr_loading) {
			return jsqr_loading;
		}
		jsqr_loading = new Promise(function (resolve, reject) {
			var script = document.createElement("script");
			script.src = jsqr_url;
			script.async = true;
			script.onload = function () {
				if (window.jsQR) {
					resolve(window.jsQR);
				} else {
					reject(new Error(t("sc_jsqr_load_fail")));
				}
			};
			script.onerror = function () {
				jsqr_loading = null;
				reject(new Error(t("sc_qr_file_load_fail")));
			};
			document.head.appendChild(script);
		});
		return jsqr_loading;
	}

	function prepare_detector() {
		if (window.BarcodeDetector) {
			var create_detector = function () {
				barcode_detector = new window.BarcodeDetector({ formats: ["qr_code"] });
				return "barcode_detector";
			};
			if (window.BarcodeDetector.getSupportedFormats) {
				return window.BarcodeDetector.getSupportedFormats().then(function (formats) {
					if (formats.indexOf("qr_code") !== -1) {
						return create_detector();
					}
					return load_jsqr().then(function () { return "jsqr"; });
				}).catch(function () {
					return load_jsqr().then(function () { return "jsqr"; });
				});
			}
			try {
				return Promise.resolve(create_detector());
			} catch (error) {
				return load_jsqr().then(function () { return "jsqr"; });
			}
		}
		return load_jsqr().then(function () { return "jsqr"; });
	}

	function detect_with_jsqr() {
		if (!window.jsQR || video.videoWidth === 0) {
			return Promise.resolve("");
		}
		var scale = Math.min(1, 640 / video.videoWidth);
		scan_canvas.width = Math.round(video.videoWidth * scale);
		scan_canvas.height = Math.round(video.videoHeight * scale);
		var context = scan_canvas.getContext("2d", { willReadFrequently: true });
		context.drawImage(video, 0, 0, scan_canvas.width, scan_canvas.height);
		var image_data = context.getImageData(0, 0, scan_canvas.width, scan_canvas.height);
		var decoded = window.jsQR(image_data.data, image_data.width, image_data.height, {
			inversionAttempts: "attemptBoth"
		});
		return Promise.resolve(decoded && decoded.data ? decoded.data : "");
	}

	function detect_frame() {
		if (barcode_detector) {
			return barcode_detector.detect(video).then(function (codes) {
				return codes && codes.length > 0 ? codes[0].rawValue || "" : "";
			}).catch(function () {
				return detect_with_jsqr();
			});
		}
		return detect_with_jsqr();
	}

	function scan_loop() {
		if (!camera_stream) {
			return;
		}
		detect_frame().then(function (text) {
			if (text && !is_processing && !scan_alert.open) {
				var now = Date.now();
				// 같은 QR을 계속 비추면 중복 처리하지 않도록 잠시 쉽니다.
				if (text !== last_scanned_text || now - last_scanned_at > 4000) {
					last_scanned_text = text;
					last_scanned_at = now;
					is_processing = true;
					process_qr_text(text).then(function () {
						is_processing = false;
						after_scan();
					}).catch(function () {
						is_processing = false;
						after_scan();
					});
				}
			}
		}).catch(function () {
			// 한 프레임 인식 실패는 다음 프레임에서 다시 시도합니다.
		}).then(function () {
			if (camera_stream) {
				scan_timer = setTimeout(scan_loop, 150);
			}
		});
	}

	function stop_camera() {
		camera_starting = false;
		camera_button.disabled = false;
		if (scan_timer) {
			clearTimeout(scan_timer);
			scan_timer = null;
		}
		if (camera_stream) {
			camera_stream.getTracks().forEach(function (track) { track.stop(); });
			camera_stream = null;
		}
		video.srcObject = null;
		video.hidden = true;
		camera_button.textContent = t("scanner_camera_button");
		camera_button.setAttribute("aria-pressed", "false");
	}

	function request_camera_stream() {
		return navigator.mediaDevices.getUserMedia({
			video: { facingMode: { ideal: "environment" } },
			audio: false
		}).catch(function (error) {
			var name = error && error.name ? error.name : "";
			if (name === "OverconstrainedError" || name === "NotFoundError" || name === "NotReadableError") {
				return navigator.mediaDevices.getUserMedia({ video: true, audio: false });
			}
			throw error;
		});
	}

	/* from_auto: 화면을 열 때 저절로 켠 경우입니다. 이때 실패하면 화면을 아래로 옮기지 않고
	   맨 위 카메라 자리(.scan_stage_note)에 이유를 보여 줍니다. */
	var stage_note = document.querySelector(".scan_stage_note");
	function start_camera(from_auto) {
		if (camera_stream || camera_starting) {
			return;
		}
		if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
			show_result({ status: "error", visitor: null }, t("sc_no_inline_camera"), { inline: Boolean(from_auto) });
			return;
		}
		/* 중요: 인식기(jsQR) 준비를 먼저 기다리면 클릭 직후의 사용자 동작이
		   만료되어 일부 모바일 브라우저가 권한 창을 띄우지 않습니다.
		   그래서 카메라 요청을 클릭 처리 안에서 바로 먼저 보냅니다. */
		camera_starting = true;
		camera_button.disabled = true;
		set_status(t("sc_camera_opening"));
		request_camera_stream().then(function (stream) {
			camera_stream = stream;
			video.muted = true;
			video.setAttribute("playsinline", "");
			video.srcObject = stream;
			video.hidden = false;
			/* play()가 거부되어도 스트림 자체는 유지합니다. */
			return Promise.resolve(video.play()).catch(function () {}).then(function () {
				return prepare_detector();
			}).then(function (detector_kind) {
				camera_starting = false;
				camera_button.disabled = false;
				camera_button.textContent = t("scanner_camera_off");
				camera_button.setAttribute("aria-pressed", "true");
				set_status(detector_kind === "barcode_detector"
					? t("sc_camera_on")
					: t("sc_camera_on_jsqr"));
				video.scrollIntoView({ block: "nearest" });
				scan_loop();
			});
		}).catch(function (error) {
			stop_camera();
			var name = error && error.name ? error.name : "";
			var message = name === "NotAllowedError" || name === "SecurityError"
				? t("sc_camera_permission_detail")
				: name === "NotFoundError"
					? t("sc_camera_not_found_detail")
					: t("sc_camera_fail_detail", { message: error && error.message ? error.message : "" }).trim();
			show_result({ status: "error", visitor: null }, message, { inline: Boolean(from_auto) });
			/* 카메라 자리는 작을 수 있어 짧은 이유만 보여 주고, 자세한 안내는 결과 칸에 둡니다. */
			if (stage_note) {
				stage_note.textContent = name === "NotAllowedError" || name === "SecurityError"
					? t("sc_camera_permission")
					: name === "NotFoundError" ? t("sc_camera_not_found") : t("sc_camera_fail");
			}
			if (!from_auto) result.scrollIntoView({ block: "nearest" });
		});
	}

	/* 카메라 앱으로 찍어 스캔: 화면 안 카메라(getUserMedia)가 막힌
	   브라우저·인앱 화면에서도 기본 카메라 앱이 열리도록 하는 대체 경로입니다. */
	var camera_app_button = document.getElementById("camera_app_button");
	var camera_app_input = document.getElementById("camera_app_input");

	function decode_qr_image(file) {
		return load_jsqr().then(function () {
			var draw_and_decode = function (source, width, height) {
				var scale = Math.min(1, 1600 / Math.max(width, height));
				scan_canvas.width = Math.max(1, Math.round(width * scale));
				scan_canvas.height = Math.max(1, Math.round(height * scale));
				var context = scan_canvas.getContext("2d", { willReadFrequently: true });
				context.drawImage(source, 0, 0, scan_canvas.width, scan_canvas.height);
				var image_data = context.getImageData(0, 0, scan_canvas.width, scan_canvas.height);
				var decoded = window.jsQR(image_data.data, image_data.width, image_data.height, {
					inversionAttempts: "attemptBoth"
				});
				return decoded && decoded.data ? decoded.data : "";
			};
			if (window.createImageBitmap) {
				return window.createImageBitmap(file).then(function (bitmap) {
					var text = draw_and_decode(bitmap, bitmap.width, bitmap.height);
					if (bitmap.close) bitmap.close();
					return text;
				});
			}
			return new Promise(function (resolve, reject) {
				var image = new Image();
				var object_url = URL.createObjectURL(file);
				image.onload = function () {
					var text = draw_and_decode(image, image.naturalWidth, image.naturalHeight);
					URL.revokeObjectURL(object_url);
					resolve(text);
				};
				image.onerror = function () {
					URL.revokeObjectURL(object_url);
					reject(new Error(t("sc_photo_open_fail")));
				};
				image.src = object_url;
			});
		});
	}

	if (camera_app_button && camera_app_input) {
		camera_app_button.addEventListener("click", function () {
			unlock_audio();
			camera_app_input.value = "";
			camera_app_input.click();
		});
		camera_app_input.addEventListener("change", function () {
			var file = camera_app_input.files && camera_app_input.files[0];
			camera_app_input.value = "";
			if (!file) {
				return;
			}
			set_status(t("sc_photo_reading"));
			decode_qr_image(file).then(function (text) {
				if (!text) {
					show_result({ status: "error", visitor: null }, t("sc_photo_no_qr"));
					return null;
				}
				return process_qr_text(text);
			}).catch(function (error) {
				show_result({ status: "error", visitor: null }, t("sc_photo_read_fail", { message: error && error.message ? error.message : "" }).trim());
			});
		});
	}

	/* 자동 모드(연속 스캔): 켜면 처리 뒤에도 카메라가 다음 QR을 기다리고,
	   끄면 한 번 처리한 뒤 카메라가 꺼집니다. 선택은 이 기기에 저장됩니다. */
	var auto_mode_toggle = document.getElementById("auto_mode_toggle");
	try { auto_mode_toggle.checked = localStorage.getItem(auto_mode_key) !== "off"; } catch (error) {}
	function update_auto_mode_status() {
		document.getElementById("auto_mode_status").textContent = auto_mode_toggle.checked
			? t("auto_ready", { count: auto_scan_count })
			: "";
	}
	auto_mode_toggle.addEventListener("change", function () {
		try { localStorage.setItem(auto_mode_key, auto_mode_toggle.checked ? "on" : "off"); } catch (error) {}
		auto_scan_count = 0;
		update_auto_mode_status();
		if (auto_mode_toggle.checked && !camera_stream) start_camera();
	});
	function after_scan() {
		if (!camera_stream) return;
		if (auto_mode_toggle.checked) {
			if (scan_alert.open) return; // 기록하지 못한 스캔은 세지 않습니다.
			auto_scan_count += 1;
			update_auto_mode_status();
			set_status(t("auto_ready", { count: auto_scan_count }));
		} else {
			stop_camera();
			set_status(t("sc_auto_off_stopped"));
		}
	}
	update_auto_mode_status();

	var camera_user_stopped = false; // 사용자가 '카메라 끄기'를 누르면 자동으로 다시 켜지 않습니다.
	camera_button.addEventListener("click", function () {
		unlock_audio();
		if (camera_stream) {
			camera_user_stopped = true;
			stop_camera();
			set_status(t("sc_camera_stopped"));
		} else {
			camera_user_stopped = false;
			start_camera();
		}
	});

	window.addEventListener("pagehide", stop_camera);

	/* 스캐너를 열면 바로 카메라를 켜서 곧장 스캔할 수 있게 합니다(스캔 화면에서만).
	   다른 앱으로 나가면 카메라를 끄고(배터리·개인정보), 돌아오면 다시 켭니다.
	   사용자가 직접 끈 경우에는 다시 켜지 않습니다. */
	function auto_start_camera() {
		if (document.body.getAttribute("data-scanner-screen") !== "scan") return;
		if (document.hidden || camera_user_stopped || camera_stream || camera_starting) return;
		start_camera(true);
	}
	document.addEventListener("visibilitychange", function () {
		if (document.hidden) {
			if (camera_stream) stop_camera();
		} else {
			auto_start_camera();
		}
	});
	window.addEventListener("pageshow", function (event) {
		if (event.persisted) auto_start_camera();
	});
	auto_start_camera();

	/* ---------- 처음 온 분 등록 (11) ---------- */

	var register_open_button = document.getElementById("register_open_button");
	var register_wizard = document.getElementById("register_wizard");
	var register_error = document.getElementById("register_error");
	var register_next_button = document.getElementById("register_next_button");
	var register_back_button = document.getElementById("register_back_button");
	var current_step = 1;
	var total_steps = 6;

	function show_register_error(message) {
		register_error.textContent = message;
		register_error.hidden = !message;
	}

	function show_step(step) {
		current_step = step;
		document.querySelectorAll(".register_step").forEach(function (node) {
			node.hidden = Number(node.dataset.step) !== step;
		});
		document.getElementById("register_progress").textContent = t("sc_step", { step: step, total: total_steps });
		register_back_button.disabled = step === 1;
		register_next_button.textContent = step === total_steps ? t("sc_register_submit") : t("sc_next");
		show_register_error("");
		if (step === total_steps) {
			document.getElementById("summary_name").textContent = document.getElementById("register_name").value.trim();
			document.getElementById("summary_birth").textContent = document.getElementById("register_birth").value;
			document.getElementById("summary_phone").textContent = mask_phone(document.getElementById("register_phone").value);
			var person = read_person_fields("register_person");
			document.getElementById("summary_gender").textContent = gender_text(person.f_gender) || t("sc_not_chosen");
			document.getElementById("summary_citizen_no").textContent = person.f_citizen_no || t("sc_not_chosen");
			document.getElementById("summary_church").textContent = read_church("register_church");
			document.getElementById("summary_group").textContent = format_group_label(
				document.getElementById("register_group").value,
				checked_radio_value("register_zone_choice")) || t("sc_not_chosen");
			document.getElementById("summary_blessing").textContent = selected_blessing_value() || t("sc_not_chosen");
			document.getElementById("summary_event").textContent = selected_event_name();
		}
		var heading = register_wizard.querySelector("[data-step=\"" + step + "\"] [data-step-heading]");
		if (heading) {
			heading.focus();
		}
	}

	function open_register_wizard() {
		register_wizard.hidden = false;
		register_open_button.setAttribute("aria-expanded", "true");
		existing_visitor = null;
		document.getElementById("existing_checkin_button").hidden = true;
		show_step(1);
	}

	function close_register_wizard() {
		register_wizard.hidden = true;
		register_open_button.setAttribute("aria-expanded", "false");
		register_open_button.focus();
	}

	function validate_step(step) {
		if (step === 1) {
			if (!document.getElementById("consent_checkbox").checked || !document.getElementById("consent_sensitive_checkbox").checked) {
				return t("sc_consent_required");
			}
		} else if (step === 2) {
			if (!document.getElementById("register_name").value.trim()) {
				return t("sc_name_required");
			}
		} else if (step === 3) {
			var birth_value = document.getElementById("register_birth").value;
			if (!birth_value) {
				return t("sc_birth_required");
			}
			var birth_date = new Date(birth_value + "T00:00:00");
			if (isNaN(birth_date.getTime()) || birth_date.getFullYear() < 1900 || birth_date > new Date()) {
				return t("sc_birth_invalid");
			}
		} else if (step === 4) {
			var digits = document.getElementById("register_phone").value.replace(/\D/g, "");
			if (digits.length < 9 || digits.length > 11 || digits.charAt(0) !== "0") {
				return t("sc_phone_invalid");
			}
		} else if (step === 5 && !read_church("register_church")) {
			return t("church_required");
		}
		return "";
	}

	/* 축복·구역 입력 (등록 마법사): 옵션값은 원본 church_fields 그대로입니다. */
	function selected_blessing_value() {
		var checked = document.querySelector('input[name="register_blessing_choice"]:checked');
		if (!checked) return "";
		if (checked.value === "blessed") return document.getElementById("register_blessing_name").value;
		if (checked.value === "none") return unblessed_value(checked_radio_value("register_generation"));
		if (checked.value === "peace") return blessing_peace;
		if (checked.value === "guest") return blessing_guest;
		return "";
	}

	function fill_register_blessing_names() {
		var birth_value = document.getElementById("register_birth").value;
		var birth_year = birth_value ? Number(birth_value.slice(0, 4)) : null;
		var node = document.getElementById("register_blessing_name");
		var current = node.value;
		node.innerHTML = '<option value="' + blessing_unnamed + '">' + blessing_unnamed + "</option>"
			+ blessing_options(birth_year).map(function (option) {
				return '<option value="' + option + '">' + option + "</option>";
			}).join("");
		if (current) node.value = current;
	}

	// innerHTML 에 넣는 글자(번역 문구 포함)는 항상 이 함수로 이스케이프합니다.
	function escape_html(value) {
		return String(value).replace(/[&<>"']/g, function (character) {
			return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[character];
		});
	}

	/* 다음 분에게 앞사람의 성별·국민증번호가 보이지 않게 등록이 끝나면 비웁니다. */
	function clear_person_fields() {
		mount_person_fields(document.getElementById("register_church_box"), "register_person", "", "");
	}
	function init_register_profile_fields() {
		mount_church_field(document.querySelector('.register_step[data-step="5"] [data-step-heading]'), "register_church");
		clear_person_fields();
		document.getElementById("register_group").innerHTML = '<option value="">' + escape_html(t("sc_not_chosen")) + '</option>'
			+ group_options.map(function (option) { return '<option value="' + option + '">' + option + "</option>"; }).join("");
		render_zone_choices(document.getElementById("register_zone"), "register_zone_choice", "", t("sc_zone_not_chosen"));
		document.getElementById("register_blessing_choices").innerHTML = [
			["blessed", t("sc_blessed")], ["none", t("sc_blessing_none")], ["peace", t("sc_blessing_peace")], ["guest", t("sc_blessing_guest")]
		].map(function (option) {
			return '<label class="choice_item"><input type="radio" name="register_blessing_choice" value="' + option[0] + '"><span>' + escape_html(option[1]) + "</span></label>";
		}).join("");
		var generation_field = mount_generation_field(document.getElementById("register_blessing_choices").closest("fieldset"), "register_generation", "");
		document.getElementById("register_group").addEventListener("change", function (event) {
			document.getElementById("register_zone_field").hidden = !can_pick_zone(event.target.value);
		});
		document.querySelectorAll('input[name="register_blessing_choice"]').forEach(function (radio) {
			radio.addEventListener("change", function () {
				document.getElementById("register_blessing_name_field").hidden = radio.value !== "blessed";
				generation_field.hidden = radio.value !== "none";
			});
		});
		document.getElementById("register_birth").addEventListener("change", fill_register_blessing_names);
		fill_register_blessing_names();
	}

	/* 현장 등록: 서버 명단에 승인된 상태로 넣고 바로 출석 처리합니다. */
	function register_on_server() {
		var group = document.getElementById("register_group").value;
		register_next_button.disabled = true;
		admin_api("/api/scanner/register", { method: "POST", allow_401: true, body: {
			profile_data: Object.assign(read_person_fields("register_person"), {
				f_name: document.getElementById("register_name").value.trim(),
				f_church: read_church("register_church"),
				f_group: group,
				f_zone: can_pick_zone(group) ? checked_radio_value("register_zone_choice") : "",
				f_blessing: selected_blessing_value()
			}),
			contact_phone: document.getElementById("register_phone").value.trim(),
			birth_date: document.getElementById("register_birth").value,
			preferred_locale: document.documentElement.lang || "ko",
			consents: ["personal_info", "sensitive_info"]
		} }).then(function (result) {
			["register_name", "register_birth", "register_phone"].forEach(function (id) { document.getElementById(id).value = ""; });
			["consent_checkbox", "consent_sensitive_checkbox"].forEach(function (id) { document.getElementById(id).checked = false; });
			clear_person_fields();
			close_register_wizard();
			return submit_check_in(result.visitor.qr_token, event_select.value, "");
		}, function (error) {
			/* 등록이 됐는지 모르는 채로 다시 누르면 두 번 등록될 수 있어, 입력은 남기고 오류를 알립니다. */
			if (error.status === 401) handle_check_in_error(error, false, null);
			else show_register_error(error.message);
		}).then(function () { register_next_button.disabled = false; });
	}

	function finish_registration() {
		unlock_audio();
		if (is_server) { register_on_server(); return; }
		var phone = document.getElementById("register_phone").value.trim();
		var digits = phone.replace(/\D/g, "");
		existing_visitor = state.visitors.find(function (visitor) {
			return !visitor.deleted_at && visitor.phone.replace(/\D/g, "") === digits;
		}) || null;
		if (existing_visitor) {
			document.getElementById("existing_checkin_button").hidden = false;
			show_register_error(t("sc_phone_exists"));
			return;
		}
		var visitor = register_visitor({
			name: document.getElementById("register_name").value,
			birth_date: document.getElementById("register_birth").value,
			phone: phone
		});
		visitor.f_church = read_church("register_church");
		visitor.f_group = document.getElementById("register_group").value;
		visitor.f_zone = can_pick_zone(visitor.f_group) ? checked_radio_value("register_zone_choice") : "";
		visitor.f_blessing = selected_blessing_value();
		Object.assign(visitor, read_person_fields("register_person"));
		clear_person_fields();
		visitor.profile_data = { f_gender: visitor.f_gender, f_citizen_no: visitor.f_citizen_no, f_church: visitor.f_church, f_group: visitor.f_group, f_zone: visitor.f_zone, f_blessing: visitor.f_blessing };
		save_state();
		fill_visitor_options(visitor.qr_token);
		close_register_wizard();
		submit_check_in(visitor.qr_token, event_select.value, "");
	}

	register_open_button.addEventListener("click", function () {
		unlock_audio();
		if (register_wizard.hidden) {
			open_register_wizard();
		} else {
			close_register_wizard();
		}
	});

	register_next_button.addEventListener("click", function () {
		var error_message = validate_step(current_step);
		if (error_message) {
			show_register_error(error_message);
			return;
		}
		if (current_step < total_steps) {
			show_step(current_step + 1);
		} else {
			finish_registration();
		}
	});

	register_back_button.addEventListener("click", function () {
		if (current_step > 1) {
			show_step(current_step - 1);
		}
	});

	document.getElementById("register_cancel_button").addEventListener("click", close_register_wizard);

	document.getElementById("existing_checkin_button").addEventListener("click", function () {
		if (!existing_visitor) {
			return;
		}
		unlock_audio();
		fill_visitor_options(existing_visitor.qr_token);
		close_register_wizard();
		submit_check_in(existing_visitor.qr_token, event_select.value, "");
	});

	/* ---------- 시작 ---------- */

	fill_event_options();
	fill_visitor_options("");
	init_register_profile_fields();
	restore_device_event();
	if (is_server) {
		/* 시험 스캔과 장소 QR 방식은 시연용입니다. 실제 장소 QR은 식구님이 자기 휴대폰으로 찍습니다. */
		document.getElementById("demo_scan_button").hidden = true;
		demo_select.closest(".field").hidden = true;
		/* 브라우저가 예전에 고른 장소 QR 방식을 되살려도 식구님 QR 방식으로 둡니다. */
		var visitor_mode = document.querySelector("input[name=\"scan_mode\"][value=\"visitor\"]");
		if (visitor_mode) visitor_mode.checked = true;
		document.querySelectorAll(".scanner_mode").forEach(function (node) { node.hidden = true; });
		document.querySelector("[data-i18n='sc_place_format_1']").closest("p").hidden = true;
		document.getElementById("scan_mode_note").hidden = true;
		load_server_events();
	}
	update_admin_auth_status("");
	update_queue_status();
	document.getElementById("scan_mode_note").textContent = current_scan_mode() === "place" ? t("sc_mode_note_place") : t("sc_mode_note_visitor");
	if (navigator.onLine && load_queue().length > 0) {
		flush_queue();
	}
})();
