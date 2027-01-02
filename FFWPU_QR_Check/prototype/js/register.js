// 신규 등록 전용 화면: 등록하면 내 출석 QR 화면으로 이동합니다.
/* 문구 6개 언어: 고칠 때는 함께 고칩니다. 동의 문구는 개인정보 처리방침과 뜻이 같아야 합니다. */
var register_i18n = {
	"ko": {
		rg_title: "신규 등록",
		rg_lead: "처음 오신 분은 아래를 입력해 등록해 주세요. 등록하면 내 QR이 바로 나오고, 담당자가 승인하면 출석에 쓸 수 있습니다.",
		rg_heading: "신규 방문자 등록",
		rg_phone: "휴대폰 번호",
		rg_phone_ph: "예: 010-1234-5678",
		rg_consent_info: "이름·생년월일·휴대폰 번호·소속 교회(선택: 성별·천일국 국민증번호·소속·축복)와 만 14세 미만인 분의 보호자 이름·전화번호·관계를 본인 확인과 출석 확인에 씁니다. 출석 기록은 종교 활동을 알 수 있는 민감정보라 따로 동의를 받습니다. 삭제를 요청하시면 휴지통으로 옮기고 30일 뒤 완전히 지웁니다. 동의하지 않을 수 있지만, 그러면 QR 출석을 쓸 수 없습니다.",
		rg_consent: "개인정보 수집·이용에 동의합니다. (필수)",
		rg_consent_sensitive: "민감정보(종교 활동) 수집·이용에 동의합니다. (필수)",
		rg_submit: "등록하고 QR 받기",
		rg_have: "전에 등록하셨나요?",
		rg_need_birth: "생년월일을 입력해 주세요.",
		rg_need_name: "이름을 입력해 주세요.",
		rg_exists: "이미 등록된 전화번호입니다. 내 출석 QR 화면으로 이동합니다.",
		rg_ok: "{name}님, 등록됐습니다. 내 출석 QR 화면으로 이동합니다.",
		rg_e_phone: "휴대폰 번호를 다시 확인해 주세요.",
		rg_e_birth: "생년월일을 다시 확인해 주세요.",
		rg_e_busy: "지금은 등록이 많아 잠시 받을 수 없습니다. 잠시 뒤 다시 하시거나 담당자에게 말씀해 주세요.",
		rg_e_human: "사람 확인을 다시 한 뒤 눌러 주세요."
	},
	"en": {
		rg_title: "New registration",
		rg_lead: "If this is your first time, fill in the form below. Your QR appears right away, and you can use it for attendance once a staff member approves it.",
		rg_heading: "Your details",
		rg_phone: "Mobile number",
		rg_phone_ph: "e.g. 010-1234-5678",
		rg_consent_info: "We use your name, date of birth, mobile number and home church (optional: gender, Cheon Il Guk citizen number, group and blessing), plus the name, phone number and relationship of a guardian for children under 14, to confirm who you are and to check attendance. Attendance records can show religious activity, which is sensitive information, so we ask for separate consent. If you request deletion, your data is moved to the trash and permanently erased after 30 days. You may refuse consent, but then you cannot use QR attendance.",
		rg_consent: "I agree to the collection and use of my personal information. (Required)",
		rg_consent_sensitive: "I agree to the collection and use of sensitive information (religious activity). (Required)",
		rg_submit: "Register and get my QR",
		rg_have: "Already registered?",
		rg_need_birth: "Please enter your date of birth.",
		rg_need_name: "Please enter your name.",
		rg_exists: "This phone number is already registered. Opening your attendance QR.",
		rg_ok: "{name}, you are registered. Opening your attendance QR.",
		rg_e_phone: "Please check your mobile number.",
		rg_e_birth: "Please check your date of birth.",
		rg_e_busy: "There are too many registrations right now. Please try again shortly or ask a staff member.",
		rg_e_human: "Please complete the \"I'm not a robot\" check again, then try once more."
	},
	"ja": {
		rg_title: "新規登録",
		rg_lead: "初めての方は、下の項目を入力して登録してください。登録するとすぐに自分のQRが表示され、担当者が承認すると出席に使えます。",
		rg_heading: "登録する内容",
		rg_phone: "携帯電話番号",
		rg_phone_ph: "例：010-1234-5678",
		rg_consent_info: "お名前・生年月日・携帯電話番号・所属教会（任意：性別・天一国国民証番号・所属・祝福）と、14歳未満の方の保護者のお名前・電話番号・関係は、ご本人と出席の確認に使います。出席の記録は宗教活動がわかる機微な情報のため、別に同意をいただきます。削除をご依頼いただくとゴミ箱に移し、30日後に完全に消去します。同意しないこともできますが、その場合はQR出席を利用できません。",
		rg_consent: "個人情報の収集・利用に同意します。（必須）",
		rg_consent_sensitive: "機微な情報（宗教活動）の収集・利用に同意します。（必須）",
		rg_submit: "登録してQRを受け取る",
		rg_have: "以前に登録された方は",
		rg_need_birth: "生年月日を入力してください。",
		rg_need_name: "お名前を入力してください。",
		rg_exists: "すでに登録されている電話番号です。自分の出席QRを開きます。",
		rg_ok: "{name}様、登録しました。自分の出席QRを開きます。",
		rg_e_phone: "携帯電話番号をもう一度ご確認ください。",
		rg_e_birth: "生年月日をもう一度ご確認ください。",
		rg_e_busy: "ただいま登録が多く、受け付けできません。しばらくしてからやり直すか、担当者にお声がけください。",
		rg_e_human: "「ロボットではありません」の確認をもう一度行ってから押してください。"
	},
	"zh-TW": {
		rg_title: "新登記",
		rg_lead: "第一次來的朋友，請填寫以下資料登記。登記後會立即顯示您的 QR 碼，工作人員核准後即可用來簽到。",
		rg_heading: "您的資料",
		rg_phone: "手機號碼",
		rg_phone_ph: "例：010-1234-5678",
		rg_consent_info: "姓名、出生日期、手機號碼與所屬教會（選填：性別、天一國國民證號碼、所屬、祝福），以及未滿 14 歲者的監護人姓名、電話號碼與關係，用於確認本人身分與出席。出席紀錄可看出宗教活動，屬於敏感資料，因此另外徵求同意。申請刪除後，資料會移到垃圾桶，並在 30 天後完全刪除。您可以不同意，但將無法使用 QR 簽到。",
		rg_consent: "我同意蒐集與使用個人資料。（必填）",
		rg_consent_sensitive: "我同意蒐集與使用敏感資料（宗教活動）。（必填）",
		rg_submit: "登記並取得 QR 碼",
		rg_have: "之前登記過嗎？",
		rg_need_birth: "請輸入出生日期。",
		rg_need_name: "請輸入姓名。",
		rg_exists: "此電話號碼已登記。即將開啟您的出席 QR 碼。",
		rg_ok: "{name}，登記完成。即將開啟您的出席 QR 碼。",
		rg_e_phone: "請再次確認手機號碼。",
		rg_e_birth: "請再次確認出生日期。",
		rg_e_busy: "目前登記人數較多，暫時無法受理。請稍後再試，或告知工作人員。",
		rg_e_human: "請重新完成「我不是機器人」確認後再按一次。"
	},
	"zh-CN": {
		rg_title: "新登记",
		rg_lead: "第一次来的朋友，请填写以下信息登记。登记后会立即显示您的二维码，工作人员批准后即可用于签到。",
		rg_heading: "您的信息",
		rg_phone: "手机号码",
		rg_phone_ph: "例：010-1234-5678",
		rg_consent_info: "姓名、出生日期、手机号码和所属教会（选填：性别、天一国国民证号码、所属、祝福），以及未满 14 岁者的监护人姓名、电话号码和关系，用于确认本人身份和出席。出席记录可看出宗教活动，属于敏感信息，因此另外征求同意。申请删除后，信息会移到回收站，并在 30 天后彻底删除。您可以不同意，但将无法使用二维码签到。",
		rg_consent: "我同意收集和使用个人信息。（必填）",
		rg_consent_sensitive: "我同意收集和使用敏感信息（宗教活动）。（必填）",
		rg_submit: "登记并获取二维码",
		rg_have: "以前登记过吗？",
		rg_need_birth: "请输入出生日期。",
		rg_need_name: "请输入姓名。",
		rg_exists: "此电话号码已登记。即将打开您的出席二维码。",
		rg_ok: "{name}，登记完成。即将打开您的出席二维码。",
		rg_e_phone: "请再次确认手机号码。",
		rg_e_birth: "请再次确认出生日期。",
		rg_e_busy: "目前登记人数较多，暂时无法受理。请稍后再试，或告知工作人员。",
		rg_e_human: "请重新完成“我不是机器人”确认后再按一次。"
	},
	"fil": {
		rg_title: "Bagong rehistro",
		rg_lead: "Kung unang beses mo rito, punan ang form sa ibaba. Lalabas agad ang QR mo, at magagamit mo ito sa attendance kapag inaprubahan ng staff.",
		rg_heading: "Ang iyong impormasyon",
		rg_phone: "Numero ng cellphone",
		rg_phone_ph: "hal. 010-1234-5678",
		rg_consent_info: "Ginagamit ang pangalan, petsa ng kapanganakan, numero ng cellphone at simbahan (opsyonal: kasarian, numero ng Cheon Il Guk citizen card, grupo at blessing), pati ang pangalan, numero at kaugnayan ng guardian ng wala pang 14 taong gulang, para matiyak kung sino ka at ma-check ang attendance. Makikita sa tala ng attendance ang gawaing panrelihiyon, na sensitibong impormasyon, kaya hiwalay ang hinihinging pahintulot. Kapag humiling kang burahin ito, ililipat ito sa trash at tuluyang buburahin pagkalipas ng 30 araw. Maaari kang tumanggi, pero hindi mo magagamit ang QR attendance.",
		rg_consent: "Pumapayag ako sa pagkolekta at paggamit ng aking personal na impormasyon. (Kailangan)",
		rg_consent_sensitive: "Pumapayag ako sa pagkolekta at paggamit ng sensitibong impormasyon (gawaing panrelihiyon). (Kailangan)",
		rg_submit: "Magrehistro at kunin ang QR",
		rg_have: "Nakarehistro ka na?",
		rg_need_birth: "Ilagay ang petsa ng iyong kapanganakan.",
		rg_need_name: "Ilagay ang iyong pangalan.",
		rg_exists: "Nakarehistro na ang numerong ito. Bubuksan ang attendance QR mo.",
		rg_ok: "{name}, nakarehistro ka na. Bubuksan ang attendance QR mo.",
		rg_e_phone: "Pakisuri ulit ang numero ng cellphone.",
		rg_e_birth: "Pakisuri ulit ang petsa ng kapanganakan.",
		rg_e_busy: "Marami ang nagrerehistro ngayon. Subukan ulit mamaya o magtanong sa staff.",
		rg_e_human: "Ulitin ang \"Hindi ako robot\" na check, tapos pindutin muli."
	}
};
Object.keys(register_i18n).forEach(function (language) {
	if (i18n[language]) Object.assign(i18n[language], register_i18n[language]);
});

