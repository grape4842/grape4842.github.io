// 이용 방법(guide.html): 단계마다 글과 실제 화면 사진을 보여 줍니다.
// - 문구는 아래 guide_text 한 곳에 6개 언어로 있습니다. 고칠 때는 함께 고칩니다.
// - {register} 같은 자리에는 실제 버튼 이름이 들어가, 버튼 이름이 바뀌어도 설명과 어긋나지 않습니다.
// - 사진은 img/guide/<언어>/<번호>.webp 입니다. 화면이 바뀌면 tools/make_guide_shots.mjs 로 다시 찍습니다.
var guide_text = {
	"ko": {
		title: "천승 QR 이용 방법",
		lead: "처음 오신 분도 어르신도 편하게 따라 하실 수 있도록 순서대로 안내드립니다. 사진을 보면서 하나씩 해 보세요.",
		tip: "도움말", start: "처음 화면", alt: "{title} 화면 사진", faq_title: "자주 묻는 질문",
		submit: "등록하고 QR 받기",
		steps: [
			["등록하기", "「{register}」를 눌러 주세요. 이름과 생년월일을 입력하고 소속 교회를 선택해 주세요. 필수 동의 항목 두 가지에 표시한 뒤 「{submit}」를 눌러 주세요.", "만 14세 미만은 보호자의 이름, 전화번호, 관계를 적고 보호자가 동의해 주세요."],
			["담당자 승인 받기", "등록이 끝나면 내 QR이 바로 나옵니다. 담당자가 승인하면 출석에 쓰실 수 있습니다. 예배당 입구에서 QR을 보여 주시면 그 자리에서 승인받으실 수도 있습니다.", "「{settings}」의 「{notice}」에서 승인 알림을 켜 두시면 승인되었을 때 알려 드립니다."],
			["입구에서 QR 보여 주기", "예배당 입구에 있는 스캐너에 내 QR을 비춰 주세요.", "잘 읽히지 않으면 휴대폰 화면을 조금 밝게 해 보세요."],
			["장소 QR로 출석하기", "예배 장소에 QR이 붙어 있으면, 내 QR 화면에서 「{place}」을 누르고 그 QR을 비춰 주세요. 휴대폰 기본 카메라로 비추셔도 됩니다.", "예배 시작 30분 전부터 끝날 때까지 출석으로 인정됩니다."],
			["출석 완료 확인하기", "환영 인사와 함께 「{done}」가 나옵니다. 이 문구가 보이면 출석이 된 것입니다.", "문구가 안 나오면 한 번 더 비춰 주세요."],
			["출석 달력 보기", "「{calendar}」을 누르시면 출석하신 날에 도장이 찍혀 있습니다. 같은 화면에서 도장 그림도 고르실 수 있습니다.", "오신 날에 도장이 없으면 담당자에게 말씀해 주세요."],
			["가족과 함께 출석하기", "「{settings}」의 「{account}」에서 「{family}」을 눌러 주세요. 한 분이 가족 코드를 만들어 알려 주시고, 다른 가족분이 자기 휴대폰의 같은 화면에서 10분 안에 그 코드를 입력하시면 연결됩니다. 함께 출석할 가족을 골라 저장하시면 내 QR 하나로 함께 출석할 수 있습니다.", "휴대폰이 없는 가족은 담당자에게 말씀해 주세요."],
			["프로필 그림 고르기", "「{settings}」의 「{account}」에서 「{avatar}」을 누르시면 그림과 배경색을 고르실 수 있습니다. 가족과 담당자에게 보이고, 입구의 환영 화면에도 나옵니다.", "고르지 않으시면 이름 첫 글자가 나옵니다."],
			["홈 화면에 추가하기", "「{settings}」의 「{home}」에 있는 순서대로 따라 하시면 앱처럼 한 번에 열립니다. 미리 준비해 두시면 인터넷이 없어도 내 QR이 나옵니다.", "아이폰에서는 홈 화면에 생긴 아이콘으로 여신 뒤 한 번 더 로그인해 주세요."],
			["휴대폰을 바꾸실 때", "바꾸시기 전에 「{settings}」의 「{account}」에서 카카오나 Google 계정을 연결하거나 「{passkey}」을 등록해 두세요. 새 휴대폰에서는 「{login}」을 눌러 그 방법으로 내 QR을 다시 여시면 됩니다.", "전에 쓰던 휴대폰이 있으면 「{transfer}」에서 만든 코드로도 내 QR을 다시 여실 수 있습니다. 모두 없으면 「{find_account}」에서 담당자에게 확인을 요청해 주세요."],
			["글자가 작거나 흐릴 때", "글자 크기는 처음에 휴대폰의 글자 크기 설정을 따릅니다. 「{settings}」의 「{font}」에서 「{system}」을 끄시면 75%부터 250%까지 직접 고르실 수 있습니다.", "「{settings}」의 「{display}」에서 「{contrast}」를 켜시면 글자가 더 또렷해집니다."]
		],
		faq: [
			["가족도 함께 출석할 수 있나요?", "가족을 연결해 두시면 한 사람의 QR로 함께 출석하실 수 있습니다."],
			["QR에 개인정보가 들어 있나요?", "이름과 전화번호는 들어 있지 않습니다."],
			["휴대폰이 없으면 어떻게 하나요?", "담당자에게 말씀해 주세요."],
			["이름이나 전화번호가 바뀌면 어떻게 하나요?", "「{settings}」의 「{account}」에서 「{edit}」을 눌러 고쳐 보내 주세요. 담당자가 승인하면 바뀝니다."],
			["내 정보를 지우고 싶어요.", "「{settings}」의 「{account}」에서 「{delete}」을 눌러 주세요. 담당자가 확인하면 휴지통으로 옮겨지고 30일 뒤 완전히 지워집니다. 처리되기 전에는 요청을 거두실 수 있습니다."]
		]
	},
	"en": {
		title: "How to use Cheon Seung QR",
		lead: "These steps go in order, so anyone can follow along. Look at the pictures and try them one at a time.",
		tip: "Tip", start: "Start page", alt: "Screenshot: {title}", faq_title: "Common questions",
		submit: "Register and get my QR",
		steps: [
			["Register", "Tap “{register}”. Enter your name and date of birth, then choose your church. Check both required consent boxes, then tap “{submit}”.", "If you are under 14, your guardian must enter their name, phone number and relationship, and give consent."],
			["Get approved", "Your QR appears as soon as you register. You can use it for attendance once a staff member approves it. You can also show your QR at the chapel entrance and be approved on the spot.", "Turn on approval notifications in “{settings}” > “{notice}” so you will know when you are approved."],
			["Show your QR at the entrance", "Hold your QR up to the scanner at the chapel entrance.", "If it does not read well, make your phone screen a little brighter."],
			["Check in with the location QR", "If there is a QR where you worship, tap “{place}” on your QR screen and scan that QR. You can also scan it with your phone's camera app.", "Your attendance counts from 30 minutes before the service starts until it ends."],
			["Check that it worked", "A welcome message and “{done}” appear. When you see it, your attendance is recorded.", "If it does not appear, please try once more."],
			["See your attendance calendar", "Tap “{calendar}” to see a stamp on each day you attended. You can also choose a stamp picture on the same screen.", "If there is no stamp for a day you attended, please tell a staff member."],
			["Check in with your family", "In “{settings}” > “{account}”, tap “{family}”. One person makes a family code and shares it. To link, another family member enters it on the same screen on their own phone within 10 minutes. Choose the family members who will check in with you, then save your choice. Then you can check in everyone with one QR.", "If a family member does not have a phone, please tell a staff member."],
			["Choose a profile picture", "In “{settings}” > “{account}”, tap “{avatar}” to choose a picture and background color. It is shown to your family and staff, and on the welcome screen at the entrance.", "If you do not choose one, the first letter of your name appears."],
			["Add to your home screen", "Follow the steps in “{settings}” > “{home}”, and you can open it in one tap, like an app. Once it is ready, your QR appears even without internet.", "On iPhone, open it from the new home screen icon and log in once more."],
			["When you change phones", "Before you change phones, link a Kakao or Google account in “{settings}” > “{account}”, or register a “{passkey}”. On your new phone, tap “{login}” and use that method to open your QR again.", "If you still have your old phone, you can also use a code made in “{transfer}”. If you have none of these, use “{find_account}” to ask staff to confirm it is you."],
			["When the text is small or unclear", "The text size follows your phone's text size at first. In “{settings}” > “{font}”, turn off “{system}” to choose a size from 75% to 250%.", "In “{settings}” > “{display}”, turn on “{contrast}” to make the text clearer."]
		],
		faq: [
			["Can my family check in together?", "Yes. Once your family is linked, you can check in together with one person's QR."],
			["Does the QR contain personal information?", "It does not contain your name or phone number."],
			["What if I don't have a phone?", "Please speak to a staff member."],
			["What if my name or phone number changes?", "In “{settings}” > “{account}”, tap “{edit}” to update it and send the changes. It will change once a staff member approves it."],
			["I want to delete my information.", "In “{settings}” > “{account}”, tap “{delete}”. Once a staff member confirms, it moves to the trash and is deleted completely after 30 days. You can withdraw your request before it is processed."]
		]
	},
	"ja": {
		title: "天勝QRの使い方",
		lead: "初めての方にもわかりやすいように、順番にご案内します。写真を見ながら、ひとつずつ進めてください。",
		tip: "ヒント", start: "最初の画面", alt: "{title}の画面写真", faq_title: "よくある質問",
		submit: "登録してQRを受け取る",
		steps: [
			["登録する", "「{register}」を押してください。名前と生年月日を入力し、所属教会を選んでください。必須の同意項目2つにチェックを入れてから、「{submit}」を押してください。", "14歳未満の方は、保護者のお名前、電話番号、関係を入力し、保護者の方が同意してください。"],
			["担当者の承認を受ける", "登録が終わると、すぐに自分のQRが表示されます。担当者が承認すると出席に使えます。礼拝堂の入口でQRを見せると、その場で承認を受けることもできます。", "「{settings}」の「{notice}」で承認のお知らせをオンにすると、承認されたときに通知が届きます。"],
			["入口でQRを見せる", "礼拝堂の入口にあるスキャナーに自分のQRをかざしてください。", "読み取りにくいときは、携帯電話の画面を少し明るくしてください。"],
			["場所のQRで出席する", "礼拝する場所にQRが貼ってあるときは、自分のQR画面の「{place}」を押して、そのQRを読み取ってください。携帯電話の標準カメラで読み取っても大丈夫です。", "礼拝開始の30分前から終了まで、出席として認められます。"],
			["出席完了を確かめる", "歓迎のあいさつと「{done}」が表示されます。これが出たら出席は完了です。", "表示されないときは、もう一度試してください。"],
			["出席カレンダーを見る", "「{calendar}」を押すと、出席した日にスタンプが押されています。同じ画面でスタンプの絵も選べます。", "来た日にスタンプがないときは、担当者にお知らせください。"],
			["家族と一緒に出席する", "「{settings}」の「{account}」で「{family}」を押してください。一人が家族コードを作って知らせ、ほかの家族が自分の携帯電話の同じ画面に10分以内に入力すると連携できます。一緒に出席する家族を選んで保存すると、自分のQR一つで一緒に出席できます。", "携帯電話がない家族は、担当者にお声がけください。"],
			["プロフィールの絵を選ぶ", "「{settings}」の「{account}」で「{avatar}」を押すと、絵と背景色を選べます。家族と担当者に見え、入口の歓迎画面にも表示されます。", "選ばないと、お名前の最初の文字が表示されます。"],
			["ホーム画面に追加する", "「{settings}」の「{home}」にある手順どおりに進めると、アプリのように一回押すだけで開けます。準備しておけば、インターネットがなくても自分のQRが表示されます。", "iPhoneでは、ホーム画面のアイコンから開いて、もう一度ログインしてください。"],
			["携帯電話を替えるとき", "替える前に「{settings}」の「{account}」でカカオかGoogleのアカウントを連携するか、「{passkey}」を登録してください。新しい携帯電話で「{login}」を押して、その方法で自分のQRをもう一度開いてください。", "前に使っていた携帯電話があれば、「{transfer}」で作ったコードも使えます。どれもないときは、「{find_account}」から担当者に確認を依頼してください。"],
			["文字が小さいときや、ぼやけて見えるとき", "文字の大きさは、最初は携帯電話の文字サイズに合わせています。「{settings}」の「{font}」で「{system}」をオフにすると、75%から250%まで自分で選べます。", "「{settings}」の「{display}」で「{contrast}」をオンにすると、文字がさらにくっきりします。"]
		],
		faq: [
			["家族も一緒に出席できますか？", "家族を連携しておくと、一人のQRで一緒に出席できます。"],
			["QRに個人情報は入っていますか？", "名前と電話番号は入っていません。"],
			["携帯電話がないときは？", "担当者にお声がけください。"],
			["名前や電話番号が変わったときは？", "「{settings}」の「{account}」で「{edit}」を押して、直して送ってください。担当者が承認すると変更されます。"],
			["自分の情報を消したいです。", "「{settings}」の「{account}」で「{delete}」を押してください。担当者が確認すると、ごみ箱に移され、30日後に完全に削除されます。処理される前なら、依頼を取り消せます。"]
		]
	},
	"zh-TW": {
		title: "天勝 QR 使用方法",
		lead: "依照順序說明，第一次來的朋友也能輕鬆跟著做。請看著圖片一步一步進行。",
		tip: "小提示", start: "起始畫面", alt: "{title}的畫面圖片", faq_title: "常見問題",
		submit: "登記並取得 QR 碼",
		steps: [
			["登記", "請點選「{register}」。輸入姓名和出生日期，並選擇所屬教會。勾選兩項必填同意後，再點選「{submit}」。", "未滿 14 歲者，請填寫監護人的姓名、電話號碼與關係，並由監護人同意。"],
			["等候工作人員核准", "登記完成後會立即顯示您的 QR 碼。工作人員核准後即可用來簽到。您也可以在禮拜堂入口出示 QR 碼，當場獲得核准。", "在「{settings}」的「{notice}」開啟核准通知，核准後就會收到通知。"],
			["在入口出示 QR 碼", "請將您的 QR 碼對準禮拜堂入口的掃描器。", "若不易讀取，請將手機螢幕調亮一些。"],
			["用場所 QR 碼簽到", "若禮拜場所貼有 QR 碼，請點您的 QR 碼畫面中的「{place}」，再掃描該 QR 碼。也可以用手機內建相機掃描。", "從禮拜開始前 30 分鐘到結束為止，都會視為出席。"],
			["確認簽到完成", "會顯示歡迎語和「{done}」。看到這句話就表示已完成簽到。", "若沒有出現，請再掃描一次。"],
			["查看出席月曆", "點「{calendar}」，可看到出席日期上的印章。您也可以在同一畫面選擇印章圖案。", "若您來的那天沒有印章，請向工作人員說明。"],
			["與家人一起簽到", "請到「{settings}」的「{account}」，點「{family}」。一位家人建立家庭代碼並告知其他家人，其他家人請在 10 分鐘內於自己手機的相同畫面輸入，即可連結。選擇要一起簽到的家人並儲存後，就能用您的 QR 碼一起簽到。", "家人若沒有手機，請向工作人員說明。"],
			["選擇個人圖示", "請到「{settings}」的「{account}」，點「{avatar}」，即可選擇圖案和背景色。會顯示給家人和工作人員，也會出現在入口的歡迎畫面。", "若未選擇，會顯示姓名的第一個字。"],
			["加入主畫面", "依照「{settings}」中「{home}」的步驟設定後，就能像 App 一樣一點就開。事先準備好，沒有網路也能顯示您的 QR 碼。", "iPhone 請從主畫面的新圖示開啟，再登入一次。"],
			["更換手機時", "更換手機前，請到「{settings}」的「{account}」，連結 Kakao 或 Google 帳號，或登錄「{passkey}」。在新手機點「{login}」，用該方法重新開啟您的 QR 碼即可。", "若還有之前使用的手機，也可以用在「{transfer}」建立的代碼重新開啟您的 QR 碼。若都沒有，請從「{find_account}」請工作人員確認。"],
			["文字太小或模糊時", "文字大小一開始會跟隨手機的文字大小設定。請到「{settings}」的「{font}」，關閉「{system}」後，就能自行選擇 75% 到 250% 的大小。", "在「{settings}」的「{display}」開啟「{contrast}」，文字會更清楚。"]
		],
		faq: [
			["家人可以一起簽到嗎？", "連結家人後，用一個人的 QR 碼就能一起簽到。"],
			["QR 碼裡有個人資料嗎？", "不含姓名與電話號碼。"],
			["沒有手機怎麼辦？", "請向工作人員說明。"],
			["姓名或電話號碼變更時怎麼辦？", "請到「{settings}」的「{account}」，點「{edit}」修改後送出。工作人員核准後就會變更。"],
			["我想刪除自己的資料。", "請到「{settings}」的「{account}」，點「{delete}」。工作人員確認後，資料會移至垃圾桶，並在 30 天後永久刪除。處理前，您可以撤回申請。"]
		]
	},
	"zh-CN": {
		title: "天胜 QR 使用方法",
		lead: "按顺序说明，第一次来的朋友也能轻松跟着做。请看着图片一步一步进行。",
		tip: "小提示", start: "起始页面", alt: "{title}的页面图片", faq_title: "常见问题",
		submit: "登记并获取二维码",
		steps: [
			["登记", "请点击“{register}”。输入姓名和出生日期，并选择所属教会。勾选两项必选同意后，再点击“{submit}”。", "未满 14 岁者，请填写监护人的姓名、电话号码和关系，并由监护人同意。"],
			["等候工作人员批准", "登记完成后会立即显示您的二维码。工作人员批准后即可用于签到。您也可以在礼拜堂入口出示二维码，当场获得批准。", "在“{settings}”的“{notice}”中开启批准通知，批准后就会收到通知。"],
			["在入口出示二维码", "请将您的二维码对准礼拜堂入口的扫描器。", "如果不易读取，请把手机屏幕调亮一些。"],
			["使用场所二维码签到", "如果礼拜场所贴有二维码，请点您二维码页面上的“{place}”，再扫描那个二维码。也可以用手机自带的相机扫描。", "从礼拜开始前 30 分钟到结束为止，都会算作出席。"],
			["确认签到完成", "会显示欢迎语和“{done}”。看到这句话就表示已完成签到。", "如果没有出现，请再扫描一次。"],
			["查看出席日历", "点“{calendar}”，可看到出席日期上的印章。也可以在同一页面选择印章图案。", "如果您来的那天没有印章，请向工作人员说明。"],
			["和家人一起签到", "在“{settings}”的“{account}”中点“{family}”。一位家人创建家庭代码并告知其他人，其他家人请在 10 分钟内，在自己手机的同一页面输入代码，即可关联。选择要一起签到的家人并保存后，用您的一个二维码就能一起签到。", "家人若没有手机，请向工作人员说明。"],
			["选择个人图标", "在“{settings}”的“{account}”中点“{avatar}”，即可选择图片和背景颜色。会显示给家人和工作人员，也会出现在入口的欢迎页面上。", "如果不选择，就会显示姓名的第一个字。"],
			["添加到主屏幕", "按照“{settings}”中“{home}”的步骤设置后，就能像 App 一样一点就开。事先准备好，没有网络也能显示您的二维码。", "iPhone 请从主屏幕的新图标打开，再登录一次。"],
			["更换手机时", "更换手机前，请在“{settings}”的“{account}”中关联 Kakao 或 Google 账号，或登记“{passkey}”。在新手机点“{login}”，用该方式重新打开您的二维码即可。", "如果有旧手机，也可以用在“{transfer}”中创建的代码重新打开您的二维码。都没有的话，请在“{find_account}”中请求工作人员确认。"],
			["文字太小或模糊时", "文字大小最初会跟随手机的文字大小设置。在“{settings}”的“{font}”中关闭“{system}”后，可自行选择 75% 到 250% 的大小。", "在“{settings}”的“{display}”中开启“{contrast}”，文字会更清晰。"]
		],
		faq: [
			["家人可以一起签到吗？", "关联家人后，用一个人的二维码就能一起签到。"],
			["二维码里有个人信息吗？", "不含姓名和电话号码。"],
			["没有手机怎么办？", "请向工作人员说明。"],
			["姓名或电话号码变更了怎么办？", "在“{settings}”的“{account}”中点“{edit}”，修改后提交。工作人员批准后就会更新。"],
			["我想删除自己的信息。", "请在“{settings}”的“{account}”中点“{delete}”。工作人员确认后，信息会移到回收站，并在 30 天后彻底删除。处理前，您可以撤回申请。"]
		]
	},
	"fil": {
		title: "Paano gamitin ang Cheon Seung QR",
		lead: "Sunod-sunod ang mga hakbang para madaling sundan kahit unang beses mo rito. Tingnan ang mga larawan at gawin nang isa-isa.",
		tip: "Tip", start: "Unang page", alt: "Larawan ng screen: {title}", faq_title: "Mga madalas itanong",
		submit: "Magrehistro at kunin ang QR",
		steps: [
			["Magrehistro", "Pindutin ang “{register}”. Ilagay ang iyong pangalan at petsa ng kapanganakan, pagkatapos ay piliin ang simbahang kinabibilangan mo. Lagyan ng tsek ang dalawang kinakailangang pahintulot, saka pindutin ang “{submit}”.", "Kung wala ka pang 14 taong gulang, ilalagay ng guardian mo ang kanyang pangalan, numero ng telepono at kaugnayan sa iyo, at papayag siya."],
			["Hintayin ang pag-apruba", "Lalabas agad ang QR mo pagkatapos magrehistro. Magagamit mo ito sa attendance kapag inaprubahan ng staff. Puwede mo ring ipakita ang QR sa pasukan ng kapilya para maaprubahan doon mismo.", "I-on ang abiso sa “{settings}” > “{notice}” para malaman mo kapag naaprubahan na."],
			["Ipakita ang QR sa pasukan", "Itapat ang QR mo sa scanner sa pasukan ng kapilya.", "Kung hindi mabasa, pataasin nang kaunti ang liwanag ng screen ng cellphone."],
			["Mag-attendance gamit ang QR ng lugar", "Kung may QR sa lugar ng pagsamba, pindutin ang “{place}” sa screen ng QR mo at i-scan ang QR na naroon. Puwede mo ring gamitin ang camera ng cellphone.", "Ituturing na attendance ang pag-scan mula 30 minuto bago magsimula ang pagsamba hanggang matapos ito."],
			["Tiyaking naka-check in ka", "Lalabas sa cellphone ang pagbati at “{done}”. Kapag nakita mo ito, naitala na ang attendance mo.", "Kung hindi lumabas, i-scan muli."],
			["Tingnan ang kalendaryo", "Pindutin ang “{calendar}” para makita ang tatak sa bawat araw na dumalo ka. Puwede ka ring pumili ng larawan ng tatak sa screen ding iyon.", "Kung walang tatak ang araw na pumunta ka, sabihin sa staff."],
			["Mag-attendance kasama ang pamilya", "Sa “{settings}” > “{account}”, pindutin ang “{family}”. Isang kapamilya ang gagawa ng family code at ibibigay ito sa iba. Ilagay ito ng ibang kapamilya sa kaparehong screen sa cellphone nila sa loob ng 10 minuto para maikonekta kayo. Piliin at i-save ang mga kapamilyang sasabay sa attendance para makapag-attendance kayo gamit ang QR mo.", "Kung walang cellphone ang kapamilya, sabihin sa staff."],
			["Pumili ng larawan sa profile", "Sa “{settings}” > “{account}”, pindutin ang “{avatar}” para pumili ng larawan at kulay ng background. Makikita ito ng pamilya at staff, pati sa welcome screen sa pasukan.", "Kung hindi ka pipili, unang letra ng pangalan mo ang lalabas."],
			["Idagdag sa home screen", "Sundin ang mga hakbang sa “{settings}” > “{home}” para mabuksan ito sa isang pindot na parang app. Kapag naihanda na, lalabas ang QR mo kahit walang internet.", "Sa iPhone, buksan ito mula sa bagong icon sa home screen at mag-login ulit."],
			["Kapag nagpalit ng cellphone", "Bago magpalit, ikonekta ang Kakao o Google account sa “{settings}” > “{account}”, o magrehistro ng “{passkey}”. Sa bagong cellphone, pindutin ang “{login}” at gamitin ang paraang iyon para buksan ulit ang QR mo.", "Kung nasa iyo pa ang dati mong cellphone, puwede rin ang code na ginawa sa “{transfer}”. Kung wala ni isa sa mga ito, gamitin ang “{find_account}” para humingi ng kumpirmasyon sa staff."],
			["Kapag maliit o malabo ang letra", "Sa umpisa, sumusunod ang laki ng letra sa setting ng cellphone mo. Sa “{settings}” > “{font}”, i-off ang “{system}” para ikaw ang pumili ng laki mula 75% hanggang 250%.", "Sa “{settings}” > “{display}”, i-on ang “{contrast}” para mas luminaw ang letra."]
		],
		faq: [
			["Puwede bang mag-attendance nang sabay-sabay ang pamilya?", "Oo. Kapag nakakonekta ang pamilya, sabay-sabay kayong makaka-check in gamit ang QR ng isa."],
			["May personal na impormasyon ba sa QR?", "Walang pangalan o numero ng telepono rito."],
			["Paano kung wala akong cellphone?", "Magsabi sa staff."],
			["Paano kung magbago ang pangalan o numero ng cellphone ko?", "Sa “{settings}” > “{account}”, pindutin ang “{edit}”, baguhin ang impormasyon at ipadala ito. Magbabago ito kapag inaprubahan ng staff."],
			["Gusto kong burahin ang impormasyon ko.", "Sa “{settings}” > “{account}”, pindutin ang “{delete}”. Kapag kinumpirma ng staff, ililipat ito sa Trash at tuluyang buburahin pagkalipas ng 30 araw. Puwede mong bawiin ang kahilingan bago ito maproseso."]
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
			settings: t("menu_settings"), home: t("hs_title"), font: t("settings_font"), system: t("settings_font_system"), find_account: t("mb_find_account"),
			place: t("place_checkin_open"), account: t("account_title"), family: t("family_open"), avatar: t("pi_title"), passkey: t("bio_title"), transfer: t("claim_title"),
			notice: t("settings_notice"), display: t("settings_mode_contrast"), contrast: t("settings_contrast"), edit: t("profile_edit_title"), delete: t("delete_open")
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
			group.append(make("dt", "", fill(pair[0])), make("dd", "", fill(pair[1])));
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
