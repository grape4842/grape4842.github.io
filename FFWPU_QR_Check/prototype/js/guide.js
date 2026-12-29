// 이용 방법(guide.html): 단계마다 글과 실제 화면 사진을 보여 줍니다.
// - 문구는 아래 guide_text 한 곳에 6개 언어로 있습니다. 고칠 때는 함께 고칩니다.
// - {register} 같은 자리에는 실제 버튼 이름이 들어가, 버튼 이름이 바뀌어도 설명과 어긋나지 않습니다.
// - 사진은 img/guide/<언어>/<번호>.webp 입니다. 화면이 바뀌면 tools/make_guide_shots.mjs 로 다시 찍습니다.
var guide_text = {
	"ko": {
		title: "QR 출석 이용 방법",
		lead: "처음 오신 분도 어르신도 편하게 따라 하실 수 있도록 순서대로 안내드립니다. 사진을 보면서 하나씩 해 보세요.",
		tip: "도움말", start: "처음 화면", alt: "{title} 화면 사진", faq_title: "자주 묻는 질문",
		submit: "등록하고 QR 받기",
		steps: [
			["등록하기", "「{register}」를 눌러 주세요. 이름을 적으시고, 생년월일이나 휴대폰 번호 중 하나는 꼭 적어 주세요. 필수 동의 두 가지에 표시하신 뒤 「{submit}」를 눌러 주세요.", "만 14세 미만은 보호자와 함께 담당자에게 말씀해 주세요."],
			["담당자 승인 받기", "등록이 끝나면 내 QR이 바로 나옵니다. 담당자가 승인하면 출석에 쓰실 수 있습니다.", "예배당 입구에서 QR을 보여 주시면 그 자리에서 승인받으실 수도 있습니다."],
			["입구에서 QR 보여 주기", "예배당 입구에 있는 스캐너에 내 QR을 비춰 주세요.", "잘 읽히지 않으면 휴대폰 화면을 조금 밝게 해 보세요."],
			["출석 완료 확인하기", "휴대폰에 환영 인사와 함께 「{done}」가 나옵니다. 이 문구가 보이면 출석이 된 것입니다.", "문구가 안 나오면 스캐너에 한 번 더 비춰 주세요."],
			["출석 달력 보기", "「{calendar}」을 누르시면 출석하신 날에 도장이 찍혀 있습니다. 언제 오셨는지 편하게 확인해 보세요.", "오신 날에 도장이 없으면 담당자에게 말씀해 주세요."],
			["홈 화면에 추가하기", "「{settings}」의 「{home}」에 있는 순서대로 해 두시면 앱처럼 한 번에 열립니다. 미리 준비해 두시면 인터넷이 없어도 내 QR이 나옵니다.", "아이폰은 홈 화면에 생긴 아이콘으로 여신 뒤 한 번 더 로그인해 주세요."],
			["휴대폰을 바꾸셨을 때", "새 휴대폰에서 「{login}」을 눌러 주세요. 미리 등록해 둔 패스키나 연결해 둔 카카오·Google 계정, 또는 옮기기 코드로 내 QR을 다시 여실 수 있습니다.", "모두 없으시면 「{find_account}」에서 담당자에게 확인을 요청해 주세요."],
			["글자가 작을 때", "「{settings}」의 「{font}」에서 글자를 키우실 수 있습니다. 보시기 편한 크기로 맞춰 보세요.", "「{system}」을 끄시면 크기를 직접 고르실 수 있습니다."]
		],
		faq: [
			["가족도 함께 출석할 수 있나요?", "가족을 연결해 두시면 한 사람의 QR로 함께 출석하실 수 있습니다."],
			["QR에 개인정보가 들어 있나요?", "이름과 전화번호는 들어 있지 않습니다."],
			["휴대폰이 없으면 어떻게 하나요?", "담당자에게 말씀해 주세요."]
		]
	},
	"en": {
		title: "How to use QR attendance",
		lead: "These steps go in order, so anyone can follow along. Look at the pictures and try them one at a time.",
		tip: "Tip", start: "Start page", alt: "Screenshot: {title}", faq_title: "Common questions",
		submit: "Register and get my QR",
		steps: [
			["Register", "Tap “{register}”. Enter your name, and either your date of birth or your mobile number. Check the two required consents, then tap “{submit}”.", "If you are under 14, please see a staff member together with your guardian."],
			["Get approved", "Your QR appears as soon as you register. You can use it for attendance once a staff member approves it.", "You can also show your QR at the entrance and be approved on the spot."],
			["Show your QR at the entrance", "Hold your QR up to the scanner at the chapel entrance.", "If it does not read well, make your phone screen a little brighter."],
			["Check that it worked", "A welcome message and “{done}” appear on your phone. When you see it, your attendance is recorded.", "If it does not appear, hold your QR up to the scanner once more."],
			["See your attendance calendar", "Tap “{calendar}” to see a stamp on each day you attended.", "If a day you came has no stamp, please tell a staff member."],
			["Add to your home screen", "Follow the steps in “{settings}” > “{home}” and it opens in one tap, like an app. Once it is ready, your QR appears even without internet.", "On iPhone, open it from the new home screen icon and log in once more."],
			["When you change phones", "Tap “{login}” on your new phone. You can open your QR again with a passkey, a Kakao or Google account you linked earlier, or a transfer code.", "If you have none of these, use “{find_account}” to ask staff to confirm it is you."],
			["When the text is small", "You can make the text bigger in “{settings}” > “{font}”. Choose a size that is comfortable to read.", "Turn off “{system}” to choose the size yourself."]
		],
		faq: [
			["Can my family check in together?", "Yes. Once your family is linked, you can check in together with one person's QR."],
			["Does the QR contain personal information?", "It does not contain your name or phone number."],
			["What if I don't have a phone?", "Please speak to a staff member."]
		]
	},
	"ja": {
		title: "QR出席の使い方",
		lead: "初めての方にもわかりやすいように、順番にご案内します。写真を見ながら、ひとつずつ進めてください。",
		tip: "ヒント", start: "最初の画面", alt: "{title}の画面写真", faq_title: "よくある質問",
		submit: "登録してQRを受け取る",
		steps: [
			["登録する", "「{register}」を押してください。お名前と、生年月日か携帯電話番号のどちらかを必ず入力します。必須の同意2つにチェックを入れて「{submit}」を押してください。", "14歳未満の方は、保護者と一緒に担当者へお声がけください。"],
			["担当者の承認を受ける", "登録が終わると、すぐに自分のQRが表示されます。担当者が承認すると出席に使えます。", "礼拝堂の入口でQRを見せると、その場で承認を受けられることもあります。"],
			["入口でQRを見せる", "礼拝堂の入口にあるスキャナーに自分のQRをかざしてください。", "読み取りにくいときは、携帯電話の画面を少し明るくしてください。"],
			["出席完了を確かめる", "携帯電話に歓迎のあいさつと「{done}」が表示されます。これが出たら出席は完了です。", "表示されないときは、もう一度スキャナーにかざしてください。"],
			["出席の記録を見る", "「{calendar}」を押すと、出席した日にスタンプが押されています。", "来た日にスタンプがないときは、担当者にお知らせください。"],
			["ホーム画面に追加する", "「{settings}」の「{home}」にある手順で進めると、アプリのように一度で開きます。準備しておけば、インターネットがなくても自分のQRが表示されます。", "iPhoneでは、ホーム画面のアイコンから開いて、もう一度ログインしてください。"],
			["携帯電話を替えたとき", "新しい携帯電話で「{login}」を押してください。登録しておいたパスキー、連携しておいたカカオやGoogleのアカウント、または引き継ぎコードで、自分のQRをもう一度開けます。", "どれもないときは、「{find_account}」から担当者に確認を依頼してください。"],
			["文字が小さいとき", "「{settings}」の「{font}」で文字を大きくできます。見やすい大きさに合わせてください。", "「{system}」をオフにすると、大きさを自分で選べます。"]
		],
		faq: [
			["家族も一緒に出席できますか？", "家族を連携しておくと、一人のQRで一緒に出席できます。"],
			["QRに個人情報は入っていますか？", "名前と電話番号は入っていません。"],
			["携帯電話がないときは？", "担当者にお声がけください。"]
		]
	},
	"zh-TW": {
		title: "QR 簽到使用方法",
		lead: "依照順序說明，第一次來的朋友也能輕鬆跟著做。請看著圖片一步一步進行。",
		tip: "小提示", start: "起始畫面", alt: "{title}的畫面圖片", faq_title: "常見問題",
		submit: "登記並取得 QR 碼",
		steps: [
			["登記", "請點「{register}」。輸入姓名，並填寫出生日期或手機號碼其中一項。勾選兩項必填同意後，點「{submit}」。", "未滿 14 歲請與監護人一起告知工作人員。"],
			["等候工作人員核准", "登記完成後會立即顯示您的 QR 碼。工作人員核准後即可用來簽到。", "在禮拜堂入口出示 QR 碼，也可能當場獲得核准。"],
			["在入口出示 QR 碼", "請將您的 QR 碼對準禮拜堂入口的掃描器。", "若不易讀取，請將手機螢幕調亮一些。"],
			["確認簽到完成", "手機會顯示歡迎詞與「{done}」。看到這句話就表示已完成簽到。", "若沒有出現，請再對準掃描器一次。"],
			["查看出席月曆", "點「{calendar}」，可看到出席當天的印章。", "若來的那天沒有印章，請告知工作人員。"],
			["加入主畫面", "依照「{settings}」中「{home}」的步驟設定後，就能像 App 一樣一按即開。事先準備好，沒有網路也能顯示您的 QR 碼。", "iPhone 請從主畫面的新圖示開啟，再登入一次。"],
			["更換手機時", "請在新手機點「{login}」。使用事先登錄的通行密鑰、連結的 Kakao 或 Google 帳號，或轉移代碼，即可再次開啟您的 QR 碼。", "若都沒有，請從「{find_account}」請工作人員確認。"],
			["文字太小時", "可在「{settings}」的「{font}」放大文字，調整到看得舒服的大小。", "關閉「{system}」後，可自行選擇大小。"]
		],
		faq: [
			["家人可以一起簽到嗎？", "連結家人後，用一個人的 QR 碼就能一起簽到。"],
			["QR 碼裡有個人資料嗎？", "不含姓名與電話號碼。"],
			["沒有手機怎麼辦？", "請告知工作人員。"]
		]
	},
	"zh-CN": {
		title: "二维码签到使用方法",
		lead: "按顺序说明，第一次来的朋友也能轻松跟着做。请看着图片一步一步进行。",
		tip: "小提示", start: "起始页面", alt: "{title}的画面图片", faq_title: "常见问题",
		submit: "登记并获取二维码",
		steps: [
			["登记", "请点“{register}”。输入姓名，并填写出生日期或手机号码其中一项。勾选两项必填同意后，点“{submit}”。", "未满 14 岁请与监护人一起告知工作人员。"],
			["等候工作人员批准", "登记完成后会立即显示您的二维码。工作人员批准后即可用于签到。", "在礼拜堂入口出示二维码，也可能当场获得批准。"],
			["在入口出示二维码", "请将您的二维码对准礼拜堂入口的扫描器。", "如果不易读取，请把手机屏幕调亮一些。"],
			["确认签到完成", "手机会显示欢迎词和“{done}”。看到这句话就表示已完成签到。", "如果没有出现，请再对准扫描器一次。"],
			["查看出席日历", "点“{calendar}”，可看到出席当天的印章。", "如果来的那天没有印章，请告知工作人员。"],
			["添加到主屏幕", "按照“{settings}”中“{home}”的步骤设置后，就能像应用一样一点即开。事先准备好，没有网络也能显示您的二维码。", "iPhone 请从主屏幕的新图标打开，再登录一次。"],
			["更换手机时", "请在新手机点“{login}”。使用事先登记的通行密钥、关联的 Kakao 或 Google 账号，或转移代码，即可再次打开您的二维码。", "如果都没有，请从“{find_account}”请工作人员确认。"],
			["文字太小时", "可在“{settings}”的“{font}”放大文字，调整到看着舒服的大小。", "关闭“{system}”后，可自行选择大小。"]
		],
		faq: [
			["家人可以一起签到吗？", "关联家人后，用一个人的二维码就能一起签到。"],
			["二维码里有个人信息吗？", "不含姓名和电话号码。"],
			["没有手机怎么办？", "请告知工作人员。"]
		]
	},
	"fil": {
		title: "Paano gamitin ang QR attendance",
		lead: "Sunod-sunod ang mga hakbang para madaling sundan kahit unang beses mo rito. Tingnan ang mga larawan at gawin nang isa-isa.",
		tip: "Tip", start: "Unang page", alt: "Larawan ng screen: {title}", faq_title: "Mga madalas itanong",
		submit: "Magrehistro at kunin ang QR",
		steps: [
			["Magrehistro", "Pindutin ang “{register}”. Ilagay ang pangalan, at ang kaarawan o numero ng cellphone. I-check ang dalawang kailangang pahintulot, tapos pindutin ang “{submit}”.", "Kung wala ka pang 14 taong gulang, lumapit sa staff kasama ang iyong guardian."],
			["Hintayin ang pag-apruba", "Lalabas agad ang QR mo pagkatapos magrehistro. Magagamit mo ito sa attendance kapag inaprubahan ng staff.", "Puwede mo ring ipakita ang QR sa pasukan para maaprubahan doon mismo."],
			["Ipakita ang QR sa pasukan", "Itapat ang QR mo sa scanner sa pasukan ng kapilya.", "Kung hindi mabasa, liwanagan nang kaunti ang screen ng cellphone."],
			["Tiyaking naka-check in ka", "Lalabas sa cellphone ang pagbati at “{done}”. Kapag nakita mo ito, naitala na ang attendance mo.", "Kung hindi lumabas, itapat muli ang QR sa scanner."],
			["Tingnan ang kalendaryo", "Pindutin ang “{calendar}” para makita ang tatak sa bawat araw na dumalo ka.", "Kung walang tatak ang araw na pumunta ka, sabihin sa staff."],
			["Idagdag sa home screen", "Sundin ang mga hakbang sa “{settings}” > “{home}” para mabuksan ito sa isang pindot na parang app. Kapag naihanda na, lalabas ang QR mo kahit walang internet.", "Sa iPhone, buksan ito mula sa bagong icon sa home screen at mag-login ulit."],
			["Kapag nagpalit ng cellphone", "Pindutin ang “{login}” sa bagong cellphone. Mabubuksan mo ulit ang QR gamit ang passkey, Kakao o Google account na ikinonekta mo noon, o transfer code.", "Kung wala ang mga ito, gamitin ang “{find_account}” para magpakumpirma sa staff."],
			["Kapag maliit ang letra", "Mapapalaki mo ang letra sa “{settings}” > “{font}”. Piliin ang laking komportable basahin.", "I-off ang “{system}” para ikaw ang pumili ng laki."]
		],
		faq: [
			["Puwede bang sabay-sabay ang pamilya?", "Oo. Kapag nakakonekta ang pamilya, sabay-sabay kayong makaka-check in gamit ang QR ng isa."],
			["May personal na impormasyon ba sa QR?", "Walang pangalan o numero ng telepono rito."],
			["Paano kung wala akong cellphone?", "Magsabi sa staff."]
		]
	}
};

