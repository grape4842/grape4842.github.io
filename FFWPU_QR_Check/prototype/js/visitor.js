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

	// 원본 앱의 도장 모양 5종(seal, sun, heart, star, dove)
	var stamp_shapes = {
		seal: '<g fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><circle cx="20" cy="20" r="16"/><circle cx="20" cy="20" r="12" stroke-width="1.5"/><path d="M13 20.5 L18 25.5 L27.5 15"/></g>',
		sun: '<g fill="currentColor"><circle cx="20" cy="20" r="9"/></g>',
		heart: '<path d="M20 34 C8 25 4 19 4 13 C4 8 8 5 12.5 5 C16 5 18.5 7 20 9.5 C21.5 7 24 5 27.5 5 C32 5 36 8 36 13 C36 19 32 25 20 34 Z" fill="currentColor"/>',
		star: '<polygon points="20,3 24.7,14.5 37,15.3 27.5,23.2 30.5,35.3 20,28.7 9.5,35.3 12.5,23.2 3,15.3 15.3,14.5" fill="currentColor"/>',
		dove: '<path d="M5 22 C10 22 13 19 15 15 C16 10 20 7 24 8 C26 6 29 6 31 8 L35 9 L31 11 C31 17 28 24 20 27 L24 33 L19 30 L16 34 L15 28 C10 28 7 26 5 22 Z" fill="currentColor"/>'
	};
	var stamp_names = { seal: "도장", sun: "해", heart: "하트", star: "별", dove: "비둘기" };
	var chosen_stamp = "seal";
	try { chosen_stamp = localStorage.getItem("qr_stamp_shape") || "seal"; } catch (error) {}
	if (!stamp_shapes[chosen_stamp]) chosen_stamp = "seal";

	function open_dialog(id) {
		var dialog = document.getElementById(id);
		if (typeof dialog.showModal === "function") dialog.showModal();
		else dialog.setAttribute("open", "");
	}

	var cursor = new Date();
	cursor.setDate(1);

	function stamp_svg(shape) {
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
		var ja = load_prefs().language === "ja";
		var year = cursor.getFullYear();
		var month = cursor.getMonth();
		document.getElementById("calendar_title").textContent = ja
			? year + "年" + (month + 1) + "月"
			: year + "년 " + (month + 1) + "월";
		var dates = attended_dates(visitor);
		var first_day = new Date(year, month, 1).getDay();
		var last_date = new Date(year, month + 1, 0).getDate();
		var weekdays = ja ? ["日", "月", "火", "水", "木", "金", "土"] : ["일", "월", "화", "수", "목", "금", "토"];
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
		group.innerHTML = Object.keys(stamp_shapes).map(function (shape) {
			return "<label class=\"radio_chip stamp_chip\"><input type=\"radio\" name=\"stamp_shape\" value=\"" + shape + "\""
				+ (shape === chosen_stamp ? " checked" : "") + ">" + stamp_svg(shape)
				+ "<span>" + stamp_names[shape] + "</span></label>";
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
		draw_qr_with_logo(document.getElementById("pass_qr"), visitor.qr_token, "../../FFWPU/img/Cheonwongung_Logo.png");
		var ja = load_prefs().language === "ja";
		document.getElementById("pass_meta").textContent = ja
			? "累計出席 " + visitor.attendance_count + "回"
			: "누적 출석 " + visitor.attendance_count + "회";
		render_calendar(visitor);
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
	document.getElementById("wallet_open").addEventListener("click", function () {
		open_dialog("wallet_dialog");
	});
	select.addEventListener("change", render);
	render_stamp_choice();
	render();
})();
