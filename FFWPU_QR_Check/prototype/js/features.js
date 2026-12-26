// 추가 기능 공용. 실제 계정으로 로그인하면 서버(server/src/routes/care.ts)에 저장하고, 시연 중이면 이 기기에만 저장합니다.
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
/* 실제 계정으로 로그인한 관리자·현장 화면인지 */
var feature_server = typeof uses_server_data === "function" && uses_server_data();
/* 서버에 저장한 뒤에만 됐다고 알립니다. done이 돌려준 글을 status에 적습니다. */
function feature_save(status, path, method, body, done) {
	return save_on_server(path, method, body).then(function (result) { write_status(status, done(result) || ""); },
		function (error) { write_status(status, "저장하지 못했습니다. " + error.message, "error"); });
}
function fill_visitor_select(id, filter_fn) {
	var select = el(id); if (!select) return;
	select.innerHTML = visitors().filter(filter_fn || function () { return true; }).map(function (v) {
		return '<option value="' + esc(v.id) + '">' + esc(v.name) + " (" + esc(mask_phone_by_level(v.phone)) + ")</option>";
	}).join("");
}
function demo_logs() {
	var logs = get_state().logs.filter(function (l) { return !l.cancelled_at; });
	if (feature_server) return logs; // 실제 계정에는 예시 기록을 만들어 넣지 않습니다.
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
	if (el("guardian_child")) init_guardian(on);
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



/* 어린이 보호자 확인. 입구 봉사자 계정은 명단을 받지 않으므로 어린이 이름만 따로 받습니다. */
function init_guardian(on) {
	var status = el("guardian_status");
	function load_children() {
		return admin_api("/api/admin/guardian-checks").then(function (data) {
			var picked = el("guardian_child").value;
			el("guardian_child").innerHTML = data.children.map(function (c) { return '<option value="' + esc(c.id) + '">' + esc(c.name) + " (" + esc(c.birth_year) + "년생)</option>"; }).join("");
			if (picked) el("guardian_child").value = picked;
			el("guardian_list").innerHTML = data.checks.map(function (c) {
				return "<li>" + esc(c.child_name) + " · 보호자 " + esc(c.guardian_name) + " · " + esc(new Date(c.created_at).toLocaleTimeString("ko-KR", { hour: "numeric", minute: "2-digit" })) + " · 확인한 분 " + esc(c.checked_by_name) + "</li>";
			}).join("") || "<li>아직 기록이 없습니다.</li>";
			el("guardian_check").disabled = !data.children.length;
			if (!data.children.length) write_status(status, "등록된 어린이가 없습니다. 생년월일이 있는 만 14세 미만만 나옵니다.");
		});
	}
	if (feature_server) {
		el("guardian_history").hidden = false;
		load_children().catch(function (error) { write_status(status, error.message, "error"); });
	} else {
		fill_visitor_select("guardian_child", function (v) { return new Date().getFullYear() - +v.birth_date.slice(0, 4) < 14; });
	}
	on("guardian_check","click", function () {
		var name = el("guardian_name").value.trim(); var last4 = el("guardian_phone").value.replace(/\D/g, "").slice(-4);
		if (!name || last4.length < 4) { write_status(status, "보호자 이름과 전화번호 뒤 4자리를 입력해 주세요.", "error"); return; }
		var clear = function () { el("guardian_name").value = ""; el("guardian_phone").value = ""; write_status(status, "보호자 확인을 기록했습니다."); };
		if (feature_server) {
			el("guardian_check").disabled = true;
			admin_api("/api/admin/guardian-checks", { method: "POST", body: { visitor_id: el("guardian_child").value, guardian_name: name, phone_last4: last4 } })
				.then(load_children).then(clear, function (error) { write_status(status, "저장하지 못했습니다. " + error.message, "error"); })
				.then(function () { el("guardian_check").disabled = false; });
			return;
		}
		feature_data.guardian_checks.unshift({ child_id: el("guardian_child").value, guardian_name: name, phone_last4: last4, created_at: new Date().toISOString() });
		save_features(feature_data); clear();
	});
}

/* 엑셀에서 저장한 CSV 읽기 -------------------------------------------------- */
/* 한국어 엑셀의 「CSV」는 UTF-8이 아니라 EUC-KR(CP949)로 저장됩니다. */
function decode_csv(buffer) {
	try { return new TextDecoder("utf-8", { fatal: true }).decode(buffer); } catch { return new TextDecoder("euc-kr").decode(buffer); }
}
/* 따옴표 안의 쉼표와 줄바꿈까지 읽습니다. */
function parse_csv(text) {
	var separator = text.split("\n")[0].indexOf("\t") >= 0 ? "\t" : ",";
	var rows = [[]], cell = "", quoted = false;
	for (var i = 0; i < text.length; i++) {
		var c = text[i];
		if (quoted) {
			if (c !== '"') cell += c;
			else if (text[i + 1] === '"') { cell += '"'; i++; }
			else quoted = false;
		} else if (c === '"') quoted = true;
		else if (c === separator || c === "\n") {
			rows[rows.length - 1].push(cell.trim()); cell = "";
			if (c === "\n") rows.push([]);
		} else cell += c;
	}
	rows[rows.length - 1].push(cell.trim());
	return rows;
}
/* 1990.1.5, 1990/01/05, 19900105, 1990년 1월 5일을 1990-01-05로 맞춥니다. 못 읽으면 그대로 두어 서버가 알려 줍니다. */
function import_date(text) {
	var m = /^(\d{4})\D{0,3}(\d{1,2})\D{0,3}(\d{1,2})\D*$/.exec(text || "");
	return m ? m[1] + "-" + m[2].padStart(2, "0") + "-" + m[3].padStart(2, "0") : (text || "");
}
/* 엑셀이 맨 앞 0을 지운 휴대폰 번호(1012345678)를 되살립니다. */
function import_phone(text) {
	var digits = String(text || "").replace(/\D/g, "");
	return /^10\d{8}$/.test(digits) ? "0" + digits : (text || "");
}
/* 이름 칸을 찾지 못하면 null */
function read_import_rows(text) {
	var rows = parse_csv(text);
	var idx = function (names) { return (rows[0] || []).findIndex(function (h) { return names.some(function (n) { return h.replace(/\s/g, "").includes(n); }); }); };
	var ni = idx(["이름","성명"]), bi = idx(["생년월일","생일"]), pi = idx(["휴대폰","전화","연락처"]);
	if (ni < 0) return null;
	return rows.map(function (r, i) { return { line: i + 1, name: r[ni] || "", birth_date: import_date(r[bi]), phone: import_phone(r[pi]), filled: r.some(Boolean) }; })
		.slice(1).filter(function (r) { return r.filled; });
}

/* 관리자 돌봄 기능 ------------------------------------------------------ */
function init_care() {
	if (!el("cancel_form")) return;
	fill_visitor_select("cancel_visitor"); fill_visitor_select("visit_visitor"); fill_visitor_select("delete_visitor");
	var logs = demo_logs();
	function last_log(vid) { var known = feature_server && visitors().find(function (x) { return x.id === vid; }); if (known) return known.last_checked_in_at ? local_date(known.last_checked_in_at) : "기록 없음"; var l = logs.filter(function (x) { return x.visitor_id === vid; }).sort(function (a, b) { return b.checked_in_at.localeCompare(a.checked_in_at); })[0]; return l ? local_date(l.checked_in_at) : "기록 없음"; }
	function weeks_absent(vid) { var l = last_log(vid); if (l === "기록 없음") return 99; return Math.floor((Date.now() - new Date(l)) / 604800000); }

	el("cancel_form").addEventListener("submit", function (e) {
		e.preventDefault();
		if (feature_server) {
			feature_save(el("cancel_status"), "/api/admin/attendance-cancels", "POST", { visitor_id: el("cancel_visitor").value, cancel_date: el("cancel_date").value, reason: el("cancel_reason").value }, function () {
				el("cancel_form").reset(); render_approvals(); return "취소 신청을 접수했습니다. 「출석 수정 승인 절차」에서 승인하면 반영됩니다.";
			});
			return;
		}
		feature_data.cancel_requests.unshift({ id: "cancel_" + Date.now(), visitor_id: el("cancel_visitor").value, date: el("cancel_date").value, reason: el("cancel_reason").value.trim(), status: "대기", created_at: new Date().toISOString() });
		save_features(feature_data); render_approvals(); el("cancel_status").textContent = "취소 신청을 접수했습니다. 승인 절차에서 처리합니다.";
	});
	// 11 새 식구 정착 단계
	el("stage_list").innerHTML = counted_visitors().map(function (v) {
		var stage = feature_server ? v.care_stage : feature_data.stages[v.id] || "첫 방문";
		var opts = (feature_server ? ["정하지 않음"] : []).concat(["첫 만남","첫 방문","양육 과정","수료","정착"]).map(function (s) { return '<option' + (s === stage ? " selected" : "") + ">" + s + "</option>"; }).join("");
		return '<li><label>' + esc(v.name) + ' <select data-stage="' + esc(v.id) + '">' + opts + "</select></label></li>";
	}).join("");
	el("stage_list").addEventListener("change", function (e) {
		var id = e.target.getAttribute("data-stage"); if (!id) return;
		if (feature_server) {
			feature_save(el("stage_status"), "/api/admin/visitors/" + encodeURIComponent(id) + "/stage", "POST", { stage: e.target.selectedIndex ? e.target.value : "" }, function () { return "정착 단계를 저장했습니다."; });
			return;
		}
		feature_data.stages[id] = e.target.value; save_features(feature_data);
	});
	// 13 미출석자, 15 패턴 감지
	var absent = counted_visitors().map(function (v) { return { v: v, weeks: weeks_absent(v.id), last: last_log(v.id) }; }).filter(function (x) { return x.weeks >= 2; }).sort(function (a, b) { return b.weeks - a.weeks; });
	el("absent_list").innerHTML = absent.length ? absent.map(function (x) { return "<li>" + esc(x.v.name) + " · " + (x.weeks === 99 ? "출석 기록 없음" : x.weeks + "주째 미출석 · 마지막 " + esc(x.last)) + "</li>"; }).join("") : "<li>2주 이상 빠진 분이 없습니다.</li>";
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
	el("stats").innerHTML = [["등록 식구", counted_visitors().length], ["승인 대기", counted_visitors().filter(function (v) { return v.approval_status !== "approved"; }).length], ["누적 출석", counted_visitors().reduce(function (s, v) { return s + v.attendance_count; }, 0)], ["새 식구 단계 진행", feature_server ? counted_visitors().filter(function (v) { return v.care_stage; }).length : Object.keys(feature_data.stages).length]]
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
		var status = el("import_status");
		el("import_preview").hidden = true;
		file.arrayBuffer().then(function (buffer) {
			var rows = read_import_rows(decode_csv(buffer));
			if (!rows) { write_status(status, "이름 칸을 찾지 못했습니다. 첫 줄에 「이름」이 있는지 보고, 엑셀에서 CSV로 저장해 올려 주세요.", "error"); return; }
			if (!rows.length) { write_status(status, "가져올 식구가 없습니다.", "error"); return; }
			if (feature_server) return preview_import(rows);
			var named = rows.filter(function (r) { return r.name; });
			named.forEach(register_visitor);
			write_status(status, named.length + "명을 가져왔습니다. 시연 중이라 이 기기에만 저장됩니다.");
		}).catch(function (error) { write_status(status, error.message, "error"); })
			.then(function () { el("import_file").value = ""; }); /* 같은 파일을 고쳐서 다시 고를 수 있게 비웁니다. */
	});
	/* 실제 계정: 먼저 결과를 보여 주고, 확인을 눌러야 저장합니다. */
	var import_rows = [];
	function preview_import(rows) {
		write_status(el("import_status"), "명단과 견주는 중입니다…");
		return admin_api("/api/admin/import", { method: "POST", body: { rows: rows, preview: true } }).then(function (data) {
			var held = data.results.filter(function (r) { return r.result !== "new"; });
			import_rows = rows;
			el("import_list").innerHTML = held.map(function (r) { return "<li>" + r.line + "번째 줄 · " + esc(r.name || "이름 없음") + " · " + esc(r.reason) + "</li>"; }).join("");
			el("import_held_title").hidden = !held.length;
			el("import_confirm").hidden = !data.new_count;
			el("import_confirm").textContent = data.new_count + "명 가져오기";
			el("import_preview").hidden = false;
			write_status(el("import_status"), "새로 넣을 분 " + data.new_count + "명, 넣지 않을 분 " + held.length + "명입니다. 아직 저장하지 않았습니다.");
		});
	}
	el("import_confirm").addEventListener("click", function () {
		el("import_confirm").disabled = true;
		feature_save(el("import_status"), "/api/admin/import", "POST", { rows: import_rows }, function (data) {
			el("import_preview").hidden = true; import_rows = [];
			return data.added + "명을 승인 대기로 넣었습니다. 본인 동의를 받아 「동의 현황」에 기록한 뒤 「식구 명단」에서 승인해 주세요.";
		}).then(function () { el("import_confirm").disabled = false; });
	});
	// 23 심방
	el("visit_form").addEventListener("submit", function (e) {
		e.preventDefault();
		if (feature_server) {
			feature_save(el("visit_status"), "/api/admin/visits", "POST", { visitor_id: el("visit_visitor").value, visit_date: el("visit_date").value, memo: el("visit_memo").value }, function () {
				el("visit_form").reset(); render_visits(); return "심방을 신청했습니다.";
			});
			return;
		}
		feature_data.visit_requests.unshift({ visitor_id: el("visit_visitor").value, date: el("visit_date").value, memo: el("visit_memo").value.trim(), status: "신청", created_at: new Date().toISOString() });
		save_features(feature_data); render_visits();
	});
	function name_of(visitor_id) { var v = visitors().find(function (x) { return x.id === visitor_id; }); return v ? v.name : ""; }
	function visit_records() {
		if (!feature_server) return feature_data.visit_requests.map(function (r, i) { return Object.assign({ key: i }, r); });
		return get_state().visit_requests.map(function (r) { return { key: r.id, visitor_id: r.visitor_id, date: r.visit_date, memo: r.memo, status: r.status === "done" ? "완료" : "신청" }; });
	}
	function render_visits() {
		el("visit_list").innerHTML = visit_records().map(function (r) {
			return "<li>" + [name_of(r.visitor_id), r.date, r.memo, r.status].filter(Boolean).map(esc).join(" · ") +
				(r.status === "완료" ? "" : ' <button type="button" class="secondary_button" data-visit="' + esc(r.key) + '" aria-label="' + esc(name_of(r.visitor_id)) + ' 님 심방 완료로 표시">완료로 표시</button>') + "</li>";
		}).join("") || "<li>심방 신청이 없습니다.</li>";
	}
	el("visit_list").addEventListener("click", function (e) {
		var key = e.target.getAttribute("data-visit"); if (key === null) return;
		if (feature_server) {
			feature_save(el("visit_status"), "/api/admin/visits/" + encodeURIComponent(key) + "/done", "POST", {}, function () { render_visits(); return "심방을 완료로 표시했습니다."; });
			return;
		}
		feature_data.visit_requests[+key].status = "완료"; save_features(feature_data); render_visits();
	});
	render_visits();
	// 27 가리기 옵션
	document.querySelectorAll('input[name="masking"]').forEach(function (radio) {
		radio.checked = radio.value === load_masking_level();
		radio.addEventListener("change", function () {
			if (feature_server) {
				save_on_server("/api/admin/organization", "PATCH", { phone_masking: radio.value }).then(function () {
					sessionStorage.setItem(masking_saved_key, "1");
					location.reload();
				}).catch(function (error) {
					document.querySelectorAll('input[name="masking"]').forEach(function (item) { item.checked = item.value === load_masking_level(); });
					set_status("저장하지 못했습니다. " + error.message, "error");
				});
				return;
			}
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
		var labels = { pending: "대기", approved: "승인됨", rejected: "반려됨" };
		var records = feature_server ? get_state().cancel_requests.map(function (r) { return { id: r.id, visitor_id: r.visitor_id, date: r.cancel_date, reason: r.reason, status: labels[r.status] }; }) : feature_data.cancel_requests;
		el("approval_list").innerHTML = records.map(function (r, index) {
			var i = feature_server ? esc(r.id) : index;
			return "<li>" + esc(name_of(r.visitor_id)) + " · " + esc(r.date) + " 취소 신청 · " + esc(r.reason) + " · " + esc(r.status) +
				(r.status === "대기" ? ' <button type="button" class="primary_button" data-approve="' + i + '">승인</button> <button type="button" class="secondary_button" data-reject="' + i + '">반려</button>' : "") + "</li>";
		}).join("") || "<li>대기 중인 신청이 없습니다.</li>";
	}
	el("approval_list").addEventListener("click", function (e) {
		var ai = e.target.getAttribute("data-approve"), ri = e.target.getAttribute("data-reject");
		if (ai === null && ri === null) return;
		if (feature_server) {
			feature_save(el("approval_status"), "/api/admin/attendance-cancels/" + encodeURIComponent(ai || ri) + (ai ? "/approve" : "/reject"), "POST", {}, function (result) {
				render_approvals();
				return ai ? "출석 취소를 승인했습니다. 출석 기록 " + result.removed + "건을 지우고 횟수도 뺐습니다." : "출석 취소 신청을 반려했습니다.";
			});
			return;
		}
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
		if (feature_server) {
			feature_save(el("delete_status"), "/api/admin/visitors/" + encodeURIComponent(el("delete_visitor").value) + "/deletion-request", "POST", {}, function () {
				render_deletions(); return "삭제 요청을 접수했습니다. 본인을 확인한 뒤 아래 목록에서 처리해 주세요.";
			});
			return;
		}
		feature_data.deletion_requests.unshift({ visitor_id: el("delete_visitor").value, status: "접수", created_at: new Date().toISOString() });
		save_features(feature_data); el("delete_status").textContent = "삭제 요청을 접수했습니다. 본인 확인 뒤 처리합니다.";
	});
	/* 실제 계정: 식구님이 앱에서 보낸 삭제 요청도 함께 나옵니다. */
	function render_deletions() {
		if (!feature_server) return;
		el("delete_list").innerHTML = visitors().filter(function (v) { return v.deletion_requested_at; }).map(function (v) {
			return "<li>" + esc(v.name) + " · " + esc(local_date(v.deletion_requested_at)) + ' 요청 <button type="button" class="danger_button" data-trash="' + esc(v.id) + '" aria-label="' + esc(v.name) + ' 님을 휴지통으로 보내기">휴지통으로 보내기</button> <button type="button" class="secondary_button" data-keep="' + esc(v.id) + '" aria-label="' + esc(v.name) + ' 님의 삭제 요청 취소">요청 취소</button></li>';
		}).join("") || "<li>삭제 요청이 없습니다.</li>";
		el("delete_list").hidden = false;
	}
	el("delete_list").addEventListener("click", function (e) {
		var trash = e.target.getAttribute("data-trash"), keep = e.target.getAttribute("data-keep");
		if (!trash && !keep) return;
		feature_save(el("delete_status"), "/api/admin/visitors/" + encodeURIComponent(trash || keep) + (trash ? "/delete" : "/deletion-request"), trash ? "POST" : "DELETE", {}, function () {
			render_deletions();
			return trash ? "휴지통으로 보냈습니다. 30일 뒤 완전히 지워지며, 그 전에는 「휴지통」에서 되돌릴 수 있습니다." : "삭제 요청을 취소했습니다.";
		});
	});
	render_deletions();
}
document.addEventListener("DOMContentLoaded", function () { init_field(); init_care(); });
