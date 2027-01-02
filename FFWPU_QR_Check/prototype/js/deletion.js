// 내 정보 삭제 요청(delete_request.html): 로그인한 식구님만 단추가 보입니다. 보내기 전에 서버가 본인 확인을 요구합니다(js/reauth.js).
// 요청은 관리자 화면의 「삭제 요청」 목록에 올라가고, 담당자가 처리하기 전까지 스스로 거둘 수 있습니다.
var deletion_i18n = {
	"ko": {
		del_office: "교회 사무실",
		del_title: "내 정보 삭제 요청",
		del_lead: "이 앱의 출석 정보는 교회가 관리합니다. 로그인한 휴대폰에서는 여기서 바로 요청하고, 그 밖에는 아래 연락처로 교회에 요청해 주세요.",
		del_send: "내 정보 삭제 요청하기",
		del_cancel: "삭제 요청 거두기",
		del_confirm_title: "삭제를 요청할까요?",
		del_confirm_text: "담당자가 확인하면 내 정보와 출석 기록이 휴지통으로 옮겨지고 30일 뒤 완전히 지워집니다. 처리되기 전에는 이 화면에서 요청을 거둘 수 있습니다.",
		del_yes: "삭제 요청하기",
		del_no: "그만두기",
		del_contact: "문의처",
		del_phone: "전화",
		del_email: "메일",
		del_steps_title: "요청하시면 이렇게 처리됩니다",
		del_step1: "앱에서 요청하면 로그인한 계정이나 등록한 정보로, 연락처로 요청하면 이름과 휴대폰 번호로 본인인지 확인합니다.",
		del_step2: "내 정보와 출석 기록을 바로 휴지통으로 옮겨 앱과 명단에서 보이지 않게 합니다.",
		del_step3: "휴지통에 옮긴 정보는 30일 뒤 자동으로 완전히 지워집니다. 그 전에 다시 원하시면 되살릴 수 있습니다.",
		del_local: "이 휴대폰에 저장된 패스만 지우려면 오른쪽 위 내 계정에서 로그아웃하면 됩니다. 교회에 남은 출석 기록은 지워지지 않습니다.",
		del_policy: "개인정보 처리방침 보기",
		del_none: "이 휴대폰에 로그인한 분의 정보를 지워 달라고 요청합니다.",
		del_requested: "{date}에 삭제를 요청했습니다. 담당자 확인을 기다리는 중입니다.",
		del_sent: "삭제를 요청했습니다. 담당자가 확인한 뒤 처리합니다.",
		del_cancelled: "삭제 요청을 거두었습니다. 정보는 그대로 남아 있습니다.",
		del_load_failed: "내 정보를 불러오지 못해 지금은 요청할 수 없습니다. 인터넷 연결을 확인하고 다시 열어 주세요."
	},
	"en": {
		del_office: "Church office",
		del_title: "Request deletion of my information",
		del_lead: "The church manages the attendance information in this app. If you are logged in on this phone, you can send a request here. Otherwise, please contact the church using the details below.",
		del_send: "Request deletion",
		del_cancel: "Withdraw request",
		del_confirm_title: "Request deletion?",
		del_confirm_text: "Once a staff member confirms it, your information and attendance records are moved to the trash and permanently deleted after 30 days. You can withdraw the request here until it is processed.",
		del_yes: "Request deletion",
		del_no: "Cancel",
		del_contact: "Contact",
		del_phone: "Phone",
		del_email: "Email",
		del_steps_title: "What happens after your request",
		del_step1: "We confirm it is you: in the app, by your linked account or registered information; by phone or email, by your name and mobile number.",
		del_step2: "Your information and attendance records are moved to the trash right away and no longer appear in the app or the member list.",
		del_step3: "Information in the trash is permanently deleted after 30 days. It can be restored before then if you change your mind.",
		del_local: "To remove only the pass saved on this phone, log out from My account at the top right. Attendance records kept by the church are not deleted.",
		del_policy: "View privacy policy",
		del_none: "This sends a request to delete the information of the person logged in on this phone.",
		del_requested: "You requested deletion on {date}. Waiting for staff confirmation.",
		del_sent: "Your deletion request was sent. A staff member will review and process it.",
		del_cancelled: "Your deletion request was withdrawn. Your information has not been changed.",
		del_load_failed: "Your information could not be loaded, so you cannot send a request now. Check your internet connection and open this page again."
	},
	"ja": {
		del_office: "教会事務所",
		del_title: "個人情報の削除を依頼",
		del_lead: "このアプリの出席情報は教会が管理しています。ログイン中の携帯電話ではここから依頼できます。それ以外の場合は、下の連絡先から教会へご依頼ください。",
		del_send: "削除を依頼する",
		del_cancel: "依頼を取り消す",
		del_confirm_title: "削除を依頼しますか？",
		del_confirm_text: "担当者が確認すると、個人情報と出席記録はごみ箱へ移され、30日後に完全に削除されます。処理される前なら、この画面で依頼を取り消せます。",
		del_yes: "削除を依頼する",
		del_no: "やめる",
		del_contact: "お問い合わせ先",
		del_phone: "電話",
		del_email: "メール",
		del_steps_title: "ご依頼後の流れ",
		del_step1: "アプリからの依頼は連携アカウントまたは登録情報で、連絡先からの依頼は名前と携帯番号でご本人か確認します。",
		del_step2: "個人情報と出席記録をすぐにごみ箱へ移し、アプリと名簿に表示されないようにします。",
		del_step3: "ごみ箱の情報は30日後に自動で完全に削除されます。それまでは元に戻せます。",
		del_local: "この携帯電話に保存されたパスだけを消すには、右上のマイアカウントからログアウトしてください。教会の出席記録は削除されません。",
		del_policy: "プライバシーポリシーを見る",
		del_none: "この携帯電話にログインしている方の情報の削除を依頼します。",
		del_requested: "{date}に削除を依頼しました。担当者の確認を待っています。",
		del_sent: "削除を依頼しました。担当者が確認して処理します。",
		del_cancelled: "削除の依頼を取り消しました。情報はそのまま残っています。",
		del_load_failed: "情報を読み込めなかったため、今は依頼できません。インターネット接続を確認して、もう一度開いてください。"
	},
	"zh-TW": {
		del_office: "教會辦公室",
		del_title: "申請刪除我的資料",
		del_lead: "本應用程式的簽到資料由教會管理。已登入的手機可在此直接申請；其他情況請透過下方聯絡方式向教會申請。",
		del_send: "申請刪除",
		del_cancel: "撤回申請",
		del_confirm_title: "要申請刪除嗎？",
		del_confirm_text: "負責人確認後，您的資料與簽到紀錄會移至垃圾桶，並於 30 天後永久刪除。處理之前可在此頁面撤回申請。",
		del_yes: "申請刪除",
		del_no: "取消",
		del_contact: "聯絡單位",
		del_phone: "電話",
		del_email: "電子郵件",
		del_steps_title: "申請後的處理方式",
		del_step1: "在應用程式中申請時，以連結的帳號或登記資料確認身分；透過聯絡方式申請時，以姓名與手機號碼確認。",
		del_step2: "立即將您的資料與簽到紀錄移至垃圾桶，不再顯示於應用程式與名冊。",
		del_step3: "垃圾桶中的資料會在 30 天後自動永久刪除。在此之前可以復原。",
		del_local: "若只想移除此手機上的通行證，請從右上角「我的帳號」登出。教會保存的簽到紀錄不會刪除。",
		del_policy: "查看隱私權政策",
		del_none: "申請刪除此手機登入者的資料。",
		del_requested: "您已於 {date} 申請刪除，正在等待負責人確認。",
		del_sent: "已送出刪除申請，負責人確認後會處理。",
		del_cancelled: "已撤回刪除申請，您的資料維持不變。",
		del_load_failed: "無法載入您的資料，目前不能申請。請檢查網路連線後重新開啟。"
	},
	"zh-CN": {
		del_office: "教会办公室",
		del_title: "申请删除我的信息",
		del_lead: "本应用的签到信息由教会管理。已登录的手机可在此直接申请；其他情况请通过下方联系方式向教会申请。",
		del_send: "申请删除",
		del_cancel: "撤回申请",
		del_confirm_title: "要申请删除吗？",
		del_confirm_text: "负责人确认后，您的信息和签到记录会移至回收站，并在 30 天后永久删除。处理之前可在此页面撤回申请。",
		del_yes: "申请删除",
		del_no: "取消",
		del_contact: "联系单位",
		del_phone: "电话",
		del_email: "电子邮件",
		del_steps_title: "申请后的处理方式",
		del_step1: "在应用中申请时，以关联的账号或登记信息确认身份；通过联系方式申请时，以姓名和手机号码确认。",
		del_step2: "立即将您的信息和签到记录移至回收站，不再显示在应用和名册中。",
		del_step3: "回收站中的信息会在 30 天后自动永久删除。在此之前可以恢复。",
		del_local: "如果只想移除此手机上的通行证，请从右上角“我的账号”退出登录。教会保存的签到记录不会删除。",
		del_policy: "查看隐私政策",
		del_none: "申请删除此手机登录者的信息。",
		del_requested: "您已于 {date} 申请删除，正在等待负责人确认。",
		del_sent: "已提交删除申请，负责人确认后会处理。",
		del_cancelled: "已撤回删除申请，您的信息保持不变。",
		del_load_failed: "无法加载您的信息，目前不能申请。请检查网络连接后重新打开。"
	},
	"fil": {
		del_office: "Opisina ng simbahan",
		del_title: "Hilinging burahin ang aking impormasyon",
		del_lead: "Ang simbahan ang namamahala sa impormasyon ng attendance sa app na ito. Kung naka-login ka sa teleponong ito, dito ka puwedeng humiling. Kung hindi, makipag-ugnayan sa simbahan gamit ang nasa ibaba.",
		del_send: "Hilinging burahin",
		del_cancel: "Bawiin ang kahilingan",
		del_confirm_title: "Hilinging burahin?",
		del_confirm_text: "Kapag nakumpirma ng staff, ililipat sa trash ang iyong impormasyon at tala ng attendance, at tuluyang buburahin pagkalipas ng 30 araw. Puwede mo itong bawiin dito habang hindi pa naproseso.",
		del_yes: "Hilinging burahin",
		del_no: "Kanselahin",
		del_contact: "Makipag-ugnayan",
		del_phone: "Telepono",
		del_email: "Email",
		del_steps_title: "Ano ang mangyayari pagkatapos",
		del_step1: "Titiyakin naming ikaw ito: sa app, gamit ang naka-link na account o inirehistrong impormasyon; sa telepono o email, gamit ang pangalan at numero ng cellphone.",
		del_step2: "Ililipat agad sa trash ang iyong impormasyon at tala ng attendance, at hindi na ito makikita sa app at sa listahan.",
		del_step3: "Tuluyang buburahin ang nasa trash pagkalipas ng 30 araw. Maibabalik pa ito bago ang araw na iyon.",
		del_local: "Kung ang pass lang sa teleponong ito ang gusto mong alisin, mag-logout sa Account ko sa kanang itaas. Hindi mabubura ang tala ng attendance sa simbahan.",
		del_policy: "Tingnan ang patakaran sa privacy",
		del_none: "Hihilingin nitong burahin ang impormasyon ng naka-login sa teleponong ito.",
		del_requested: "Hiniling mo ang pagbura noong {date}. Hinihintay ang kumpirmasyon ng staff.",
		del_sent: "Naipadala ang kahilingan. Ipoproseso ito ng staff pagkatapos suriin.",
		del_cancelled: "Binawi ang kahilingan. Nananatili ang iyong impormasyon.",
		del_load_failed: "Hindi ma-load ang iyong impormasyon kaya hindi ka makakahiling ngayon. Tingnan ang koneksyon sa internet at buksan ulit ang page."
	}
};
Object.keys(deletion_i18n).forEach(function (language) {
	if (i18n[language]) Object.assign(i18n[language], deletion_i18n[language]);
});

