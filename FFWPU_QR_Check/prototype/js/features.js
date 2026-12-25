// 추가 기능 공용: 서버 초기 설정 전에는 이 기기(localStorage)에만 저장합니다.
// 실제 개인정보는 입력하지 마세요. 서버 연동 시 이 파일의 저장 부분만 API로 바꿉니다.
var feature_key = "ffwpu_qr_check_features_v1";
var masking_saved_key = "ffwpu_masking_saved";
/* 실제 데이터로 로그인한 관리자 화면에서는 이 탭에만 둡니다(심방 메모 등이 브라우저에 남지 않게). */
function feature_storage() {
	return typeof uses_server_data === "function" && uses_server_data() ? sessionStorage : localStorage;
}
function load_features() {
	try { return JSON.parse(feature_storage().getItem(feature_key)) || {}; } catch { return {}; }
}
function save_features(data) { try { feature_storage().setItem(feature_key, JSON.stringify(data)); } catch {} }
var feature_data = load_features();
["cancel_requests","visit_requests","deletion_requests","guardian_checks"].forEach(function (k) {
	if (!Array.isArray(feature_data[k])) feature_data[k] = [];
});
if (!feature_data.stages) feature_data.stages = {};
if (!feature_data.masking) feature_data.masking = "partial";
function el(id) { return document.getElementById(id); }
function esc(text) { return String(text ?? "").replace(/[&<>"']/g, function (c) { return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]; }); }
function visitors() { return get_state().visitors.filter(function (v) { return !v.deleted_at; }); }
/* 이 기기 시간 기준 날짜(YYYY-MM-DD). toISOString()은 세계 표준시라 한국에서는 오전 9시 전이 전날이 됩니다. */
function local_date(value) {
	var d = new Date(value);
	return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
}
/* 통계에 세는 식구: 테스터는 뺍니다. */
function counted_visitors() { return visitors().filter(function (v) { return !is_tester(v); }); }
function mask_by_level(phone) {
	if (feature_data.masking === "full") return "전화번호 가림";
	if (feature_data.masking === "none") return phone || "";
	return mask_phone(phone);
}
function fill_visitor_select(id, filter_fn) {
	var select = el(id); if (!select) return;
	select.innerHTML = visitors().filter(filter_fn || function () { return true; }).map(function (v) {
		return '<option value="' + esc(v.id) + '">' + esc(v.name) + " (" + esc(mask_by_level(v.phone)) + ")</option>";
	}).join("");
}
function demo_logs() {
	var logs = get_state().logs.filter(function (l) { return !l.cancelled_at; });
	if (logs.length) return logs;
	// 데모: 누적 횟수를 지난 주일(대예배) 기록으로 펼쳐 통계 화면을 보여 줍니다.
	visitors().forEach(function (v) {
		for (var i = 0; i < Math.min(v.attendance_count, 12); i++) {
			var d = new Date(); d.setDate(d.getDate() - d.getDay() - i * 7);
			logs.push({ visitor_id: v.id, event_id: "event_1", checked_in_at: d.toISOString() });
		}
	});
	return logs;
}
function add_local_log(visitor_id) {
	var state = get_state();
	var event_item = (state.events || []).find(function (item) { return item.id === "event_1"; });
	state.logs.unshift({ id: "log_" + Date.now(), visitor_id: visitor_id, event_id: "event_1", stamp_id: event_item && event_item.stamp_id ? event_item.stamp_id : "", checked_in_at: new Date().toISOString() });
	var v = state.visitors.find(function (x) { return x.id === visitor_id; });
	if (v) v.attendance_count += 1;
	save_state();
}
function speak(text) {
	// 환영 음성과 같은 언어별 음성(common.js speak_text)을 씁니다.
	if (typeof speak_text === "function") speak_text(text);
	else if ("speechSynthesis" in window) { speechSynthesis.cancel(); speechSynthesis.speak(new SpeechSynthesisUtterance(text)); }
}

/* 고정 장소 QR: 관리자가 정한 장소·제목·안내 문구로 입구용 QR을 만듭니다. */
function place_poster_places() {
	var places;
	if (typeof uses_server_data === "function" && uses_server_data()) {
		// 실제 데이터: 서버 장소(qr_title·qr_notice)와 서버가 읽는 QR 형식(QRCHECK:PLACE:토큰)을 씁니다.
		var data = {};
		try { data = JSON.parse(sessionStorage.getItem(admin_data_key) || "{}") || {}; } catch (error) {}
		places = (data.places || []).map(function (place) {
			return { id: place.id, name: place.name, title: place.qr_title || "", notice: place.qr_notice || "",
				qr_text: "QRCHECK:PLACE:" + place.place_token };
		});
	} else {
		places = load_schedule().places || [];
	}
	places = places.filter(function (place) { return place && place.id && place.name; });
	return places.length ? places : [{ id: "main-hall", name: "3층 대성전", title: "", notice: place_notice_default, is_example: true }];
}

/* 고정 장소 QR 화면에서 제목·안내 문구를 바로 고칩니다(시연 데이터). 관리자 화면과 같은 저장소(admin_aux.places)에 쓰고 감사 로그를 남깁니다. */
function save_place_text(place_id, title, notice) {
	var key = app_config.storage_key + "_admin_aux_v1";
	var aux = load_admin_aux();
	if (!Array.isArray(aux.places) || !aux.places.length) aux.places = JSON.parse(JSON.stringify(load_schedule().places || []));
	var target = aux.places.find(function (item) { return item.id === place_id; });
	if (!target) return null;
	target.title = title;
	target.notice = notice;
	localStorage.setItem(key, JSON.stringify(aux));
	if (typeof add_audit === "function") { add_audit("place.update", target.name, { detail: "QR 제목·안내 문구" }); save_state(); }
	return target;
}
function init_place_poster() {
	var places = place_poster_places();
	var pick = el("place_pick");
	pick.innerHTML = "";
	places.forEach(function (place) {
		var option = document.createElement("option");
		option.value = place.id;
		option.textContent = place.name;
		pick.appendChild(option);
	});
	el("place_pick_field").hidden = places.length < 2;
	/* 관리자 장소 목록의 「QR 보기」(?place=장소id)로 들어오면 그 장소를 먼저 보여 줍니다. */
	var wanted_place = new URLSearchParams(location.search).get("place");
	if (wanted_place && places.some(function (item) { return item.id === wanted_place; })) pick.value = wanted_place;
	el("place_none_notice").hidden = !places[0].is_example;
	var server_mode = typeof uses_server_data === "function" && uses_server_data();
	el("place_quick_form").hidden = server_mode || !!places[0].is_example;
	el("place_quick_server_note").hidden = !server_mode;
	function show() {
		var place = places.find(function (item) { return item.id === pick.value; }) || places[0];
		var title = place.title || place.name;
		el("place_poster_org").textContent = app_config.organization_name;
		el("place_poster_title").textContent = title;
		el("place_poster_name").textContent = place.title ? place.name : "";
		el("place_poster_name").hidden = !place.title;
		el("place_poster_notice").textContent = place.notice || place_notice_default;
		/* 이 장소에 정한 예배와 시간: 식구님이 이 시간에 찍어야 출석으로 인정됩니다. */
		var server_schedules = server_mode ? (JSON.parse(sessionStorage.getItem(admin_data_key) || "{}").schedules || []) : null;
		var place_events = (server_schedules ? server_schedules.map(function (row) {
			return { name: row.name + (row.repeat_kind === "monthly" ? " · 매월 " + row.month_day + "일" : ""), place_id: row.place_id, time: row.start_time, end_time: row.end_time,
				repeat: row.repeat_kind === "monthly" ? "monthly" : "weekly", weekdays: [row.weekday] };
		}) : load_schedule().events || []).filter(function (item) { return item.place_id === place.id && item.time; });
		el("place_match").textContent = place_events.map(function (item) {
			var days = item.repeat === "weekly" && item.weekdays && item.weekdays.length
				? "매주 " + item.weekdays.slice().sort().map(function (day) { return ["일", "월", "화", "수", "목", "금", "토"][day]; }).join("·") + " "
				: "";
			return item.name + " · " + days + describe_event_time(item);
		}).join(" / ");
		el("place_match").hidden = !place_events.length;
		/* 빈 상태: 인쇄물에는 나오지 않고, 화면에서 바로 예배를 정하러 갈 수 있게 합니다. */
		el("place_match_empty").hidden = place_events.length > 0;
		var place_query = encodeURIComponent(place.id);
		el("place_add_event_link").href = "admin_event.html?event_place=" + place_query + "#event_form";
		el("place_event_link").href = "admin_event.html?event_place=" + place_query + "#event_form";
		el("place_edit_link").href = place.is_example ? "admin_event.html#place_form" : "admin_event.html?edit_place=" + place_query + "#place_form";
		if (document.activeElement !== el("place_quick_title_input") && document.activeElement !== el("place_quick_notice_input")) {
			el("place_quick_title_input").value = place.title || "";
			el("place_quick_notice_input").value = place.notice || place_notice_default;
		}
		el("place_qr").setAttribute("aria-label", title + " · " + place.name + " 장소 출석 QR");
		draw_qr(el("place_qr"), place.qr_text || place_checkin_url(place.id));
	}
	pick.addEventListener("change", show);
	el("place_print").addEventListener("click", function () { window.print(); });
	el("place_quick_form").addEventListener("submit", function (event) {
		event.preventDefault();
		var place = places.find(function (item) { return item.id === pick.value; }) || places[0];
		var title = el("place_quick_title_input").value.trim().slice(0, 60);
		var notice = el("place_quick_notice_input").value.trim().slice(0, 200);
		var saved = save_place_text(place.id, title, notice);
		if (!saved) { write_status(el("place_quick_status"), "이 장소를 찾지 못했습니다. 「장소 설정 전체 고치기」에서 확인해 주세요.", "error"); return; }
		place.title = title;
		place.notice = notice;
		show();
		write_status(el("place_quick_status"), "「" + place.name + "」 QR 문구를 저장했습니다. 위 미리보기에 반영했습니다.");
	});
	show();
}

/* 현장 도구 ------------------------------------------------------------ */
function init_field() {
	// 도구마다 화면이 나뉘어 있어, 있는 요소만 초기화합니다.
	if (el("place_qr")) init_place_poster();
	if (el("display_qr")) draw_qr(el("display_qr"), new URL("register.html", location.href).href);
	if (el("register_qr")) draw_qr(el("register_qr"), new URL("register.html", location.href).href);
	if (el("register_link")) el("register_link").value = new URL("register.html", location.href).href;
	function on(id, event_name, handler) { if (el(id)) el(id).addEventListener(event_name, handler); }

	on("display_full","click", async function () {
		try { await document.documentElement.requestFullscreen(); } catch {}
		try { if ("wakeLock" in navigator) await navigator.wakeLock.request("screen"); } catch {}
		el("display_status").textContent = "전체 화면입니다. 화면 밝기는 기기 설정에서 최대로 올려 주세요.";
	});
	on("copy_register","click", async function () {
		try { await navigator.clipboard.writeText(el("register_link").value); el("copy_status").textContent = "링크를 복사했습니다."; }
		catch { el("register_link").select(); el("copy_status").textContent = "링크를 길게 눌러 복사해 주세요."; }
	});
	var vibrate_timer = null;
	on("vibrate_set","click", function () {
		var time = el("vibrate_time").value; if (!time) return;
		var target = new Date(); var parts = time.split(":"); target.setHours(+parts[0], +parts[1], 0, 0);
		if (target < new Date()) target.setDate(target.getDate() + 1);
		clearTimeout(vibrate_timer);
		vibrate_timer = setTimeout(function () { if (navigator.vibrate) navigator.vibrate([300, 100, 300]); speak("예배가 곧 시작됩니다."); }, target - new Date());
		el("vibrate_status").textContent = time + "에 진동으로 알려 드립니다. 이 화면을 열어 두세요.";
	});
	fill_visitor_select("guardian_child", function (v) { return new Date().getFullYear() - +v.birth_date.slice(0, 4) < 14; });
	on("guardian_check","click", function () {
		var name = el("guardian_name").value.trim(); var last4 = el("guardian_phone").value.replace(/\D/g, "").slice(-4);
		if (!name || last4.length < 4) { el("guardian_status").textContent = "보호자 이름과 전화번호 뒤 4자리를 입력해 주세요."; return; }
		feature_data.guardian_checks.unshift({ child_id: el("guardian_child").value, guardian_name: name, phone_last4: last4, created_at: new Date().toISOString() });
		save_features(feature_data); el("guardian_status").textContent = "보호자 확인을 기록했습니다.";
	});
	function render_queue() {
		if (!el("queue_status")) return;
		var queue = [];
		try { queue = JSON.parse(localStorage.getItem("ffwpu_qr_check_scanner_queue_v1") || "[]"); } catch {}
		el("queue_status").textContent = "동기화 대기 " + queue.length + "건" + (navigator.onLine ? " · 온라인" : " · 오프라인");
		el("queue_list").innerHTML = queue.map(function (q) { return "<li>" + esc(q.queued_at || q.checked_in_at || "") + " 대기 중</li>"; }).join("");
	}
	render_queue(); window.addEventListener("online", render_queue); window.addEventListener("offline", render_queue);
	on("queue_retry","click", render_queue);
	on("big_text","change", function () {
		document.body.classList.toggle("big_text_mode", el("big_text").checked);
		// 큰 글씨에서는 카드·버튼을 1열로 재배치합니다(css/components/feature.css).
		document.documentElement.setAttribute("data-font-large", el("big_text").checked ? "true" : "false");
		if (el("big_text").checked) speak(t("big_text"));
	});
	on("voice_read","click", function () { speak(el("voice_text").textContent); });
}



/* 관리자 돌봄 기능 ------------------------------------------------------ */
function init_care() {
	if (!el("cancel_form")) return;
	fill_visitor_select("cancel_visitor"); fill_visitor_select("visit_visitor"); fill_visitor_select("delete_visitor");
	var logs = demo_logs();
	function last_log(vid) { var l = logs.filter(function (x) { return x.visitor_id === vid; }).sort(function (a, b) { return b.checked_in_at.localeCompare(a.checked_in_at); })[0]; return l ? local_date(l.checked_in_at) : "기록 없음"; }
	function weeks_absent(vid) { var l = last_log(vid); if (l === "기록 없음") return 99; return Math.floor((Date.now() - new Date(l)) / 604800000); }

	el("cancel_form").addEventListener("submit", function (e) {
		e.preventDefault();
		feature_data.cancel_requests.unshift({ id: "cancel_" + Date.now(), visitor_id: el("cancel_visitor").value, date: el("cancel_date").value, reason: el("cancel_reason").value.trim(), status: "대기", created_at: new Date().toISOString() });
		save_features(feature_data); render_approvals(); el("cancel_status").textContent = "취소 신청을 접수했습니다. 승인 절차에서 처리합니다.";
	});
	// 11 새 식구 정착 단계
	el("stage_list").innerHTML = counted_visitors().map(function (v) {
		var stage = feature_data.stages[v.id] || "첫 방문";
		var opts = ["첫 만남","첫 방문","양육 과정","수료","정착"].map(function (s) { return '<option' + (s === stage ? " selected" : "") + ">" + s + "</option>"; }).join("");
		return '<li><label>' + esc(v.name) + ' <select data-stage="' + esc(v.id) + '">' + opts + "</select></label></li>";
	}).join("");
	el("stage_list").addEventListener("change", function (e) {
		var id = e.target.getAttribute("data-stage"); if (!id) return;
		feature_data.stages[id] = e.target.value; save_features(feature_data);
	});
	// 13 미출석자, 15 패턴 감지
	var absent = counted_visitors().map(function (v) { return { v: v, weeks: weeks_absent(v.id), last: last_log(v.id) }; }).filter(function (x) { return x.weeks >= 2; }).sort(function (a, b) { return b.weeks - a.weeks; });
	el("absent_list").innerHTML = absent.length ? absent.map(function (x) { return "<li>" + esc(x.v.name) + " · " + x.weeks + "주째 미출석 · 마지막 " + esc(x.last) + "</li>"; }).join("") : "<li>2주 이상 빠진 분이 없습니다.</li>";
	el("pattern_list").innerHTML = counted_visitors().filter(function (v) { return v.attendance_count >= 8 && weeks_absent(v.id) >= 1; }).map(function (v) {
		return "<li>" + esc(v.name) + "님은 평소 자주 오셨는데 최근 기록이 없습니다.</li>";
	}).join("") || "<li>눈에 띄는 변화가 없습니다.</li>";
	// 16 주간 출석표
	var days = ["월","화","수","목","금","토","일"];
	var monday = new Date(); monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
	el("weekly_table").innerHTML = "<table class=\"visitor_table\"><caption>이번 주 출석표</caption><thead><tr><th scope=\"col\">이름</th>" + days.map(function (d) { return '<th scope="col">' + d + "</th>"; }).join("") + "</tr></thead><tbody>" +
		counted_visitors().map(function (v) {
			return "<tr><th scope=\"row\">" + esc(v.name) + "</th>" + days.map(function (_, i) {
				var d = new Date(monday); d.setDate(d.getDate() + i); var iso = local_date(d);
				var hit = logs.some(function (l) { return l.visitor_id === v.id && local_date(l.checked_in_at) === iso; });
				return "<td>" + (hit ? "출석" : "·") + "</td>";
			}).join("") + "</tr>";
		}).join("") + "</tbody></table>";
	// 17 통계
	var ages = { "어린이": 0, "청년": 0, "장년": 0, "어르신": 0 };
	counted_visitors().forEach(function (v) { if (!v.birth_date) { ages["나이 모름"] = (ages["나이 모름"] || 0) + 1; return; } var age = new Date().getFullYear() - +v.birth_date.slice(0, 4); ages[age < 14 ? "어린이" : age < 40 ? "청년" : age < 65 ? "장년" : "어르신"]++; });
	el("stats").innerHTML = [["등록 식구", counted_visitors().length], ["승인 대기", counted_visitors().filter(function (v) { return v.approval_status !== "approved"; }).length], ["누적 출석", counted_visitors().reduce(function (s, v) { return s + v.attendance_count; }, 0)], ["새 식구 단계 진행", Object.keys(feature_data.stages).length]]
		.concat(Object.entries(ages)).map(function (pair) { return '<div class="stat_box"><strong>' + pair[1] + "</strong>" + esc(pair[0]) + "</div>"; }).join("");
	// 18 생일
	var soon = counted_visitors().filter(function (v) { return v.birth_date; }).map(function (v) {
		var b = new Date(v.birth_date + "T00:00:00"); var next = new Date(new Date().getFullYear(), b.getMonth(), b.getDate());
		if (next < new Date()) next.setFullYear(next.getFullYear() + 1);
		return { v: v, days: Math.ceil((next - Date.now()) / 86400000), date: local_date(next) };
	}).filter(function (x) { return x.days <= 30; }).sort(function (a, b) { return a.days - b.days; });
	el("birthday_list").innerHTML = soon.length ? soon.map(function (x) { return "<li>" + esc(x.v.name) + " · " + esc(x.date) + " (" + x.days + "일 뒤)</li>"; }).join("") : "<li>30일 안에 생일이 없습니다.</li>";
	// 19 엑셀(CSV) 가져오기
	el("import_file").addEventListener("change", function () {
		var file = el("import_file").files[0]; if (!file) return;
		file.text().then(function (text) {
			var rows = text.split(/\r?\n/).filter(Boolean).map(function (r) { return r.split(/[,\t]/).map(function (c) { return c.trim().replace(/^"|"$/g, ""); }); });
			var head = rows[0] || [];
			var idx = function (names) { return head.findIndex(function (h) { return names.some(function (n) { return h.includes(n); }); }); };
			var ni = idx(["이름","성명"]), bi = idx(["생년월일","생일"]), pi = idx(["전화","휴대폰","연락처"]);
			if (ni < 0) { el("import_status").textContent = "이름 칸을 찾지 못했습니다. 엑셀에서 CSV로 저장해 올려 주세요."; return; }
			var added = 0;
			rows.slice(1).forEach(function (r) { if (r[ni]) { register_visitor({ name: r[ni], birth_date: bi >= 0 ? r[bi] : "", phone: pi >= 0 ? r[pi] : "" }); added++; } });
			el("import_status").textContent = added + "명을 가져왔습니다. 서버 초기 설정 전이라 이 기기에만 저장됩니다.";
		});
	});
	// 23 심방
	el("visit_form").addEventListener("submit", function (e) {
		e.preventDefault();
		feature_data.visit_requests.unshift({ visitor_id: el("visit_visitor").value, date: el("visit_date").value, memo: el("visit_memo").value.trim(), status: "신청", created_at: new Date().toISOString() });
		save_features(feature_data); render_visits();
	});
	function render_visits() {
		el("visit_list").innerHTML = feature_data.visit_requests.map(function (r, i) {
			var v = visitors().find(function (x) { return x.id === r.visitor_id; });
			return "<li>" + esc(v ? v.name : "") + " · " + esc(r.date) + " · " + esc(r.status) + ' <button type="button" class="secondary_button" data-visit="' + i + '">완료로 표시</button></li>';
		}).join("") || "<li>심방 신청이 없습니다.</li>";
	}
	el("visit_list").addEventListener("click", function (e) {
		var i = e.target.getAttribute("data-visit"); if (i === null) return;
		feature_data.visit_requests[+i].status = "완료"; save_features(feature_data); render_visits();
	});
	render_visits();
	// 27 가리기 옵션
	document.querySelectorAll('input[name="masking"]').forEach(function (radio) {
		radio.checked = radio.value === feature_data.masking;
		radio.addEventListener("change", function () {
			feature_data.masking = radio.value;
			save_features(feature_data);
			try { sessionStorage.setItem(masking_saved_key, "1"); } catch {}
			location.reload(); /* 다른 목록의 가림 표시까지 새로 그립니다. */
		});
	});
	/* 새로 고친 뒤 화면 아래에 저장됐다고 알립니다(HIG Feedback: 작업을 막지 않는 상태 알림). */
	try {
		if (sessionStorage.getItem(masking_saved_key)) {
			sessionStorage.removeItem(masking_saved_key);
			set_status(t("settings_saved"));
		}
	} catch {}
	// 30 승인 절차
	function render_approvals() {
		el("approval_list").innerHTML = feature_data.cancel_requests.map(function (r, i) {
			var v = visitors().find(function (x) { return x.id === r.visitor_id; });
			return "<li>" + esc(v ? v.name : "") + " · " + esc(r.date) + " 취소 신청 · " + esc(r.reason) + " · " + esc(r.status) +
				(r.status === "대기" ? ' <button type="button" class="primary_button" data-approve="' + i + '">승인</button> <button type="button" class="secondary_button" data-reject="' + i + '">반려</button>' : "") + "</li>";
		}).join("") || "<li>대기 중인 신청이 없습니다.</li>";
	}
	el("approval_list").addEventListener("click", function (e) {
		var ai = e.target.getAttribute("data-approve"), ri = e.target.getAttribute("data-reject");
		if (ai !== null) {
			var request = feature_data.cancel_requests[+ai];
			request.status = "승인됨";
			/* 승인하면 실제 출석 로그 취소와 누적 횟수 차감까지 반영합니다(한 번만). */
			if (!request.applied_at && typeof cancel_attendance === "function") {
				var result = cancel_attendance(request.visitor_id, request.date);
				request.applied_at = new Date().toISOString();
				request.applied_removed = result.removed;
				request.applied_decremented = result.decremented;
				var target = visitors().find(function (x) { return x.id === request.visitor_id; });
				var message = (target ? target.name + " 님 " : "") + request.date + " 출석 취소를 승인했습니다. "
					+ "로그 " + result.removed + "건 취소, 누적 횟수 " + result.decremented + "회 차감"
					+ (target ? " (지금 " + target.attendance_count + "회)" : "") + ".";
				if (el("cancel_status")) el("cancel_status").textContent = message;
				if (typeof announce === "function") announce(message);
			}
		}
		if (ri !== null) { feature_data.cancel_requests[+ri].status = "반려됨"; }
		if (ai !== null || ri !== null) { save_features(feature_data); render_approvals(); }
	});
	render_approvals();
	// 31 백업·삭제 요청
	el("backup_download").addEventListener("click", function () {
		var blob = new Blob([JSON.stringify({ exported_at: new Date().toISOString(), state: get_state(), features: feature_data }, null, 2)], { type: "application/json" });
		var a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "ffwpu-qr-backup.json"; a.click(); URL.revokeObjectURL(a.href);
	});
	el("delete_form").addEventListener("submit", function (e) {
		e.preventDefault();
		feature_data.deletion_requests.unshift({ visitor_id: el("delete_visitor").value, status: "접수", created_at: new Date().toISOString() });
		save_features(feature_data); el("delete_status").textContent = "삭제 요청을 접수했습니다. 본인 확인 뒤 처리합니다.";
	});
}
document.addEventListener("DOMContentLoaded", function () { init_field(); init_care(); });