(function () {
	"use strict";
	var form = document.getElementById("new_visitor_form");
	if (!form) return;
	var human = human_check_mount(document.getElementById("member_human_check"), "pass_register");
	var is_sending = false;
	mount_church_field(document.getElementById("new_phone").closest(".field"), "new_church");
	mount_person_fields(document.getElementById("new_church_box"), "new_person", "", "");
	mount_group_fields("new", "", "", "", "", document.getElementById("new_birth"));
	mount_guardian_fields(document.getElementById("new_birth").closest(".field"), "new_guardian", document.getElementById("new_birth"));

	function say(text) {
		document.getElementById("new_visitor_status").textContent = text;
		announce(text, true);
	}

	/* 서버 안내는 한국어라서, 다른 언어에서는 오류 종류에 맞는 문구로 바꿉니다. */
	function error_text(error) {
		if (current_language() === "ko" || error.code === "NETWORK") return error.message;
		var keys = {
			GUARDIAN_REQUIRED: "guardian_required", INVALID_PHONE: "rg_e_phone", INVALID_BIRTH_DATE: "rg_e_birth", BIRTH_DATE_REQUIRED: "rg_need_birth", NAME_REQUIRED: "rg_need_name",
			TOO_MANY_PENDING: "rg_e_busy", RATE_LIMITED: "rg_e_busy",
			HUMAN_CHECK_REQUIRED: "rg_e_human", HUMAN_CHECK_FAILED: "rg_e_human"
		};
		return t(keys[error.code] || "mb_server_error");
	}

	/* 서버에 등록합니다. 등록 직후에는 승인 대기이며, QR은 바로 나옵니다. */
	function register_on_server(name, birth, phone, guardian) {
		if (is_sending) return;
		if (!human.ready_for_submit(say)) return;
		is_sending = true;
		say(t("mb_sending"));
		member_api("/api/pass/register", { method: "POST", body: {
			profile_data: Object.assign({ f_name: name, f_church: read_church("new_church") }, read_person_fields("new_person"), read_group_fields("new")),
			birth_date: birth,
			contact_phone: phone,
			preferred_locale: current_language(),
			guardian: guardian,
			consents: ["personal_info", "sensitive_info"].concat(guardian ? "guardian" : []),
			device: member_device(),
			turnstile_token: human.token()
		} }).then(function (result) {
			member_link_start(result);
			location.replace("register.html?done=1"); /* 완료 안내와 계정 연결: js/member_connect.js */
		}).catch(function (error) {
			is_sending = false;
			human.reset();
			say(error_text(error));
		});
	}

	form.addEventListener("submit", function (event) {
		event.preventDefault();
		var name = document.getElementById("new_name").value.trim();
		var status = document.getElementById("new_visitor_status");
		if (!name) {
			status.textContent = t("rg_need_name");
			announce(t("rg_need_name"), true);
			document.getElementById("new_name").focus();
			return;
		}
		var birth_input = document.getElementById("new_birth");
		if (!birth_value(birth_input)) {
			say(t(birth_input.value ? "find_birth_invalid" : "rg_need_birth"));
			birth_input.focus();
			return;
		}
		if (!read_church("new_church")) {
			say(t("church_required"));
			document.getElementById("new_church_name").focus();
			return;
		}
		if (read_type_in("new_group") === null) {
			say(t("group_required"));
			document.getElementById("new_group_name").focus();
			return;
		}
		var guardian = read_guardian("new_guardian");
		if (guardian === false) { say(t("guardian_required")); return; }
		var phone = document.getElementById("new_phone").value.trim();
		if (member_uses_server()) {
			register_on_server(name, birth_value(birth_input), phone, guardian);
			return;
		}
		var digits = phone.replace(/\D/g, "");
		var existing = digits ? get_state().visitors.find(function (v) {
			return !v.deleted_at && String(v.phone || "").replace(/\D/g, "") === digits;
		}) : null;
		if (existing) {
			try { localStorage.setItem("my_pass_id", existing.id); } catch (error) {}
			status.textContent = t("rg_exists");
			announce(status.textContent);
			location.href = "visitor.html";
			return;
		}
		var visitor = register_visitor({
			name: name,
			birth_date: birth_value(birth_input),
			phone: phone
		});
		Object.assign(visitor, { f_church: read_church("new_church") }, read_person_fields("new_person"), read_group_fields("new"), guardian_columns(guardian));
		save_state();
		try { localStorage.setItem("my_pass_id", visitor.id); } catch (error) {}
		status.textContent = t("rg_ok", { name: name });
		announce(status.textContent);
		location.href = "visitor.html";
	});
})();