(function () {
	if (!uses_member_data()) return;
	var status = document.getElementById("deletion_status");
	var send = document.getElementById("deletion_send");
	var cancel = document.getElementById("deletion_cancel");
	var dialog = document.getElementById("confirm_dialog");
	function render(requested_at, message) {
		send.hidden = Boolean(requested_at);
		cancel.hidden = !requested_at;
		status.textContent = message || (requested_at ? t("del_requested", { date: new Date(requested_at).toLocaleString(tts_language[current_language()] || "ko-KR", { dateStyle: "long", timeStyle: "short" }) }) : t("del_none"));
	}
	function run(method, done) {
		send.disabled = cancel.disabled = true;
		member_api("/api/pass/deletion-request", method === "POST" ? { method: method, body: {} } : { method: method }).then(done, function (error) { status.textContent = error.message; }).then(function () {
			send.disabled = cancel.disabled = false;
			status.focus();
		});
	}
	send.addEventListener("click", function () { dialog.showModal(); });
	document.getElementById("deletion_no").addEventListener("click", function () { dialog.close(); });
	document.getElementById("deletion_yes").addEventListener("click", function () {
		dialog.close();
		run("POST", function (result) { render(result.visitor.deletion_requested_at, t("del_sent")); });
	});
	cancel.addEventListener("click", function () { run("DELETE", function () { render(null, t("del_cancelled")); }); });
	member_api("/api/pass/me").then(function (me) {
		render(me.visitor.deletion_requested_at);
		document.getElementById("deletion_card").hidden = false;
	}, function () {
		/* 단추 없이 까닭만 보입니다. */
		status.textContent = t("del_load_failed");
		document.getElementById("deletion_card").hidden = false;
	});
})();
