// 서버 초기 설정: 대표 관리자 이메일·비밀번호를 서버에 등록합니다.
// 비밀번호는 이 화면에서 서버로만 보내고, 어디에도 저장하지 않습니다.
(function () {
	"use strict";
	const form = document.getElementById("server_setup_form");
	const result = document.getElementById("setup_result");
	const submit = document.getElementById("setup_submit");
	if (!form) return;
	// 사람 확인(서버가 켰을 때만 보입니다)
	const human = human_check_mount(document.getElementById("setup_human_check"), "admin_setup");
	mount_church_field(document.getElementById("setup_phone").closest(".field"), "setup_church");
	const say = function (text) { result.textContent = text; };

	form.addEventListener("submit", async function (event) {
		event.preventDefault();
		const email = document.getElementById("setup_email").value.trim();
		const password = document.getElementById("setup_password").value;
		if (password.length < 10) {
			result.textContent = "비밀번호는 10자 이상으로 정해 주세요.";
			return;
		}
		const birth_date = document.getElementById("setup_birth").value;
		const contact_phone = document.getElementById("setup_phone").value.trim();
		if (!birth_date && !contact_phone) {
			say("생년월일이나 휴대폰 번호 중 하나는 입력해 주세요.");
			return;
		}
		if (!human.ready_for_submit(say)) return;
		submit.disabled = true;
		result.textContent = "서버에 등록하고 있습니다…";
		try {
			const response = await fetch(app_config.api_base_url + "/api/auth/setup", {
				method: "POST",
				headers: { "Content-Type": "application/json", "Accept": "application/json" },
				body: JSON.stringify({
					display_name: document.getElementById("setup_name").value.trim(),
					birth_date: birth_date,
					contact_phone: contact_phone,
					church: read_church("setup_church"),
					consents: ["personal_info", "sensitive_info"],
					email: email, password: password, turnstile_token: human.token()
				})
			});
			const data = await response.json().catch(function () { return {}; });
			document.getElementById("setup_password").value = "";
			if (response.ok) {
				result.textContent = "등록이 끝났습니다. 이제 실제 데이터로 동작합니다. 출석 관리 화면으로 돌아가 주세요.";
			} else {
				result.textContent = "등록하지 못했습니다. " + (data.message || data.error || ("서버 응답 " + response.status));
				human.reset();
				submit.disabled = false;
			}
		} catch (error) {
			document.getElementById("setup_password").value = "";
			result.textContent = "서버에 연결하지 못했습니다. 인터넷 연결을 확인하고 다시 시도해 주세요.";
			human.reset();
			submit.disabled = false;
		}
	});
})();
