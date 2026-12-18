// 추가 기능 공용: 서버 초기 설정 전에는 이 기기(localStorage)에만 저장합니다.
// 실제 개인정보는 입력하지 마세요. 서버 연동 시 이 파일의 저장 부분만 API로 바꿉니다.
var feature_key = "ffwpu_qr_check_features_v1";
function load_features() {
	try { return JSON.parse(localStorage.getItem(feature_key)) || {}; } catch { return {}; }
}
function save_features(data) { try { localStorage.setItem(feature_key, JSON.stringify(data)); } catch {} }
var feature_data = load_features();
["cancel_requests","visit_requests","deletion_requests","guardian_checks","sms_drafts"].forEach(function (k) {
	if (!Array.isArray(feature_data[k])) feature_data[k] = [];
});
if (!feature_data.stages) feature_data.stages = {};
if (!feature_data.masking) feature_data.masking = "partial";
function el(id) { return document.getElementById(id); }
function esc(text) { return String(text ?? "").replace(/[&<>"']/g, function (c) { return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]; }); }
function visitors() { return get_state().visitors.filter(function (v) { return !v.deleted_at; }); }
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
	var logs = get_state().logs.slice();
	if (logs.length) return logs;
	// 데모: 누적 횟수를 지난 주일·수요일 기록으로 펼쳐 통계 화면을 보여 줍니다.
	visitors().forEach(function (v) {
		for (var i = 0; i < Math.min(v.attendance_count, 12); i++) {
			var d = new Date(); d.setDate(d.getDate() - i * 7 - (i % 2 ? 3 : 0));
			logs.push({ visitor_id: v.id, event_id: i % 2 ? "event_2" : "event_1", checked_in_at: d.toISOString() });
		}
	});
	return logs;
}
function add_local_log(visitor_id) {
	var state = get_state();
	state.logs.unshift({ id: "log_" + Date.now(), visitor_id: visitor_id, event_id: "event_1", checked_in_at: new Date().toISOString() });
	var v = state.visitors.find(function (x) { return x.id === visitor_id; });
	if (v) v.attendance_count += 1;
	save_state();
}
function speak(text) {
	// 환영 음성과 같은 언어별 음성(common.js speak_text)을 씁니다.
	if (typeof speak_text === "function") speak_text(text);
	else if ("speechSynthesis" in window) { speechSynthesis.cancel(); speechSynthesis.speak(new SpeechSynthesisUtterance(text)); }
}

/* 현장 도구 ------------------------------------------------------------ */
function init_field() {
	if (!el("place_qr")) return;
	draw_qr(el("place_qr"), "ffwpu-place:main-hall");
	draw_qr(el("display_qr"), new URL("visitor.html?register=1", location.href).href);
	draw_qr(el("register_qr"), new URL("visitor.html?register=1", location.href).href);
	el("register_link").value = new URL("visitor.html?register=1", location.href).href;
	var today_event = get_state().events[0];
	el("place_match").textContent = "오늘 날짜와 맞는 예배: " + (today_event ? today_event.name : "없음");

	el("display_full").addEventListener("click", async function () {
		try { await document.documentElement.requestFullscreen(); } catch {}
		try { if ("wakeLock" in navigator) await navigator.wakeLock.request("screen"); } catch {}
		el("display_status").textContent = "전체 화면입니다. 화면 밝기는 기기 설정에서 최대로 올려 주세요.";
	});
	fill_visitor_select("label_visitor");
	function render_label() {
		var v = visitors().find(function (x) { return x.id === el("label_visitor").value; });
		if (!v) return;
		el("label_name").textContent = v.name;
		draw_qr(el("label_qr"), v.qr_token);
		el("label_barcode").innerHTML = v.qr_token.split("").map(function () { return "<span></span>"; }).join("");
	}
	el("label_visitor").addEventListener("change", render_label); render_label();
	el("label_print").addEventListener("click", function () { window.print(); });

	el("kiosk_search").addEventListener("input", function () {
		var q = el("kiosk_search").value.trim();
		el("kiosk_results").innerHTML = q ? visitors().filter(function (v) { return v.name.includes(q); }).map(function (v) {
			return '<li>' + esc(v.name) + ' <button type="button" class="primary_button" data-kiosk="' + esc(v.id) + '">출석</button></li>';
		}).join("") : "";
	});
	el("kiosk_results").addEventListener("click", function (e) {
		var id = e.target.getAttribute("data-kiosk"); if (!id) return;
		add_local_log(id); el("kiosk_status").textContent = "출석했습니다. 서버 초기 설정 전이라 이 기기에만 기록됩니다.";
	});
	el("phone_check").addEventListener("click", function () {
		var digits = el("phone_input").value.replace(/\D/g, "");
		var v = visitors().find(function (x) { return x.phone.replace(/\D/g, "").endsWith(digits) && digits.length >= 4; });
		if (!v) { el("phone_status").textContent = "등록 정보를 찾지 못했습니다. 안내 데스크에 문의해 주세요."; return; }
		add_local_log(v.id); el("phone_status").textContent = v.name + "님, 출석했습니다.";
	});
	el("copy_register").addEventListener("click", async function () {
		try { await navigator.clipboard.writeText(el("register_link").value); el("copy_status").textContent = "링크를 복사했습니다."; }
		catch { el("register_link").select(); el("copy_status").textContent = "링크를 길게 눌러 복사해 주세요."; }
	});
	var vibrate_timer = null;
	el("vibrate_set").addEventListener("click", function () {
		var time = el("vibrate_time").value; if (!time) return;
		var target = new Date(); var parts = time.split(":"); target.setHours(+parts[0], +parts[1], 0, 0);
		if (target < new Date()) target.setDate(target.getDate() + 1);
		clearTimeout(vibrate_timer);
		vibrate_timer = setTimeout(function () { if (navigator.vibrate) navigator.vibrate([300, 100, 300]); speak("예배가 곧 시작됩니다."); }, target - new Date());
		el("vibrate_status").textContent = time + "에 진동으로 알려 드립니다. 이 화면을 열어 두세요.";
	});
	fill_visitor_select("guardian_child", function (v) { return new Date().getFullYear() - +v.birth_date.slice(0, 4) < 14; });
	el("guardian_check").addEventListener("click", function () {
		var name = el("guardian_name").value.trim(); var last4 = el("guardian_phone").value.replace(/\D/g, "").slice(-4);
		if (!name || last4.length < 4) { el("guardian_status").textContent = "보호자 이름과 전화번호 뒤 4자리를 입력해 주세요."; return; }
		feature_data.guardian_checks.unshift({ child_id: el("guardian_child").value, guardian_name: name, phone_last4: last4, created_at: new Date().toISOString() });
		save_features(feature_data); el("guardian_status").textContent = "보호자 확인을 기록했습니다.";
	});
	function render_queue() {
		var queue = [];
		try { queue = JSON.parse(localStorage.getItem("ffwpu_qr_check_scanner_queue_v1") || "[]"); } catch {}
		el("queue_status").textContent = "동기화 대기 " + queue.length + "건" + (navigator.onLine ? " · 온라인" : " · 오프라인");
		el("queue_list").innerHTML = queue.map(function (q) { return "<li>" + esc(q.queued_at || q.checked_in_at || "") + " 대기 중</li>"; }).join("");
	}
	render_queue(); window.addEventListener("online", render_queue); window.addEventListener("offline", render_queue);
	el("queue_retry").addEventListener("click", render_queue);
	el("big_text").addEventListener("change", function () {
		document.body.classList.toggle("big_text_mode", el("big_text").checked);
		// 큰 글씨에서는 카드·버튼을 1열로 재배치합니다(css/features.css).
		document.documentElement.setAttribute("data-font-large", el("big_text").checked ? "true" : "false");
		if (el("big_text").checked) speak(t("big_text"));
	});
	el("voice_read").addEventListener("click", function () { speak(el("voice_text").textContent); });
}


/* 안내 발송(관리자 화면) ------------------------------------------------ */
function init_notice() {
	if (!el("sms_prepare")) return;
	el("sms_prepare").addEventListener("click", function () {
		var text = el("sms_text").value.trim(); if (!text) return;
		feature_data.sms_drafts.unshift({ text: text, created_at: new Date().toISOString() }); save_features(feature_data);
		el("sms_link").href = "sms:?&body=" + encodeURIComponent(text);
		el("sms_status").textContent = "문구를 준비했습니다. 문자 앱에서 받는 분을 골라 보내세요. 발송 연동은 서버 단계에서 붙입니다.";
	});
	el("push_enable").addEventListener("click", async function () {
		if (!("Notification" in window)) { el("push_status").textContent = "이 브라우저는 알림을 지원하지 않습니다."; return; }
		var perm = await Notification.requestPermission();
		el("push_status").textContent = perm === "granted" ? "알림이 허용됐습니다. 실제 푸시 발송은 서버 단계에서 붙입니다." : "알림이 허용되지 않았습니다.";
		if (perm === "granted") new Notification("천승대교회", { body: "예배와 행사 소식을 이곳으로 알려 드립니다." });
	});
}

/* 관리자 돌봄 기능 ------------------------------------------------------ */
function init_care() {
	if (!el("cancel_form")) return;
	fill_visitor_select("cancel_visitor"); fill_visitor_select("visit_visitor"); fill_visitor_select("delete_visitor");
	var logs = demo_logs();
	function last_log(vid) { var l = logs.filter(function (x) { return x.visitor_id === vid; }).sort(function (a, b) { return b.checked_in_at.localeCompare(a.checked_in_at); })[0]; return l ? l.checked_in_at.slice(0, 10) : "기록 없음"; }
	function weeks_absent(vid) { var l = last_log(vid); if (l === "기록 없음") return 99; return Math.floor((Date.now() - new Date(l)) / 604800000); }

	el("cancel_form").addEventListener("submit", function (e) {
		e.preventDefault();
		feature_data.cancel_requests.unshift({ id: "cancel_" + Date.now(), visitor_id: el("cancel_visitor").value, date: el("cancel_date").value, reason: el("cancel_reason").value.trim(), status: "대기", created_at: new Date().toISOString() });
		save_features(feature_data); render_approvals(); el("cancel_status").textContent = "취소 신청을 접수했습니다. 승인 절차에서 처리합니다.";
	});
	// 11 새가족 정착 단계
	el("stage_list").innerHTML = visitors().map(function (v) {
		var stage = feature_data.stages[v.id] || "첫 방문";
		var opts = ["첫 만남","첫 방문","양육 과정","수료","정착"].map(function (s) { return '<option' + (s === stage ? " selected" : "") + ">" + s + "</option>"; }).join("");
		return '<li><label>' + esc(v.name) + ' <select data-stage="' + esc(v.id) + '">' + opts + "</select></label></li>";
	}).join("");
	el("stage_list").addEventListener("change", function (e) {
		var id = e.target.getAttribute("data-stage"); if (!id) return;
		feature_data.stages[id] = e.target.value; save_features(feature_data);
	});
	// 13 미출석자, 15 패턴 감지
	var absent = visitors().map(function (v) { return { v: v, weeks: weeks_absent(v.id), last: last_log(v.id) }; }).filter(function (x) { return x.weeks >= 2; }).sort(function (a, b) { return b.weeks - a.weeks; });
	el("absent_list").innerHTML = absent.length ? absent.map(function (x) { return "<li>" + esc(x.v.name) + " · " + x.weeks + "주째 미출석 · 마지막 " + esc(x.last) + "</li>"; }).join("") : "<li>2주 이상 빠진 분이 없습니다.</li>";
	el("pattern_list").innerHTML = visitors().filter(function (v) { return v.attendance_count >= 8 && weeks_absent(v.id) >= 1; }).map(function (v) {
		return "<li>" + esc(v.name) + "님은 평소 자주 오셨는데 최근 기록이 없습니다.</li>";
	}).join("") || "<li>눈에 띄는 변화가 없습니다.</li>";
	// 16 주간 출석표
	var days = ["월","화","수","목","금","토","일"];
	var monday = new Date(); monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
	el("weekly_table").innerHTML = "<table><caption>이번 주 출석표</caption><thead><tr><th scope=\"col\">이름</th>" + days.map(function (d) { return '<th scope="col">' + d + "</th>"; }).join("") + "</tr></thead><tbody>" +
		visitors().map(function (v) {
			return "<tr><th scope=\"row\">" + esc(v.name) + "</th>" + days.map(function (_, i) {
				var d = new Date(monday); d.setDate(d.getDate() + i); var iso = d.toISOString().slice(0, 10);
				var hit = logs.some(function (l) { return l.visitor_id === v.id && l.checked_in_at.slice(0, 10) === iso; });
				return "<td>" + (hit ? "출석" : "·") + "</td>";
			}).join("") + "</tr>";
		}).join("") + "</tbody></table>";
	// 17 통계
	var ages = { "어린이": 0, "청년": 0, "장년": 0, "어르신": 0 };
	visitors().forEach(function (v) { var age = new Date().getFullYear() - +v.birth_date.slice(0, 4); ages[age < 14 ? "어린이" : age < 40 ? "청년" : age < 65 ? "장년" : "어르신"]++; });
	el("stats").innerHTML = [["등록 식구", visitors().length], ["승인 대기", visitors().filter(function (v) { return v.approval_status !== "approved"; }).length], ["누적 출석", visitors().reduce(function (s, v) { return s + v.attendance_count; }, 0)], ["새가족 단계 진행", Object.keys(feature_data.stages).length]]
		.concat(Object.entries(ages)).map(function (pair) { return '<div class="stat_box"><strong>' + pair[1] + "</strong>" + esc(pair[0]) + "</div>"; }).join("");
	// 18 생일
	var soon = visitors().map(function (v) {
		var b = new Date(v.birth_date); var next = new Date(new Date().getFullYear(), b.getMonth(), b.getDate());
		if (next < new Date()) next.setFullYear(next.getFullYear() + 1);
		return { v: v, days: Math.ceil((next - Date.now()) / 86400000), date: next.toISOString().slice(0, 10) };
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
		radio.addEventListener("change", function () { feature_data.masking = radio.value; save_features(feature_data); location.reload(); });
	});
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
		if (ai !== null) { feature_data.cancel_requests[+ai].status = "승인됨"; }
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
document.addEventListener("DOMContentLoaded", function () { init_field(); init_notice(); init_care(); });
