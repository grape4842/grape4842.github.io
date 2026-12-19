// 신규 등록 전용 화면: 등록하면 내 출석 QR 화면으로 이동합니다.
(function () {
	"use strict";
	var form = document.getElementById("new_visitor_form");
	if (!form) return;
	form.addEventListener("submit", function (event) {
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
			try { localStorage.setItem("my_pass_id", existing.id); } catch (error) {}
			status.textContent = "이미 등록된 전화번호입니다. 내 출석 QR 화면으로 이동합니다.";
			announce(status.textContent);
			location.href = "visitor.html";
			return;
		}
		var visitor = register_visitor({
			name: name,
			birth_date: document.getElementById("new_birth").value,
			phone: phone
		});
		try { localStorage.setItem("my_pass_id", visitor.id); } catch (error) {}
		status.textContent = name + "님, 등록됐습니다. 내 출석 QR 화면으로 이동합니다.";
		announce(status.textContent);
		location.href = "visitor.html";
	});
})();