(function () {
	"use strict";
	var list = document.getElementById("guide_steps");
	if (!list) return;

	function make(tag, class_name, text) {
		var node = document.createElement(tag);
		if (class_name) node.className = class_name;
		if (text) node.textContent = text;
		return node;
	}
	function render() {
		var language = guide_text[current_language()] ? current_language() : "ko";
		var text = guide_text[language];
		var names = {
			register: t("am_register"), submit: text.submit, login: t("am_login"),
			done: t("welcome_done").replace(/[.。]$/, ""), calendar: t("visitor_stamps"),
			settings: t("menu_settings"), home: t("hs_title"), font: t("settings_font"), system: t("settings_font_system"), find_account: t("mb_find_account")
		};
		function fill(value) {
			return value.replace(/\{(\w+)\}/g, function (match, name) { return names[name] || match; });
		}
		document.getElementById("guide_title").textContent = text.title;
		document.getElementById("guide_lead").textContent = text.lead;
		document.getElementById("guide_faq_title").textContent = text.faq_title;
		list.textContent = "";
		text.steps.forEach(function (step, index) {
			var item = make("li", "guide_step");
			var body = make("div", "guide_step_text");
			var number = make("span", "guide_step_number", String(index + 1));
			number.setAttribute("aria-hidden", "true"); /* 순서는 목록(ol)이 알려 줍니다. */
			var tip = make("p", "guide_step_tip");
			tip.append(make("strong", "", text.tip), " " + fill(step[2]));
			body.append(number, make("h2", "guide_step_title", step[0]), make("p", "", fill(step[1])), tip);
			var image = make("img", "guide_step_image");
			image.alt = text.alt.replace("{title}", step[0]);
			image.width = 390;
			image.height = 780;
			image.decoding = "async";
			if (index > 0) image.loading = "lazy";
			image.src = "img/guide/" + language + "/" + (index + 1) + ".webp";
			item.append(body, image);
			list.appendChild(item);
		});
		var faq = document.getElementById("guide_faq");
		faq.textContent = "";
		text.faq.forEach(function (pair) {
			var group = make("div", "guide_faq_item");
			group.append(make("dt", "", pair[0]), make("dd", "", pair[1]));
			faq.appendChild(group);
		});
		/* 돌아가기: 로그인했거나 설정에서 왔으면 설정, 아니면 첫 화면. 등록·로그인 버튼은 로그인하지 않았을 때만 */
		var signed_in = has_member_login() || admin_session_is_demo();
		var back = document.getElementById("guide_back");
		var to_settings = signed_in || /\/settings\.html/.test(document.referrer);
		back.href = to_settings ? "settings.html?app=member" : "index.html";
		back.textContent = to_settings ? t("menu_settings") : text.start;
		document.getElementById("guide_actions").hidden = signed_in;
	}
	var drawn = "";
	function render_once() {
		if (drawn === current_language()) return;
		drawn = current_language();
		render();
	}
	document.addEventListener("DOMContentLoaded", render_once);
	new MutationObserver(render_once).observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
})();
