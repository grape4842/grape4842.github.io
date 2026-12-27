// 통계: 기간·소속·구역을 골라 출석 인원을 봅니다.
// 실제 계정은 고른 기간의 기록을 서버에서 따로 받습니다(첫 화면이 받는 최근 1,000건에 매이지 않음).
(function () {
	"use strict";
	var box = document.getElementById("stats");
	var from_input = document.getElementById("stats_from");
	if (!box || !from_input) return;
	var to_input = document.getElementById("stats_to");
	var group_select = document.getElementById("stats_group");
	var zone_select = document.getElementById("stats_zone");
	var status = document.getElementById("stats_status");
	var rows = [];
	var request_number = 0;

	var start = new Date();
	start.setMonth(start.getMonth() - 3);
	from_input.value = local_date(start);
	to_input.value = local_date(new Date());

	function group_of(visitor) { return visitor_profile_value(visitor, "f_group") || "미지정"; }
	function zone_name(visitor) { return visitor_zone(visitor) || "미지정"; }
	function fill_select(select, all_label, read) {
		var names = {};
		counted_visitors().forEach(function (v) { names[read(v)] = true; });
		select.innerHTML = '<option value="">' + all_label + "</option>" + Object.keys(names).sort().map(function (name) {
			return '<option value="' + esc(name) + '">' + esc(name) + "</option>";
		}).join("");
	}
	function table(title, head, list) {
		return '<table class="visitor_table"><caption>' + title + "</caption><thead><tr>" + head.map(function (h) { return '<th scope="col">' + h + "</th>"; }).join("") +
			"</tr></thead><tbody>" + (list.map(function (cells) {
				return "<tr>" + cells.map(function (cell, i) { return i ? "<td>" + esc(cell) + "</td>" : '<th scope="row">' + esc(cell) + "</th>"; }).join("") + "</tr>";
			}).join("") || '<tr><td colspan="' + head.length + '">기록이 없습니다.</td></tr>') + "</tbody></table>";
	}
	function render() {
		var people = counted_visitors().filter(function (v) {
			return (!group_select.value || group_of(v) === group_select.value) && (!zone_select.value || zone_name(v) === zone_select.value);
		});
		var by_id = {};
		people.forEach(function (v) { by_id[v.id] = { visitor: v, count: 0 }; });
		var events = {};
		var total = 0;
		rows.forEach(function (row) {
			if (!by_id[row.visitor_id]) return;
			by_id[row.visitor_id].count += 1;
			total += 1;
			var name = row.event_name || "행사 없이 출석";
			events[name] = (events[name] || 0) + 1;
		});
		var entries = Object.keys(by_id).map(function (id) { return by_id[id]; });
		var ages = { "어린이": 0, "청년": 0, "장년": 0, "어르신": 0 };
		people.forEach(function (v) {
			if (!v.birth_date) { ages["나이 모름"] = (ages["나이 모름"] || 0) + 1; return; }
			var age = new Date().getFullYear() - +v.birth_date.slice(0, 4);
			ages[age < 14 ? "어린이" : age < 40 ? "청년" : age < 65 ? "장년" : "어르신"] += 1;
		});
		box.innerHTML = [
			["등록 식구", people.length],
			["승인 대기", people.filter(function (v) { return v.approval_status !== "approved"; }).length],
			["기간 안에 출석한 분", entries.filter(function (x) { return x.count; }).length],
			["기간 출석 횟수", total],
			["전체 누적 출석", people.reduce(function (sum, v) { return sum + v.attendance_count; }, 0)]
		].concat(Object.keys(ages).map(function (name) { return [name, ages[name]]; })).map(function (pair) {
			return '<div class="stat_box"><strong>' + pair[1] + "</strong>" + esc(pair[0]) + "</div>";
		}).join("");
		function split(read) {
			var sums = {};
			entries.forEach(function (x) {
				var s = sums[read(x.visitor)] = sums[read(x.visitor)] || [0, 0, 0];
				s[0] += 1; s[1] += x.count ? 1 : 0; s[2] += x.count;
			});
			return Object.keys(sums).sort().map(function (name) { return [name].concat(sums[name]); });
		}
		var head = ["등록", "출석한 분", "출석 횟수"];
		document.getElementById("stats_groups").innerHTML = table("소속별", ["소속"].concat(head), split(group_of));
		document.getElementById("stats_zones").innerHTML = table("구역별", ["구역"].concat(head), split(zone_name));
		document.getElementById("stats_events").innerHTML = table("행사별", ["행사", "출석 횟수"], Object.keys(events).sort(function (a, b) { return events[b] - events[a]; }).map(function (name) { return [name, events[name]]; }));
	}
	function load() {
		var from = from_input.value, to = to_input.value;
		if (!from || !to || from > to) { write_status(status, "시작일과 끝일을 확인해 주세요.", "error"); return; }
		if (!feature_server) {
			var names = {};
			get_state().events.forEach(function (e) { names[e.id] = e.name; });
			rows = demo_logs().filter(function (l) { var day = local_date(l.checked_in_at); return day >= from && day <= to; })
				.map(function (l) { return { visitor_id: l.visitor_id, event_name: names[l.event_id] || "" }; });
			write_status(status, "");
			render();
			return;
		}
		var number = request_number += 1;
		write_status(status, "기록을 불러오는 중입니다…");
		admin_api("/api/admin/attendance?from=" + from + "&to=" + to).then(function (data) {
			if (number !== request_number) return; // 그사이 기간을 또 바꿨습니다.
			rows = data.rows;
			write_status(status, data.truncated ? "기록이 너무 많아 최근 50,000건만 셌습니다. 기간을 줄여 주세요." : "", data.truncated ? "error" : "");
			render();
		}).catch(function (error) {
			if (number === request_number) write_status(status, "기록을 불러오지 못했습니다. " + error.message, "error");
		});
	}
	fill_select(group_select, "전체 소속", group_of);
	fill_select(zone_select, "전체 구역", zone_name);
	[from_input, to_input].forEach(function (input) { input.addEventListener("change", load); });
	[group_select, zone_select].forEach(function (select) { select.addEventListener("change", render); });
	render();
	/* 다른 관리자 화면에도 이 구역이 숨어 있으므로, 통계 화면에서만 서버에 물어봅니다. */
	if (document.getElementById("stats_section").classList.contains("screen_only")) load();
})();
