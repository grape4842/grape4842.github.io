// 신규 등록 전용 화면: 등록하면 내 출석 QR 화면으로 이동합니다.
(function () {
	"use strict";
	var form = document.getElementById("new_visitor_form");
	if (!form) return;
	var human = human_check_mount(document.getElementById("member_human_check"), "pass_register");
	var is_sending = false;

	function say(text) {
		document.getElementById("new_visitor_status").textContent = text;
		announce(text, true);
	}

	/* 만 나이 */
	function age_of(birth) {
		var parts = birth.split("-").map(Number);
		var now = new Date();
		var had_birthday = now.getMonth() + 1 > parts[1] || (now.getMonth() + 1 === parts[1] && now.getDate() >= parts[2]);
		return now.getFullYear() - parts[0] - (had_birthday ? 0 : 1);
	}

	/* 서버에 등록합니다. 등록 직후에는 승인 대기이며, QR은 바로 나옵니다. */
	function register_on_server(name, birth, phone) {
		if (is_sending) return;
		if (!birth && !phone) { say("나중에 다시 로그인할 수 있도록 생년월일이나 휴대폰 번호 중 하나는 입력해 주세요."); return; }
		if (birth && age_of(birth) < 14) { say("만 14세 미만은 보호자 동의가 필요합니다. 보호자와 함께 담당자에게 말씀해 주세요."); return; }
		if (!human.ready_for_submit(say)) return;
		is_sending = true;
		say(t("mb_sending"));
		member_api("/api/pass/register", { method: "POST", body: {
			profile_data: { f_name: name },
			birth_date: birth,
			contact_phone: phone,
			preferred_locale: current_language(),
			consents: ["personal_info", "sensitive_info"],
			device: member_device(),
			turnstile_token: human.token()
		} }).then(function (result) {
			member_link_start(result);
			location.replace("register.html?done=1"); /* 완료 안내와 계정 연결: js/member_connect.js */
		}).catch(function (error) {
			is_sending = false;
			human.reset();
			say(error.message);
		});
	}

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
		if (member_uses_server()) {
			register_on_server(name, document.getElementById("new_birth").value, phone);
			return;
		}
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
