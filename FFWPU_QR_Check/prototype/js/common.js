// 공통 동작: 언어(6개), 글자 크기, 화면 모드, 편의 설정, 천력, 환영 음성,
// 생체인증(WebAuthn) 자리, 축복·구역 선택지를 모든 페이지에 똑같이 적용합니다.
// 번역 문구는 예전 React 시제품(지금은 지움)의 i18n.ts에서 옮겨 온 뒤 이 파일에서 관리하는
// 6개 언어 문구를 가져왔고, 홈·스캐너·설정 주요 UI 문구를 같은 형식으로 더했습니다.
// 한국어(ko)가 기본값이며, 없는 문구는 한국어로 돌아갑니다.
var i18n = {
	"ko": {
		"pass_title": "디지털 출석 패스",
		"show_qr": "아래 QR 코드를 스캐너에 보여 주세요.",
		"brightness_hint": "잘 인식되지 않으면 화면 밝기를 높여 주세요.",
		"qr_label": "{name}님의 출석 QR 코드",
		"menu_stamp": "출석 도장",
		"menu_stamp_hint": "출석한 날 달력에 찍히는 도장을 고르세요. 행사에 따로 정해진 도장이 있으면 그 도장이 찍힙니다.",
		"close": "닫기",
		"welcome_done": "출석이 완료되었습니다.",
		"welcome_duplicate": "오늘은 이미 출석하셨어요.",
		"welcome_count": "오늘로 {count}번째 출석입니다.",
		"listen_again": "환영 인사 다시 듣기",
		"calendar_open": "출석 달력",
		"calendar_prev": "이전 달",
		"calendar_next": "다음 달",
		"welcome_companions": "가족 {names}도 함께 출석했어요.",
		"find_title": "로그인",
		"find_lead": "등록할 때 적은 이름과, 휴대폰 번호 끝 4자리 또는 생년월일을 입력해 주세요.",
		"find_name": "이름",
		"find_phone": "휴대폰 번호 끝 4자리",
		"find_phone_hint": "숫자 4자리 (예: 010-1234-5678이면 5678)",
		"find_submit": "찾기",
		"find_error_title": "맞는 정보를 찾지 못했어요.",
		"find_error_body": "이름과 번호를 다시 확인해 주세요.",
		"find_attempts_left": "남은 시도 {count}회",
		"find_method_legend": "어떻게 찾을까요?",
		"find_method_phone": "휴대폰 번호 끝 4자리",
		"find_method_birth": "생년월일",
		"find_birth_legend": "생년월일",
		"find_birth_invalid": "생년월일을 숫자 8자리로 바르게 입력해 주세요. 예: 19600305",
		"birth_hint": "숫자 8자리 (예: 1960년 3월 5일이면 19600305)",
		"birth_ph": "예: 19600305",
		"find_no_phone_hint": "휴대폰이 없으면 생년월일로 찾을 수 있어요.",
		"claim_title": "패스 옮기기",
		"claim_ok": "패스를 이 휴대폰으로 옮겼어요.",
		"claim_expired": "시간이 지난 코드예요. 담당자에게 새 QR을 부탁해 주세요.",
		"claim_used": "이미 쓴 코드예요. 담당자에게 새 QR을 부탁해 주세요.",
		"claim_unknown": "맞는 코드가 없어요. 담당자에게 다시 부탁해 주세요.",
		"find_name_required": "이름을 입력해 주세요.",
		"find_phone_invalid": "숫자 4자리를 입력해 주세요.",
		"find_many": "같은 정보로 등록된 분이 여러 명이에요. 안내 데스크 담당자에게 말씀해 주세요.",
		"label_group": "소속",
		"label_gender": "성별 (선택)",
		"gender_none": "선택 안 함",
		"gender_male": "남성",
		"gender_female": "여성",
		"label_citizen_no": "천일국 국민증번호 (선택)",
		"citizen_no_now": "지금 번호: {number}. 바꿀 때만 적어 주세요.",
		"label_church": "소속 교회",
		"church_other": "목록에 없는 교회(직접 입력)",
		"church_name": "교회 이름",
		"church_required": "교회 이름을 입력해 주세요.",
		"type_in": "직접 입력",
		"group_name": "부서 이름",
		"position_name": "직함 이름",
		"group_required": "부서 이름을 입력해 주세요.",
		"guardian_title": "보호자",
		"guardian_lead": "만 14세 미만은 보호자가 함께 적고 동의해 주세요.",
		"guardian_name": "보호자 이름",
		"guardian_phone": "보호자 전화번호",
		"guardian_relation": "아이와의 관계",
		"relation_father": "아버지",
		"relation_mother": "어머니",
		"relation_grand": "할아버지·할머니",
		"guardian_consent": "보호자로서 아이의 개인정보와 민감정보(종교 활동) 수집·이용에 동의합니다. (필수)",
		"guardian_required": "보호자의 이름, 전화번호, 관계를 적고 동의에 체크해 주세요.",
		"label_blessing": "축복",
		"lock_body": "{count}번 연속 맞지 않아 {seconds}초 동안 찾기를 멈췄어요. 개인정보 보호를 위한 조치입니다.",
		"attendance_count": "누적 출석 {count}회",
		"boost_on": "QR을 보는 동안 화면이 꺼지지 않아요.",
		"boost_low_battery": "배터리가 부족해 밝기를 올리지 않았어요.",
		"menu_language": "언어",
		"menu_font_size": "글자 크기",
		"menu_font_system": "기기에 맞춤",
		"menu_font_family": "글꼴",
		"menu_color_mode": "화면 모드",
		"color_mode_system": "기기 설정 따르기",
		"color_mode_light": "밝게",
		"color_mode_dark": "어둡게",
		"menu_convenience": "편의 설정",
		"auto_open_pass": "앱을 열면 바로 QR 보기",
		"boost_brightness": "QR을 볼 때 화면을 가장 밝게 (배터리 20% 이상일 때)",
		"vibration": "출석되면 진동으로 알리기",
		"font_family_ud": "알아보기 쉬운 글꼴 (기본)",
		"font_family_pretendard": "프리텐다드",
		"back": "이전",
		"pass_label": "디지털 출석 패스",
		"greeting": "{name}님",
		"onboard_heading": "QR 코드만 보여 주면 출석이 끝나요",
		"onboard_lead": "처음 한 번만 준비하면 됩니다. 어떤 경우인지 골라 주세요.",
		"skip": "본문으로 건너뛰기",
		"demo_badge": "천승 QR 시제품 · 데모 데이터",
		"menu_label": "주 메뉴",
		"side_menu": "옆 메뉴",
		"menu_home": "처음",
		"menu_visitor": "내 출석 QR",
		"menu_scanner": "QR 스캔",
		"menu_admin": "출석 관리",
		"menu_settings": "설정",
		"app_switch": "앱 바꾸기",
		"am_title": "내 계정",
		"am_none": "로그인하지 않았습니다",
		"am_none_hint": "로그인하면 이 기기에서 내 QR을 쓸 수 있습니다.",
		"am_member_hint": "이 기기에 로그인됨",
		"am_demo": "시연 중",
		"am_demo_hint": "예시 정보를 보고 있습니다.",
		"am_demo_end": "시연 끝내기",
		"am_social": "소셜 로그인 연결",
		"am_login": "로그인",
		"am_register": "처음 등록하기",
		"am_admin_login": "관리자 로그인",
		"am_admin_account": "내 관리자 계정",
		"am_logout": "로그아웃",
		"am_logout_title": "로그아웃할까요?",
		"am_logout_body": "이 기기에서 내 QR이 사라집니다. 다시 쓰려면 등록해 둔 패스키, 연결해 둔 카카오·Google 계정, 다른 기기에서 만든 옮기기 코드가 필요합니다. 모두 없으면 담당자의 확인을 받아야 합니다.",
		"am_cancel": "취소",
		"app_member": "식구님 앱",
		"app_scanner": "스캐너 앱",
		"app_admin": "관리자 웹", "app_demo": "시연 안내",
		"calendar_caption": "{month} 출석 달력", "stamp_changed": "출석 도장을 {name}(으)로 바꿨습니다. 행사 도장이 지정된 날에는 해당 도장이 찍힙니다.",
		"stamp_cheonilguk": "천일국", "stamp_ffwpu": "가정연합", "stamp_ffwpu_purple": "가정연합 보라색", "stamp_ffwpu_gold_purple": "가정연합 금색·보라색", "stamp_ffwpu_gold": "가정연합 금색", "stamp_ffwpu_gold_blue": "가정연합 금색·파란색", "stamp_ffwpu_blue": "가정연합 파란색", "stamp_ffwpu_green": "가정연합 초록색", "stamp_ffwpu_contrast": "가정연합 고대비",
		"month_prev": "이전 달", "month_next": "다음 달", "page_title": "{name} · 천승 QR", "cheon_label": "천력 {date}", "cheon_year": "{year}년 {date}", "cheon_day": "{month}월 {day}일", "cheon_leap": "윤",
		"toast_close": "누르면 닫힙니다", "home_link": "홈으로", "app_label_member": "식구님",
		"app_label_scanner": "스캐너",
		"app_label_admin": "관리자",
		"scan_stage_off": "카메라가 꺼져 있습니다. 아래 ‘카메라 켜기’를 눌러 주세요.",
		"footer": "시제품이라 실제 개인정보는 입력하지 마세요.",
		"intro_title": "QR 하나로 끝나는 예배 출석", "intro_guide": "이용 방법 보기",
		"intro_lead": "예배당 입구에서 휴대폰의 내 QR을 보여 주세요. 이름을 적거나 줄을 서서 확인할 필요가 없습니다.",
		"intro_register": "처음 등록하기",
		"intro_login": "로그인",
		"intro_free": "앱을 설치하지 않아도 이 화면에서 바로 쓸 수 있습니다.",
		"intro_how": "이렇게 씁니다",
		"intro_step1": "한 번 등록",
		"intro_step1_d": "이름과 생년월일 등을 입력합니다. 처음 한 번만 하면 됩니다.",
		"intro_step2": "QR 보여 주기",
		"intro_step2_d": "예배당 입구의 스캐너에 내 QR을 비춥니다.",
		"intro_step3": "출석 완료",
		"intro_step3_d": "화면에 환영 인사가 나오고 달력에 도장이 찍힙니다.",
		"intro_feat": "이런 점이 편합니다",
		"intro_f_cal": "출석 도장 달력",
		"intro_f_cal_d": "출석한 날과 참석한 행사를 달력에서 봅니다.",
		"intro_f_family": "가족과 함께",
		"intro_f_family_d": "연결해 둔 가족의 출석을 한 번에 할 수 있습니다.",
		"intro_f_off": "인터넷이 끊겨도",
		"intro_f_off_d": "한 번 열어 둔 내 QR은 인터넷이 없어도 보여 줄 수 있습니다.",
		"intro_f_login": "휴대폰을 바꿔도",
		"intro_f_login_d": "카카오나 Google 계정을 연결해 두면 새 휴대폰에서 바로 로그인합니다.",
		"intro_f_size": "보기 편한 화면",
		"intro_f_size_d": "글자 크기와 대비, 6개 언어를 고를 수 있습니다.",
		"intro_f_privacy": "개인정보 보호",
		"intro_f_privacy_d": "QR에는 이름이나 전화번호가 들어 있지 않습니다.",
		"intro_privacy_link": "개인정보 처리방침",
		"intro_end": "이번 예배부터 QR로 출석하세요",
		"intro_end_d": "전에 등록하셨다면 로그인만 하면 됩니다.",
		"intro_card": "내 출석 QR",
		"intro_card_ok": "출석이 완료되었습니다",
		"home_title": "천승 QR 시제품",
		"home_lead": "내 출석 QR, QR 스캔, 출석 관리를 한눈에 보여 주는 시제품입니다.",
		"home_visitor_desc": "예배당 입구에서 보여 주실 QR과 출석 도장을 확인합니다.",
		"home_scanner_desc": "QR을 읽어 출석을 확인합니다. 시험 스캔도 할 수 있습니다.",
		"home_admin_desc": "명단, 통계, 미출석자, 주간 출석표와 승인 절차를 확인합니다.",
		"home_settings_desc": "언어, 글자 크기, 화면 모드를 바꿉니다.",
		"home_field": "현장 도구",
		"home_field_desc": "장소 QR과 큰 글씨 안내를 확인합니다.",
		"visitor_lead": "예배당 입구에서 위 QR 코드를 보여 주세요. QR 코드는 30초마다 바뀌므로 캡처한 화면은 사용할 수 없습니다. QR 코드에는 개인정보가 담기지 않습니다.",
		"visitor_select": "데모 패스 선택",
		"visitor_stamps": "출석 달력",
		"visitor_stamps_desc": "출석한 날에 도장이 찍혀 있습니다.",
		"visitor_stamp_choice": "출석 도장 고르기",
		"scanner_lead": "열면 카메라가 바로 켜집니다. QR을 비춰 주세요. 카메라가 없으면 시험 스캔으로 확인할 수 있습니다.",
		"scanner_event": "행사",
		"scanner_demo_person": "시험 삼아 출석 처리할 분",
		"scanner_demo_button": "시험 스캔",
		"scanner_camera_button": "카메라 켜기",
		"scanner_camera_off": "카메라 끄기",
		"admin_lead": "전화번호는 일부만 보여 줍니다. CSV 파일에도 전화번호는 넣지 않습니다.",
		"admin_csv": "CSV 내려받기",
		"admin_reset": "데모 데이터 초기화",
		"admin_name": "이름",
		"admin_birth": "생년월일",
		"admin_phone": "전화번호",
		"admin_status": "상태",
		"admin_count": "누적 출석",
		"admin_register": "새로 등록",
		"admin_register_button": "등록하기",
		"settings_lead": "바꿀 항목을 눌러 주세요.",
		"settings_list_label": "설정 항목",
		"settings_back": "설정",
		"settings_language": "언어",
		"settings_font": "글자 크기",
		"settings_font_system": "기기에 맞춤",
		"settings_font_family": "글꼴",
		"settings_font_ud": "KoddiUD 온고딕",
		"font_family_system": "시스템 글꼴 (기기 기본)",
		"font_group_basic": "기본",
		"font_group_korean": "한글 글꼴",
		"font_group_latin": "영문 글꼴 (한글은 기본 글꼴로 표시)",
		"font_group_japanese": "일본어 글꼴 (한글은 기본 글꼴로 표시)",
		"font_preview_title": "미리 보기",
		"font_preview_text": "가나다라 천원궁 천승대교회 ABC 123",
		"font_size_note": "처음 고르면 글꼴 파일 {size}MB를 받습니다. 모바일 데이터에서는 시간이 걸릴 수 있습니다.",
		"font_loading": "글꼴을 받는 중입니다…",
		"settings_mode": "화면 모드",
		"settings_mode_contrast": "화면 모드·대비",
		"language_confirm_title": "언어를 바꿀까요?",
		"language_confirm_text": "화면의 글자가 {language}(으)로 바뀝니다.",
		"language_apply": "바꾸기",
		"settings_contrast": "대비 높이기",
		"settings_contrast_hint": "글자와 배경의 차이를 7:1 이상으로 높이고, 버튼과 입력 칸에 테두리를 넣습니다.",
		"settings_contrast_device": "기기 설정에서 대비 증가가 켜져 있어 늘 적용됩니다.",
		"settings_mode_system": "기기 설정 따르기",
		"settings_mode_light": "밝게",
		"settings_mode_dark": "어둡게",
		"settings_notice": "알림",
		"settings_access": "QR 보기·진동",
		"settings_group_display": "화면",
		"account_title": "내 정보·보안",
		"account_lead": "내 정보와 로그인 방법을 이곳에서 관리합니다.",
		"profile_edit_title": "내 정보 수정",
		"pi_title": "프로필 그림",
		"account_group_personal": "개인 정보",
		"account_group_security": "로그인·보안",
		"account_group_family": "가족",
		"account_group_data": "데이터·개인정보",
		"account_open_hint": "이름·소속·생체인증·가족·삭제 요청",
		"label_name": "이름",
		"find_open": "로그인",
		"family_open": "가족 동반 출석",
		"delete_open": "내 정보 삭제 요청",
		"settings_theme_color": "테마 색",
		"theme_name_default": "천심원 퍼플(기본)",
		"theme_name_ffwpugreen": "가정연합 그린",
		"theme_name_hjblue": "HJ 포인트 블루",
		"theme_name_sunmoonred": "선문대학교 레드",
		"theme_name_sunmoongreen": "선문대학교 그린",
		"theme_name_gapyeongblue": "가평군 블루",
		"theme_name_gapyeonggreen": "가평군 그린",
		"theme_name_gapyeonggray": "가평군 그레이",
		"theme_name_govblue": "정부 청색",
		"theme_name_govred": "정부 적색",
		"theme_name_govgray": "정부 회색",
		"theme_name_taegeukred": "태극기 빨강",
		"theme_name_taegeukblue": "태극기 파랑",
		"theme_name_purewhite": "순백색",
		"theme_name_pureblack": "순흑색",
		"theme_color_title": "테마 색",
		"theme_color_lead": "앱의 강조 색을 바꿉니다. 고른 색은 내 계정에 저장되어 로그인한 기기마다 똑같이 보입니다. 고르지 않으면 교회가 정한 색을 씁니다.",
		"theme_color_login": "로그인하면 테마 색을 고를 수 있습니다. 로그인하기 전에는 교회가 정한 색으로 보입니다.",
		"theme_color_church": "교회 지정 색",
		"color_red": "빨강",
		"color_orange": "주황",
		"color_yellow": "노랑",
		"color_lime": "연두",
		"color_green": "초록",
		"color_teal": "청록",
		"color_sky": "하늘색",
		"color_blue": "파랑",
		"color_indigo": "남색",
		"color_purple": "보라",
		"color_magenta": "자주",
		"color_pink": "분홍",
		"color_brown": "갈색",
		"color_gray": "회색",
		"color_white": "흰색",
		"color_black": "검정",
		"color_dark": "진한 {color}",
		"color_light": "연한 {color}",
		"theme_color_custom": "직접 고르기",
		"theme_color_code": "색 코드",
		"theme_color_saved": "테마 색을 바꿨습니다.",
		"theme_color_invalid": "색 코드는 #1B3A6B처럼 # 뒤에 여섯 자리로 입력해 주세요.",
		"moved_notice": "이 설정은 「설정 › 내 정보·보안」으로 옮겼습니다.",
		"settings_group_attend": "QR·출석",
		"settings_group_security": "보안",
		"settings_group_help": "도움말·개인정보",
		"settings_privacy": "개인정보 처리방침",
		"settings_on": "켜짐",
		"settings_off": "꺼짐",
		"settings_auto_open": "실행 시 QR 바로 보기",
		"settings_boost": "QR 볼 때 화면 밝게",
		"settings_vibration": "출석 시 진동",
		"settings_font_hint": "75%부터 250%까지 5%씩 조절할 수 있습니다.",
		"settings_font_preview": "미리 보기: 천원궁 천승대교회 예배 안내",
		"settings_saved": "설정을 저장했습니다.",
		"font_reset": "글자 크기 초기화",
		"guide_open": "이용 안내",
		"cheonryeok_today": "{date}",
		"bio_title": "생체인증",
		"pk_intro": "지문이나 얼굴, 화면 잠금 번호로 로그인합니다. 등록해 두시면 내 QR이 사라져도 다시 열 수 있습니다. 지문과 얼굴 정보는 기기 밖으로 나가지 않습니다.",
		"pk_empty": "등록된 패스키가 없습니다.",
		"pk_default": "패스키",
		"pk_added_at": "등록 {time}",
		"pk_used_at": "마지막 사용 {time}",
		"pk_never": "없음",
		"pk_label": "기기 이름 (선택)",
		"pk_label_hint": "예: 내 휴대폰",
		"pk_add": "이 기기에 패스키 등록",
		"pk_added": "「{name}」 패스키를 등록했습니다. 다음부터 「패스키로 로그인」을 누르세요.",
		"pk_remove": "삭제",
		"pk_remove_aria": "{name} 삭제",
		"pk_confirm": "「{name}」를 삭제할까요? 이 패스키로는 더 이상 로그인할 수 없습니다.",
		"pk_removed": "패스키를 삭제했습니다.",
		"pk_unsupported": "이 브라우저는 패스키를 지원하지 않습니다. 다른 방법으로 로그인해 주세요.",
		"pk_unsupported_button": "패스키 미지원 브라우저",
		"pk_church_off": "교회에서 패스키 로그인을 쓰지 않습니다. 소유자가 「관리자 계정」에서 켤 수 있습니다.",
		"pk_need_login": "로그인하신 뒤에 패스키를 등록할 수 있습니다.",
		"pk_demo": "시연이라 실제로 저장하지 않습니다.",
		"pk_login": "패스키로 로그인",
		"pk_login_body": "「생체인증」에서 지문이나 얼굴을 등록해 두셨다면 바로 로그인할 수 있습니다.",
		"pk_not_linked": "등록된 패스키가 아니거나 확인하지 못했습니다. 다른 방법으로 로그인해 주세요.",
		"pk_cancelled": "패스키 사용을 취소했거나 시간이 지났습니다. 다시 시도해 주세요.",
		"pk_exists": "이 기기에는 이미 패스키가 등록되어 있습니다.",
		"pk_bad_address": "이 주소에서는 패스키를 쓸 수 없습니다.",
		"pk_failed": "패스키를 쓰지 못했습니다.",
		"place_checkin_open": "장소 QR로 출석",
		"find_found": "{name}님의 패스를 찾았습니다.",
		"claim_issue": "옮기기 코드 발급",
		"claim_issue_hint": "새 휴대폰의 「로그인」 화면에 아래 코드를 10분 안에 입력하면 패스를 옮길 수 있습니다. 코드는 한 번만 쓸 수 있습니다.",
		"claim_input_label": "옮기기 코드 입력",
		"claim_issued": "코드를 발급했습니다. {time}까지 유효합니다.",
		"family_title": "가족 동반 출석",
		"family_desc": "아기처럼 혼자 출석하기 어려운 가족을 고르면, 엄마·아빠 QR을 스캔할 때 그 가족도 같은 행사에 출석 처리됩니다.",
		"family_save": "가족 동반 저장",
		"family_saved": "가족 동반 출석을 저장했습니다.",
		"blessing_zone_title": "축복·구역 입력",
		"zone_label": "구역",
		"zone_none": "구역 안 고름",
		"not_chosen": "안 고름",
		"blessing_blessed": "축복가정",
		"blessing_none": "미축복",
		"blessing_peace": "평화대사",
		"blessing_guest": "아직 식구 아님",
		"blessing_status": "식구 여부",
		"generation_label": "세대",
		"generation_1": "1세",
		"generation_2": "2세",
		"generation_3": "3세",
		"generation_4": "4세",
		"save": "저장",
		"saved": "저장했습니다.",
		"profile_request": "수정 요청 보내기",
		"profile_phone_now": "지금 번호: {phone}. 바꿀 때만 새 번호를 입력하세요.",
		"profile_phone_none": "등록된 번호가 없습니다. 예: 010-1234-5678",
		"profile_request_hint": "바꾼 내용은 관리자가 승인한 뒤에 반영됩니다.",
		"change_sent": "수정 요청을 보냈습니다. 관리자가 승인하면 반영됩니다.",
		"change_no_changes": "바뀐 내용이 없습니다.",
		"change_withdrawn": "지금 정보와 같아 이전 수정 요청을 취소했습니다.",
		"change_pending": "승인을 기다리는 수정 요청",
		"change_approved": "최근 수정 요청이 승인되어 반영되었습니다.",
		"change_rejected": "최근 수정 요청은 반영되지 않았습니다.",
		"change_reason": "사유: {reason}",
		"change_cancel": "요청 취소",
		"change_canceled": "수정 요청을 취소했습니다.",
		"change_requested_at": "요청 시각: {time}",
		"auto_mode": "자동 모드 (연속 스캔)",
		"auto_mode_hint": "자동 모드에서는 출석 처리 뒤에도 카메라가 켜진 채 다음 QR을 기다립니다. 끄면 한 번 처리한 뒤 카메라가 꺼집니다.",
		"auto_ready": "다음 QR을 비춰 주세요. (연속 스캔 {count}건 처리)",
		"stamp_logo": "기본 도장",
		"stamp_choice_current": "고른 도장",
		"field_title": "현장 도구"
	},
	"en": {
		"pass_title": "Digital Attendance Pass",
		"show_qr": "Please show this QR code to the scanner.",
		"brightness_hint": "If it doesn't scan, turn up your screen brightness.",
		"qr_label": "Attendance QR code for {name}",
		"menu_stamp": "Attendance stamp",
		"menu_stamp_hint": "Choose the stamp for days you attend. If an event has its own stamp, that one is used.",
		"close": "Close",
		"welcome_done": "You're checked in.",
		"welcome_duplicate": "You've already checked in today.",
		"welcome_count": "This is check-in number {count}.",
		"listen_again": "Play welcome message again",
		"calendar_open": "Attendance calendar",
		"calendar_prev": "Previous month",
		"calendar_next": "Next month",
		"welcome_companions": "{names} also checked in with you.",
		"find_title": "Log in",
		"find_lead": "Enter the name you registered with, plus the last 4 digits of your phone or your date of birth.",
		"find_name": "Name",
		"find_phone": "Last 4 digits of phone",
		"find_phone_hint": "4 digits (e.g. 5678 for 010-1234-5678)",
		"find_submit": "Find",
		"find_error_title": "We couldn't find a match.",
		"find_error_body": "Please check your name and number.",
		"find_attempts_left": "{count} tries left",
		"find_method_legend": "How would you like to find it?",
		"find_method_phone": "Last 4 digits of your phone",
		"find_method_birth": "Date of birth",
		"find_birth_legend": "Date of birth",
		"find_birth_invalid": "Please enter a valid date of birth as 8 digits, for example 19600305.",
		"birth_hint": "8 digits: year, month, day (for example, 19600305 for March 5, 1960)",
		"birth_ph": "e.g. 19600305",
		"find_no_phone_hint": "No phone? You can use your date of birth.",
		"claim_title": "Move pass",
		"claim_ok": "Your pass is now on this phone.",
		"claim_expired": "This code has expired. Please ask a staff member for a new QR.",
		"claim_used": "This code was already used. Please ask a staff member for a new QR.",
		"claim_unknown": "Code not found. Please ask a staff member again.",
		"find_name_required": "Please enter your name.",
		"find_phone_invalid": "Please enter 4 digits.",
		"find_many": "More than one person matches. Please ask at the help desk.",
		"label_group": "Group",
		"label_gender": "Gender (optional)",
		"gender_none": "Prefer not to say",
		"gender_male": "Male",
		"gender_female": "Female",
		"label_citizen_no": "Cheon Il Guk citizen number (optional)",
		"citizen_no_now": "Current: {number}. Type only to change it.",
		"label_church": "Home church",
		"church_other": "Not listed (type the name)",
		"church_name": "Church name",
		"church_required": "Please enter the church name.",
		"type_in": "Type it in",
		"group_name": "Department name",
		"group_required": "Please enter the department name.",
		"guardian_title": "Guardian",
		"guardian_lead": "For children under 14, a guardian must fill this in and give consent.",
		"guardian_name": "Guardian's name",
		"guardian_phone": "Guardian's phone number",
		"guardian_relation": "Relationship to the child",
		"relation_father": "Father",
		"relation_mother": "Mother",
		"relation_grand": "Grandparent",
		"guardian_consent": "As the guardian, I consent to the collection and use of the child's personal and sensitive (religious activity) information. (Required)",
		"guardian_required": "Enter the guardian's name, phone number and relationship, then check the consent box.",
		"label_blessing": "Blessing",
		"lock_body": "After {count} misses in a row, search is paused for {seconds} seconds to protect personal information.",
		"attendance_count": "{count} check-ins so far",
		"boost_on": "Your screen stays on while the QR is shown.",
		"boost_low_battery": "Battery is low, so brightness wasn't raised.",
		"menu_language": "Language",
		"menu_font_size": "Text size",
		"menu_font_system": "Match device",
		"menu_font_family": "Font",
		"menu_color_mode": "Display mode",
		"color_mode_system": "Match device",
		"color_mode_light": "Light",
		"color_mode_dark": "Dark",
		"menu_convenience": "Convenience",
		"auto_open_pass": "Show the QR as soon as the app opens",
		"boost_brightness": "Max brightness while showing the QR (battery 20% or more)",
		"vibration": "Vibrate when you're checked in",
		"font_family_ud": "Easy-to-read font (default)",
		"font_family_pretendard": "Pretendard",
		"back": "Back",
		"pass_label": "Digital Attendance Pass",
		"greeting": "{name}",
		"onboard_heading": "Just show your QR code to check in",
		"onboard_lead": "You only need to set this up once. Choose what fits you.",
		"skip": "Skip to main content",
		"demo_badge": "Cheon Seung QR prototype · Demo data",
		"menu_label": "Main menu",
		"side_menu": "Sidebar",
		"menu_home": "Home",
		"menu_visitor": "My attendance QR",
		"menu_scanner": "QR scan",
		"menu_admin": "Attendance admin",
		"menu_settings": "Settings",
		"app_switch": "Switch app",
		"am_title": "My account",
		"am_none": "Not logged in",
		"am_none_hint": "Log in to use your QR on this device.",
		"am_member_hint": "Logged in on this device",
		"am_demo": "Demo mode",
		"am_demo_hint": "You are viewing sample information.",
		"am_demo_end": "End demo",
		"am_social": "Social login",
		"am_login": "Log in",
		"am_register": "Register",
		"am_admin_login": "Admin log in",
		"am_admin_account": "My admin account",
		"am_logout": "Log out",
		"am_logout_title": "Log out?",
		"am_logout_body": "Your QR will be removed from this device. To use it again you need a passkey, a linked Kakao or Google account, or a transfer code from another device. Without any of these, a staff member must confirm you.",
		"am_cancel": "Cancel",
		"app_member": "Member app",
		"app_scanner": "Scanner app",
		"app_admin": "Admin web", "app_demo": "Demo guide",
		"calendar_caption": "Attendance calendar for {month}", "stamp_changed": "Your attendance stamp is now {name}. The event stamp will be used on days when one is assigned.",
		"stamp_cheonilguk": "Cheon Il Guk", "stamp_ffwpu": "Family Federation", "stamp_ffwpu_purple": "Family Federation (purple)", "stamp_ffwpu_gold_purple": "Family Federation (gold and purple)", "stamp_ffwpu_gold": "Family Federation (gold)", "stamp_ffwpu_gold_blue": "Family Federation (gold and blue)", "stamp_ffwpu_blue": "Family Federation (blue)", "stamp_ffwpu_green": "Family Federation (green)", "stamp_ffwpu_contrast": "Family Federation (high contrast)",
		"month_prev": "Previous month", "month_next": "Next month", "page_title": "{name} · Cheon Seung QR", "cheon_label": "Heavenly Calendar {date}", "cheon_year": "year {year} {date}", "cheon_day": "{month}/{day}", "cheon_leap": "leap ",
		"toast_close": "Tap to close", "home_link": "Home", "app_label_member": "Member",
		"app_label_scanner": "Scanner",
		"app_label_admin": "Admin",
		"scan_stage_off": "The camera is off. Tap “Turn on camera” below.",
		"footer": "Prototype: please do not enter real personal information.",
		"intro_title": "Worship attendance with a single QR", "intro_guide": "See how it works",
		"intro_lead": "Show the QR on your phone at the entrance. No sign-in sheet to fill out and no waiting to be checked off.",
		"intro_register": "Register",
		"intro_login": "Log in",
		"intro_free": "Works right here in your browser. No app to install.",
		"intro_how": "How it works",
		"intro_step1": "Register once",
		"intro_step1_d": "Enter your name, date of birth and a few details. You only do this once.",
		"intro_step2": "Show your QR",
		"intro_step2_d": "Hold your QR up to the scanner at the entrance.",
		"intro_step3": "You're checked in",
		"intro_step3_d": "A welcome message appears and the day is stamped on your calendar.",
		"intro_feat": "What makes it easy",
		"intro_f_cal": "Attendance calendar",
		"intro_f_cal_d": "See the days you came and the events you attended.",
		"intro_f_family": "Together with family",
		"intro_f_family_d": "Check in the family members you have linked, all at once.",
		"intro_f_off": "Even without internet",
		"intro_f_off_d": "Once opened, your QR can be shown offline.",
		"intro_f_login": "When you change phones",
		"intro_f_login_d": "Link a Kakao or Google account and log straight in on your new phone.",
		"intro_f_size": "Easy to read",
		"intro_f_size_d": "Choose the text size, contrast and one of 6 languages.",
		"intro_f_privacy": "Your privacy",
		"intro_f_privacy_d": "The QR never contains your name or phone number.",
		"intro_privacy_link": "Privacy policy",
		"intro_end": "Use your QR from the next service",
		"intro_end_d": "Already registered? Just log in.",
		"intro_card": "My attendance QR",
		"intro_card_ok": "You're checked in",
		"home_title": "Cheon Seung QR prototype",
		"home_lead": "A prototype showing your attendance QR, QR scanning, and attendance admin at a glance.",
		"home_visitor_desc": "See the QR to show at the entrance and your attendance stamps.",
		"home_scanner_desc": "Scan a QR to check attendance. Test scans are available.",
		"home_admin_desc": "See the roster, statistics, absentees, weekly table, and approvals.",
		"home_settings_desc": "Change language, text size, and display mode.",
		"home_field": "Field tools",
		"home_field_desc": "Place QR and large-text guidance.",
		"visitor_lead": "Please show the QR code above at the church entrance. It changes every 30 seconds, so screenshots cannot be used. It contains no personal information.",
		"visitor_select": "Choose a demo pass",
		"visitor_stamps": "Attendance calendar",
		"visitor_stamps_desc": "Days you attended are stamped.",
		"visitor_stamp_choice": "Choose your attendance stamp",
		"scanner_lead": "The camera turns on as soon as you open this. Point it at a QR. Without a camera, use a test scan.",
		"scanner_event": "Event",
		"scanner_demo_person": "Person for a test check-in",
		"scanner_demo_button": "Test scan",
		"scanner_camera_button": "Turn camera on",
		"scanner_camera_off": "Turn camera off",
		"admin_lead": "Phone numbers are partly hidden and excluded from CSV.",
		"admin_csv": "Download CSV",
		"admin_reset": "Reset demo data",
		"admin_name": "Name",
		"admin_birth": "Date of birth",
		"admin_phone": "Phone",
		"admin_status": "Status",
		"admin_count": "Total check-ins",
		"admin_register": "New registration",
		"admin_register_button": "Register",
		"settings_lead": "Tap an item to change it.",
		"settings_list_label": "Settings items",
		"settings_back": "Settings",
		"settings_language": "Language",
		"settings_font": "Text size",
		"settings_font_system": "Match device",
		"settings_font_family": "Font",
		"settings_font_ud": "KoddiUD OnGothic",
		"font_family_system": "System font (device default)",
		"font_group_basic": "Basic",
		"font_group_korean": "Korean fonts",
		"font_group_latin": "Latin fonts (Korean uses the default font)",
		"font_group_japanese": "Japanese fonts (Korean uses the default font)",
		"font_preview_title": "Preview",
		"font_preview_text": "가나다라 Cheon Won Gung ABC 123",
		"font_size_note": "Choosing this downloads a {size} MB font file the first time. It may take a while on mobile data.",
		"font_loading": "Downloading the font…",
		"settings_mode": "Display mode",
		"settings_mode_contrast": "Display Mode & Contrast",
		"language_confirm_title": "Change language?",
		"language_confirm_text": "The app will be shown in {language}.",
		"language_apply": "Change",
		"settings_contrast": "Increase Contrast",
		"settings_contrast_hint": "Raises text contrast to at least 7:1 and adds borders to buttons and fields.",
		"settings_contrast_device": "Always on because your device is set to increase contrast.",
		"settings_mode_system": "Match device",
		"settings_mode_light": "Light",
		"settings_mode_dark": "Dark",
		"settings_notice": "Notifications",
		"settings_access": "QR display & vibration",
		"settings_group_display": "Display",
		"account_title": "Personal info & security",
		"account_lead": "Manage your information and sign-in methods here.",
		"profile_edit_title": "Edit personal info",
		"pi_title": "Profile picture",
		"account_group_personal": "Personal info",
		"account_group_security": "Sign-in & security",
		"account_group_family": "Family",
		"account_group_data": "Data & privacy",
		"account_open_hint": "Name, group, biometrics, family, deletion",
		"label_name": "Name",
		"find_open": "Log in",
		"family_open": "Family check-in",
		"delete_open": "Request deletion",
		"settings_theme_color": "Theme color",
		"theme_name_default": "Cheonshimwon Purple (default)",
		"theme_name_ffwpugreen": "FFWPU Green",
		"theme_name_hjblue": "HJ Point Blue",
		"theme_name_sunmoonred": "Sun Moon University Red",
		"theme_name_sunmoongreen": "Sun Moon University Green",
		"theme_name_gapyeongblue": "Gapyeong County Blue",
		"theme_name_gapyeonggreen": "Gapyeong County Green",
		"theme_name_gapyeonggray": "Gapyeong County Gray",
		"theme_name_govblue": "Korean Government Blue",
		"theme_name_govred": "Korean Government Red",
		"theme_name_govgray": "Korean Government Gray",
		"theme_name_taegeukred": "Taegukgi Red",
		"theme_name_taegeukblue": "Taegukgi Blue",
		"theme_name_purewhite": "Pure White",
		"theme_name_pureblack": "Pure Black",
		"theme_color_title": "Theme color",
		"theme_color_lead": "Changes the app’s accent color. Your choice is saved to your account and appears on every device where you log in. If you don’t choose one, the church’s color is used.",
		"theme_color_login": "Log in to choose a theme color. Until then, the church’s color is used.",
		"theme_color_church": "Church color",
		"color_red": "Red",
		"color_orange": "Orange",
		"color_yellow": "Yellow",
		"color_lime": "Lime",
		"color_green": "Green",
		"color_teal": "Teal",
		"color_sky": "Sky blue",
		"color_blue": "Blue",
		"color_indigo": "Indigo",
		"color_purple": "Purple",
		"color_magenta": "Magenta",
		"color_pink": "Pink",
		"color_brown": "Brown",
		"color_gray": "Gray",
		"color_white": "White",
		"color_black": "Black",
		"color_dark": "Dark {color}",
		"color_light": "Light {color}",
		"theme_color_custom": "Pick a color",
		"theme_color_code": "Color code",
		"theme_color_saved": "Theme color changed.",
		"theme_color_invalid": "Enter a color code like #1B3A6B (# and six characters).",
		"moved_notice": "This setting moved to Settings › Personal info & security.",
		"settings_group_attend": "QR & attendance",
		"settings_group_security": "Security",
		"settings_group_help": "Help & privacy",
		"settings_privacy": "Privacy policy",
		"settings_on": "On",
		"settings_off": "Off",
		"settings_auto_open": "Show QR when the app opens",
		"settings_boost": "Brighten screen while showing QR",
		"settings_vibration": "Vibrate on check-in",
		"settings_font_hint": "Adjust from 75% to 250% in 5% steps.",
		"settings_font_preview": "Preview: Cheon Won Gung Cheon Seung Church service guide",
		"settings_saved": "Settings saved.",
		"font_reset": "Reset text size",
		"guide_open": "How to use",
		"cheonryeok_today": "Today is {date}.",
		"bio_title": "Biometrics",
		"pk_intro": "Log in with your fingerprint, face, or screen lock. Once it is set up, you can open your QR again even if it disappears. Your fingerprint and face data never leave the device.",
		"pk_empty": "No passkeys registered.",
		"pk_default": "Passkey",
		"pk_added_at": "Added {time}",
		"pk_used_at": "Last used {time}",
		"pk_never": "never",
		"pk_label": "Device name (optional)",
		"pk_label_hint": "e.g. My phone",
		"pk_add": "Add a passkey on this device",
		"pk_added": "Passkey “{name}” added. Next time, tap “Log in with a passkey”.",
		"pk_remove": "Delete",
		"pk_remove_aria": "Delete {name}",
		"pk_confirm": "Delete “{name}”? You will no longer be able to log in with this passkey.",
		"pk_removed": "Passkey deleted.",
		"pk_unsupported": "This browser does not support passkeys. Please log in another way.",
		"pk_unsupported_button": "Passkeys not supported",
		"pk_church_off": "Your church does not use passkey login. The owner can turn it on under admin accounts.",
		"pk_need_login": "Log in first to add a passkey.",
		"pk_demo": "This is a demo, so nothing is saved.",
		"pk_login": "Log in with a passkey",
		"pk_login_body": "If you registered your fingerprint or face under “Biometrics”, you can log in right away.",
		"pk_not_linked": "That passkey is not registered or could not be confirmed. Please log in another way.",
		"pk_cancelled": "The passkey request was canceled or timed out. Please try again.",
		"pk_exists": "This device already has a passkey.",
		"pk_bad_address": "Passkeys cannot be used at this address.",
		"pk_failed": "Could not use the passkey.",
		"place_checkin_open": "Check in with place QR",
		"find_found": "Found the pass for {name}.",
		"claim_issue": "Issue a transfer code",
		"claim_issue_hint": "On the new phone, open \"Log in\" and enter this code within 10 minutes to move the pass. It can be used once.",
		"claim_input_label": "Enter transfer code",
		"claim_issued": "Code issued. Valid until {time}.",
		"family_title": "Family companion check-in",
		"family_desc": "Choose family members to check in with you; when your QR is scanned, they are checked in to the same event.",
		"family_save": "Save family companions",
		"family_saved": "Family companions saved.",
		"blessing_zone_title": "Blessing and area",
		"zone_label": "Area",
		"zone_none": "No area",
		"not_chosen": "Not chosen",
		"blessing_blessed": "Blessed Family",
		"blessing_none": "Not blessed",
		"blessing_peace": "Ambassador for Peace",
		"blessing_guest": "Not a member yet",
		"blessing_status": "Membership / blessing",
		"generation_label": "Generation",
		"generation_1": "1st generation",
		"generation_2": "2nd generation",
		"generation_3": "3rd generation",
		"generation_4": "4th generation",
		"save": "Save",
		"saved": "Saved.",
		"profile_request": "Send change request",
		"profile_phone_now": "Current number: {phone}. Enter a new number only to change it.",
		"profile_phone_none": "No number is registered. Example: 010-1234-5678",
		"profile_request_hint": "Changes take effect after an admin approves them.",
		"change_sent": "Change request sent. It will apply once an admin approves it.",
		"change_no_changes": "Nothing has changed.",
		"change_withdrawn": "This matches your current info, so the earlier request was canceled.",
		"change_pending": "Change request awaiting approval",
		"change_approved": "Your last change request was approved and applied.",
		"change_rejected": "Your last change request was not applied.",
		"change_reason": "Reason: {reason}",
		"change_cancel": "Cancel request",
		"change_canceled": "Change request canceled.",
		"change_requested_at": "Requested: {time}",
		"auto_mode": "Auto mode (continuous scan)",
		"auto_mode_hint": "In auto mode the camera stays on for the next QR after each check-in. When off, the camera stops after one scan.",
		"auto_ready": "Show the next QR. ({count} scanned in a row)",
		"stamp_logo": "Default stamp",
		"stamp_choice_current": "Selected stamp",
		"field_title": "Field tools"
	},
	"ja": {
		"pass_title": "デジタル出席パス",
		"show_qr": "下のQRコードをスキャナーにお見せください。",
		"brightness_hint": "読み取れない場合は画面を明るくしてください。",
		"qr_label": "{name}様の出席QRコード",
		"menu_stamp": "出席スタンプ",
		"menu_stamp_hint": "出席した日にカレンダーに押すスタンプを選んでください。行事に決まったスタンプがあれば、そちらが押されます。",
		"close": "閉じる",
		"welcome_done": "出席が完了しました。",
		"welcome_duplicate": "本日はすでに出席済みです。",
		"welcome_count": "今回で{count}回目の出席です。",
		"listen_again": "あいさつをもう一度聞く",
		"calendar_open": "出席カレンダー",
		"calendar_prev": "前の月",
		"calendar_next": "次の月",
		"welcome_companions": "ご家族の{names}さんも一緒に出席しました。",
		"find_title": "ログイン",
		"find_lead": "登録した名前と、携帯番号の下4桁または生年月日を入力してください。",
		"find_name": "名前",
		"find_phone": "携帯番号の下4桁",
		"find_phone_hint": "数字4桁（例：010-1234-5678なら5678）",
		"find_submit": "探す",
		"find_error_title": "一致する情報が見つかりませんでした。",
		"find_error_body": "名前と番号をもう一度確認してください。",
		"find_attempts_left": "残り{count}回",
		"find_method_legend": "どの方法で探しますか？",
		"find_method_phone": "携帯番号の下4桁",
		"find_method_birth": "生年月日",
		"find_birth_legend": "生年月日",
		"find_birth_invalid": "生年月日を8桁の数字で正しく入力してください。例：19600305",
		"birth_hint": "数字8桁（例：1960年3月5日は19600305）",
		"birth_ph": "例：19600305",
		"find_no_phone_hint": "携帯電話がない方は生年月日で探せます。",
		"claim_title": "パスの移動",
		"claim_ok": "パスをこの携帯に移しました。",
		"claim_expired": "期限切れのコードです。担当者に新しいQRを依頼してください。",
		"claim_used": "使用済みのコードです。担当者に新しいQRを依頼してください。",
		"claim_unknown": "該当するコードがありません。担当者にもう一度依頼してください。",
		"find_name_required": "名前を入力してください。",
		"find_phone_invalid": "数字4桁を入力してください。",
		"find_many": "同じ情報の方が複数います。案内デスクの担当者にお声がけください。",
		"label_group": "所属",
		"label_gender": "性別（任意）",
		"gender_none": "選択しない",
		"gender_male": "男性",
		"gender_female": "女性",
		"label_citizen_no": "天一国国民証番号（任意）",
		"citizen_no_now": "現在の番号：{number}。変更するときだけ入力してください。",
		"label_church": "所属教会",
		"church_other": "一覧にない教会（直接入力）",
		"church_name": "教会名",
		"church_required": "教会名を入力してください。",
		"type_in": "直接入力",
		"group_name": "部署名",
		"group_required": "部署名を入力してください。",
		"guardian_title": "保護者",
		"guardian_lead": "14歳未満の方は、保護者の方がご記入のうえ同意してください。",
		"guardian_name": "保護者のお名前",
		"guardian_phone": "保護者の電話番号",
		"guardian_relation": "お子さまとの関係",
		"relation_father": "父",
		"relation_mother": "母",
		"relation_grand": "祖父母",
		"guardian_consent": "保護者として、子どもの個人情報と機微な情報（宗教活動）の収集・利用に同意します。（必須）",
		"guardian_required": "保護者のお名前、電話番号、関係を入力し、同意にチェックを入れてください。",
		"label_blessing": "祝福",
		"lock_body": "{count}回続けて一致しなかったため、{seconds}秒間検索を止めました。個人情報保護のための措置です。",
		"attendance_count": "累計出席 {count}回",
		"boost_on": "QR表示中は画面が消えません。",
		"boost_low_battery": "バッテリー残量が少ないため、明るさは上げていません。",
		"menu_language": "言語",
		"menu_font_size": "文字の大きさ",
		"menu_font_system": "端末の設定に合わせる",
		"menu_font_family": "フォント",
		"menu_color_mode": "画面モード",
		"color_mode_system": "端末の設定に合わせる",
		"color_mode_light": "ライト",
		"color_mode_dark": "ダーク",
		"menu_convenience": "便利機能",
		"auto_open_pass": "アプリを開いたらすぐQRを表示",
		"boost_brightness": "QR表示中は画面を最大の明るさに（バッテリー20%以上のとき）",
		"vibration": "出席したら振動で知らせる",
		"font_family_ud": "読みやすいフォント (標準)",
		"font_family_pretendard": "Pretendard",
		"back": "戻る",
		"pass_label": "デジタル出席パス",
		"greeting": "{name}様",
		"onboard_heading": "QRコードを見せるだけで出席完了",
		"onboard_lead": "準備は最初の一度だけです。当てはまるものを選んでください。",
		"skip": "本文へ移動",
		"demo_badge": "天勝QR試作品・デモデータ",
		"menu_label": "メインメニュー",
		"side_menu": "サイドメニュー",
		"menu_home": "最初",
		"menu_visitor": "マイ出席QR",
		"menu_scanner": "現場スキャナー",
		"menu_admin": "管理者名簿",
		"menu_settings": "設定",
		"app_switch": "アプリ切り替え",
		"am_title": "マイアカウント",
		"am_none": "ログインしていません",
		"am_none_hint": "ログインすると、この端末で自分のQRを使えます。",
		"am_member_hint": "この端末でログイン中",
		"am_demo": "デモ中",
		"am_demo_hint": "見本の情報を表示しています。",
		"am_demo_end": "デモを終了",
		"am_social": "ソーシャルログインの連携",
		"am_login": "ログイン",
		"am_register": "初めての登録",
		"am_admin_login": "管理者ログイン",
		"am_admin_account": "自分の管理者アカウント",
		"am_logout": "ログアウト",
		"am_logout_title": "ログアウトしますか？",
		"am_logout_body": "この端末から自分のQRが消えます。もう一度使うには、登録したパスキー、連携済みのカカオ・Googleアカウント、別の端末で作った引き継ぎコードのいずれかが必要です。どれもない場合は担当者の確認が必要です。",
		"am_cancel": "キャンセル",
		"app_member": "食口アプリ",
		"app_scanner": "スキャナーアプリ",
		"app_admin": "管理者ウェブ", "app_demo": "デモ案内",
		"calendar_caption": "{month}の出席カレンダー", "stamp_changed": "出席スタンプを「{name}」に変更しました。行事スタンプが指定されている日は、そのスタンプが使われます。",
		"stamp_cheonilguk": "天一国", "stamp_ffwpu": "家庭連合", "stamp_ffwpu_purple": "家庭連合（紫）", "stamp_ffwpu_gold_purple": "家庭連合（金・紫）", "stamp_ffwpu_gold": "家庭連合（金）", "stamp_ffwpu_gold_blue": "家庭連合（金・青）", "stamp_ffwpu_blue": "家庭連合（青）", "stamp_ffwpu_green": "家庭連合（緑）", "stamp_ffwpu_contrast": "家庭連合（ハイコントラスト）",
		"month_prev": "前の月", "month_next": "次の月", "page_title": "{name} · 天勝QR", "cheon_label": "天暦 {date}", "cheon_year": "{year}年 {date}", "cheon_day": "{month}月{day}日", "cheon_leap": "閏",
		"toast_close": "タップすると閉じます", "home_link": "ホームへ", "app_label_member": "食口",
		"app_label_scanner": "スキャナー",
		"app_label_admin": "管理者",
		"scan_stage_off": "カメラがオフです。下の「カメラをオンにする」を押してください。",
		"footer": "試作品です。実際の個人情報を入れないでください。",
		"intro_title": "QRひとつで済む礼拝の出席", "intro_guide": "使い方を見る",
		"intro_lead": "礼拝堂の入口でスマートフォンのQRをお見せください。名前を書いたり、確認の列に並んだりする必要はありません。",
		"intro_register": "初めての登録",
		"intro_login": "ログイン",
		"intro_free": "アプリを入れなくても、この画面ですぐに使えます。",
		"intro_how": "使い方",
		"intro_step1": "一度だけ登録",
		"intro_step1_d": "お名前と生年月日などを入力します。最初の一回だけです。",
		"intro_step2": "QRを見せる",
		"intro_step2_d": "入口のスキャナーに自分のQRをかざします。",
		"intro_step3": "出席完了",
		"intro_step3_d": "歓迎のあいさつが表示され、カレンダーにスタンプが押されます。",
		"intro_feat": "便利なところ",
		"intro_f_cal": "出席スタンプカレンダー",
		"intro_f_cal_d": "出席した日と参加した行事をカレンダーで見られます。",
		"intro_f_family": "ご家族と一緒に",
		"intro_f_family_d": "連携したご家族の出席を一度に済ませられます。",
		"intro_f_off": "インターネットが切れても",
		"intro_f_off_d": "一度開いた自分のQRは、オフラインでも表示できます。",
		"intro_f_login": "機種変更をしても",
		"intro_f_login_d": "カカオやGoogleアカウントを連携しておくと、新しい端末ですぐにログインできます。",
		"intro_f_size": "見やすい画面",
		"intro_f_size_d": "文字サイズ、コントラスト、6つの言語を選べます。",
		"intro_f_privacy": "個人情報の保護",
		"intro_f_privacy_d": "QRには名前や電話番号が含まれていません。",
		"intro_privacy_link": "個人情報の取り扱い",
		"intro_end": "次の礼拝からQRで出席",
		"intro_end_d": "以前に登録された方は、ログインするだけです。",
		"intro_card": "自分の出席QR",
		"intro_card_ok": "出席が完了しました",
		"home_title": "天勝QR試作品",
		"home_lead": "マイ出席QR、現場スキャナー、管理者名簿を一度に見せる試作品です。",
		"home_visitor_desc": "入口で見せるQRと出席スタンプを確認します。",
		"home_scanner_desc": "QRを読み取って出席を処理します。デモスキャンもできます。",
		"home_admin_desc": "登録された方と累計出席を確認します。",
		"home_settings_desc": "言語、文字サイズ、画面モードを変更します。",
		"home_field": "現場ツール",
		"home_field_desc": "固定場所QR、キオスク、電話番号チェックイン、大きな文字案内を確認します。",
		"visitor_lead": "礼拝堂の入口で上のQRコードを見せてください。QRコードは30秒ごとに変わるため、スクリーンショットは使えません。QRコードに個人情報は含まれていません。",
		"visitor_select": "デモパス選択",
		"visitor_stamps": "出席スタンプ",
		"visitor_stamps_desc": "最近の出席をスタンプで表示します。",
		"visitor_stamp_choice": "出席スタンプを選ぶ",
		"scanner_lead": "開くとすぐにカメラがオンになります。QRをかざしてください。カメラがなければデモスキャンで試せます。",
		"scanner_event": "行事",
		"scanner_demo_person": "デモスキャンする方",
		"scanner_demo_button": "デモスキャン",
		"scanner_camera_button": "カメラをオン",
		"scanner_camera_off": "カメラをオフ",
		"admin_lead": "電話番号は隠して表示します。CSVにも電話番号は入れません。",
		"admin_csv": "CSVダウンロード",
		"admin_reset": "デモデータ初期化",
		"admin_name": "名前",
		"admin_birth": "生年月日",
		"admin_phone": "電話番号",
		"admin_status": "状態",
		"admin_count": "累計出席",
		"admin_register": "新規登録",
		"admin_register_button": "登録する",
		"settings_lead": "変更する項目を押してください。",
		"settings_list_label": "設定項目",
		"settings_back": "設定",
		"settings_language": "言語",
		"settings_font": "文字サイズ",
		"settings_font_system": "端末に合わせる",
		"settings_font_family": "フォント",
		"settings_font_ud": "KoddiUD オンゴシック",
		"font_family_system": "システムフォント (端末標準)",
		"font_group_basic": "基本",
		"font_group_korean": "韓国語フォント",
		"font_group_latin": "英字フォント (韓国語は標準フォント)",
		"font_group_japanese": "日本語フォント (韓国語は標準フォント)",
		"font_preview_title": "プレビュー",
		"font_preview_text": "가나다라 あいうえお 天苑宮 ABC 123",
		"font_size_note": "初回は {size}MB のフォントファイルを読み込みます。モバイル通信では時間がかかる場合があります。",
		"font_loading": "フォントを読み込み中…",
		"settings_mode": "画面モード",
		"settings_mode_contrast": "画面モードとコントラスト",
		"language_confirm_title": "言語を変更しますか？",
		"language_confirm_text": "画面の表示が{language}に変わります。",
		"language_apply": "変更",
		"settings_contrast": "コントラストを上げる",
		"settings_contrast_hint": "文字と背景のコントラストを7:1以上にし、ボタンと入力欄に枠線を付けます。",
		"settings_contrast_device": "端末の設定でコントラストを上げているため、常に適用されます。",
		"settings_mode_system": "端末の設定に従う",
		"settings_mode_light": "明るく",
		"settings_mode_dark": "暗く",
		"settings_notice": "通知",
		"settings_access": "QR表示・振動",
		"settings_group_display": "表示",
		"account_title": "個人情報・セキュリティ",
		"account_lead": "個人情報とログイン方法をここで管理します。",
		"profile_edit_title": "個人情報の編集",
		"pi_title": "プロフィールの絵",
		"account_group_personal": "個人情報",
		"account_group_security": "ログイン・セキュリティ",
		"account_group_family": "家族",
		"account_group_data": "データ・プライバシー",
		"account_open_hint": "名前・所属・生体認証・家族・削除依頼",
		"label_name": "名前",
		"find_open": "ログイン",
		"family_open": "家族同伴の出席",
		"delete_open": "情報の削除依頼",
		"settings_theme_color": "テーマカラー",
		"theme_name_default": "天心苑パープル（標準）",
		"theme_name_ffwpugreen": "家庭連合グリーン",
		"theme_name_hjblue": "HJポイントブルー",
		"theme_name_sunmoonred": "鮮文大学レッド",
		"theme_name_sunmoongreen": "鮮文大学グリーン",
		"theme_name_gapyeongblue": "加平郡ブルー",
		"theme_name_gapyeonggreen": "加平郡グリーン",
		"theme_name_gapyeonggray": "加平郡グレー",
		"theme_name_govblue": "韓国政府ブルー",
		"theme_name_govred": "韓国政府レッド",
		"theme_name_govgray": "韓国政府グレー",
		"theme_name_taegeukred": "太極旗レッド",
		"theme_name_taegeukblue": "太極旗ブルー",
		"theme_name_purewhite": "純白",
		"theme_name_pureblack": "純黒",
		"theme_color_title": "テーマカラー",
		"theme_color_lead": "アプリの強調色を変更します。選んだ色はアカウントに保存され、ログインしたどの端末でも同じ色になります。選ばない場合は教会の色を使います。",
		"theme_color_login": "ログインするとテーマカラーを選べます。ログインするまでは教会の色で表示します。",
		"theme_color_church": "教会の指定色",
		"color_red": "赤",
		"color_orange": "オレンジ",
		"color_yellow": "黄",
		"color_lime": "黄緑",
		"color_green": "緑",
		"color_teal": "青緑",
		"color_sky": "水色",
		"color_blue": "青",
		"color_indigo": "藍",
		"color_purple": "紫",
		"color_magenta": "赤紫",
		"color_pink": "ピンク",
		"color_brown": "茶",
		"color_gray": "グレー",
		"color_white": "白",
		"color_black": "黒",
		"color_dark": "濃い{color}",
		"color_light": "薄い{color}",
		"theme_color_custom": "自分で選ぶ",
		"theme_color_code": "カラーコード",
		"theme_color_saved": "テーマカラーを変更しました。",
		"theme_color_invalid": "カラーコードは #1B3A6B のように # の後に6桁で入力してください。",
		"moved_notice": "この設定は「設定 › 個人情報・セキュリティ」に移動しました。",
		"settings_group_attend": "QR・出席",
		"settings_group_security": "セキュリティ",
		"settings_group_help": "ヘルプ・個人情報",
		"settings_privacy": "個人情報の取り扱い",
		"settings_on": "オン",
		"settings_off": "オフ",
		"settings_auto_open": "起動時にQRをすぐ表示",
		"settings_boost": "QR表示時に画面を明るく",
		"settings_vibration": "出席時に振動",
		"settings_font_hint": "75%から250%まで5%ずつ調整できます。",
		"settings_font_preview": "プレビュー：天苑宮天勝大教会 礼拝案内",
		"settings_saved": "設定を保存しました。",
		"font_reset": "文字サイズを初期化",
		"guide_open": "利用案内",
		"cheonryeok_today": "今日は{date}です。",
		"bio_title": "生体認証",
		"pk_intro": "指紋や顔、画面ロックでログインします。登録しておくと、自分のQRが消えてももう一度開けます。指紋や顔の情報は端末の外に出ません。",
		"pk_empty": "登録されたパスキーはありません。",
		"pk_default": "パスキー",
		"pk_added_at": "登録 {time}",
		"pk_used_at": "最終使用 {time}",
		"pk_never": "なし",
		"pk_label": "端末の名前（任意）",
		"pk_label_hint": "例：私の携帯",
		"pk_add": "この端末にパスキーを登録",
		"pk_added": "「{name}」のパスキーを登録しました。次回から「パスキーでログイン」を押してください。",
		"pk_remove": "削除",
		"pk_remove_aria": "{name}を削除",
		"pk_confirm": "「{name}」を削除しますか？このパスキーではログインできなくなります。",
		"pk_removed": "パスキーを削除しました。",
		"pk_unsupported": "このブラウザはパスキーに対応していません。別の方法でログインしてください。",
		"pk_unsupported_button": "パスキー非対応",
		"pk_church_off": "この教会ではパスキーログインを使っていません。所有者が管理者アカウントでオンにできます。",
		"pk_need_login": "ログインするとパスキーを登録できます。",
		"pk_demo": "デモのため、実際には保存しません。",
		"pk_login": "パスキーでログイン",
		"pk_login_body": "「生体認証」で指紋や顔を登録していれば、すぐにログインできます。",
		"pk_not_linked": "登録されていないパスキーか、確認できませんでした。別の方法でログインしてください。",
		"pk_cancelled": "パスキーの使用がキャンセルされたか、時間切れです。もう一度お試しください。",
		"pk_exists": "この端末にはすでにパスキーが登録されています。",
		"pk_bad_address": "このアドレスではパスキーを使えません。",
		"pk_failed": "パスキーを使えませんでした。",
		"place_checkin_open": "場所QRで出席",
		"find_found": "{name}さんのパスを見つけました。",
		"claim_issue": "移行コードを発行",
		"claim_issue_hint": "新しい携帯の「ログイン」画面で10分以内に下のコードを入力するとパスを移せます。コードは一度だけ使えます。",
		"claim_input_label": "移行コード入力",
		"claim_issued": "コードを発行しました。{time}まで有効です。",
		"family_title": "家族同伴出席",
		"family_desc": "一緒に処理する家族を選ぶと、自分のQRをスキャンしたとき同じ行事に出席処理されます。",
		"family_save": "家族同伴を保存",
		"family_saved": "家族同伴出席を保存しました。",
		"blessing_zone_title": "祝福・区域入力",
		"zone_label": "区域",
		"zone_none": "区域を選ばない",
		"not_chosen": "選ばない",
		"blessing_blessed": "祝福家庭",
		"blessing_none": "未祝福",
		"blessing_peace": "平和大使",
		"blessing_guest": "まだ食口ではない",
		"blessing_status": "食口かどうか",
		"generation_label": "世代",
		"generation_1": "一世",
		"generation_2": "二世",
		"generation_3": "三世",
		"generation_4": "四世",
		"save": "保存",
		"saved": "保存しました。",
		"profile_request": "修正を申請",
		"profile_phone_now": "現在の番号：{phone}。変更するときだけ新しい番号を入力してください。",
		"profile_phone_none": "登録された番号はありません。例：010-1234-5678",
		"profile_request_hint": "変更内容は管理者の承認後に反映されます。",
		"change_sent": "修正申請を送りました。管理者が承認すると反映されます。",
		"change_no_changes": "変更された内容がありません。",
		"change_withdrawn": "現在の情報と同じため、前の修正申請を取り消しました。",
		"change_pending": "承認待ちの修正申請",
		"change_approved": "直近の修正申請が承認され、反映されました。",
		"change_rejected": "直近の修正申請は反映されませんでした。",
		"change_reason": "理由: {reason}",
		"change_cancel": "申請を取り消す",
		"change_canceled": "修正申請を取り消しました。",
		"change_requested_at": "申請日時: {time}",
		"auto_mode": "自動モード（連続スキャン）",
		"auto_mode_hint": "自動モードでは処理後もカメラが次のQRを待ちます。オフでは一度処理するとカメラが止まります。",
		"auto_ready": "次のQRをかざしてください。（連続{count}件処理）",
		"stamp_logo": "基本スタンプ",
		"stamp_choice_current": "選んだスタンプ",
		"field_title": "現場ツール"
	},
	"zh-TW": {
		"pass_title": "數位簽到證",
		"show_qr": "請將下方 QR 碼出示給掃描人員。",
		"brightness_hint": "若無法辨識，請調高螢幕亮度。",
		"qr_label": "{name} 的簽到 QR 碼",
		"menu_stamp": "出席印章",
		"menu_stamp_hint": "請選擇出席日在月曆上蓋的印章。活動若有指定印章，會使用該印章。",
		"close": "關閉",
		"welcome_done": "簽到完成。",
		"welcome_duplicate": "您今天已經簽到過了。",
		"welcome_count": "這是您第 {count} 次簽到。",
		"listen_again": "再聽一次歡迎詞",
		"calendar_open": "簽到月曆",
		"calendar_prev": "上個月",
		"calendar_next": "下個月",
		"welcome_companions": "家人 {names} 也一起完成簽到。",
		"find_title": "登入",
		"find_lead": "請輸入登記時的姓名，以及手機號碼末 4 碼或出生日期。",
		"find_name": "姓名",
		"find_phone": "手機號碼末 4 碼",
		"find_phone_hint": "4 位數字（例：010-1234-5678 請輸入 5678）",
		"find_submit": "尋找",
		"find_error_title": "找不到相符的資料。",
		"find_error_body": "請再次確認姓名與號碼。",
		"find_attempts_left": "剩餘 {count} 次",
		"find_method_legend": "要用什麼方式查詢？",
		"find_method_phone": "手機號碼末4碼",
		"find_method_birth": "出生日期",
		"find_birth_legend": "出生日期",
		"find_birth_invalid": "請以 8 位數字輸入正確的出生日期，例如 19600305。",
		"birth_hint": "8 位數字（例如 1960 年 3 月 5 日為 19600305）",
		"birth_ph": "例如 19600305",
		"find_no_phone_hint": "沒有手機也可以用出生日期查詢。",
		"claim_title": "移動通行證",
		"claim_ok": "通行證已移到這支手機。",
		"claim_expired": "此代碼已過期，請向工作人員索取新的 QR 碼。",
		"claim_used": "此代碼已使用過，請向工作人員索取新的 QR 碼。",
		"claim_unknown": "找不到此代碼，請再向工作人員索取。",
		"find_name_required": "請輸入姓名。",
		"find_phone_invalid": "請輸入 4 位數字。",
		"find_many": "有多位相同資料的登記者。請洽詢服務台人員。",
		"label_group": "所屬",
		"label_gender": "性別（選填）",
		"gender_none": "不選擇",
		"gender_male": "男性",
		"gender_female": "女性",
		"label_citizen_no": "天一國國民證號碼（選填）",
		"citizen_no_now": "目前號碼：{number}。僅在變更時輸入。",
		"label_church": "所屬教會",
		"church_other": "不在清單中的教會（自行輸入）",
		"church_name": "教會名稱",
		"church_required": "請輸入教會名稱。",
		"type_in": "自行輸入",
		"group_name": "部門名稱",
		"group_required": "請輸入部門名稱。",
		"guardian_title": "監護人",
		"guardian_lead": "未滿 14 歲者，請由監護人一起填寫並同意。",
		"guardian_name": "監護人姓名",
		"guardian_phone": "監護人電話號碼",
		"guardian_relation": "與孩子的關係",
		"relation_father": "父親",
		"relation_mother": "母親",
		"relation_grand": "祖父母",
		"guardian_consent": "我以監護人身分同意蒐集與使用孩子的個人資料及敏感資料（宗教活動）。（必填）",
		"guardian_required": "請填寫監護人的姓名、電話號碼與關係，並勾選同意。",
		"label_blessing": "祝福",
		"lock_body": "連續 {count} 次不符，已暫停尋找 {seconds} 秒。這是為了保護個人資料。",
		"attendance_count": "累計簽到 {count} 次",
		"boost_on": "顯示 QR 碼時螢幕不會關閉。",
		"boost_low_battery": "電量不足，未調高亮度。",
		"menu_language": "語言",
		"menu_font_size": "文字大小",
		"menu_font_system": "依裝置設定",
		"menu_font_family": "字型",
		"menu_color_mode": "顯示模式",
		"color_mode_system": "依裝置設定",
		"color_mode_light": "淺色",
		"color_mode_dark": "深色",
		"menu_convenience": "便利設定",
		"auto_open_pass": "開啟應用程式時直接顯示 QR 碼",
		"boost_brightness": "顯示 QR 碼時調到最亮（電量 20% 以上時）",
		"vibration": "簽到完成時震動提示",
		"font_family_ud": "易讀字型 (預設)",
		"font_family_pretendard": "Pretendard",
		"back": "上一步",
		"pass_label": "數位簽到證",
		"greeting": "{name}",
		"onboard_heading": "只要出示 QR 碼就能完成簽到",
		"onboard_lead": "只需設定一次。請選擇符合您的情況。",
		"skip": "跳至主要內容",
		"demo_badge": "天勝 QR 原型・示範資料",
		"menu_label": "主選單",
		"side_menu": "側邊選單",
		"menu_home": "首頁",
		"menu_visitor": "我的出席 QR",
		"menu_scanner": "QR 掃描",
		"menu_admin": "出席管理",
		"menu_settings": "設定",
		"app_switch": "切換應用程式",
		"am_title": "我的帳號",
		"am_none": "尚未登入",
		"am_none_hint": "登入後即可在此裝置使用您的 QR。",
		"am_member_hint": "已在此裝置登入",
		"am_demo": "示範中",
		"am_demo_hint": "目前顯示範例資料。",
		"am_demo_end": "結束示範",
		"am_social": "連結社群登入",
		"am_login": "登入",
		"am_register": "首次登錄",
		"am_admin_login": "管理員登入",
		"am_admin_account": "我的管理員帳號",
		"am_logout": "登出",
		"am_logout_title": "要登出嗎？",
		"am_logout_body": "您的 QR 會從此裝置移除。若要再次使用，需要已登錄的通行密鑰、已連結的 Kakao 或 Google 帳號，或在其他裝置建立的轉移代碼。皆無時，需由負責人確認。",
		"am_cancel": "取消",
		"app_member": "食口應用程式",
		"app_scanner": "掃描應用程式",
		"app_admin": "管理者網頁", "app_demo": "示範說明",
		"calendar_caption": "{month}出席月曆", "stamp_changed": "出席印章已更改為「{name}」。指定活動印章的日期會使用該印章。",
		"stamp_cheonilguk": "天一國", "stamp_ffwpu": "家庭聯合會", "stamp_ffwpu_purple": "家庭聯合會（紫色）", "stamp_ffwpu_gold_purple": "家庭聯合會（金色、紫色）", "stamp_ffwpu_gold": "家庭聯合會（金色）", "stamp_ffwpu_gold_blue": "家庭聯合會（金色、藍色）", "stamp_ffwpu_blue": "家庭聯合會（藍色）", "stamp_ffwpu_green": "家庭聯合會（綠色）", "stamp_ffwpu_contrast": "家庭聯合會（高對比）",
		"month_prev": "上個月", "month_next": "下個月", "page_title": "{name} · 天勝 QR", "cheon_label": "天曆 {date}", "cheon_year": "{year}年 {date}", "cheon_day": "{month}月{day}日", "cheon_leap": "閏",
		"toast_close": "點一下即可關閉", "home_link": "回首頁", "app_label_member": "食口",
		"app_label_scanner": "掃描",
		"app_label_admin": "管理者",
		"scan_stage_off": "相機已關閉。請按下方的「開啟相機」。",
		"footer": "此為原型，請勿輸入真實個人資料。",
		"intro_title": "一個 QR 完成禮拜簽到", "intro_guide": "查看使用方法",
		"intro_lead": "在禮拜堂入口出示手機上的 QR 即可，不必填寫姓名，也不必排隊核對。",
		"intro_register": "首次登錄",
		"intro_login": "登入",
		"intro_free": "不必安裝應用程式，在此畫面即可使用。",
		"intro_how": "使用方式",
		"intro_step1": "登錄一次",
		"intro_step1_d": "輸入姓名、出生日期等資料，只需第一次填寫。",
		"intro_step2": "出示 QR",
		"intro_step2_d": "將您的 QR 對準入口的掃描器。",
		"intro_step3": "簽到完成",
		"intro_step3_d": "畫面會顯示歡迎訊息，並在月曆蓋上印章。",
		"intro_feat": "方便之處",
		"intro_f_cal": "簽到印章月曆",
		"intro_f_cal_d": "在月曆上查看出席的日子與參加的活動。",
		"intro_f_family": "與家人一起",
		"intro_f_family_d": "可一次完成已連結家人的簽到。",
		"intro_f_off": "沒有網路也可以",
		"intro_f_off_d": "開啟過一次的 QR，離線時也能出示。",
		"intro_f_login": "更換手機時",
		"intro_f_login_d": "連結 Kakao 或 Google 帳號，即可在新手機直接登入。",
		"intro_f_size": "容易閱讀的畫面",
		"intro_f_size_d": "可選擇文字大小、對比與 6 種語言。",
		"intro_f_privacy": "個人資料保護",
		"intro_f_privacy_d": "QR 中不含姓名或電話號碼。",
		"intro_privacy_link": "個人資料處理方針",
		"intro_end": "從下次禮拜開始用 QR 簽到",
		"intro_end_d": "曾經登錄過的話，只要登入即可。",
		"intro_card": "我的簽到 QR",
		"intro_card_ok": "簽到完成",
		"home_title": "天勝 QR 原型",
		"home_lead": "一次呈現我的出席 QR、QR 掃描與出席管理的原型。",
		"home_visitor_desc": "查看在入口出示的 QR 與出席印章。",
		"home_scanner_desc": "掃描 QR 確認出席，也可試掃。",
		"home_admin_desc": "查看名單、統計、未出席者、週出席表與核准程序。",
		"home_settings_desc": "變更語言、文字大小與顯示模式。",
		"home_field": "現場工具",
		"home_field_desc": "固定地點 QR、自助機、電話號碼簽到與大字指引。",
		"visitor_lead": "請在禮拜堂入口出示上方的 QR 碼。QR 碼每 30 秒更新一次，因此無法使用螢幕截圖。QR 碼不含個人資料。",
		"visitor_select": "選擇示範通行證",
		"visitor_stamps": "出席月曆",
		"visitor_stamps_desc": "出席的日子會蓋上印章。",
		"visitor_stamp_choice": "選擇出席印章",
		"scanner_lead": "開啟後相機會立即啟動,請對準 QR。沒有相機可用試掃。",
		"scanner_event": "活動",
		"scanner_demo_person": "試掃簽到的人",
		"scanner_demo_button": "試掃",
		"scanner_camera_button": "開啟相機",
		"scanner_camera_off": "關閉相機",
		"admin_lead": "電話號碼部分隱藏，CSV 也不含電話號碼。",
		"admin_csv": "下載 CSV",
		"admin_reset": "重設示範資料",
		"admin_name": "姓名",
		"admin_birth": "出生日期",
		"admin_phone": "電話號碼",
		"admin_status": "狀態",
		"admin_count": "累計出席",
		"admin_register": "新登記",
		"admin_register_button": "登記",
		"settings_lead": "點按要變更的項目。",
		"settings_list_label": "設定項目",
		"settings_back": "設定",
		"settings_language": "語言",
		"settings_font": "文字大小",
		"settings_font_system": "配合裝置",
		"settings_font_family": "字體",
		"settings_font_ud": "KoddiUD OnGothic",
		"font_family_system": "系統字型 (裝置預設)",
		"font_group_basic": "基本",
		"font_group_korean": "韓文字型",
		"font_group_latin": "英文字型 (韓文用預設字型)",
		"font_group_japanese": "日文字型 (韓文用預設字型)",
		"font_preview_title": "預覽",
		"font_preview_text": "가나다라 天苑宮 ABC 123",
		"font_size_note": "第一次選擇時會下載 {size}MB 的字型檔。使用行動數據可能需要一些時間。",
		"font_loading": "正在下載字型…",
		"settings_mode": "顯示模式",
		"settings_mode_contrast": "顯示模式與對比",
		"language_confirm_title": "要變更語言嗎？",
		"language_confirm_text": "畫面文字將改為{language}。",
		"language_apply": "變更",
		"settings_contrast": "增強對比",
		"settings_contrast_hint": "將文字與背景的對比提高到 7:1 以上，並為按鈕和輸入欄加上邊框。",
		"settings_contrast_device": "裝置設定已開啟增強對比，因此一律套用。",
		"settings_mode_system": "配合裝置設定",
		"settings_mode_light": "淺色",
		"settings_mode_dark": "深色",
		"settings_notice": "通知",
		"settings_access": "QR 顯示・震動",
		"settings_group_display": "顯示",
		"account_title": "個人資料與安全",
		"account_lead": "在此管理個人資料與登入方式。",
		"profile_edit_title": "修改個人資料",
		"pi_title": "個人圖示",
		"account_group_personal": "個人資料",
		"account_group_security": "登入與安全",
		"account_group_family": "家人",
		"account_group_data": "資料與隱私",
		"account_open_hint": "姓名、所屬、生物辨識、家人、刪除申請",
		"label_name": "姓名",
		"find_open": "登入",
		"family_open": "家人同行出席",
		"delete_open": "申請刪除資料",
		"settings_theme_color": "主題色",
		"theme_name_default": "天心苑紫（預設）",
		"theme_name_ffwpugreen": "家庭聯合會綠",
		"theme_name_hjblue": "HJ 重點藍",
		"theme_name_sunmoonred": "鮮文大學紅",
		"theme_name_sunmoongreen": "鮮文大學綠",
		"theme_name_gapyeongblue": "加平郡藍",
		"theme_name_gapyeonggreen": "加平郡綠",
		"theme_name_gapyeonggray": "加平郡灰",
		"theme_name_govblue": "韓國政府藍",
		"theme_name_govred": "韓國政府紅",
		"theme_name_govgray": "韓國政府灰",
		"theme_name_taegeukred": "太極旗紅",
		"theme_name_taegeukblue": "太極旗藍",
		"theme_name_purewhite": "純白色",
		"theme_name_pureblack": "純黑色",
		"theme_color_title": "主題色",
		"theme_color_lead": "變更 App 的強調色。選擇的顏色會儲存在您的帳號，在每台登入的裝置上都相同。未選擇時使用教會的顏色。",
		"theme_color_login": "登入後即可選擇主題色。登入前會以教會的顏色顯示。",
		"theme_color_church": "教會指定色",
		"color_red": "紅色",
		"color_orange": "橙色",
		"color_yellow": "黃色",
		"color_lime": "黃綠色",
		"color_green": "綠色",
		"color_teal": "藍綠色",
		"color_sky": "天藍色",
		"color_blue": "藍色",
		"color_indigo": "靛藍色",
		"color_purple": "紫色",
		"color_magenta": "紫紅色",
		"color_pink": "粉紅色",
		"color_brown": "棕色",
		"color_gray": "灰色",
		"color_white": "白色",
		"color_black": "黑色",
		"color_dark": "深{color}",
		"color_light": "淺{color}",
		"theme_color_custom": "自行選擇",
		"theme_color_code": "色碼",
		"theme_color_saved": "已變更主題色。",
		"theme_color_invalid": "請輸入像 #1B3A6B 這樣的色碼（# 加六位）。",
		"moved_notice": "此設定已移至「設定 › 個人資料與安全」。",
		"settings_group_attend": "QR・出席",
		"settings_group_security": "安全",
		"settings_group_help": "說明・個人資料",
		"settings_privacy": "隱私權政策",
		"settings_on": "開啟",
		"settings_off": "關閉",
		"settings_auto_open": "開啟時直接顯示 QR",
		"settings_boost": "顯示 QR 時提高螢幕亮度",
		"settings_vibration": "出席時震動",
		"settings_font_hint": "可從 75% 到 250%，每次 5%。",
		"settings_font_preview": "預覽：天苑宮天勝大教會禮拜指引",
		"settings_saved": "已儲存設定。",
		"font_reset": "重設文字大小",
		"guide_open": "使用說明",
		"cheonryeok_today": "今天是 {date}。",
		"bio_title": "生物辨識",
		"pk_intro": "使用指紋、臉部或螢幕鎖定登入。登錄後，即使我的 QR 不見了也能再次開啟。指紋與臉部資料不會離開裝置。",
		"pk_empty": "沒有已登錄的通行密鑰。",
		"pk_default": "通行密鑰",
		"pk_added_at": "登錄 {time}",
		"pk_used_at": "上次使用 {time}",
		"pk_never": "無",
		"pk_label": "裝置名稱（選填）",
		"pk_label_hint": "例如：我的手機",
		"pk_add": "在此裝置登錄通行密鑰",
		"pk_added": "已登錄通行密鑰「{name}」。下次請點「使用通行密鑰登入」。",
		"pk_remove": "刪除",
		"pk_remove_aria": "刪除 {name}",
		"pk_confirm": "要刪除「{name}」嗎？之後將無法用這個通行密鑰登入。",
		"pk_removed": "已刪除通行密鑰。",
		"pk_unsupported": "此瀏覽器不支援通行密鑰，請用其他方式登入。",
		"pk_unsupported_button": "不支援通行密鑰",
		"pk_church_off": "教會未使用通行密鑰登入。擁有者可在管理員帳號中開啟。",
		"pk_need_login": "登入後即可登錄通行密鑰。",
		"pk_demo": "這是示範，不會實際儲存。",
		"pk_login": "使用通行密鑰登入",
		"pk_login_body": "若已在「生物辨識」登錄指紋或臉部，即可直接登入。",
		"pk_not_linked": "此通行密鑰未登錄或無法確認，請用其他方式登入。",
		"pk_cancelled": "已取消或逾時，請再試一次。",
		"pk_exists": "此裝置已登錄通行密鑰。",
		"pk_bad_address": "此網址無法使用通行密鑰。",
		"pk_failed": "無法使用通行密鑰。",
		"place_checkin_open": "用場地 QR 出席",
		"find_found": "已找到 {name} 的通行證。",
		"claim_issue": "發行移轉代碼",
		"claim_issue_hint": "10 分鐘內在新手機的「登入」畫面輸入下方代碼即可移轉通行證。代碼只能用一次。",
		"claim_input_label": "輸入移轉代碼",
		"claim_issued": "已發行代碼，有效至 {time}。",
		"family_title": "家人陪同出席",
		"family_desc": "選擇一起簽到的家人；掃描您的 QR 時，他們也會簽到同一活動。",
		"family_save": "儲存陪同家人",
		"family_saved": "已儲存陪同家人。",
		"blessing_zone_title": "祝福・區域輸入",
		"zone_label": "區域",
		"zone_none": "不選區域",
		"not_chosen": "未選擇",
		"blessing_blessed": "祝福家庭",
		"blessing_none": "未祝福",
		"blessing_peace": "和平大使",
		"blessing_guest": "尚非食口",
		"blessing_status": "是否為食口／祝福",
		"generation_label": "世代",
		"generation_1": "1世",
		"generation_2": "2世",
		"generation_3": "3世",
		"generation_4": "4世",
		"save": "儲存",
		"saved": "已儲存。",
		"profile_request": "送出修改申請",
		"profile_phone_now": "目前號碼：{phone}。僅在要變更時輸入新號碼。",
		"profile_phone_none": "尚未登記號碼。例：010-1234-5678",
		"profile_request_hint": "修改內容需經管理員核准後才會生效。",
		"change_sent": "已送出修改申請，管理員核准後生效。",
		"change_no_changes": "沒有變更的內容。",
		"change_withdrawn": "與目前資料相同，已取消先前的修改申請。",
		"change_pending": "等待核准的修改申請",
		"change_approved": "最近的修改申請已核准並生效。",
		"change_rejected": "最近的修改申請未被採用。",
		"change_reason": "原因：{reason}",
		"change_cancel": "取消申請",
		"change_canceled": "已取消修改申請。",
		"change_requested_at": "申請時間：{time}",
		"auto_mode": "自動模式（連續掃描）",
		"auto_mode_hint": "自動模式下處理後相機仍開啟等待下一個 QR。關閉時掃描一次後相機停止。",
		"auto_ready": "請出示下一個 QR。（已連續處理 {count} 件）",
		"stamp_logo": "預設印章",
		"stamp_choice_current": "已選印章",
		"field_title": "現場工具"
	},
	"zh-CN": {
		"pass_title": "数字签到证",
		"show_qr": "请将下方二维码出示给扫描人员。",
		"brightness_hint": "如无法识别，请调高屏幕亮度。",
		"qr_label": "{name} 的签到二维码",
		"menu_stamp": "出席印章",
		"menu_stamp_hint": "请选择出席日在日历上盖的印章。活动如有指定印章，会使用该印章。",
		"close": "关闭",
		"welcome_done": "签到完成。",
		"welcome_duplicate": "您今天已经签到过了。",
		"welcome_count": "这是您第 {count} 次签到。",
		"listen_again": "再听一次欢迎词",
		"calendar_open": "签到日历",
		"calendar_prev": "上个月",
		"calendar_next": "下个月",
		"welcome_companions": "家人 {names} 也一起完成签到。",
		"find_title": "登录",
		"find_lead": "请输入登记时的姓名，以及手机号码后 4 位或出生日期。",
		"find_name": "姓名",
		"find_phone": "手机号码后 4 位",
		"find_phone_hint": "4 位数字（例：010-1234-5678 请输入 5678）",
		"find_submit": "查找",
		"find_error_title": "找不到相符的资料。",
		"find_error_body": "请再次确认姓名与号码。",
		"find_attempts_left": "剩余 {count} 次",
		"find_method_legend": "要用什么方式查找？",
		"find_method_phone": "手机号码后4位",
		"find_method_birth": "出生日期",
		"find_birth_legend": "出生日期",
		"find_birth_invalid": "请用 8 位数字输入正确的出生日期，例如 19600305。",
		"birth_hint": "8 位数字（例如 1960 年 3 月 5 日为 19600305）",
		"birth_ph": "例如 19600305",
		"find_no_phone_hint": "没有手机也可以用出生日期查找。",
		"claim_title": "转移通行证",
		"claim_ok": "通行证已转移到这部手机。",
		"claim_expired": "此代码已过期，请向工作人员索取新的二维码。",
		"claim_used": "此代码已使用过，请向工作人员索取新的二维码。",
		"claim_unknown": "找不到此代码，请再向工作人员索取。",
		"find_name_required": "请输入姓名。",
		"find_phone_invalid": "请输入 4 位数字。",
		"find_many": "有多位相同资料的登记者。请咨询服务台人员。",
		"label_group": "所属",
		"label_gender": "性别（选填）",
		"gender_none": "不选择",
		"gender_male": "男性",
		"gender_female": "女性",
		"label_citizen_no": "天一国国民证号码（选填）",
		"citizen_no_now": "当前号码：{number}。仅在更改时输入。",
		"label_church": "所属教会",
		"church_other": "不在列表中的教会（自行输入）",
		"church_name": "教会名称",
		"church_required": "请输入教会名称。",
		"type_in": "自行输入",
		"group_name": "部门名称",
		"group_required": "请输入部门名称。",
		"guardian_title": "监护人",
		"guardian_lead": "未满 14 岁者，请由监护人一起填写并同意。",
		"guardian_name": "监护人姓名",
		"guardian_phone": "监护人电话号码",
		"guardian_relation": "与孩子的关系",
		"relation_father": "父亲",
		"relation_mother": "母亲",
		"relation_grand": "祖父母",
		"guardian_consent": "我以监护人身份同意收集和使用孩子的个人信息及敏感信息（宗教活动）。（必填）",
		"guardian_required": "请填写监护人的姓名、电话号码和关系，并勾选同意。",
		"label_blessing": "祝福",
		"lock_body": "连续 {count} 次不符，已暂停查找 {seconds} 秒。这是为了保护个人信息。",
		"attendance_count": "累计签到 {count} 次",
		"boost_on": "显示二维码时屏幕不会熄灭。",
		"boost_low_battery": "电量不足，未调高亮度。",
		"menu_language": "语言",
		"menu_font_size": "文字大小",
		"menu_font_system": "跟随设备",
		"menu_font_family": "字体",
		"menu_color_mode": "显示模式",
		"color_mode_system": "跟随设备",
		"color_mode_light": "浅色",
		"color_mode_dark": "深色",
		"menu_convenience": "便捷设置",
		"auto_open_pass": "打开应用时直接显示二维码",
		"boost_brightness": "显示二维码时调到最亮（电量 20% 以上时）",
		"vibration": "签到完成时振动提示",
		"font_family_ud": "易读字体 (默认)",
		"font_family_pretendard": "Pretendard",
		"back": "上一步",
		"pass_label": "数字签到证",
		"greeting": "{name}",
		"onboard_heading": "只要出示二维码就能完成签到",
		"onboard_lead": "只需设置一次。请选择符合您的情况。",
		"skip": "跳至主要内容",
		"demo_badge": "天胜 QR 原型・演示数据",
		"menu_label": "主菜单",
		"side_menu": "侧边菜单",
		"menu_home": "首页",
		"menu_visitor": "我的出席 QR",
		"menu_scanner": "QR 扫描",
		"menu_admin": "出席管理",
		"menu_settings": "设置",
		"app_switch": "切换应用",
		"am_title": "我的账号",
		"am_none": "尚未登录",
		"am_none_hint": "登录后即可在此设备上使用您的 QR。",
		"am_member_hint": "已在此设备登录",
		"am_demo": "演示中",
		"am_demo_hint": "当前显示示例信息。",
		"am_demo_end": "结束演示",
		"am_social": "关联社交账号登录",
		"am_login": "登录",
		"am_register": "首次登记",
		"am_admin_login": "管理员登录",
		"am_admin_account": "我的管理员账号",
		"am_logout": "退出登录",
		"am_logout_title": "要退出登录吗？",
		"am_logout_body": "您的 QR 将从此设备移除。若要再次使用，需要已登记的通行密钥、已关联的 Kakao 或 Google 账号，或在其他设备上创建的转移代码。都没有时，需由负责人确认。",
		"am_cancel": "取消",
		"app_member": "食口应用",
		"app_scanner": "扫描应用",
		"app_admin": "管理员网页", "app_demo": "演示说明",
		"calendar_caption": "{month}出席日历", "stamp_changed": "出席印章已更改为“{name}”。指定活动印章的日期会使用该印章。",
		"stamp_cheonilguk": "天一国", "stamp_ffwpu": "家庭联合会", "stamp_ffwpu_purple": "家庭联合会（紫色）", "stamp_ffwpu_gold_purple": "家庭联合会（金色、紫色）", "stamp_ffwpu_gold": "家庭联合会（金色）", "stamp_ffwpu_gold_blue": "家庭联合会（金色、蓝色）", "stamp_ffwpu_blue": "家庭联合会（蓝色）", "stamp_ffwpu_green": "家庭联合会（绿色）", "stamp_ffwpu_contrast": "家庭联合会（高对比度）",
		"month_prev": "上个月", "month_next": "下个月", "page_title": "{name} · 天胜 QR", "cheon_label": "天历 {date}", "cheon_year": "{year}年 {date}", "cheon_day": "{month}月{day}日", "cheon_leap": "闰",
		"toast_close": "点击即可关闭", "home_link": "回首页", "app_label_member": "食口",
		"app_label_scanner": "扫描",
		"app_label_admin": "管理员",
		"scan_stage_off": "相机已关闭。请点击下方的“打开相机”。",
		"footer": "此为原型，请勿输入真实个人信息。",
		"intro_title": "一个 QR 完成礼拜签到", "intro_guide": "查看使用方法",
		"intro_lead": "在礼拜堂入口出示手机上的 QR 即可，不必填写姓名，也不必排队核对。",
		"intro_register": "首次登记",
		"intro_login": "登录",
		"intro_free": "无需安装应用，在此页面即可使用。",
		"intro_how": "使用方法",
		"intro_step1": "登记一次",
		"intro_step1_d": "输入姓名、出生日期等信息，只需第一次填写。",
		"intro_step2": "出示 QR",
		"intro_step2_d": "将您的 QR 对准入口的扫描器。",
		"intro_step3": "签到完成",
		"intro_step3_d": "屏幕会显示欢迎信息，并在日历上盖章。",
		"intro_feat": "方便之处",
		"intro_f_cal": "签到印章日历",
		"intro_f_cal_d": "在日历上查看出席的日子和参加的活动。",
		"intro_f_family": "与家人一起",
		"intro_f_family_d": "可一次完成已关联家人的签到。",
		"intro_f_off": "没有网络也可以",
		"intro_f_off_d": "打开过一次的 QR，离线时也能出示。",
		"intro_f_login": "更换手机时",
		"intro_f_login_d": "关联 Kakao 或 Google 账号，即可在新手机上直接登录。",
		"intro_f_size": "易于阅读的画面",
		"intro_f_size_d": "可选择文字大小、对比度和 6 种语言。",
		"intro_f_privacy": "个人信息保护",
		"intro_f_privacy_d": "QR 中不含姓名或电话号码。",
		"intro_privacy_link": "个人信息处理方针",
		"intro_end": "从下次礼拜开始用 QR 签到",
		"intro_end_d": "以前登记过的话，只需登录即可。",
		"intro_card": "我的签到 QR",
		"intro_card_ok": "签到完成",
		"home_title": "天胜 QR 原型",
		"home_lead": "一次呈现我的出席 QR、QR 扫描与出席管理的原型。",
		"home_visitor_desc": "查看在入口出示的 QR 与出席印章。",
		"home_scanner_desc": "扫描 QR 确认出席，也可试扫。",
		"home_admin_desc": "查看名单、统计、未出席者、周出席表与审批程序。",
		"home_settings_desc": "更改语言、文字大小与显示模式。",
		"home_field": "现场工具",
		"home_field_desc": "固定地点 QR、自助机、电话号码签到与大字指引。",
		"visitor_lead": "请在礼拜堂入口出示上方的二维码。二维码每 30 秒更新一次，因此无法使用屏幕截图。二维码不含个人信息。",
		"visitor_select": "选择演示通行证",
		"visitor_stamps": "出席日历",
		"visitor_stamps_desc": "出席的日子会盖上印章。",
		"visitor_stamp_choice": "选择出席印章",
		"scanner_lead": "打开后相机会立即启动,请对准 QR。没有相机可用试扫。",
		"scanner_event": "活动",
		"scanner_demo_person": "试扫签到的人",
		"scanner_demo_button": "试扫",
		"scanner_camera_button": "开启相机",
		"scanner_camera_off": "关闭相机",
		"admin_lead": "电话号码部分隐藏，CSV 也不含电话号码。",
		"admin_csv": "下载 CSV",
		"admin_reset": "重置演示数据",
		"admin_name": "姓名",
		"admin_birth": "出生日期",
		"admin_phone": "电话号码",
		"admin_status": "状态",
		"admin_count": "累计出席",
		"admin_register": "新登记",
		"admin_register_button": "登记",
		"settings_lead": "点按要更改的项目。",
		"settings_list_label": "设置项目",
		"settings_back": "设置",
		"settings_language": "语言",
		"settings_font": "文字大小",
		"settings_font_system": "配合设备",
		"settings_font_family": "字体",
		"settings_font_ud": "KoddiUD OnGothic",
		"font_family_system": "系统字体 (设备默认)",
		"font_group_basic": "基本",
		"font_group_korean": "韩文字体",
		"font_group_latin": "英文字体 (韩文用默认字体)",
		"font_group_japanese": "日文字体 (韩文用默认字体)",
		"font_preview_title": "预览",
		"font_preview_text": "가나다라 天苑宫 ABC 123",
		"font_size_note": "首次选择时会下载 {size}MB 的字体文件。使用移动数据可能需要一些时间。",
		"font_loading": "正在下载字体…",
		"settings_mode": "显示模式",
		"settings_mode_contrast": "显示模式与对比度",
		"language_confirm_title": "要更改语言吗？",
		"language_confirm_text": "界面文字将改为{language}。",
		"language_apply": "更改",
		"settings_contrast": "增强对比度",
		"settings_contrast_hint": "将文字与背景的对比度提高到 7:1 以上，并为按钮和输入框加上边框。",
		"settings_contrast_device": "设备设置已开启增强对比度，因此始终应用。",
		"settings_mode_system": "配合设备设置",
		"settings_mode_light": "浅色",
		"settings_mode_dark": "深色",
		"settings_notice": "通知",
		"settings_access": "QR 显示・振动",
		"settings_group_display": "显示",
		"account_title": "个人信息与安全",
		"account_lead": "在此管理个人信息和登录方式。",
		"profile_edit_title": "修改个人信息",
		"pi_title": "个人图标",
		"account_group_personal": "个人信息",
		"account_group_security": "登录与安全",
		"account_group_family": "家人",
		"account_group_data": "数据与隐私",
		"account_open_hint": "姓名、所属、生物识别、家人、删除申请",
		"label_name": "姓名",
		"find_open": "登录",
		"family_open": "家人同行出席",
		"delete_open": "申请删除信息",
		"settings_theme_color": "主题色",
		"theme_name_default": "天心苑紫（默认）",
		"theme_name_ffwpugreen": "家庭联合会绿",
		"theme_name_hjblue": "HJ 重点蓝",
		"theme_name_sunmoonred": "鲜文大学红",
		"theme_name_sunmoongreen": "鲜文大学绿",
		"theme_name_gapyeongblue": "加平郡蓝",
		"theme_name_gapyeonggreen": "加平郡绿",
		"theme_name_gapyeonggray": "加平郡灰",
		"theme_name_govblue": "韩国政府蓝",
		"theme_name_govred": "韩国政府红",
		"theme_name_govgray": "韩国政府灰",
		"theme_name_taegeukred": "太极旗红",
		"theme_name_taegeukblue": "太极旗蓝",
		"theme_name_purewhite": "纯白色",
		"theme_name_pureblack": "纯黑色",
		"theme_color_title": "主题色",
		"theme_color_lead": "更改应用的强调色。选择的颜色会保存到您的账号，在每台登录的设备上都相同。未选择时使用教会的颜色。",
		"theme_color_login": "登录后即可选择主题色。登录前会以教会的颜色显示。",
		"theme_color_church": "教会指定色",
		"color_red": "红色",
		"color_orange": "橙色",
		"color_yellow": "黄色",
		"color_lime": "黄绿色",
		"color_green": "绿色",
		"color_teal": "蓝绿色",
		"color_sky": "天蓝色",
		"color_blue": "蓝色",
		"color_indigo": "靛蓝色",
		"color_purple": "紫色",
		"color_magenta": "紫红色",
		"color_pink": "粉红色",
		"color_brown": "棕色",
		"color_gray": "灰色",
		"color_white": "白色",
		"color_black": "黑色",
		"color_dark": "深{color}",
		"color_light": "浅{color}",
		"theme_color_custom": "自行选择",
		"theme_color_code": "色码",
		"theme_color_saved": "已更改主题色。",
		"theme_color_invalid": "请输入像 #1B3A6B 这样的色码（# 加六位）。",
		"moved_notice": "此设置已移至“设置 › 个人信息与安全”。",
		"settings_group_attend": "QR・出席",
		"settings_group_security": "安全",
		"settings_group_help": "帮助・个人信息",
		"settings_privacy": "隐私政策",
		"settings_on": "开启",
		"settings_off": "关闭",
		"settings_auto_open": "打开时直接显示 QR",
		"settings_boost": "显示 QR 时提高屏幕亮度",
		"settings_vibration": "出席时振动",
		"settings_font_hint": "可从 75% 到 250%，每次 5%。",
		"settings_font_preview": "预览：天苑宫天胜大教会礼拜指南",
		"settings_saved": "已保存设置。",
		"font_reset": "重置文字大小",
		"guide_open": "使用说明",
		"cheonryeok_today": "今天是 {date}。",
		"bio_title": "生物识别",
		"pk_intro": "使用指纹、面容或屏幕锁登录。登记后，即使我的 QR 不见了也能再次打开。指纹和面容信息不会离开设备。",
		"pk_empty": "没有已登记的通行密钥。",
		"pk_default": "通行密钥",
		"pk_added_at": "登记 {time}",
		"pk_used_at": "上次使用 {time}",
		"pk_never": "无",
		"pk_label": "设备名称（选填）",
		"pk_label_hint": "例如：我的手机",
		"pk_add": "在此设备登记通行密钥",
		"pk_added": "已登记通行密钥“{name}”。下次请点“使用通行密钥登录”。",
		"pk_remove": "删除",
		"pk_remove_aria": "删除 {name}",
		"pk_confirm": "要删除“{name}”吗？之后将无法用这个通行密钥登录。",
		"pk_removed": "已删除通行密钥。",
		"pk_unsupported": "此浏览器不支持通行密钥，请用其他方式登录。",
		"pk_unsupported_button": "不支持通行密钥",
		"pk_church_off": "教会未使用通行密钥登录。所有者可在管理员账号中开启。",
		"pk_need_login": "登录后即可登记通行密钥。",
		"pk_demo": "这是演示，不会实际保存。",
		"pk_login": "使用通行密钥登录",
		"pk_login_body": "如果已在“生物识别”登记指纹或面容，即可直接登录。",
		"pk_not_linked": "此通行密钥未登记或无法确认，请用其他方式登录。",
		"pk_cancelled": "已取消或超时，请再试一次。",
		"pk_exists": "此设备已登记通行密钥。",
		"pk_bad_address": "此网址无法使用通行密钥。",
		"pk_failed": "无法使用通行密钥。",
		"place_checkin_open": "用场地 QR 出席",
		"find_found": "已找到 {name} 的通行证。",
		"claim_issue": "发行转移代码",
		"claim_issue_hint": "10 分钟内在新手机的“登录”页面输入下方代码即可转移通行证。代码只能用一次。",
		"claim_input_label": "输入转移代码",
		"claim_issued": "已发行代码，有效至 {time}。",
		"family_title": "家人陪同出席",
		"family_desc": "选择一起签到的家人；扫描您的 QR 时，他们也会签到同一活动。",
		"family_save": "保存陪同家人",
		"family_saved": "已保存陪同家人。",
		"blessing_zone_title": "祝福・区域输入",
		"zone_label": "区域",
		"zone_none": "不选区域",
		"not_chosen": "未选择",
		"blessing_blessed": "祝福家庭",
		"blessing_none": "未祝福",
		"blessing_peace": "和平大使",
		"blessing_guest": "尚非食口",
		"blessing_status": "是否为食口／祝福",
		"generation_label": "世代",
		"generation_1": "1世",
		"generation_2": "2世",
		"generation_3": "3世",
		"generation_4": "4世",
		"save": "保存",
		"saved": "已保存。",
		"profile_request": "提交修改申请",
		"profile_phone_now": "当前号码：{phone}。仅在要更改时输入新号码。",
		"profile_phone_none": "尚未登记号码。例：010-1234-5678",
		"profile_request_hint": "修改内容需经管理员批准后才会生效。",
		"change_sent": "已提交修改申请，管理员批准后生效。",
		"change_no_changes": "没有变更的内容。",
		"change_withdrawn": "与当前信息相同，已取消之前的修改申请。",
		"change_pending": "等待批准的修改申请",
		"change_approved": "最近的修改申请已批准并生效。",
		"change_rejected": "最近的修改申请未被采用。",
		"change_reason": "原因：{reason}",
		"change_cancel": "取消申请",
		"change_canceled": "已取消修改申请。",
		"change_requested_at": "申请时间：{time}",
		"auto_mode": "自动模式（连续扫描）",
		"auto_mode_hint": "自动模式下处理后相机仍开启等待下一个 QR。关闭时扫描一次后相机停止。",
		"auto_ready": "请出示下一个 QR。（已连续处理 {count} 件）",
		"stamp_logo": "默认印章",
		"stamp_choice_current": "已选印章",
		"field_title": "现场工具"
	},
	"fil": {
		"pass_title": "Digital na Attendance Pass",
		"show_qr": "Ipakita ang QR code na ito sa scanner.",
		"brightness_hint": "Kung hindi ma-scan, lakasan ang liwanag ng screen.",
		"qr_label": "Attendance QR code ni {name}",
		"menu_stamp": "Tatak ng attendance",
		"menu_stamp_hint": "Piliin ang tatak sa mga araw na dumalo ka. Kung may sariling tatak ang event, iyon ang gagamitin.",
		"close": "Isara",
		"welcome_done": "Naka-check in ka na.",
		"welcome_duplicate": "Naka-check in ka na ngayong araw.",
		"welcome_count": "Ito ang iyong ika-{count} na check-in.",
		"listen_again": "Pakinggan muli ang pagbati",
		"calendar_open": "Kalendaryo ng attendance",
		"calendar_prev": "Nakaraang buwan",
		"calendar_next": "Susunod na buwan",
		"welcome_companions": "Kasama mong nag-check in sina {names}.",
		"find_title": "Mag-login",
		"find_lead": "Ilagay ang pangalang ginamit mo sa pagpaparehistro, at ang huling 4 na numero ng telepono o ang iyong petsa ng kapanganakan.",
		"find_name": "Pangalan",
		"find_phone": "Huling 4 na numero ng telepono",
		"find_phone_hint": "4 na numero (hal. 5678 para sa 010-1234-5678)",
		"find_submit": "Hanapin",
		"find_error_title": "Walang nakitang tugma.",
		"find_error_body": "Pakisuri ang pangalan at numero.",
		"find_attempts_left": "{count} subok pa ang natitira",
		"find_method_legend": "Paano mo ito gustong hanapin?",
		"find_method_phone": "Huling 4 na numero ng telepono",
		"find_method_birth": "Petsa ng kapanganakan",
		"find_birth_legend": "Petsa ng kapanganakan",
		"find_birth_invalid": "Pakilagay ang tamang petsa ng kapanganakan gamit ang 8 numero, halimbawa 19600305.",
		"birth_hint": "8 numero: taon, buwan, araw (halimbawa, 19600305 para sa Marso 5, 1960)",
		"birth_ph": "hal. 19600305",
		"find_no_phone_hint": "Walang telepono? Puwede ang iyong petsa ng kapanganakan.",
		"claim_title": "Ilipat ang pass",
		"claim_ok": "Nasa teleponong ito na ang iyong pass.",
		"claim_expired": "Expired na ang code na ito. Humingi ng bagong QR sa staff.",
		"claim_used": "Nagamit na ang code na ito. Humingi ng bagong QR sa staff.",
		"claim_unknown": "Hindi nakita ang code. Pakitanong ulit sa staff.",
		"find_name_required": "Pakilagay ang iyong pangalan.",
		"find_phone_invalid": "Pakilagay ang 4 na numero.",
		"find_many": "Higit sa isang tao ang tugma. Pakitanong sa help desk.",
		"label_group": "Grupo",
		"label_gender": "Kasarian (opsyonal)",
		"gender_none": "Ayaw sabihin",
		"gender_male": "Lalaki",
		"gender_female": "Babae",
		"label_citizen_no": "Numero ng Cheon Il Guk citizen card (opsyonal)",
		"citizen_no_now": "Kasalukuyan: {number}. I-type lang kung babaguhin.",
		"label_church": "Simbahan",
		"church_other": "Wala sa listahan (i-type ang pangalan)",
		"church_name": "Pangalan ng simbahan",
		"church_required": "Ilagay ang pangalan ng simbahan.",
		"type_in": "I-type",
		"group_name": "Pangalan ng departamento",
		"group_required": "Ilagay ang pangalan ng departamento.",
		"guardian_title": "Guardian",
		"guardian_lead": "Para sa wala pang 14 taong gulang, guardian ang dapat magsulat at pumayag dito.",
		"guardian_name": "Pangalan ng guardian",
		"guardian_phone": "Numero ng telepono ng guardian",
		"guardian_relation": "Kaugnayan sa bata",
		"relation_father": "Ama",
		"relation_mother": "Ina",
		"relation_grand": "Lolo o lola",
		"guardian_consent": "Bilang guardian, pumapayag ako sa pagkolekta at paggamit ng personal at sensitibong impormasyon (gawaing panrelihiyon) ng bata. (Kailangan)",
		"guardian_required": "Ilagay ang pangalan, numero ng telepono at kaugnayan ng guardian, tapos i-check ang pagpayag.",
		"label_blessing": "Blessing",
		"lock_body": "Pagkatapos ng {count} sunod-sunod na mali, ihihinto muna ang paghahanap nang {seconds} segundo para maprotektahan ang personal na impormasyon.",
		"attendance_count": "{count} beses ka nang nag-check in",
		"boost_on": "Mananatiling bukas ang screen habang nakapakita ang QR.",
		"boost_low_battery": "Mahina ang baterya kaya hindi itinaas ang liwanag.",
		"menu_language": "Wika",
		"menu_font_size": "Laki ng letra",
		"menu_font_system": "Ayon sa device",
		"menu_font_family": "Font",
		"menu_color_mode": "Itsura ng screen",
		"color_mode_system": "Ayon sa device",
		"color_mode_light": "Maliwanag",
		"color_mode_dark": "Madilim",
		"menu_convenience": "Ginhawa",
		"auto_open_pass": "Ipakita agad ang QR pagbukas ng app",
		"boost_brightness": "Pinakamaliwanag habang nakapakita ang QR (kung 20% pataas ang baterya)",
		"vibration": "Mag-vibrate kapag naka-check in",
		"font_family_ud": "Madaling basahing font (default)",
		"font_family_pretendard": "Pretendard",
		"back": "Bumalik",
		"pass_label": "Digital na Attendance Pass",
		"greeting": "{name}",
		"onboard_heading": "Ipakita lang ang QR code para mag-check in",
		"onboard_lead": "Isang beses mo lang itong ise-set up. Piliin ang bagay sa iyo.",
		"skip": "Lumaktaw sa pangunahing nilalaman",
		"demo_badge": "Prototype ng Cheon Seung QR · Demo data",
		"menu_label": "Pangunahing menu",
		"side_menu": "Side menu",
		"menu_home": "Home",
		"menu_visitor": "Aking attendance QR",
		"menu_scanner": "QR scan",
		"menu_admin": "Pamamahala ng attendance",
		"menu_settings": "Mga setting",
		"app_switch": "Lumipat ng app",
		"am_title": "Account ko",
		"am_none": "Hindi naka-login",
		"am_none_hint": "Mag-login para magamit ang QR mo sa device na ito.",
		"am_member_hint": "Naka-login sa device na ito",
		"am_demo": "Naka-demo",
		"am_demo_hint": "Halimbawang impormasyon ang ipinapakita.",
		"am_demo_end": "Tapusin ang demo",
		"am_social": "Pagkonekta ng social login",
		"am_login": "Mag-login",
		"am_register": "Magrehistro",
		"am_admin_login": "Admin login",
		"am_admin_account": "Admin account ko",
		"am_logout": "Mag-logout",
		"am_logout_title": "Mag-logout?",
		"am_logout_body": "Mawawala ang QR mo sa device na ito. Para magamit ulit, kailangan ang passkey, nakakonektang Kakao o Google account, o transfer code mula sa ibang device. Kung wala ang mga ito, kailangan ng kumpirmasyon ng staff.",
		"am_cancel": "Kanselahin",
		"app_member": "App ng miyembro",
		"app_scanner": "Scanner app",
		"app_admin": "Admin web", "app_demo": "Gabay sa demo",
		"calendar_caption": "Kalendaryo ng attendance para sa {month}", "stamp_changed": "Pinalitan na ang attendance stamp mo ng {name}. Gagamitin ang itinakdang event stamp sa mga araw na may nakatalaga nito.",
		"stamp_cheonilguk": "Cheon Il Guk", "stamp_ffwpu": "Family Federation", "stamp_ffwpu_purple": "Family Federation (lila)", "stamp_ffwpu_gold_purple": "Family Federation (ginto at lila)", "stamp_ffwpu_gold": "Family Federation (ginto)", "stamp_ffwpu_gold_blue": "Family Federation (ginto at asul)", "stamp_ffwpu_blue": "Family Federation (asul)", "stamp_ffwpu_green": "Family Federation (berde)", "stamp_ffwpu_contrast": "Family Federation (mataas ang contrast)",
		"month_prev": "Nakaraang buwan", "month_next": "Susunod na buwan", "page_title": "{name} · Cheon Seung QR", "cheon_label": "Heavenly Calendar {date}", "cheon_year": "taong {year} {date}", "cheon_day": "{month}/{day}", "cheon_leap": "leap ",
		"toast_close": "Pindutin para isara", "home_link": "Home", "app_label_member": "Miyembro",
		"app_label_scanner": "Scanner",
		"app_label_admin": "Admin",
		"scan_stage_off": "Naka-off ang camera. Pindutin ang “I-on ang camera” sa ibaba.",
		"footer": "Prototype ito; huwag maglagay ng tunay na personal na impormasyon.",
		"intro_title": "Attendance sa pagsamba gamit ang isang QR", "intro_guide": "Tingnan kung paano gamitin",
		"intro_lead": "Ipakita ang QR sa telepono mo sa pasukan. Hindi na kailangang magsulat ng pangalan o pumila para ma-check.",
		"intro_register": "Magrehistro",
		"intro_login": "Mag-login",
		"intro_free": "Magagamit agad dito sa browser. Walang app na i-install.",
		"intro_how": "Paano gamitin",
		"intro_step1": "Magrehistro nang isang beses",
		"intro_step1_d": "Ilagay ang pangalan, petsa ng kapanganakan at ilang detalye. Isang beses lang ito.",
		"intro_step2": "Ipakita ang QR",
		"intro_step2_d": "Itapat ang QR mo sa scanner sa pasukan.",
		"intro_step3": "Tapos na ang attendance",
		"intro_step3_d": "Lalabas ang pagbati at matatatakan ang araw sa kalendaryo mo.",
		"intro_feat": "Bakit madali ito",
		"intro_f_cal": "Kalendaryo ng attendance",
		"intro_f_cal_d": "Tingnan ang mga araw na dumalo ka at ang mga event na sinalihan mo.",
		"intro_f_family": "Kasama ang pamilya",
		"intro_f_family_d": "I-check in nang sabay ang mga kapamilyang nakakonekta sa iyo.",
		"intro_f_off": "Kahit walang internet",
		"intro_f_off_d": "Kapag nabuksan na, maipapakita ang QR mo kahit offline.",
		"intro_f_login": "Kapag nagpalit ng telepono",
		"intro_f_login_d": "Ikonekta ang Kakao o Google account para makapag-login agad sa bagong telepono.",
		"intro_f_size": "Madaling basahin",
		"intro_f_size_d": "Piliin ang laki ng teksto, contrast at isa sa 6 na wika.",
		"intro_f_privacy": "Privacy mo",
		"intro_f_privacy_d": "Walang pangalan o numero ng telepono sa QR.",
		"intro_privacy_link": "Patakaran sa privacy",
		"intro_end": "Gamitin ang QR mula sa susunod na pagsamba",
		"intro_end_d": "Nakarehistro ka na? Mag-login lang.",
		"intro_card": "QR ng attendance ko",
		"intro_card_ok": "Tapos na ang attendance",
		"home_title": "Prototype ng Cheon Seung QR",
		"home_lead": "Prototype na nagpapakita ng iyong attendance QR, QR scan, at pamamahala ng attendance.",
		"home_visitor_desc": "Tingnan ang QR na ipapakita sa pasukan at ang iyong attendance stamps.",
		"home_scanner_desc": "I-scan ang QR para sa attendance. May test scan din.",
		"home_admin_desc": "Tingnan ang listahan, estadistika, mga absent, lingguhang tala, at approvals.",
		"home_settings_desc": "Palitan ang wika, laki ng teksto, at display mode.",
		"home_field": "Mga field tool",
		"home_field_desc": "Place QR at malaking teksto na gabay.",
		"visitor_lead": "Ipakita ang QR sa itaas sa pasukan ng simbahan. Nagbabago ito kada 30 segundo, kaya hindi magagamit ang screenshot. Wala itong personal na impormasyon.",
		"visitor_select": "Pumili ng demo pass",
		"visitor_stamps": "Kalendaryo ng attendance",
		"visitor_stamps_desc": "May stamp ang mga araw na dumalo ka.",
		"visitor_stamp_choice": "Piliin ang attendance stamp",
		"scanner_lead": "Bubukas agad ang camera pagbukas nito. Itapat ito sa QR. Kung walang camera, gumamit ng test scan.",
		"scanner_event": "Event",
		"scanner_demo_person": "Tao para sa test check-in",
		"scanner_demo_button": "Test scan",
		"scanner_camera_button": "I-on ang camera",
		"scanner_camera_off": "I-off ang camera",
		"admin_lead": "Bahagyang nakatago ang numero ng telepono at wala ito sa CSV.",
		"admin_csv": "I-download ang CSV",
		"admin_reset": "I-reset ang demo data",
		"admin_name": "Pangalan",
		"admin_birth": "Petsa ng kapanganakan",
		"admin_phone": "Telepono",
		"admin_status": "Katayuan",
		"admin_count": "Kabuuang check-in",
		"admin_register": "Bagong rehistro",
		"admin_register_button": "Magrehistro",
		"settings_lead": "I-tap ang item na babaguhin.",
		"settings_list_label": "Mga item ng setting",
		"settings_back": "Mga setting",
		"settings_language": "Wika",
		"settings_font": "Laki ng teksto",
		"settings_font_system": "Ayon sa device",
		"settings_font_family": "Font",
		"settings_font_ud": "KoddiUD OnGothic",
		"font_family_system": "System font (default ng device)",
		"font_group_basic": "Basic",
		"font_group_korean": "Mga Korean font",
		"font_group_latin": "Mga Latin font (default font para sa Korean)",
		"font_group_japanese": "Mga Japanese font (default font para sa Korean)",
		"font_preview_title": "Preview",
		"font_preview_text": "가나다라 Cheon Won Gung ABC 123",
		"font_size_note": "Sa unang pagpili, magda-download ng {size} MB na font file. Maaaring matagalan sa mobile data.",
		"font_loading": "Dina-download ang font…",
		"settings_mode": "Display mode",
		"settings_mode_contrast": "Display Mode at Contrast",
		"language_confirm_title": "Palitan ang wika?",
		"language_confirm_text": "Ipapakita ang app sa {language}.",
		"language_apply": "Palitan",
		"settings_contrast": "Taasan ang contrast",
		"settings_contrast_hint": "Ginagawang 7:1 o higit pa ang contrast ng teksto at nilalagyan ng gilid ang mga button at field.",
		"settings_contrast_device": "Laging naka-on dahil naka-set ang device mo sa mas mataas na contrast.",
		"settings_mode_system": "Ayon sa device",
		"settings_mode_light": "Maliwanag",
		"settings_mode_dark": "Madilim",
		"settings_notice": "Mga abiso",
		"settings_access": "QR display at vibration",
		"settings_group_display": "Display",
		"account_title": "Personal na impormasyon at seguridad",
		"account_lead": "Pamahalaan dito ang iyong impormasyon at paraan ng pag-login.",
		"profile_edit_title": "I-edit ang impormasyon",
		"pi_title": "Larawan sa profile",
		"account_group_personal": "Personal na impormasyon",
		"account_group_security": "Pag-login at seguridad",
		"account_group_family": "Pamilya",
		"account_group_data": "Data at privacy",
		"account_open_hint": "Pangalan, grupo, biometrics, pamilya, kahilingan sa pagbura",
		"label_name": "Pangalan",
		"find_open": "Mag-login",
		"family_open": "Check-in kasama ang pamilya",
		"delete_open": "Humiling na burahin ang impormasyon ko",
		"settings_theme_color": "Kulay ng tema",
		"theme_name_default": "Cheonshimwon Purple (default)",
		"theme_name_ffwpugreen": "FFWPU Green",
		"theme_name_hjblue": "HJ Point Blue",
		"theme_name_sunmoonred": "Sun Moon University Red",
		"theme_name_sunmoongreen": "Sun Moon University Green",
		"theme_name_gapyeongblue": "Gapyeong County Blue",
		"theme_name_gapyeonggreen": "Gapyeong County Green",
		"theme_name_gapyeonggray": "Gapyeong County Gray",
		"theme_name_govblue": "Korean Government Blue",
		"theme_name_govred": "Korean Government Red",
		"theme_name_govgray": "Korean Government Gray",
		"theme_name_taegeukred": "Taegukgi Red",
		"theme_name_taegeukblue": "Taegukgi Blue",
		"theme_name_purewhite": "Purong Puti",
		"theme_name_pureblack": "Purong Itim",
		"theme_color_title": "Kulay ng tema",
		"theme_color_lead": "Pinapalitan ang accent color ng app. Sine-save sa account mo ang napiling kulay at lalabas ito sa bawat device kung saan ka naka-log in. Kung wala kang pipiliin, kulay ng simbahan ang gagamitin.",
		"theme_color_login": "Mag-log in para pumili ng kulay ng tema. Bago iyon, kulay ng simbahan ang ipapakita.",
		"theme_color_church": "Kulay ng simbahan",
		"color_red": "Pula",
		"color_orange": "Kahel",
		"color_yellow": "Dilaw",
		"color_lime": "Dilaw-berde",
		"color_green": "Berde",
		"color_teal": "Asul-berde",
		"color_sky": "Asul-langit",
		"color_blue": "Asul",
		"color_indigo": "Indigo",
		"color_purple": "Lila",
		"color_magenta": "Magenta",
		"color_pink": "Rosas",
		"color_brown": "Kayumanggi",
		"color_gray": "Abo",
		"color_white": "Puti",
		"color_black": "Itim",
		"color_dark": "Madilim na {color}",
		"color_light": "Mapusyaw na {color}",
		"theme_color_custom": "Pumili ng kulay",
		"theme_color_code": "Code ng kulay",
		"theme_color_saved": "Pinalitan ang kulay ng tema.",
		"theme_color_invalid": "Maglagay ng code ng kulay na may # at anim na karakter, gaya ng #1B3A6B.",
		"moved_notice": "Inilipat ang setting na ito sa “Mga setting › Personal na impormasyon at seguridad”.",
		"settings_group_attend": "QR at attendance",
		"settings_group_security": "Seguridad",
		"settings_group_help": "Tulong at privacy",
		"settings_privacy": "Patakaran sa privacy",
		"settings_on": "Naka-on",
		"settings_off": "Naka-off",
		"settings_auto_open": "Ipakita agad ang QR pagbukas",
		"settings_boost": "Paliwanagin ang screen habang ipinapakita ang QR",
		"settings_vibration": "Mag-vibrate sa check-in",
		"settings_font_hint": "Maaaring ayusin mula 75% hanggang 250%, 5% bawat hakbang.",
		"settings_font_preview": "Preview: Gabay sa pagsamba ng Cheon Won Gung Cheon Seung Church",
		"settings_saved": "Na-save ang mga setting.",
		"font_reset": "I-reset ang laki ng teksto",
		"guide_open": "Paano gamitin",
		"cheonryeok_today": "Ngayon ay {date}.",
		"bio_title": "Biometrics",
		"pk_intro": "Mag-login gamit ang fingerprint, mukha, o screen lock. Kapag na-set up mo na, mabubuksan mo ulit ang QR mo kahit mawala ito. Hindi lumalabas sa device ang fingerprint at mukha mo.",
		"pk_empty": "Walang nakarehistrong passkey.",
		"pk_default": "Passkey",
		"pk_added_at": "Idinagdag {time}",
		"pk_used_at": "Huling ginamit {time}",
		"pk_never": "wala pa",
		"pk_label": "Pangalan ng device (opsyonal)",
		"pk_label_hint": "hal. Telepono ko",
		"pk_add": "Magdagdag ng passkey sa device na ito",
		"pk_added": "Naidagdag ang passkey na “{name}”. Sa susunod, pindutin ang “Mag-login gamit ang passkey”.",
		"pk_remove": "Burahin",
		"pk_remove_aria": "Burahin ang {name}",
		"pk_confirm": "Buburahin ang “{name}”? Hindi ka na makakapag-login gamit ang passkey na ito.",
		"pk_removed": "Nabura ang passkey.",
		"pk_unsupported": "Hindi suportado ng browser na ito ang passkey. Mag-login sa ibang paraan.",
		"pk_unsupported_button": "Hindi suportado ang passkey",
		"pk_church_off": "Hindi gumagamit ng passkey login ang simbahan. Maaari itong i-on ng may-ari sa mga admin account.",
		"pk_need_login": "Mag-login muna para makapagdagdag ng passkey.",
		"pk_demo": "Demo ito, kaya walang talagang nase-save.",
		"pk_login": "Mag-login gamit ang passkey",
		"pk_login_body": "Kung nairehistro mo ang fingerprint o mukha mo sa “Biometrics”, makakapag-login ka agad.",
		"pk_not_linked": "Hindi nakarehistro o hindi nakumpirma ang passkey. Mag-login sa ibang paraan.",
		"pk_cancelled": "Kinansela o nag-expire ang passkey. Subukan ulit.",
		"pk_exists": "May passkey na ang device na ito.",
		"pk_bad_address": "Hindi magagamit ang passkey sa address na ito.",
		"pk_failed": "Hindi nagamit ang passkey.",
		"place_checkin_open": "Mag-check in gamit ang place QR",
		"find_found": "Natagpuan ang pass ni {name}.",
		"claim_issue": "Mag-issue ng transfer code",
		"claim_issue_hint": "Sa bagong phone, buksan ang \"Mag-login\" at ilagay ang code sa loob ng 10 minuto para ilipat ang pass. Isang beses lang ito magagamit.",
		"claim_input_label": "Ilagay ang transfer code",
		"claim_issued": "Na-issue ang code. Valid hanggang {time}.",
		"family_title": "Check-in kasama ang pamilya",
		"family_desc": "Piliin ang kapamilya na isasama; kapag na-scan ang QR mo, ma-che-check in din sila sa parehong event.",
		"family_save": "I-save ang family companions",
		"family_saved": "Na-save ang family companions.",
		"blessing_zone_title": "Blessing at area",
		"zone_label": "Area",
		"zone_none": "Walang area",
		"not_chosen": "Hindi pinili",
		"blessing_blessed": "Blessed Family",
		"blessing_none": "Hindi pa blessed",
		"blessing_peace": "Ambassador for Peace",
		"blessing_guest": "Hindi pa miyembro",
		"blessing_status": "Katayuan ng miyembro / Blessing",
		"generation_label": "Henerasyon",
		"generation_1": "Unang henerasyon",
		"generation_2": "Ikalawang henerasyon",
		"generation_3": "Ikatlong henerasyon",
		"generation_4": "Ikaapat na henerasyon",
		"save": "I-save",
		"saved": "Na-save.",
		"profile_request": "Ipadala ang hiling na pagbabago",
		"profile_phone_now": "Kasalukuyang numero: {phone}. Maglagay lang ng bagong numero kung papalitan ito.",
		"profile_phone_none": "Walang nakarehistrong numero. Halimbawa: 010-1234-5678",
		"profile_request_hint": "Magkakabisa ang mga pagbabago kapag inaprubahan ng admin.",
		"change_sent": "Naipadala ang hiling. Magkakabisa ito kapag inaprubahan ng admin.",
		"change_no_changes": "Walang nabago.",
		"change_withdrawn": "Kapareho ito ng kasalukuyang impormasyon, kaya kinansela ang naunang kahilingan.",
		"change_pending": "Hiling na naghihintay ng pag-apruba",
		"change_approved": "Inaprubahan at nailapat na ang huling hiling mo.",
		"change_rejected": "Hindi nailapat ang huling hiling mo.",
		"change_reason": "Dahilan: {reason}",
		"change_cancel": "Kanselahin ang hiling",
		"change_canceled": "Nakansela ang hiling.",
		"change_requested_at": "Hiniling: {time}",
		"auto_mode": "Auto mode (tuloy-tuloy na scan)",
		"auto_mode_hint": "Sa auto mode, mananatiling naka-on ang camera para sa susunod na QR. Kapag naka-off, hihinto ito pagkatapos ng isang scan.",
		"auto_ready": "Ipakita ang susunod na QR. ({count} ang na-scan)",
		"stamp_logo": "Default stamp",
		"stamp_choice_current": "Napiling tatak",
		"field_title": "Mga field tool"
	}
};

var tts_language = { ko: "ko-KR", en: "en-US", ja: "ja-JP", "zh-TW": "zh-TW", "zh-CN": "zh-CN", fil: "fil-PH" };

function current_language() {
	var language = load_prefs().language;
	return i18n[language] ? language : "ko";
}

/* 번역: t("welcome_count", { count: 3 })처럼 {이름} 자리를 채웁니다. */
function t(key, vars) {
	var language = current_language();
	var text = (i18n[language] && i18n[language][key]) || i18n.ko[key] || key;
	if (vars) {
		text = text.replace(/\{(\w+)\}/g, function (match, name) {
			return vars[name] === undefined ? match : String(vars[name]);
		});
	}
	return text;
}

/* 글꼴 목록: 설정 화면과 실제 적용이 모두 이 목록 하나를 씁니다.
   글꼴 파일(@font-face)은 저장소 root/font.css에 있고, 고른 글꼴만 받습니다.
   ud: 언어별 기본(한국어 KoddiUD, 일본어 BIZ UD)이라 따로 덮지 않습니다.
   size_mb: 처음 고를 때 받는 대략의 파일 크기(보통 굵기, WOFF2 기준).
   langs: 그 언어의 글자를 모두 가진 앱 언어(글꼴 파일의 글자표로 확인). 설정 화면은 지금 언어를 지원하는 글꼴만 보여 줍니다.
          system·ud(기본)는 langs 가 없고 언제나 보입니다. */
var font_family_fallback = '"KoddiUDOnGothic", "Pretendard Variable"';
var font_family_catalog = [
	{ id: "system", group: "basic", label_key: "font_family_system", stack: 'system-ui, -apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo", "Malgun Gothic", "Noto Sans KR", sans-serif' },
	{ id: "ud", group: "basic", label_key: "settings_font_ud", stack: "" },
	{ id: "pretendard", langs: ["ko", "en", "ja", "zh-TW", "fil"], group: "korean", label: "Pretendard", stack: '"Pretendard Variable"' },
	{ id: "pretendard_gov", langs: ["ko", "en", "ja", "zh-TW", "fil"], group: "korean", label: "Pretendard GOV", stack: '"PretendardGOV Variable"', size_mb: 5.4 },
	{ id: "nanum_barun", langs: ["ko", "en", "ja", "zh-TW"], group: "korean", label: "나눔바른고딕", stack: '"NanumBarunGothic"', size_mb: 1.3 },
	{ id: "spoqa", langs: ["ko", "en", "ja", "zh-TW", "zh-CN", "fil"], group: "korean", label: "Spoqa Han Sans Neo", stack: '"Spoqa Han Sans Neo"', size_mb: 8.5 },
	{ id: "s_core_dream", langs: ["ko", "en"], group: "korean", label: "에스코어 드림", stack: '"S-Core Dream"', size_mb: 0.2 },
	{ id: "kopub_dotum", langs: ["ko", "en", "ja", "zh-TW", "fil"], group: "korean", label: "KoPub 돋움", stack: '"KoPubWorld Dotum"', size_mb: 1.7 },
	{ id: "kopub_batang", langs: ["ko", "en", "ja", "zh-TW", "fil"], group: "korean", label: "KoPub 바탕", stack: '"KoPubWorld Batang"', serif: true, size_mb: 2.7 },
	{ id: "chosun_gulim", langs: ["ko", "en", "ja", "zh-TW"], group: "korean", label: "조선가는고딕", stack: '"Chosun Gulim Thin"', size_mb: 0.8 },
	{ id: "chosun_gothic", langs: ["ko", "en", "ja", "zh-TW"], group: "korean", label: "조선견고딕", stack: '"Chosun Gothic Bold"', size_mb: 1.2 },
	{ id: "chosun_shin_myeongjo", langs: ["ko", "en", "ja", "zh-TW"], group: "korean", label: "조선신명조", stack: '"Chosun Shin Myeongjo"', serif: true, size_mb: 1.6 },
	{ id: "chosun_bold_myeongjo", langs: ["ko", "en", "ja", "zh-TW"], group: "korean", label: "조선굵은명조", stack: '"Chosun Bold Myeongjo"', serif: true, size_mb: 1.6 },
	{ id: "chosun_gungseo", langs: ["ko", "en", "ja", "zh-TW"], group: "korean", label: "조선궁서체", stack: '"Chosun Gungseo"', serif: true, size_mb: 2.2 },
	{ id: "chosun_centennial", langs: ["ko", "en"], group: "korean", label: "조선100년체", stack: '"Chosun Centennial"', serif: true, size_mb: 1.1 },
	{ id: "inter", langs: ["en", "fil"], group: "latin", label: "Inter", stack: '"Inter Variable"' },
	{ id: "roboto", langs: ["en", "fil"], group: "latin", label: "Roboto", stack: '"Roboto"' },
	{ id: "google_sans", langs: ["en", "fil"], group: "latin", label: "Google Sans", stack: '"Google Sans"' },
	{ id: "biz_ud_pgothic", langs: ["en", "ja", "zh-TW", "fil"], group: "japanese", label: "BIZ UDPゴシック", stack: '"BIZ-UDPGothic"', size_mb: 2.1 },
	{ id: "biz_ud_gothic", langs: ["en", "ja", "zh-TW", "fil"], group: "japanese", label: "BIZ UDゴシック", stack: '"BIZ-UDGothic"', size_mb: 2.1 },
	{ id: "biz_ud_pmincho", langs: ["en", "ja", "zh-TW", "fil"], group: "japanese", label: "BIZ UDP明朝", stack: '"BIZ-UDPMincho"', serif: true, size_mb: 2.8 },
	{ id: "biz_ud_mincho", langs: ["en", "ja", "zh-TW", "fil"], group: "japanese", label: "BIZ UD明朝", stack: '"BIZ-UDMincho"', serif: true, size_mb: 2.8 }
];
var font_family_groups = ["basic", "korean", "latin", "japanese"];

function font_family_entry(id) {
	for (var i = 0; i < font_family_catalog.length; i++) {
		if (font_family_catalog[i].id === id) return font_family_catalog[i];
	}
	return null;
}

/* 이 글꼴이 앱 언어(lang)의 글자를 모두 갖고 있는지. langs 가 없으면(기본 묶음) 언제나 참. */
function font_family_supports(entry, lang) {
	return !entry.langs || entry.langs.indexOf(lang) !== -1;
}

function font_family_label(entry) {
	return entry.label_key ? t(entry.label_key) : entry.label;
}

/* 고른 글꼴 뒤에 기본 글꼴을 이어 붙여, 글꼴에 없는 글자(한글 등)는 기본 글꼴로 보입니다.
   serif·sans-serif 같은 일반 이름은 뒤 글꼴을 막으므로 맨 끝에만 둡니다. */
function font_family_stack(entry) {
	if (!entry || !entry.stack) return "";
	if (entry.id === "system") return entry.stack;
	return entry.stack + ", " + font_family_fallback + ", " + (entry.serif ? "serif" : "sans-serif");
}

/* 고를 수 있는 언어(설정 › 언어, 설정 목록의 현재 값) */
var language_catalog = [
	{ id: "ko", label: "한국어", flag: "KR.svg" },
	{ id: "en", label: "English", flag: "US.gif" },
	{ id: "ja", label: "日本語", flag: "JP.gif" },
	{ id: "zh-TW", label: "繁體中文(台灣)", flag: "TW.svg" },
	{ id: "zh-CN", label: "简体中文", flag: "CN.gif" },
	{ id: "fil", label: "Filipino", flag: "PH.gif" }
];
function language_label(id) {
	var found = language_catalog.find(function (item) { return item.id === id; });
	return found ? found.label : id;
}

/* 이 기기의 내 패스(식구님). 정한 적이 없으면 목록의 첫 분(시연)입니다. */
function my_visitor() {
	if (typeof get_state !== "function") return null;
	var my_id = "";
	try { my_id = localStorage.getItem("my_pass_id") || ""; } catch (error) {}
	var list = get_state().visitors.filter(function (item) { return !item.deleted_at; });
	return list.find(function (item) { return item.id === my_id; }) || list[0] || null;
}

function load_prefs() {
	var defaults = { language: "ko", font_scale: "system", font_scale_manual: 100, font_family: "ud", theme: "system", contrast: false, auto_open_pass: true, boost_brightness: true, vibration: true };
	try {
		var raw = localStorage.getItem(app_config.prefs_key);
		if (raw) {
			var parsed = JSON.parse(raw);
			for (var key in defaults) {
				if (parsed[key] !== undefined) defaults[key] = parsed[key];
			}
		}
	} catch (error) {
		// 저장값이 깨졌으면 기본값을 씁니다.
	}
	/* 이전 버전 저장값(배율 숫자)을 수동 퍼센트로 옮깁니다. */
	if (defaults.font_scale !== "system" && defaults.font_scale !== "manual") {
		defaults.font_scale_manual = normalize_font_percent(Number(defaults.font_scale) * 100);
		defaults.font_scale = "manual";
	}
	defaults.font_scale_manual = normalize_font_percent(defaults.font_scale_manual);
	if (!i18n[defaults.language]) defaults.language = "ko";
	if (!font_family_entry(defaults.font_family)) defaults.font_family = "ud";
	return defaults;
}

/* 글자 크기 수동값: 75~250%, 5% 단위로 맞춥니다. 아주 작은 글자와 큰 제목의 한계는 css/tokens.css의 --text_ 값에 있습니다. */
function normalize_font_percent(value) {
	var percent = Math.round(Number(value) / 5) * 5;
	if (!isFinite(percent)) percent = 100;
	return Math.min(250, Math.max(75, percent));
}

function save_prefs(prefs) {
	try {
		localStorage.setItem(app_config.prefs_key, JSON.stringify(prefs));
	} catch (error) {
		// 저장 공간이 없어도 화면 동작은 계속합니다.
	}
}

/* 기기 설정(대비 증가)이 켜져 있는지 */
function device_wants_contrast() {
	return Boolean(window.matchMedia) && window.matchMedia("(prefers-contrast: more)").matches;
}
/* 대비 높이기: 설정에서 켰거나 기기에서 켰으면 적용합니다. 색은 css/tokens.css의 html[data-contrast="more"] 묶음입니다. */
function apply_contrast(prefs) {
	document.documentElement.setAttribute("data-contrast", prefs.contrast || device_wants_contrast() ? "more" : "standard");
	/* 선택 칸 화살표·돋보기는 그림이라 색을 다시 만들어야 합니다(파일을 처음 읽는 중이면 아래에서 한 번 부릅니다). */
	if (theme_default_hex) apply_theme_color(saved_theme_hex());
}

/* 기기가 어두운 모드이거나, 브라우저 야간 모드(Brave·Chrome·삼성 인터넷)가 밝은 색을 뒤집고 있으면 우리 어두운 화면을 씁니다.
   뒤집힌 색에 맡기면 카카오 버튼이 갈색이 되는 등 색이 틀어집니다. 야간 모드에서는 밝은 바탕(Canvas)이 흰색이 아닙니다. */
function system_is_dark() {
	return dark_reader_seen || window.matchMedia("(prefers-color-scheme: dark)").matches || browser_forces_dark();
}
/* 크롬 계열 브라우저의 야간 모드가 색을 뒤집고 있는지 */
function browser_forces_dark() {
	var probe = document.createElement("div");
	probe.style.cssText = "display: none; background-color: canvas; color-scheme: light";
	document.documentElement.appendChild(probe);
	var is_dark = getComputedStyle(probe).backgroundColor !== "rgb(255, 255, 255)";
	probe.remove();
	return is_dark;
}
/* 기기에 맞춤: 기기(또는 브라우저)에서 정한 글자 크기를 퍼센트로 읽습니다. 75~250%.
   - 아이폰·아이패드: 시스템 본문(-apple-system-body)이 기본 17px입니다. Mac은 13px이라 쓰지 않습니다.
   - 그 밖: 브라우저 기본 글자(medium)가 기본 16px입니다. 각 화면의 <meta name="text-scale" content="scale"> 덕분에
     지원하는 브라우저(안드로이드 Chrome 150부터 등)는 기기 글자 크기도 여기에 담고, 화면을 따로 키우지 않습니다.
   읽을 수 없는 브라우저는 100%입니다. */
function device_font_percent() {
	var is_ios = navigator.maxTouchPoints > 1 && window.CSS && CSS.supports("font", "-apple-system-body");
	var probe = document.createElement("span");
	probe.setAttribute("aria-hidden", "true");
	probe.style.cssText = "position:absolute;visibility:hidden;" + (is_ios ? "font:-apple-system-body" : "font-size:medium") + " !important";
	document.documentElement.appendChild(probe);
	var size = parseFloat(window.getComputedStyle(probe).fontSize);
	probe.remove();
	/* 아이폰이 아니면 브라우저가 1px 단위로 반올림해 알려 주므로 5% 단위로 맞춥니다. */
	var percent = is_ios ? Math.round(size / 17 * 100) : Math.round(size / 16 * 20) * 5;
	return isFinite(percent) && percent > 0 ? Math.min(250, Math.max(75, percent)) : 100;
}
/* 지금 화면에 쓰는 글자 크기(%) */
function current_font_percent(prefs) {
	return prefs.font_scale === "system" ? device_font_percent() : normalize_font_percent(prefs.font_scale_manual);
}

/* 아이폰·아이패드 Brave의 야간 모드와 Dark Reader 확장 프로그램은 바깥 화면의 색만 바꾸고 Google 버튼(iframe)은 그대로 두어,
   버튼 둘레가 흰 상자로 남고 카카오 글자가 흐려집니다. 켜진 것을 알아채면 멈추게 하고(darkreader-lock) 우리 어두운 화면을 씁니다.
   앱 설정에서 「밝게」를 직접 고른 사람에게는 고른 대로 밝은 화면을 보여 줍니다. */
var dark_reader_seen = false;
function lock_dark_reader(dark) {
	var lock = document.querySelector('meta[name="darkreader-lock"]');
	if ((dark || dark_reader_seen) && !lock) {
		lock = document.createElement("meta");
		lock.name = "darkreader-lock";
		document.head.appendChild(lock);
	} else if (!dark && !dark_reader_seen && lock) lock.remove();
}
function watch_dark_reader() {
	var root = document.documentElement;
	var check = function () {
		if (dark_reader_seen || !root.hasAttribute("data-darkreader-mode")) return;
		dark_reader_seen = true;
		lock_dark_reader(true);
		apply_prefs(load_prefs());
	};
	new MutationObserver(check).observe(root, { attributes: true, attributeFilter: ["data-darkreader-mode"] });
	check();
}

function apply_prefs(prefs) {
	document.documentElement.lang = prefs.language;
	var dark = prefs.theme === "dark" || (prefs.theme === "system" && system_is_dark());
	document.documentElement.setAttribute("data-theme", dark ? "dark" : "light");
	lock_dark_reader(dark);
	/* 야간 모드가 뒤집는 동안에만 카카오 버튼 색을 따로 지킵니다(css/components/session_bar.css). */
	document.documentElement.toggleAttribute("data-forced-dark", browser_forces_dark());
	apply_contrast(prefs);
	document.documentElement.setAttribute("data-font-family", prefs.font_family);
	/* 고른 글꼴을 실제로 적용합니다(css/base.css가 --app_font_family를 씁니다). */
	var font_stack = font_family_stack(font_family_entry(prefs.font_family));
	if (font_stack) document.documentElement.style.setProperty("--app_font_family", font_stack);
	else document.documentElement.style.removeProperty("--app_font_family");
	/* 1rem은 16px 고정이고, 글자 배율만 곱합니다. */
	var percent = current_font_percent(prefs);
	document.documentElement.style.setProperty("--qr_font_scale", String(percent / 100));
	/* 큰 글자(125% 이상)에서는 카드·버튼을 1열로 재배치합니다(css/components/ 각 컴포넌트 파일). */
	document.documentElement.setAttribute("data-font-large", percent >= 125 ? "true" : "false");
	var dict = i18n[prefs.language] || i18n.ko;
	var nodes = document.querySelectorAll("[data-i18n]");
	for (var i = 0; i < nodes.length; i++) {
		var key = nodes[i].getAttribute("data-i18n");
		if (!nodes[i].dataset.ko_text) nodes[i].dataset.ko_text = nodes[i].textContent;
		nodes[i].textContent = dict[key] || nodes[i].dataset.ko_text;
	}
	var aria_nodes = document.querySelectorAll("[data-i18n-aria]");
	for (var k = 0; k < aria_nodes.length; k++) {
		var aria_key = aria_nodes[k].getAttribute("data-i18n-aria");
		if (!aria_nodes[k].dataset.ko_aria) aria_nodes[k].dataset.ko_aria = aria_nodes[k].getAttribute("aria-label");
		aria_nodes[k].setAttribute("aria-label", dict[aria_key] || aria_nodes[k].dataset.ko_aria);
	}
	var placeholder_nodes = document.querySelectorAll("[data-i18n-placeholder]");
	for (var m = 0; m < placeholder_nodes.length; m++) {
		var placeholder_key = placeholder_nodes[m].getAttribute("data-i18n-placeholder");
		if (!placeholder_nodes[m].dataset.ko_placeholder) placeholder_nodes[m].dataset.ko_placeholder = placeholder_nodes[m].getAttribute("placeholder") || "";
		placeholder_nodes[m].setAttribute("placeholder", dict[placeholder_key] || placeholder_nodes[m].dataset.ko_placeholder);
	}
	/* 탭 제목: 화면 낭독기가 화면을 열 때 가장 먼저 읽습니다. 한국어는 HTML에 적힌 제목 그대로 둡니다. */
	var root_data = document.documentElement.dataset;
	var heading = document.querySelector("h1[data-i18n]");
	if (!root_data.ko_title) root_data.ko_title = document.title;
	document.title = prefs.language !== "ko" && heading && dict[heading.getAttribute("data-i18n")]
		? dict.page_title.replace("{name}", dict[heading.getAttribute("data-i18n")])
		: root_data.ko_title;
	var org_nodes = document.querySelectorAll("[data-org-name]");
	for (var j = 0; j < org_nodes.length; j++) {
		/* data-org-name="short" 는 제목에 쓰는 짧은 이름, 나머지(개인정보 처리방침)는 전체 이름 */
		org_nodes[j].textContent = org_nodes[j].getAttribute("data-org-name") === "short"
			? (app_config.organization_short_name || app_config.organization_name)
			: app_config.organization_name;
	}
	fill_church_contact();
	/* 천력 표시 자리: <p data-cheonryeok></p>에 오늘 천력을 채웁니다. */
	var cheon_nodes = document.querySelectorAll("[data-cheonryeok]");
	for (var c = 0; c < cheon_nodes.length; c++) {
		/* 양력을 먼저, 천력은 괄호 안에 함께 보여 줍니다. */
		var today = new Date();
		/* 한 줄에 들어가도록 연도를 빼고 요일은 짧게: "12월 21일 (월) · 천력 11월 13일" */
		var cheon = format_cheonryeok(today, { with_year: false });
		var solar = new Intl.DateTimeFormat(tts_language[current_language()] || "ko-KR", { month: "long", day: "numeric", weekday: "short" }).format(today);
		cheon_nodes[c].textContent = cheon ? t("cheonryeok_today", { date: solar + " · " + cheon }) : "";
		cheon_nodes[c].hidden = !cheon;
	}
}

/* 교회 연락처 자리(data-church-contact): config.js 의 church_contact_* 로 채웁니다.
   전화·메일은 눌러서 바로 걸거나 보낼 수 있는 링크로 만들고, 값이 없으면 줄을 숨깁니다. */
function fill_church_contact() {
	var nodes = document.querySelectorAll("[data-church-contact]");
	for (var i = 0; i < nodes.length; i++) {
		var kind = nodes[i].getAttribute("data-church-contact");
		var value = String(app_config["church_contact_" + kind] || "").trim();
		var row = nodes[i].closest("[data-church-contact-row]");
		if (row) row.hidden = !value;
		if (!value) continue;
		if (kind === "phone" || kind === "email") {
			var link = document.createElement("a");
			link.href = (kind === "phone" ? "tel:" + value.replace(/[^0-9+]/g, "") : "mailto:" + value);
			link.textContent = value;
			nodes[i].textContent = "";
			nodes[i].appendChild(link);
		} else {
			nodes[i].removeAttribute("data-i18n");
			nodes[i].textContent = value;
		}
	}
}

/* 시각 고르기: 시와 분(5분 단위)을 따로 고릅니다. 아이폰의 기본 시각 칸은 5분 단위를 지키지 않아 직접 만듭니다.
   값은 원래 칸(<input type="hidden" data-time-picker>)에 "HH:MM"으로 담기므로 읽는 쪽은 그대로 .value 를 씁니다.
   options.first_hour: 목록의 첫 시(기본 0) / options.next_day: 자정을 넘긴 시 앞에 붙일 말(없으면 23시에서 끝) */
function set_time_picker(input, value, options) {
	options = options || {};
	var label = document.querySelector('label[for="' + input.id + '"], label[for="' + input.id + '_hour"]');
	var hour = document.getElementById(input.id + "_hour");
	var minute = document.getElementById(input.id + "_minute");
	if (!hour) {
		var row = document.createElement("div");
		row.className = "time_picker";
		hour = document.createElement("select");
		minute = document.createElement("select");
		hour.id = input.id + "_hour";
		minute.id = input.id + "_minute";
		label.htmlFor = hour.id;
		hour.setAttribute("aria-label", label.textContent + " 시");
		minute.setAttribute("aria-label", label.textContent + " 분");
		var hint = input.getAttribute("aria-describedby");
		if (hint) hour.setAttribute("aria-describedby", hint);
		row.append(hour, minute);
		input.after(row);
		[hour, minute].forEach(function (select) {
			select.addEventListener("change", function () {
				input.value = hour.value ? hour.value + ":" + minute.value : "";
				minute.disabled = !hour.value;
				input.dispatchEvent(new Event("change", { bubbles: true }));
			});
		});
	}
	function two(number) { return String(number).padStart(2, "0"); }
	var parts = /^(\d{2}):(\d{2})/.exec(value || "") || ["", "", "00"];
	var first = options.first_hour || 0;
	var hours = [];
	for (var step = 0; step < 24; step++) {
		if (first + step > 23 && !options.next_day) break;
		hours.push(first + step);
	}
	hour.textContent = "";
	hour.add(new Option(hours.length ? "시" : "오늘은 남은 시각이 없습니다", ""));
	/* 고치는 중인 값이 목록에 없어도 잃지 않게 맨 앞에 넣습니다. */
	if (parts[1] && !hours.some(function (at) { return at % 24 === Number(parts[1]); })) hours.unshift(Number(parts[1]));
	hours.forEach(function (at) {
		var in_day = at % 24;
		hour.add(new Option((at > 23 ? options.next_day + " " : "") + (in_day < 12 ? "오전 " : "오후 ") + (in_day % 12 || 12) + "시", two(in_day)));
	});
	minute.textContent = "";
	var minutes = [];
	for (var at_minute = 0; at_minute < 60; at_minute += 5) minutes.push(two(at_minute));
	if (minutes.indexOf(parts[2]) < 0) minutes.push(parts[2]);
	minutes.sort().forEach(function (text) { minute.add(new Option(text + "분", text)); });
	hour.value = parts[1];
	minute.value = parts[2];
	minute.disabled = !parts[1];
	input.value = parts[1] ? parts[1] + ":" + parts[2] : "";
}

/* 상태 문구 쓰기. kind가 "error"면 직접 닫을 때까지 남습니다(css/components/status.css 알림).
   같은 문구가 또 오면 문구를 비우지 않고 알림을 새로 고치기만 합니다(알림이 늘어나거나 깜박이지 않음).
   같은 문구여도 낭독기에는 다시 알립니다. */
var status_tokens = typeof WeakMap === "function" ? new WeakMap() : null;
function write_status(node, message, kind) {
	if (!node) return;
	var kind_text = kind || "";
	if (node.textContent.split(soft_hyphen).join("") === message && (node.getAttribute("data-status_kind") || "") === kind_text) {
		node.dispatchEvent(new CustomEvent("status_refresh"));
		announce(message, kind_text === "error");
		return;
	}
	/* 스크린리더가 바뀐 문구를 읽도록 비웠다가 채웁니다. */
	var token = (status_tokens && status_tokens.get(node) || 0) + 1;
	if (status_tokens) status_tokens.set(node, token);
	node.textContent = "";
	window.setTimeout(function () {
		if (status_tokens && status_tokens.get(node) !== token) return;
		if (kind_text) node.setAttribute("data-status_kind", kind_text);
		else node.removeAttribute("data-status_kind");
		node.textContent = message;
	}, 30);
}
function set_status(message, kind) {
	var node = document.querySelector("[data-status]");
	if (node) write_status(node, message, kind);
	else announce(message, kind === "error");
}

/* ---------- 스크린리더 라이브 안내(announcer) ----------
   화면에 보이는 상태 문구(role="status")와 별개로, 초점 이동 없이
   결과만 알려야 할 때 쓰는 숨은 라이브 영역입니다. polite와 assertive를
   따로 두어 급한 오류(assertive)가 일반 안내에 묻히지 않게 합니다. */
function announcer_node(assertive) {
	var id = assertive ? "sr_announcer_assertive" : "sr_announcer_polite";
	var node = document.getElementById(id);
	if (!node && document.body) {
		node = document.createElement("p");
		node.id = id;
		node.className = "a11y-txt";
		node.setAttribute("aria-live", assertive ? "assertive" : "polite");
		node.setAttribute("aria-atomic", "true");
		document.body.appendChild(node);
	}
	return node;
}

function announce(message, assertive) {
	if (!message) return;
	var node = announcer_node(assertive);
	if (!node) return;
	node.textContent = "";
	window.setTimeout(function () { node.textContent = message; }, 30);
}

/* 라이브 영역은 첫 안내 전에 미리 만들어 둬야 스크린리더가 변화를 놓치지 않습니다. */
if (document.body) {
	announcer_node(false);
	announcer_node(true);
} else {
	document.addEventListener("DOMContentLoaded", function () {
		announcer_node(false);
		announcer_node(true);
	});
}

/* ---------- 파일 고르기 칸을 iOS 버튼 모양으로 ----------
   브라우저 기본 모양('파일 선택 | 선택된 파일 없음') 대신 브랜드 색 버튼 하나와 고른 파일 이름을 보여 줍니다.
   실제 <input type="file"> 은 버튼 위에 투명하게 겹쳐 두어 터치·키보드·VoiceOver 가 그대로 그 칸을 누릅니다.
   새로 만든 칸은 enhance_file_inputs(그 칸을 담은 요소) 로 한 번 더 부르면 됩니다. */
function file_pick_button_text(input) {
	var accept = String(input.getAttribute("accept") || "").toLowerCase();
	if (accept.indexOf("csv") !== -1) return "CSV 파일 고르기";
	if (accept.indexOf("image") !== -1 || /\.(png|svg|jpe?g)/.test(accept)) return "사진 고르기";
	return "파일 고르기";
}

function enhance_file_inputs(root) {
	var inputs = (root || document).querySelectorAll("input[type='file']:not([data-file-pick]):not([hidden])");
	for (var i = 0; i < inputs.length; i++) {
		(function (input) {
			input.setAttribute("data-file-pick", "");
			var wrap = document.createElement("span");
			wrap.className = "file_pick";
			var face = document.createElement("span");
			face.className = "file_pick_button";
			face.setAttribute("aria-hidden", "true");
			face.textContent = file_pick_button_text(input);
			var name = document.createElement("span");
			name.className = "file_pick_name";
			name.textContent = "고른 파일 없음";
			input.parentNode.insertBefore(wrap, input);
			wrap.appendChild(face);
			wrap.appendChild(input);
			wrap.appendChild(name);
			var show_name = function () {
				var file = input.files && input.files[0];
				name.textContent = file ? file.name : "고른 파일 없음";
			};
			input.addEventListener("change", show_name);
			if (input.form) input.form.addEventListener("reset", function () { window.setTimeout(show_name, 0); });
		})(inputs[i]);
	}
}

/* 비밀번호 확인: 모든 비밀번호 입력칸 오른쪽에 '보기' 버튼을 붙입니다.
   - 누르면 글자를 보이고(aria-pressed="true"), 다시 누르면 가립니다.
   - 폼을 보내거나 비우면 다시 가립니다(브라우저 비밀번호 저장이 제대로 되도록).
   - 이미 붙인 칸은 data-password-reveal 로 건너뜁니다. */
function enhance_password_inputs(root) {
	var inputs = (root || document).querySelectorAll("input[type='password']:not([data-password-reveal])");
	for (var i = 0; i < inputs.length; i++) {
		(function (input) {
			input.setAttribute("data-password-reveal", "true");
			if (!input.id) input.id = "password_input_" + Math.random().toString(36).slice(2, 8);
			var wrap = document.createElement("span");
			wrap.className = "password_reveal";
			input.parentNode.insertBefore(wrap, input);
			wrap.appendChild(input);
			var button = document.createElement("button");
			button.type = "button";
			button.className = "password_reveal_button";
			button.setAttribute("aria-controls", input.id);
			button.setAttribute("aria-pressed", "false");
			/* 이름은 '비밀번호 보기'로 고정하고 상태는 aria-pressed 로 알립니다(토글 버튼 패턴). 아이콘은 눈 / 눈 가림. */
			button.innerHTML = '<svg class="ios_symbol password_eye_open" viewBox="0 0 56 56" aria-hidden="true" focusable="false"><path fill-rule="evenodd" d="M28.01 46.46C44.57 46.46 56 33.08 56 28.9C56 24.69 44.55 11.34 28.01 11.34C11.68 11.34 0 24.69 0 28.9C0 33.08 11.66 46.46 28.01 46.46ZM28.01 43.22C14.53 43.22 3.59 31.78 3.59 28.9C3.59 26.46 14.53 14.57 28.01 14.57C41.45 14.57 52.41 26.46 52.41 28.9C52.41 31.78 41.45 43.22 28.01 43.22ZM28.01 40.37C34.38 40.37 39.51 35.14 39.51 28.9C39.51 22.48 34.38 17.42 28.01 17.42C21.6 17.42 16.45 22.48 16.49 28.9C16.52 35.14 21.6 40.37 28.01 40.37ZM28.01 32.71C25.88 32.71 24.16 30.99 24.16 28.9C24.16 26.78 25.88 25.08 28.01 25.08C30.12 25.08 31.84 26.78 31.84 28.9C31.84 30.99 30.12 32.71 28.01 32.71Z"/></svg>'
				+ '<svg class="ios_symbol password_eye_closed" viewBox="0 0 56 56" aria-hidden="true" focusable="false"><path fill-rule="evenodd" d="M43.72 47.2C44.02 47.5 44.45 47.67 44.83 47.67C45.64 47.67 46.39 46.94 46.39 46.11C46.39 45.71 46.23 45.3 45.92 45L12.14 11.23C11.83 10.93 11.43 10.79 11.03 10.79C10.22 10.79 9.47 11.52 9.47 12.32C9.47 12.75 9.61 13.15 9.92 13.44L43.72 47.2ZM28.01 12.39C24.5 12.39 21.33 12.99 18.36 13.98L21 16.63C23.24 15.96 25.51 15.58 28.01 15.58C41.7 15.58 52.47 27.29 52.47 29.69C52.47 31.33 48.93 35.73 43.34 39.16L45.82 41.65C52.2 37.51 56 32.08 56 29.69C56 25.55 44.73 12.39 28.01 12.39ZM28.01 47C31.77 47 35.2 46.33 38.33 45.26L35.68 42.62C33.28 43.36 30.74 43.81 28.01 43.81C14.32 43.81 3.53 32.54 3.53 29.69C3.53 28.28 7.29 23.57 13.23 20L10.72 17.49C4 21.65 0 27.25 0 29.69C0 33.81 11.49 47 28.01 47ZM38.37 34.12C39 32.76 39.34 31.25 39.34 29.69C39.34 23.37 34.29 18.38 28.01 18.38C26.41 18.38 24.92 18.73 23.57 19.31L38.37 34.12ZM28.01 41C29.79 41 31.46 40.56 32.96 39.83L17.83 24.68C17.06 26.18 16.66 27.88 16.66 29.69C16.66 35.85 21.69 41 28.01 41Z"/></svg>'
				+ '<span class="visually_hidden">비밀번호 보기</span>';
			wrap.appendChild(button);
			function set_visible(visible) {
				input.type = visible ? "text" : "password";
				button.setAttribute("aria-pressed", visible ? "true" : "false");
			}
			button.addEventListener("click", function () {
				set_visible(input.type === "password");
				input.focus();
			});
			if (input.form) {
				input.form.addEventListener("submit", function () { set_visible(false); });
				input.form.addEventListener("reset", function () { set_visible(false); });
			}
		})(inputs[i]);
	}
}

function enhance_form_inputs() {
	enhance_file_inputs(document);
	enhance_password_inputs(document);
}

if (document.readyState === "loading") {
	document.addEventListener("DOMContentLoaded", enhance_form_inputs);
} else {
	enhance_form_inputs();
}

/* ---------- 관리자 보조 설정 읽기 ----------
   계절 테마 띠·도장 목록·운영 설정은 관리자 화면이
   localStorage(<storage_key>_admin_aux_v1)에 저장합니다.
   방문자 패스·출석 처리도 같은 값을 읽어 실제로 반영합니다. */
/* 장소 QR 안내 문구 기본값: 관리자가 장소마다 바꿀 수 있습니다(관리자 → 장소). */
var place_notice_default = "휴대폰 카메라로 이 QR을 찍으면 출석이 됩니다.\n어려우시면 안내 봉사자에게 말씀해 주세요.";

function load_admin_aux() {
	try {
		var storage = typeof uses_server_data === "function" && uses_server_data() ? sessionStorage : localStorage;
		var parsed = JSON.parse(storage.getItem(app_config.storage_key + "_admin_aux_v1") || "null");
		return parsed && typeof parsed === "object" ? parsed : {};
	} catch (error) {
		return {};
	}
}

/* ---------- 행사 일정과 장소 (원본 packages/shared-types/src/schedule.ts) ----------
   관리자가 행사·장소를 정하면 admin_aux(events, places)에 저장됩니다.
   아직 정한 적이 없으면 아래 데모 일정을 씁니다. 실제 교회 일정에 맞게 바꾸려면 관리자 → 행사에서 고칩니다.
   - 끝 시각이 시작보다 이르면 자정을 넘는 일정입니다(예: 22:00~01:00). 새벽 0~1시는 전날 회차입니다. */
var demo_places = [
	{ id: "place_1", name: "3·4층 대성전", address: "", note: "데모 장소입니다. 실제 장소로 바꿔 주세요.", title: "대예배 출석", notice: place_notice_default },
	{ id: "place_2", name: "2층 강당", address: "", note: "데모 장소입니다. 실제 장소로 바꿔 주세요.", title: "효정 청년모임 출석", notice: place_notice_default }
].concat([
	"지하 식당",
	"1층 정성실", "1층 교회학교", "1층 채플실", "1층 카페", "1층 로비",
	"2층 천심원 기도실", "2층 1구역 사무실", "2층 2구역 사무실", "2층 3구역 사무실", "2층 각 구역 사무실", "2층 공관 기도실", "2층 씨앗카페",
	"3층 소성전"
].map(function (name, index) {
	return { id: "place_" + (index + 3), name: name, address: "", note: "", title: "", notice: place_notice_default };
}));
var demo_event_schedules = {
	event_1: { time: "10:00", end_time: "11:30", place_id: "place_1", repeat: "weekly", weekdays: [0] },
	event_2: { time: "22:00", end_time: "01:00", place_id: "", repeat: "weekly", weekdays: [1, 2, 3, 4, 5] },
	/* 청년부예배: 주일 10:00~11:00 (카페 예배 안내 + 교회 확인) */
	event_3: { time: "10:00", end_time: "11:00", place_id: "place_2", repeat: "weekly", weekdays: [0] }
};
/* 장소 QR 출석은 시작 30분 전부터 끝날 때까지만 인정합니다(서버 place_qr_open_before_min과 같음). */
var place_qr_open_before_min = 30;

/* 예전 저장값에 데모 일정(시각·장소·요일)과 2층 강당을 한 번만 채웁니다. 바뀌었으면 true */
function apply_demo_schedule(aux) {
	var changed = false;
	if (!aux.schedule_seeded_v2) {
		seed_demo_schedule(aux);
		aux.schedule_seeded_v2 = true;
		changed = true;
	}
	/* v3: 예전 데모 시각(효정 청년모임 일 14:00~15:30)을 그대로 두었다면 카페 안내 시각(10:00)으로 옮깁니다. 직접 고친 값은 두고요. */
	if (!aux.schedule_seeded_v3) {
		(aux.events || []).forEach(function (event_item) {
			if (event_item.id === "event_3" && event_item.time === "14:00" && event_item.end_time === "15:30") {
				/* 예전 데모 시각 → 실제 시각 */
				event_item.time = demo_event_schedules.event_3.time;
				event_item.end_time = demo_event_schedules.event_3.end_time;
			}
		});
		aux.schedule_seeded_v3 = true;
		changed = true;
	}
	/* v4: 잠시 배포된 추정 끝 시각(10:00~11:30)을 실제 끝 시각 11:00으로 고칩니다. 직접 고친 값은 둡니다. */
	if (!aux.schedule_seeded_v4) {
		(aux.events || []).forEach(function (event_item) {
			if (event_item.id === "event_3" && event_item.time === "10:00" && event_item.end_time === "11:30") {
				event_item.end_time = demo_event_schedules.event_3.end_time;
			}
		});
		aux.schedule_seeded_v4 = true;
		changed = true;
	}
	/* v5: 대성전 이름을 바로잡고 층별 장소를 한 번만 더합니다. 직접 고친 이름과 더한 장소는 둡니다. */
	if (!aux.schedule_seeded_v5) {
		if (!Array.isArray(aux.places)) aux.places = [];
		aux.places.forEach(function (place) {
			if (place.id === "place_1" && place.name === "3층 대성전") place.name = demo_places[0].name;
		});
		demo_places.slice(2).forEach(function (demo) {
			if (!aux.places.some(function (place) { return place.id === demo.id || place.name === demo.name; })) aux.places.push(Object.assign({}, demo));
		});
		aux.schedule_seeded_v5 = true;
		changed = true;
	}
	return changed;
}

function seed_demo_schedule(aux) {
	if (!Array.isArray(aux.places) || !aux.places.length) aux.places = JSON.parse(JSON.stringify(demo_places));
	if (!aux.places.some(function (place) { return place.id === "place_2"; })) aux.places.push(JSON.parse(JSON.stringify(demo_places[1])));
	(aux.events || []).forEach(function (event_item) {
		var demo = demo_event_schedules[event_item.id];
		if (!demo || event_item.time) return;
		for (var key in demo) event_item[key] = JSON.parse(JSON.stringify(demo[key]));
	});
}

/* 식구님 화면에서 쓰는 행사·장소. 관리자 저장값이 없으면 데모 일정으로 채웁니다. */
function load_schedule() {
	var aux = load_admin_aux();
	var source = Array.isArray(aux.events) && aux.events.length ? aux.events
		: (typeof get_state === "function" ? get_state().events || [] : []);
	var copy = {
		places: aux.places,
		events: JSON.parse(JSON.stringify(source)),
		schedule_seeded_v2: aux.schedule_seeded_v2 && Array.isArray(aux.events) && aux.events.length > 0,
		schedule_seeded_v3: aux.schedule_seeded_v3 && Array.isArray(aux.events) && aux.events.length > 0,
		schedule_seeded_v4: aux.schedule_seeded_v4 && Array.isArray(aux.events) && aux.events.length > 0,
		schedule_seeded_v5: aux.schedule_seeded_v5 && Array.isArray(aux.events) && aux.events.length > 0
	};
	apply_demo_schedule(copy);
	return copy;
}

function parse_hm_text(value) {
	var match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(value || "");
	return match ? Number(match[1]) * 60 + Number(match[2]) : null;
}

function local_midnight(date) {
	return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

/* 행사가 그날(0시) 열리는지: 반복 없음·매일·매주(요일)·매월 같은 날, 시작일과 반복 종료일 안 */
function event_occurs_on(event_item, day) {
	var start_parts = /^(\d{4})-(\d{2})-(\d{2})$/.exec(event_item.date || "");
	if (!start_parts) return false;
	var start = new Date(Number(start_parts[1]), Number(start_parts[2]) - 1, Number(start_parts[3]));
	if (day < start) return false;
	var until_parts = /^(\d{4})-(\d{2})-(\d{2})$/.exec(event_item.repeat_until || "");
	if (until_parts && day > new Date(Number(until_parts[1]), Number(until_parts[2]) - 1, Number(until_parts[3]))) return false;
	var repeat = event_item.repeat || "none";
	if (repeat === "none") return day.getTime() === start.getTime();
	if (repeat === "daily") return true;
	if (repeat === "weekly") {
		var weekdays = event_item.weekdays && event_item.weekdays.length ? event_item.weekdays : [start.getDay()];
		return weekdays.indexOf(day.getDay()) !== -1;
	}
	if (repeat === "monthly") return day.getDate() === start.getDate();
	return false;
}

/* 끝 시각이 시작보다 이르면 자정을 넘는 일정 */
function event_crosses_midnight(event_item) {
	var start = parse_hm_text(event_item.time);
	var end = parse_hm_text(event_item.end_time);
	return start !== null && end !== null && end < start;
}

/* 지금 출석을 받는 회차가 시작한 날(0시)을 돌려줍니다. 없으면 null.
   오늘 시작한 회차, 어제 시작해 자정을 넘은 회차, 내일 0시대에 시작하는데 여유 시간이 오늘 밤으로 당겨진 회차를 봅니다. */
function event_open_occurrence(event_item, now, before_min, after_min) {
	var start = parse_hm_text(event_item.time);
	if (start === null) return null;
	var end = parse_hm_text(event_item.end_time);
	if (end === null) end = start + 120;
	else if (end < start) end += 1440;
	var minutes = now.getHours() * 60 + now.getMinutes();
	var days = [0, 1, -1];
	for (var i = 0; i < days.length; i++) {
		var day = local_midnight(now);
		day.setDate(day.getDate() - days[i]);
		if (!event_occurs_on(event_item, day)) continue;
		var at = minutes + days[i] * 1440;
		if (at >= start - before_min && at <= end + after_min) return day;
	}
	return null;
}

/* 다음 회차 시작 시각(Date). 14일 안에 없으면 null */
function event_next_start(event_item, now) {
	var start = parse_hm_text(event_item.time);
	if (start === null) return null;
	for (var i = 0; i < 15; i++) {
		var day = local_midnight(now);
		day.setDate(day.getDate() + i);
		if (!event_occurs_on(event_item, day)) continue;
		var at = new Date(day.getTime());
		at.setMinutes(start);
		if (at > now) return at;
	}
	return null;
}

/* "22:00~다음 날 01:00" 처럼 시간 범위를 글자로 */
function describe_event_time(event_item) {
	if (!event_item.time) return "";
	if (!event_item.end_time) return event_item.time;
	return event_item.time + "~" + (event_crosses_midnight(event_item) ? "다음 날 " : "") + event_item.end_time;
}

/* 반복을 글자로: "매일", "매월 5일", "매주 일요일·수요일". 반복이 없으면 빈 글자 */
function describe_event_repeat(event_item) {
	if (event_item.repeat === "daily") return "매일";
	if (event_item.repeat === "monthly") return "매월 " + (event_item.month_day || +String(event_item.date || "").slice(8, 10)) + "일";
	if (event_item.repeat !== "weekly") return "";
	if ((event_item.weekdays || []).length === 7) return "매일";
	var days = (event_item.weekdays || []).slice().sort().map(function (day) { return ["일", "월", "화", "수", "목", "금", "토"][day] + "요일"; });
	return "매주" + (days.length ? " " + days.join("·") : "");
}

/* 서버는 반복 일정을 요일마다 하나씩 둡니다. 요일만 다르고 나머지가 같은 일정을 한 묶음으로 모읍니다.
   돌려주는 값: 첫 일정의 값에 rows(묶인 일정들)와 weekdays(요일들)를 더한 것 */
function group_schedules(rows) {
	var groups = [];
	(rows || []).forEach(function (row) {
		var key = JSON.stringify([row.name, row.start_time, row.end_time, row.place_id || "", row.stamp_id || "", row.repeat_kind || "weekly", row.month_day || 0, row.starts_on || "", row.ends_on || "", row.grace_before_min, row.grace_after_min, row.companion_group || ""]);
		var group = row.repeat_kind === "monthly" ? null : groups.find(function (item) { return item.key === key && item.weekdays.indexOf(row.weekday) < 0; });
		if (group) { group.rows.push(row); group.weekdays.push(row.weekday); }
		else groups.push(Object.assign({}, row, { key: key, rows: [row], weekdays: [row.weekday] }));
	});
	return groups;
}

/* 글자 복사. 지원하지 않거나 막히면 실패(reject)하므로 부르는 쪽에서 직접 복사하도록 안내합니다. */
function copy_text(text) {
	return navigator.clipboard ? navigator.clipboard.writeText(text) : Promise.reject(new Error("clipboard"));
}

/* 화면이 저절로 꺼지지 않게 합니다. 지원하지 않거나 화면이 가려져 있으면 실패(reject)합니다. */
function keep_screen_on() {
	if (!("wakeLock" in navigator) || document.visibilityState !== "visible") return Promise.reject(new Error("wake_lock"));
	return navigator.wakeLock.request("screen");
}

/* 회차 키: "<행사 id>@2026-12-14" (새벽 출석도 시작한 날짜로) */
function occurrence_key(event_id, day) {
	return event_id + "@" + day.getFullYear() + "-" + String(day.getMonth() + 1).padStart(2, "0") + "-" + String(day.getDate()).padStart(2, "0");
}

/* 인쇄용 장소 QR에 담는 값: 휴대폰 기본 카메라로 찍어도 바로 장소 출석 화면이 열리는 주소.
   장소 이름이나 개인정보는 담지 않고 장소 id만 담습니다. */
function place_checkin_url(place_id, code) {
	return new URL("place_checkin.html?place=" + encodeURIComponent(place_id) + (code ? "&code=" + encodeURIComponent(code) : ""), location.href).href;
}

/* 개인정보 가리기 수준(features.js의 masking 옵션과 같은 저장값):
   full=전부 가림, partial=일부만, none=그대로. 기본은 partial입니다. */
function load_masking_level() {
	/* 실제 계정: 교회 전체가 같은 설정을 쓰도록 서버 값을 따릅니다. */
	if (typeof uses_server_data === "function" && uses_server_data()) return get_state().organization.phone_masking || "partial";
	try {
		var parsed = JSON.parse(localStorage.getItem("ffwpu_qr_check_features_v1") || "null");
		if (parsed && ["full", "partial", "none"].indexOf(parsed.masking) !== -1) return parsed.masking;
	} catch (error) { /* 깨진 저장값이면 기본값 */ }
	return "partial";
}

function mask_phone_by_level(phone) {
	if (!phone) return "";
	var level = load_masking_level();
	if (level === "full") return "전화번호 가림";
	if (level === "none") return phone;
	if (typeof mask_phone === "function") return mask_phone(phone);
	var digits = String(phone).replace(/\D/g, "");
	return digits.length >= 8 ? digits.slice(0, 3) + "-****-" + digits.slice(-4) : phone;
}

/* ---------- 천력 (원본 packages/shared-types/src/calendar.ts) ----------
   천력: 한국 음력(dangi)과 같은 날짜 기준에 천일국 연호를 붙입니다.
   음력 2013년이 천력 1년이므로 기준 연도는 2012입니다. */
var cheonryeok_base_year = 2012;

function to_cheonryeok(date) {
	try {
		var parts = new Intl.DateTimeFormat("en-u-ca-dangi", { year: "numeric", month: "numeric", day: "numeric" }).formatToParts(date);
		var get = function (type) {
			var part = parts.find(function (item) { return item.type === type; });
			return part ? part.value : "";
		};
		var related = Number(get("relatedYear") || get("year"));
		var month_text = get("month");
		var month = parseInt(month_text, 10);
		var day = parseInt(get("day"), 10);
		if (!related || !month || !day) return null;
		return { year: related - cheonryeok_base_year, month: month, day: day, leap: /bis|L/i.test(month_text) };
	} catch (error) {
		return null;
	}
}

/* "천력 14년 11월 9일" / 윤달은 "천력 13년 윤6월 1일". 계산할 수 없으면 빈 글자 */
function format_cheonryeok(date, options) {
	var value = to_cheonryeok(date);
	if (!value) return "";
	var month = (value.leap ? t("cheon_leap") : "") + t("cheon_day", { month: value.month, day: value.day });
	return t("cheon_label", { date: options && options.with_year === false ? month : t("cheon_year", { year: value.year, date: month }) });
}

/* 달 제목 아래 짧은 천력 범위: "천력 10.23~11.23" (윤달은 "윤6.1"). 두 줄로 꺾이지 않게 연도·"월"·"일" 글자를 뺍니다. 계산할 수 없으면 빈 글자 */
function format_cheonryeok_range(first_date, last_date) {
	var first = to_cheonryeok(first_date);
	var last = to_cheonryeok(last_date);
	if (!first || !last) return "";
	function short_date(value) { return (value.leap ? t("cheon_leap") : "") + value.month + "." + value.day; }
	return t("cheon_label", { date: short_date(first) + "~" + short_date(last) });
}

/* ---------- 환영 음성 (원본 lib/speech.ts) ----------
   언어별 음성으로 말합니다. 지원하지 않는 브라우저에서는 조용히 넘어갑니다. */
function speak_text(text, language) {
	if (!("speechSynthesis" in window) || !text) return false;
	var lang = tts_language[language || current_language()] || "ko-KR";
	window.speechSynthesis.cancel();
	var utterance = new SpeechSynthesisUtterance(text);
	utterance.lang = lang;
	var voices = window.speechSynthesis.getVoices();
	var lower = lang.toLowerCase();
	var voice = voices.find(function (v) { return v.lang.toLowerCase() === lower; })
		|| voices.find(function (v) { return v.lang.toLowerCase().indexOf(lower.slice(0, 2)) === 0; });
	if (voice) utterance.voice = voice;
	utterance.rate = 0.9; /* 고령자 배려: 약간 천천히 */
	window.speechSynthesis.speak(utterance);
	return true;
}

/* 출석 환영 인사: 이름 + 완료/중복 + 누적 횟수 (+가족 동반)를 현재 언어로 읽습니다. */
function speak_welcome(name, count, duplicate, companion_names) {
	var parts = [];
	if (name) parts.push(t("greeting", { name: name }));
	parts.push(t(duplicate ? "welcome_duplicate" : "welcome_done"));
	if (count) parts.push(t("welcome_count", { count: count }));
	if (companion_names && companion_names.length) {
		parts.push(t("welcome_companions", { names: companion_names.join(", ") }));
	}
	return speak_text(parts.join(" "));
}

/* ---------- 축복·구역 선택지 (원본 lib/church_fields.ts) ----------
   옵션값(저장값)은 언어와 상관없이 한국어 그대로입니다. 바꾸지 마세요. */
var adult_zones = ["1구역", "2구역", "3구역"];
var departments = ["청년대학부", "성화", "효동", "유치부", "유아부", "영아부"];
var child_departments = ["효동", "유치부", "유아부", "영아부"];
var group_unknown = "잘 모름 (확인 필요)";
var group_options = adult_zones.concat(departments, [group_unknown]);
var blessing_none = "미축복";
var blessing_peace = "평화대사";
var blessing_guest = "아직 식구 아님";
var blessing_unnamed = "축복가정";
/* 축복 목록 (2026-12-20 2차): 교회 자료 「축복식 연력」 표를 그대로 옮겼습니다.
   이름과 날짜는 표의 표기를 따릅니다. 근거: docs/blessing_timeline.md
   - 새 축복은 이 목록 끝에 ["이름", "YYYY.MM.DD"] 한 줄을 더하면 됩니다.
   - 저장값(= 보이는 이름)은 언어와 상관없이 "이름 (날짜)" 한국어 그대로입니다. */
/* ---------------------------------------------------------------
   출석 도장 그림 목록 (식구 도장 고르기·관리자 도장 공통)
   모두 가정연합·천일국 로고입니다. 첫째 "logo"가 기본 도장입니다.
   그림을 바꿀 때는 이 목록 한 곳만 고칩니다.
   --------------------------------------------------------------- */
var stamp_logo_catalog = [
	{ id: "logo", name: "천원궁 천승대교회", src: "img/logo_church.png" },
	{ id: "cheonilguk", name: "천일국", src: "img/stamps/cheonilguk.png" },
	{ id: "ffwpu", name: "가정연합", src: "img/stamps/ffwpu.svg" },
	{ id: "ffwpu_purple", name: "가정연합 보라", src: "img/stamps/ffwpu_purple.png" },
	{ id: "ffwpu_gold_purple", name: "가정연합 금·보라", src: "img/stamps/ffwpu_gold_purple.png" },
	{ id: "ffwpu_gold", name: "가정연합 금색", src: "img/stamps/ffwpu_gold.png" },
	{ id: "ffwpu_gold_blue", name: "가정연합 금·파랑", src: "img/stamps/ffwpu_gold_blue.png" },
	{ id: "ffwpu_blue", name: "가정연합 파랑", src: "img/stamps/ffwpu_blue.png" },
	{ id: "ffwpu_green", name: "가정연합 초록", src: "img/stamps/ffwpu_green.svg" },
	{ id: "ffwpu_contrast", name: "가정연합 고대비", src: "img/stamps/ffwpu_contrast.png" }
];

/* 예전에 저장된 모양 도장(seal·sun·heart·star·dove)을 로고로 이어 줍니다. */
var stamp_legacy_shapes = {
	seal: "ffwpu", sun: "ffwpu_gold", heart: "ffwpu_purple", star: "cheonilguk", dove: "ffwpu_blue"
};

/* 도장 목록은 한 벌입니다. 관리자가 「행사·출석 도장」에서 더하면 행사에도, 식구님 달력에도 같이 나옵니다.
   실제 계정은 서버(organization.stamp_designs), 시연은 이 기기(admin_aux.stamps)에 둡니다. 정한 적이 없으면 위 로고가 그대로 목록입니다. */
function default_stamp_list() {
	return stamp_logo_catalog.map(function (item) { return { id: item.id, name: item.name, logo_id: item.id, image_url: "" }; });
}
var church_stamps_key = app_config.storage_key + "_church_stamps";
/* { list: 도장 목록, used: 행사나 반복 일정에 정해 둔 도장 번호 } */
function church_stamps(is_real) {
	var saved = {};
	if (is_real) {
		try { saved = JSON.parse(localStorage.getItem(church_stamps_key) || "{}") || {}; } catch (error) {}
	} else {
		saved = { list: load_admin_aux().stamps, used: load_schedule().events.map(function (item) { return item.stamp_id; }).filter(Boolean) };
	}
	return { list: Array.isArray(saved.list) && saved.list.length ? saved.list : default_stamp_list(), used: saved.used || [] };
}
function stamp_src(stamp) {
	return stamp.image_url || stamp_logo_of(stamp.logo_id).src;
}
function stamp_logo_of(id) {
	var key = stamp_legacy_shapes[id] || id;
	for (var i = 0; i < stamp_logo_catalog.length; i++) {
		if (stamp_logo_catalog[i].id === key) return stamp_logo_catalog[i];
	}
	return stamp_logo_catalog[0];
}

var blessing_timeline = [
	["3가정", "1960.04.16"],
	["36가정", "1961.05.15"],
	["72가정", "1962.06.04"],
	["기성26가정", "1963.02.08"],
	["독신41명 축복식", "1963.03.28"],
	["124가정", "1963.07.24"],
	["430가정", "1968.02.22"],
	["43가정 워싱턴(2.28)·에쎈(3.28)·도쿄(5.1)", "1969.02.28"],
	["777가정", "1970.10.21"],
	["1,800가정", "1975.02.28"],
	["74가정", "1977.02.21"],
	["118가정", "1978.05.21"],
	["2075가정", "1982.07.01"],
	["6,000가정", "1982.10.14"],
	["축복가정2세 제1회(36가정)", "1986.04.12"],
	["6,500가정", "1988.10.30"],
	["축복2세72가정", "1989.01.11"],
	["1275가정", "1989.01.12"],
	["1200 세계기성가정", "1992.04.10"],
	["30,000가정(2세200가정)", "1992.08.25"],
	["360,000가정(2세300가정)", "1995.08.25"],
	["39,600,000가정(2세400가정)", "1997.11.29"],
	["3억6천만(1차)", "1998.06.13"],
	["3억6천만(2차)", "1999.02.07"],
	["4억쌍(1차)", "2000.02.13"],
	["4억쌍(2차)", "2001.01.27"],
	["4억쌍(3차)", "2002.02.16"],
	["144,000 성직자 축복식", "2002.04.27"],
	["180만쌍 초종교초국가", "2002.07.03"],
	["2천100만쌍 초종교 성직자", "2002.09.14"],
	["초종교 국제축복식 종교간 화해 선포식", "2002.12.07"],
	["4억쌍(4차)", "2003.07.13"],
	["4억쌍(5차)", "2004.07.26"],
	["2004년 특별축복결혼식", "2004.12.26"],
	["2005년 특별축복결혼식", "2005.02.09"],
	["4억쌍(6차)", "2005.08.01"],
	["세계평화국제합동 교차축복식", "2005.12.29"],
	["평화세계 실현을 위한 태평성대 평화 교차·교체 축복결혼식(1차)", "2007.02.22"],
	["평화세계 실현을 위한 태평성대 평화 교차·교체 축복결혼식(2차)", "2007.07.05"],
	["태평성대 신문명 평화 축복결혼식(1차)", "2008.07.06"],
	["태평성대 신문명 평화 축복결혼식(2차)", "2008.10.12"],
	["참부모님 구순기념 2009 태평성대 신문명 평화 축복결혼식", "2009.01.31"],
	["10.14 참부모님 천주 축복식", "2009.10.14"],
	["11.16 2세 축복식", "2009.11.16"],
	["1.4 참부모님 천주 축복식", "2010.02.17"],
	["천지인참부모 정착완료 10.14축복식", "2010.10.10"],
	["천지인참부모승리해방완성 개문시대 축복식", "2012.03.24"],
	["2013 천지인참부모 천주 축복식", "2013.02.17"],
	["2014 천지인참부모 천주 축복식", "2014.02.12"],
	["2015 천지인참부모 천주 축복식", "2015.03.03"],
	["2016 천지인참부모 천주 축복식", "2016.02.20"],
	["2017 천지인참부모 효정 천주 축복식", "2017.09.07"],
	["2018 천지인참부모 효정 천주 축복식", "2018.08.27"],
	["2020 천지인참부모 효정 천주 축복식", "2020.02.07"],
	["2020 천지인참부모 효정 천주 축복식", "2020.10.09"],
	["2021 천지인참부모 효정 천주 축복축제", "2021.04.25"],
	["2022 천지인참부모 효정 천주 축복축제", "2022.04.16"],
	["2023 천지인참부모 효정 천주축복축제", "2023.05.07"],
	["2024 신탑건 특별축복식", "2024.02.15"],
	["2024 천지인참부모 효정 천주축복식", "2024.04.24"],
	["2025 천지인참부모 효정 천주축복식", "2025.04.12"]
];
var blessing_min_age = 19;
var blessing_span_years = 25;

function blessing_label(item) {
	return item[0] + " (" + item[1] + ")";
}

/* 축복 해: 끝의 "(YYYY.MM.DD)"에서 읽습니다. 이름 속 숫자("2075가정")와 헷갈리지 않게
   괄호 날짜를 먼저 보고, 없으면(예전 값 "2025 천주축복") 이름에서 찾습니다. */
function blessing_year_of(value) {
	var text = String(value || "");
	var dated = /\(((?:19|20)\d{2})(?:\.\d{2}\.\d{2})?\)\s*$/.exec(text);
	if (dated) return Number(dated[1]);
	var match = /(?:^|\D)((?:19|20)\d{2})(?!\d)/.exec(text);
	return match ? Number(match[1]) : null;
}

function blessing_label_on(date) {
	for (var i = 0; i < blessing_timeline.length; i++) {
		if (blessing_timeline[i][1] === date) return blessing_label(blessing_timeline[i]);
	}
	return "";
}

/* 예전 저장값을 새 이름으로 바꿉니다. 못 찾으면 그대로 돌려줍니다. */
var blessing_legacy_dates = {
	"36가정 (1961)": "1961.05.15", "72가정 (1962)": "1962.06.04", "124가정 (1963)": "1963.07.24",
	"430가정 (1968)": "1968.02.22", "777가정 (1970)": "1970.10.21", "1800가정 (1975)": "1975.02.28",
	"6000가정 (1982)": "1982.10.14", "6500가정 (1988)": "1988.10.30", "3만쌍 (1992)": "1992.08.25",
	"36만쌍 (1995)": "1995.08.25", "360만쌍 (1997)": "1997.11.29", "3600만쌍 (1998)": "1997.11.29"
};
function blessing_canonical(value) {
	var v = String(value || "").trim();
	if (!v) return v;
	if (blessing_legacy_dates[v]) return blessing_label_on(blessing_legacy_dates[v]) || v;
	// "2025 천주축복": 그해 천주 축복식이 하나면 그것으로
	if (/^\d{4} 천주축복$/.test(v)) {
		var year = v.slice(0, 4);
		var same_year = blessing_timeline.filter(function (item) {
			return item[1].slice(0, 4) === year && item[0].indexOf("천주") !== -1;
		});
		if (same_year.length === 1) return blessing_label(same_year[0]);
	}
	return v;
}

/* 축복 목록: 오래된 축복부터.
   태어난 해를 주면 19살이 되는 해부터 25년 동안의 축복만 보입니다. */
function blessing_options(birth_year) {
	var list = blessing_timeline.map(blessing_label);
	if (!birth_year) return list;
	var this_year = new Date().getFullYear();
	var first = birth_year + blessing_min_age;
	var last = Math.min(first + blessing_span_years - 1, this_year);
	return list.filter(function (value) {
		var value_year = blessing_year_of(value);
		return value_year === null || (value_year >= first && value_year <= last);
	});
}

/* 미축복 하위 선택: 몇 세인지. 저장값은 "미축복 2세"처럼 한국어 그대로이고,
   세대를 고르지 않았거나 예전에 저장한 값은 "미축복"입니다.
   세대를 늘리려면 이 목록에 한 줄 더하고 번역 키(generation_N)를 추가합니다. */
var unblessed_generations = ["1세", "2세", "3세", "4세"];

function unblessed_value(generation) {
	return unblessed_generations.indexOf(generation) === -1 ? blessing_none : blessing_none + " " + generation;
}

function unblessed_generation_of(value) {
	var text = String(value || "").trim();
	return unblessed_generations.filter(function (generation) { return text === unblessed_value(generation); })[0] || "";
}

/* 라디오 선택지를 list 안에 만듭니다(innerHTML 없이). options: [{ value, label }] */
function render_radio_choices(list, radio_name, options, selected) {
	list.textContent = "";
	options.forEach(function (option) {
		var label = document.createElement("label");
		label.className = "choice_item";
		var radio = document.createElement("input");
		radio.type = "radio";
		radio.name = radio_name;
		radio.value = option.value;
		radio.checked = option.value === selected;
		var text = document.createElement("span");
		text.textContent = option.label;
		label.appendChild(radio);
		label.appendChild(text);
		list.appendChild(label);
	});
}

function checked_radio_value(radio_name) {
	var checked = document.querySelector('input[name="' + radio_name + '"]:checked');
	return checked ? checked.value : "";
}

/* 구역은 3개뿐이라 라디오로 고릅니다(HIG: 약 5개까지 라디오). */
function render_zone_choices(list, radio_name, selected, none_label) {
	render_radio_choices(list, radio_name, [{ value: "", label: none_label }].concat(adult_zones.map(function (zone) {
		return { value: zone, label: zone };
	})), selected || "");
}

/* 가정연합 공식 사이트 「교회 찾기」(ffwp.org/findchurch)의 지역과 교회 이름 그대로입니다(2026-12-28 확인).
   서울북부의 「천원궁 천승」은 이 교회라서 뺐습니다(맨 위 기본값). */
var church_groups = {
	"본부특별": "가평,천원궁 천원,청평",
	"서울북부": "강북,광진,노원,도봉,동대문,서대문,성북,은평,장안,종로,중구,중랑",
	"서울남부": "강남,강동,강서,관악,구로,금천,명일,송파,양천,영등포,흑석동작",
	"인천경기서부": "강화,계양,광명,군포,김포,남부천,부천,부평,서구,안산,인천,주안",
	"경기북부": "구리,금촌,남양주,덕양,동두천,양주,양평,연천,의정부,일산,파주,포천,화도",
	"경기남부": "과천,광주(경기남부),기흥,성남,수원,안성,안양,야목화성,여주,오산,용인,이천,일신,평택,하남",
	"강원": "강릉,고성(강원),동해,삼척,속초,양구,양양,영월,원주,인제,정선,철원,춘천,태백,평창,홍천,화천,횡성",
	"충북": "광혜원전도소,괴산,금왕,남일,단양,미원,보은,영동,옥천,음성,제천,증평,진천,청원,청주,충주",
	"대전충남": "공주,금산,논산,당진,대덕,대전,대전중앙,병천,보령,부여,서산,서천,선문대학,세종,아산,예산,유성,천안,청양,태안,홍성",
	"전북": "고창,군산,김제,남원,무주,부안,순창,완주,익산,임실,장수,전주,정읍,진안",
	"광주전남제주": "강진,거문도,고흥,곡성,광산,광양,광주,구례,나주,남광주,담양,목포,무안,보성,서귀포,서순천,순천,영광,영암,완도,장성,장흥,제주,진도,함평,해남,해양여수,화순",
	"대구경북": "경산,경주,고령,구미,군위,김천,달성,대구,동대구,문경,봉화,상주,선산,성주,수성,안강,안동,영덕,영양,영주,영천,예천,울릉,울진,의성,청도,청송,칠곡,포항",
	"부산울산": "남부산,동부산,동울산,부산,북부산,서부산,울산,울주",
	"경남": "거제,거창,고성,김해,남해,동창원,마산,밀양,사천,산청,양산,의령,진주,진해,창녕,창원,통영,하동,함안,함양,합천"
};
/* 선택 목록 끝에 「직접 입력」을 더하고, 고르면 바로 아래에 적는 칸(id: <목록 id>_name)을 보입니다. 교회·부서·직함이 함께 씁니다.
   목록에 없는 저장값은 적는 칸에 넣습니다. 다시 부르면 새로 만듭니다. */
function add_type_in(select, value, option_key, label_key) {
	var field = document.createElement("div");
	field.className = "field";
	field.innerHTML = '<label></label><input type="text" maxlength="60" autocomplete="off">';
	var label = field.querySelector("label"), input = field.querySelector("input");
	label.htmlFor = input.id = select.id + "_name";
	label.textContent = t(label_key);
	label.dataset.i18n = label_key;
	var option = new Option(t(option_key), "other");
	option.dataset.i18n = option_key;
	select.appendChild(option);
	select.value = value || "";
	if (value && select.value !== value) {
		select.value = "other";
		input.value = value;
	}
	function show() {
		field.hidden = select.value !== "other";
		input.required = select.value === "other";
	}
	var anchor = select.closest(".field");
	var old = anchor.nextElementSibling;
	if (old && old.contains(document.getElementById(input.id))) old.remove();
	anchor.insertAdjacentElement("afterend", field);
	select.addEventListener("change", show);
	show();
}
/* 고르거나 적은 값. 「직접 입력」인데 비어 있으면 null입니다. */
function read_type_in(id) {
	var value = document.getElementById(id).value;
	return value === "other" ? document.getElementById(id + "_name").value.replace(/\s+/g, " ").trim() || null : value;
}
/* 소속 교회 칸: 이 교회(기본값)나 지역별 목록에서 고르고, 목록에 없으면 이름을 적습니다. anchor 뒤에 만들고, 다시 부르면 새로 만듭니다.
   saved: 이미 등록된 분의 저장값. 신규 등록에서는 넣지 않습니다. */
function mount_church_field(anchor, id, saved) {
	var old = document.getElementById(id + "_box");
	if (old) old.remove();
	var home = app_config.organization_short_name;
	var box = document.createElement("div");
	box.id = id + "_box";
	box.dataset.is_unsaved = saved === "" ? "true" : "false";
	box.innerHTML = '<div class="field"><label data-i18n="label_church"></label><select><option></option></select></div>';
	box.querySelectorAll("[data-i18n]").forEach(function (node) { node.textContent = t(node.dataset.i18n); });
	var select = box.querySelector("select");
	box.querySelector("label").htmlFor = select.id = id;
	select.options[0].value = select.options[0].textContent = home;
	Object.keys(church_groups).forEach(function (region) {
		var group = document.createElement("optgroup");
		group.label = region;
		church_groups[region].split(",").forEach(function (name) { group.appendChild(new Option(name, name)); });
		select.appendChild(group);
	});
	add_type_in(select, saved || home, "church_other", "church_name");
	select.addEventListener("change", function () { box.dataset.is_unsaved = "false"; });
	anchor.insertAdjacentElement("afterend", box);
}
/* 고른 교회 이름. 직접 입력인데 이름이 비었으면 null, 저장된 값이 없던 분이 기본값을 그대로 두면 undefined(바꾸지 않음). */
function read_church(id) {
	var value = read_type_in(id);
	return value !== null && document.getElementById(id + "_box").dataset.is_unsaved === "true" ? undefined : value;
}

/* 성별과 천일국 국민증번호(둘 다 선택). anchor 뒤에 만들고, 다시 부르면 새로 만듭니다.
   is_self: 본인 화면. 저장된 번호는 끝 두 자리만 받으므로 칸은 비워 두고 안내만 보여 줍니다. */
/* 공직자의 직함. 헌수생은 스캐너까지만 들어올 수 있습니다(서버 types.ts SCANNER_ONLY_POSITION과 같은 이름). */
var official_positions = ["교구장", "교회장", "사무장", "총무", "간사", "교사", "효짱", "헌수생"];
var scanner_only_position = "헌수생";

function mount_person_fields(anchor, id, gender, citizen_no, is_self) {
	var old = document.getElementById(id + "_box");
	if (old) old.remove();
	var box = document.createElement("div");
	box.id = id + "_box";
	box.innerHTML = '<div class="field"><label data-i18n="label_gender"></label><select><option value="" data-i18n="gender_none"></option><option value="남성" data-i18n="gender_male"></option><option value="여성" data-i18n="gender_female"></option></select></div>'
		+ '<div class="field"><label data-i18n="label_citizen_no"></label><input type="text" maxlength="40" autocomplete="off" spellcheck="false" autocapitalize="off"></div>';
	box.querySelectorAll("[data-i18n]").forEach(function (node) { node.textContent = t(node.dataset.i18n); });
	var labels = box.querySelectorAll("label");
	var select = box.querySelector("select");
	var input = box.querySelector("input");
	labels[0].htmlFor = select.id = id + "_gender";
	labels[1].htmlFor = input.id = id + "_citizen_no";
	select.value = gender || "";
	if (is_self && citizen_no) {
		var hint = document.createElement("p");
		hint.className = "field_hint";
		hint.id = input.id + "_hint";
		hint.textContent = t("citizen_no_now", { number: citizen_no });
		input.setAttribute("aria-describedby", hint.id);
		input.after(hint);
	} else input.value = citizen_no || "";
	anchor.insertAdjacentElement("afterend", box);
}
function read_person_fields(id) {
	return {
		f_gender: document.getElementById(id + "_gender").value,
		f_citizen_no: document.getElementById(id + "_citizen_no").value.replace(/\s+/g, " ").trim()
	};
}
/* 저장값(남성·여성)을 고른 언어로 */
function gender_text(value) {
	return value === "남성" ? t("gender_male") : value === "여성" ? t("gender_female") : value;
}

/* "미축복"을 골랐을 때만 보이는 세대 선택(fieldset)을 anchor 뒤에 만듭니다. 다시 부르면 새로 만듭니다. */
function mount_generation_field(anchor, radio_name, value) {
	var id = radio_name + "_field";
	var old = document.getElementById(id);
	if (old) old.remove();
	var field = document.createElement("fieldset");
	field.id = id;
	field.className = anchor.className + " generation_field"; /* 위 "식구 여부"와 같은 모양 */
	var legend = document.createElement("legend");
	legend.textContent = t("generation_label");
	var list = document.createElement("div");
	list.className = "choice_list";
	render_radio_choices(list, radio_name, unblessed_generations.map(function (generation, index) {
		return { value: generation, label: t("generation_" + (index + 1)) };
	}), unblessed_generation_of(value));
	field.appendChild(legend);
	field.appendChild(list);
	field.hidden = blessing_choice_of(value) !== "none";
	anchor.insertAdjacentElement("afterend", field);
	return field;
}

/* 생년월일 칸: 어느 화면이든 숫자 8자리(19600305)로 적고, 저장과 서버는 지금처럼 1960-03-05 를 씁니다.
   HTML에는 <input data-birth-input>만 두고, 값은 늘 아래 함수로 읽고 씁니다(input.value 를 바로 쓰지 않습니다). */
function birth_from_digits(text) {
	var parts = /^(\d{4})(\d{2})(\d{2})$/.exec(String(text || "").replace(/\D/g, ""));
	if (!parts) return "";
	var date = new Date(Number(parts[1]), Number(parts[2]) - 1, Number(parts[3]));
	var is_real = date.getFullYear() === Number(parts[1]) && date.getMonth() === Number(parts[2]) - 1 && date.getDate() === Number(parts[3]);
	return is_real && date.getFullYear() >= 1900 && date <= new Date() ? parts.slice(1).join("-") : "";
}
function birth_value(input) { return birth_from_digits(input.value); }
function set_birth_value(input, iso) {
	input.value = String(iso || "").replace(/\D/g, "").slice(0, 8);
	input.setCustomValidity("");
}
/* 적었지만 8자리가 아니거나 없는 날짜이면 true. 비어 있으면 false(필수인지는 화면마다 다릅니다). */
function is_birth_invalid(input) { return Boolean(input.value) && !birth_value(input); }
function setup_birth_input(input, iso) {
	input.type = "text";
	input.inputMode = "numeric";
	input.autocomplete = "bday";
	input.maxLength = 10; /* 자동 완성은 1960-03-05 로 채웁니다. 숫자만 남겨 8자리로 줄입니다. */
	input.placeholder = t("birth_ph");
	input.setAttribute("data-i18n-placeholder", "birth_ph");
	var hint = document.createElement("p");
	hint.className = "field_hint";
	hint.id = input.id + "_hint";
	hint.textContent = t("birth_hint");
	hint.setAttribute("data-i18n", "birth_hint");
	input.setAttribute("aria-describedby", hint.id);
	input.after(hint);
	if (iso) set_birth_value(input, iso);
	input.addEventListener("input", function () {
		var digits = input.value.replace(/\D/g, "").slice(0, 8);
		if (input.value !== digits) input.value = digits;
		input.setCustomValidity(is_birth_invalid(input) ? t("find_birth_invalid") : "");
	});
}
document.querySelectorAll("[data-birth-input]").forEach(function (input) { setup_birth_input(input); });

/* 만 14세 미만이면 나타나는 보호자 칸. anchor 뒤에 만들고, 다시 부르면 새로 만듭니다.
   본인 등록·현장 등록·관리자 등록이 같이 쓰고, 서버는 security.ts read_guardian에서 다시 확인합니다. */
function is_under_14(iso) {
	var parts = String(iso || "").split("-");
	if (parts.length !== 3) return false;
	return new Date() < new Date(Number(parts[0]) + 14, Number(parts[1]) - 1, Number(parts[2]));
}
function mount_guardian_fields(anchor, id, birth_input) {
	var old = document.getElementById(id + "_box");
	if (old) old.remove();
	var box = document.createElement("fieldset");
	box.id = id + "_box";
	box.innerHTML = '<legend data-i18n="guardian_title"></legend><p class="field_hint" data-i18n="guardian_lead"></p>'
		+ '<div class="field"><label for="' + id + '_name" data-i18n="guardian_name"></label><input type="text" id="' + id + '_name" maxlength="30" autocomplete="off" required></div>'
		+ '<div class="field"><label for="' + id + '_phone" data-i18n="guardian_phone"></label><input type="tel" id="' + id + '_phone" maxlength="24" inputmode="tel" autocomplete="off" required></div>'
		+ '<div class="field"><label for="' + id + '_relation" data-i18n="guardian_relation"></label><select id="' + id + '_relation" required><option value="" data-i18n="not_chosen"></option>'
		+ '<option value="아버지" data-i18n="relation_father"></option><option value="어머니" data-i18n="relation_mother"></option><option value="조부모" data-i18n="relation_grand"></option></select></div>'
		+ '<label class="choice_item"><input type="checkbox" id="' + id + '_consent" required><span data-i18n="guardian_consent"></span></label>';
	box.querySelectorAll("[data-i18n]").forEach(function (node) { node.textContent = t(node.dataset.i18n); });
	anchor.insertAdjacentElement("afterend", box);
	add_type_in(document.getElementById(id + "_relation"), "", "type_in", "guardian_relation");
	/* disabled인 묶음의 필수 칸은 저장을 막지 않습니다. */
	function show() {
		if (!box.isConnected) return;
		box.hidden = !is_under_14(birth_value(birth_input));
		box.disabled = box.hidden;
	}
	birth_input.addEventListener("input", show);
	birth_input.addEventListener("change", show);
	show();
}
/* 만 14세 이상이면 null, 빠진 것이 있으면 그 칸에 초점을 두고 false, 다 적었으면 서버에 보낼 값입니다. */
function read_guardian(id) {
	if (document.getElementById(id + "_box").hidden) return null;
	var name = document.getElementById(id + "_name"), phone = document.getElementById(id + "_phone"), consent = document.getElementById(id + "_consent");
	var relation = read_type_in(id + "_relation");
	var digits = phone.value.replace(/\D/g, "").length;
	var missing = !name.value.trim() ? name : digits < 8 || digits > 15 ? phone
		: !relation ? document.getElementById(id + "_relation" + (relation === null ? "_name" : "")) : !consent.checked ? consent : null;
	if (missing) { missing.focus(); return false; }
	return { name: name.value.replace(/\s+/g, " ").trim(), phone: phone.value.trim(), relation: relation };
}
/* 시연 자료에는 서버와 같은 두 칸으로 저장합니다. */
function guardian_columns(guardian) {
	return guardian ? { contact_phone_alt: guardian.phone, contact_note: guardian.name + " (" + guardian.relation + ")" } : {};
}

/* 소속·구역·식구 여부·축복 입력칸(모두 선택): 본인 등록, 내 정보 수정, 현장 등록, 관리자 등록·수정이 같이 씁니다.
   화면에는 빈 자리 <id>_group_box 하나만 둡니다.
   저장값은 한국어 그대로이고 화면 글자만 번역합니다. */
function mount_group_fields(id, group, zone, blessing, birth_date, birth_input) {
	var box = document.getElementById(id + "_group_box");
	if (!box.firstChild) {
		box.innerHTML = '<div class="field"><label for="' + id + '_group" data-i18n="label_group"></label><select id="' + id + '_group"></select></div>'
			+ '<fieldset class="choice_fieldset" id="' + id + '_zone_field" hidden><legend data-i18n="zone_label"></legend><div class="choice_list" id="' + id + '_zone"></div></fieldset>'
			+ '<fieldset class="choice_fieldset"><legend data-i18n="blessing_status"></legend><div class="choice_list" id="' + id + '_blessing_choices"></div></fieldset>'
			+ '<div class="field" id="' + id + '_blessing_name_field" hidden><label for="' + id + '_blessing_name" data-i18n="label_blessing"></label><select id="' + id + '_blessing_name"></select></div>';
		box.querySelectorAll("[data-i18n]").forEach(function (node) { node.textContent = t(node.dataset.i18n); });
		/* 생년월일을 적으면 그 나이에 맞는 축복 이름만 남깁니다. */
		if (birth_input) birth_input.addEventListener("change", function () {
			var name_node = document.getElementById(id + "_blessing_name");
			if (name_node) fill_blessing_names(id, birth_value(birth_input), name_node.value);
		});
	}
	var group_node = document.getElementById(id + "_group");
	var zone_field = document.getElementById(id + "_zone_field");
	var name_field = document.getElementById(id + "_blessing_name_field");
	var choices = document.getElementById(id + "_blessing_choices");
	var choice = blessing_choice_of(blessing);
	group_node.replaceChildren.apply(group_node, [new Option(t("not_chosen"), "")].concat(group_options.map(function (option) { return new Option(option, option); })));
	add_type_in(group_node, group, "type_in", "group_name");
	group_node.onchange = function () { zone_field.hidden = !can_pick_zone(group_node.value); };
	group_node.onchange();
	render_zone_choices(document.getElementById(id + "_zone"), id + "_zone_choice", zone, t("zone_none"));
	render_radio_choices(choices, id + "_blessing_choice", ["blessed", "none", "peace", "guest"].map(function (value) {
		return { value: value, label: t("blessing_" + value) };
	}), choice);
	fill_blessing_names(id, birth_date, choice === "blessed" ? blessing : "");
	name_field.hidden = choice !== "blessed";
	var generation_field = mount_generation_field(choices.closest("fieldset"), id + "_generation", blessing);
	choices.onchange = function (event) {
		name_field.hidden = event.target.value !== "blessed";
		generation_field.hidden = event.target.value !== "none";
	};
}

/* 축복 이름 목록: 생년월일에 맞는 축복만 보이고, 이미 저장한 값은 목록에 없어도 남깁니다. */
function fill_blessing_names(id, birth_date, value) {
	var node = document.getElementById(id + "_blessing_name");
	var names = [blessing_unnamed].concat(blessing_options(birth_date ? Number(String(birth_date).slice(0, 4)) : null));
	if (value && names.indexOf(value) === -1) names.splice(1, 0, value);
	node.replaceChildren.apply(node, names.map(function (name) { return new Option(name, name); }));
	node.value = value || blessing_unnamed;
}

function read_group_fields(id) {
	var group = read_type_in(id + "_group");
	var choice = checked_radio_value(id + "_blessing_choice");
	return {
		f_group: group,
		f_zone: can_pick_zone(group) ? checked_radio_value(id + "_zone_choice") : "",
		f_blessing: choice === "blessed" ? document.getElementById(id + "_blessing_name").value
			: choice === "none" ? unblessed_value(checked_radio_value(id + "_generation"))
			: choice === "peace" ? blessing_peace
			: choice === "guest" ? blessing_guest : ""
	};
}

/* 출석이 되면 짧게 두 번 진동합니다(설정 → 출석 시 진동을 끄면 생략). */
function vibrate_ok() {
	if (load_prefs().vibration && navigator.vibrate) navigator.vibrate([60, 40, 60]);
}

function blessing_choice_of(value) {
	var v = String(value || "").trim();
	if (!v) return "";
	if (v === blessing_none || unblessed_generation_of(v)) return "none";
	if (v === blessing_peace) return "peace";
	if (v === blessing_guest) return "guest";
	return "blessed";
}

/* 청년대학부·성화는 구역을 따로 고를 수 있습니다. */
function can_pick_zone(group) {
	return group === "청년대학부" || group === "성화";
}

function format_group_label(group, zone) {
	if (!group) return "";
	return can_pick_zone(group) && zone ? group + " · " + zone : group;
}

/* 방문자 객체에서 축복·구역 값을 읽습니다(새 필드와 profile_data 양쪽). */
function visitor_profile_value(visitor, key) {
	if (!visitor) return "";
	var value = visitor[key] || (visitor.profile_data && visitor.profile_data[key]) || "";
	// 축복은 예전 저장값("36만쌍 (1995)" 등)도 새 목록 이름으로 보여 줍니다.
	if (key === "f_blessing" && value) return blessing_canonical(value);
	return value;
}

/* 구역은 실제 저장 필드(f_zone, 없으면 소속 f_group 자체가 구역인 경우)에서 읽습니다. 예전 zone/area 필드는 마지막 폴백입니다. */
function visitor_zone(visitor) {
	var zone = visitor_profile_value(visitor, "f_zone");
	if (zone) return zone;
	var group = visitor_profile_value(visitor, "f_group");
	if (adult_zones.indexOf(group) !== -1) return group;
	return visitor.zone || visitor.area || "";
}

/* 예전 시제품이 이 기기에만 저장하던 지문 연결은 서버 패스키(js/passkeys.js)로 바뀌어 지웁니다. */
try { localStorage.removeItem("qr_attendance_biometric_v1"); } catch (error) {}

apply_prefs(load_prefs());
/* 기기 설정에서 글자 크기를 바꾸고 돌아오면 바로 맞춥니다. */
document.addEventListener("visibilitychange", function () {
	var prefs = load_prefs();
	if (document.hidden || prefs.font_scale !== "system") return;
	if (String(device_font_percent() / 100) === document.documentElement.style.getPropertyValue("--qr_font_scale")) return;
	apply_prefs(prefs);
	document.dispatchEvent(new Event("device_font_changed"));
});
/* 화면별 번역(js/member_server.js, register.js 등)은 이 파일보다 늦게 실리므로, 다 실린 뒤 한 번 더 적용합니다. */
if (current_language() !== "ko") {
	document.addEventListener("DOMContentLoaded", function () { apply_prefs(load_prefs()); });
}

/* 테마가 '시스템'일 때 화면을 연 채로 기기 다크 모드가 바뀌면 data-theme 도 따라 바꿉니다. */
// 큰 정사각 영역(식구님 앱의 QR, 스캐너 앱의 카메라) -----------------------------
// 스캔이 잘 되도록 헤더 바로 아래에서 화면에 꽉 차는 가장 큰 정사각형으로 맞춥니다(애플 여백 기준보다 우선).
// 크기 = min(담는 칸의 안쪽 너비, 화면 높이에서 위쪽 헤더와 아래 탭 바를 뺀 높이).
// 두 앱이 같은 계산을 쓰므로 같은 화면에서는 QR과 카메라가 같은 크기가 됩니다.
// 결과는 --hero_size(px)로 넣고, 모양은 css/components/pass_card.css·scanner.css 의 '큰 정사각 영역'에서 바꿉니다.
var hero_square_gap = 12;     // 아래 고정 요소와 띄울 간격(px)
var hero_square_min = 160;    // 아주 낮은 화면에서도 이보다 작게 만들지 않습니다(px, 10rem)

// 아래에 고정된 탭 바(iPhone)가 있으면 그 위까지만 씁니다.
// iPhone 가로의 앱 바꾸기 버튼은 탭 바와 같은 줄에 있어 탭 바 기준이면 충분합니다.
function hero_bottom_limit() {
	var bottom = window.innerHeight;
	var nav = document.querySelector(".menu_nav");
	if (nav && document.documentElement.getAttribute("data-nav_layout") === "bar" && getComputedStyle(nav).position === "fixed") {
		bottom = Math.min(bottom, nav.getBoundingClientRect().top);
	}
	return bottom;
}

// --hero_reserve 값(rem 또는 px)을 px로 바꿉니다. 글자 크기 설정을 따르도록 rem 을 씁니다.
function hero_reserve_px() {
	var raw = getComputedStyle(document.documentElement).getPropertyValue("--hero_reserve").trim();
	var number = parseFloat(raw);
	if (!number) return 0;
	if (/rem$/.test(raw)) return number * parseFloat(getComputedStyle(document.documentElement).fontSize);
	return number;
}

function fit_hero_square() {
	var hero = document.querySelector("[data-hero-square]");
	if (!hero || !hero.parentElement) return;
	var box = hero.parentElement;
	var box_style = getComputedStyle(box);
	var width = box.clientWidth - parseFloat(box_style.paddingLeft) - parseFloat(box_style.paddingRight);
	// 문서 맨 위 기준 위치(스크롤과 무관): 처음 화면을 열었을 때 보이는 크기로 계산합니다.
	var hero_top = hero.getBoundingClientRect().top + window.scrollY;
	// 넓은 화면은 정사각형 아래에 이름 카드가 함께 보이도록 --hero_reserve 만큼 남깁니다(css/tokens.css).
	var height = hero_bottom_limit() - hero_top - hero_square_gap - hero_reserve_px();
	var size = Math.min(width, height);
	document.documentElement.style.setProperty("--hero_size", Math.max(hero_square_min, Math.floor(size)) + "px");
}

(function watch_hero_square() {
	if (!document.querySelector("[data-hero-square]")) return;
	var pending = 0;
	function schedule() {
		if (pending) return;
		pending = requestAnimationFrame(function () { pending = 0; fit_hero_square(); });
	}
	schedule();
	window.addEventListener("resize", schedule);
	window.addEventListener("orientationchange", schedule);
	window.addEventListener("load", schedule);
	if (window.visualViewport) window.visualViewport.addEventListener("resize", schedule);
	// 글자 크기·언어를 바꾸면 헤더 높이가 달라지므로 헤더 크기 변화도 지켜봅니다.
	var header = document.querySelector(".app_header");
	if (header && window.ResizeObserver) new ResizeObserver(schedule).observe(header);
})();

watch_dark_reader();

(function watch_system_theme() {
	if (!window.matchMedia) return;
	var media = window.matchMedia("(prefers-color-scheme: dark)");
	var on_change = function () {
		if (load_prefs().theme !== "system") return;
		document.documentElement.setAttribute("data-theme", system_is_dark() ? "dark" : "light");
		lock_dark_reader(document.documentElement.getAttribute("data-theme") === "dark");
		apply_contrast(load_prefs());
	};
	if (media.addEventListener) media.addEventListener("change", on_change);
	else if (media.addListener) media.addListener(on_change);
	var contrast_media = window.matchMedia("(prefers-contrast: more)");
	var on_contrast_change = function () { apply_contrast(load_prefs()); };
	if (contrast_media.addEventListener) contrast_media.addEventListener("change", on_contrast_change);
	else if (contrast_media.addListener) contrast_media.addListener(on_contrast_change);
})();

/* 실행 시 QR 바로 보기: 첫 화면을 열면 한 번만 내 출석 QR로 바로 이동합니다.
   같은 세션에서 메뉴로 첫 화면에 돌아오면 다시 이동하지 않습니다.
   ?home=1 로 열면 이동하지 않습니다. */
(function auto_open_pass() {
	if (!document.body || document.body.getAttribute("data-current-page") !== "home") return;
	if (!load_prefs().auto_open_pass) return;
	if (/[?&]home=1\b/.test(location.search)) return;
	// 실제 앱처럼, 이 기기에서 등록(또는 내 QR 찾기)을 마친 경우에만 바로 QR로 갑니다.
	// 처음 연 사람에게는 첫 실행 화면(등록·찾기)이 보입니다.
	if (!has_member_login()) return;
	try {
		if (sessionStorage.getItem("ffwpu_auto_open_done")) return;
		sessionStorage.setItem("ffwpu_auto_open_done", "1");
	} catch (error) {
		// 세션 저장이 안 되면 이동하지 않아 첫 화면에 갇히지 않게 합니다.
		return;
	}
	location.replace("visitor.html");
})();

/* 실제 서버 연결 상태 확인: 실패하거나 초기화가 안 됐으면 데모 데이터로 동작함을 표시합니다. */
(function check_api_status() {
	if (!app_config.api_base_url) return;
	fetch(app_config.api_base_url + "/api/health", { headers: { "Accept": "application/json" } })
		.then(function (response) { return response.json(); })
		.then(function (data) {
			var badge = document.querySelector(".demo_badge");
			if (!badge) return;
			badge.removeAttribute("data-i18n");
			badge.textContent = data && data.ok && data.initialized
				? "서버 연결됨 · 실제 데이터"
				: "서버 연결됨 · 초기 설정 전이라 데모 데이터로 동작합니다";
		})
		.catch(function () {
			var badge = document.querySelector(".demo_badge");
			if (badge) { badge.removeAttribute("data-i18n"); badge.textContent = "서버 연결 실패 · 데모 데이터로 동작합니다"; }
		});
})();

/* ---------- 테마 색 (관리자 → 로고·테마) ----------
   관리자가 고른 색을 앱 전체에 그대로 씁니다(--csw_purple / --apple_brand / --qr_theme_base).
   - 아이콘·스위치·선택 테두리처럼 3:1이 기준인 곳: 고른 색 그대로. 바탕과 3:1이 안 되는 경우에만
     그 모드에서 가장 조금 어둡게(라이트)·밝게(다크) 맞춥니다.
   - 글자·흰 글자 버튼처럼 7:1이 기준인 곳: CSS가 --theme_tone에서 섞어 만듭니다. --theme_tone은
     고른 색과 색조·채도는 같고 밝기만 기본색(#B03A9D, 상대 휘도 0.1466)과 같은 숨은 기준색이라,
     어떤 색을 골라도 대비 비율이 그대로 지켜집니다.
   저장 위치: localStorage "<storage_key>_theme_hex" 하나(모든 화면·앱이 같이 읽음). 서버 연결 시 기관 정보(theme_hex)와 맞춥니다. */
var theme_default_hex = "#B03A9D";
var theme_reference_luminance = 0.1466;
var theme_storage_suffix = "_theme_hex";
/* 기본 기관 색: 관리자도 고치거나 지울 수 없습니다. 바꾸려면 이 목록과 server/src/profile_icons.ts BASIC_THEME_COLORS를 함께 고칩니다. */
/* 고를 수 있는 기관 색(가정연합과 유관기관). 단순한 색 이름(보라·남색…)만 있는 색은 두지 않습니다.
 * 값은 /root/colors.css의 같은 이름 변수와 맞춥니다. 화면에는 대비(3:1·7:1)를 맞춘 색으로 자동 조정해 씁니다. */
var theme_color_presets = [
	{ key: "theme_name_ffwpugreen", hex: "#036457" },    /* --ffwpu_green 가정연합 그린 */
	{ key: "theme_name_hjblue", hex: "#006CBA" },        /* --hj_point_color HJ 포인트 색 */
	{ key: "theme_name_sunmoonred", hex: "#D31945" },    /* --sunmoon_red 선문대학교 */
	{ key: "theme_name_sunmoongreen", hex: "#006A79" },  /* --sunmoon_green 선문대학교 */
	/* 가평군 주색 3개: https://www.gp.go.kr/portal/contents.do?key=2489 */
	{ key: "theme_name_gapyeongblue", hex: "#005BA6" },  /* Pantone 3005C */
	{ key: "theme_name_gapyeonggreen", hex: "#99C143" }, /* Pantone 2299C */
	{ key: "theme_name_gapyeonggray", hex: "#727171" },  /* Pantone 430C */
	/* 대한민국 정부상징 색: https://www.mcst.go.kr/site/s_about/intro/symbol.jsp */
	{ key: "theme_name_govblue", hex: "#003764" },
	{ key: "theme_name_govred", hex: "#E4032E" },
	{ key: "theme_name_govgray", hex: "#575757" },
	/* 태극기 표준색: 법령의 CIE 색좌표를 화면 색(sRGB, D65)으로 바꾼 값. 정부가 정한 RGB 값은 없습니다. */
	{ key: "theme_name_taegeukred", hex: "#CD2E3A" },
	{ key: "theme_name_taegeukblue", hex: "#0047A0" },
	{ key: "theme_name_purewhite", hex: "#FFFFFF" },
	{ key: "theme_name_pureblack", hex: "#000000" }
];

function theme_hex_to_rgb(hex) {
	var value = parseInt(hex.slice(1), 16);
	return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
}
function theme_rgb_to_hex(rgb) {
	return "#" + rgb.map(function (part) { return Math.round(part).toString(16).padStart(2, "0"); }).join("").toUpperCase();
}
function theme_relative_luminance(rgb) {
	var lin = rgb.map(function (part) { var v = part / 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); });
	return 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2];
}
function theme_rgb_to_hsl(rgb) {
	var r = rgb[0] / 255, g = rgb[1] / 255, b = rgb[2] / 255;
	var max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2, h = 0, s = 0;
	if (max !== min) {
		var d = max - min;
		s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
		h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
		h /= 6;
	}
	return [h, s, l];
}
function theme_hsl_to_rgb(hsl) {
	var h = hsl[0], s = hsl[1], l = hsl[2];
	if (s === 0) return [l * 255, l * 255, l * 255];
	function hue(p, q, t) { if (t < 0) t += 1; if (t > 1) t -= 1; if (t < 1 / 6) return p + (q - p) * 6 * t; if (t < 1 / 2) return q; if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6; return p; }
	var q = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q;
	return [hue(p, q, h + 1 / 3) * 255, hue(p, q, h) * 255, hue(p, q, h - 1 / 3) * 255];
}
function theme_contrast(rgb_a, rgb_b) {
	var a = theme_relative_luminance(rgb_a), b = theme_relative_luminance(rgb_b);
	return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}
function theme_valid_hex(hex) {
	return /^#[0-9A-Fa-f]{6}$/.test(hex || "");
}
/* 색조·채도는 두고 밝기(L)만 이분 탐색해 기준 휘도에 맞춘 숨은 기준색(대비 계산용) */
function theme_tone_from_hex(hex) {
	if (!theme_valid_hex(hex)) return theme_default_hex;
	var hsl = theme_rgb_to_hsl(theme_hex_to_rgb(hex));
	var low = 0, high = 1;
	for (var step = 0; step < 24; step++) {
		var middle = (low + high) / 2;
		if (theme_relative_luminance(theme_hsl_to_rgb([hsl[0], hsl[1], middle])) < theme_reference_luminance) low = middle; else high = middle;
	}
	return theme_rgb_to_hex(theme_hsl_to_rgb([hsl[0], hsl[1], (low + high) / 2]));
}
/* 고른 색이 바탕들과 3:1이 안 되면 검정(라이트)·흰색(다크)을 조금씩 섞어 처음으로 3:1이 되는 색 */
function theme_mark_for(hex, backgrounds, toward) {
	var rgb = theme_hex_to_rgb(hex);
	var target = toward === "white" ? [255, 255, 255] : [0, 0, 0];
	for (var percent = 0; percent <= 100; percent += 1) {
		var mixed = rgb.map(function (part, index) { return part + (target[index] - part) * percent / 100; });
		var ok = backgrounds.every(function (bg) { return theme_contrast(mixed, theme_hex_to_rgb(bg)) >= 3; });
		if (ok) return theme_rgb_to_hex(mixed);
	}
	return toward === "white" ? "#FFFFFF" : "#000000";
}
function theme_icon_url(svg) {
	return 'url("data:image/svg+xml,' + encodeURIComponent(svg) + '")';
}
/* 화면에 쓰는 테마 색 묶음: 표시색(라이트·다크)과 숨은 기준색 */
function theme_palette(hex) {
	var chosen = theme_valid_hex(hex) ? hex.toUpperCase() : theme_default_hex;
	return {
		chosen: chosen,
		light: theme_mark_for(chosen, ["#FFFFFF", "#F2F2F7"], "black"),
		dark: theme_mark_for(chosen, ["#1C1C1E"], "white"),
		tone: theme_tone_from_hex(chosen),
		/* 흰 글자(버튼)·회색 바탕(강조 글자) 모두 7:1이면 채움에도 고른 색을 그대로 씁니다. */
		fill: theme_contrast(theme_hex_to_rgb(chosen), [255, 255, 255]) >= 7
			&& theme_contrast(theme_hex_to_rgb(chosen), theme_hex_to_rgb("#F2F2F7")) >= 7 ? chosen : ""
	};
}
/* 선택 칸 화살표와 검색 칸 돋보기 그림 */
function set_theme_icons(root, color) {
	root.setProperty("--theme_icon_select", theme_icon_url("<svg xmlns='http://www.w3.org/2000/svg' width='12' height='18' viewBox='0 0 12 18'><path d='M2 7l4-4 4 4M2 11l4 4 4-4' fill='none' stroke='" + color + "' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'/></svg>"));
	root.setProperty("--theme_icon_search", theme_icon_url("<svg xmlns='http://www.w3.org/2000/svg' width='18' height='18' viewBox='0 0 56 56'><path fill='" + color + "' fill-rule='evenodd' d='M23.96 41.77C27.85 41.77 31.48 40.5 34.43 38.39L45.54 49.5C46.06 50.02 46.74 50.28 47.44 50.28C48.96 50.28 50.07 49.11 50.07 47.61C50.07 46.9 49.83 46.25 49.32 45.73L38.28 34.67C40.6 31.62 41.98 27.85 41.98 23.75C41.98 13.83 33.87 5.72 23.96 5.72C14.02 5.72 5.93 13.83 5.93 23.75C5.93 33.66 14.02 41.77 23.96 41.77ZM23.96 37.88C16.2 37.88 9.82 31.48 9.82 23.75C9.82 16.01 16.2 9.61 23.96 9.61C31.69 9.61 38.09 16.01 38.09 23.75C38.09 31.48 31.69 37.88 23.96 37.88Z'/></svg>"));
}
function apply_theme_color(hex) {
	var palette = theme_palette(hex);
	var root = document.documentElement.style;
	var names = ["--csw_purple", "--apple_brand", "--qr_theme_base", "--theme_tone", "--theme_fill", "--theme_icon_select", "--theme_icon_search"];
	var more_contrast = document.documentElement.getAttribute("data-contrast") === "more";
	if (palette.chosen === theme_default_hex) {
		names.forEach(function (name) { root.removeProperty(name); });
		if (more_contrast) set_theme_icons(root, document.documentElement.getAttribute("data-theme") === "dark" ? "#FFFFFF" : "#000000");
		return palette;
	}
	var display = "light-dark(" + palette.light + ", " + palette.dark + ")";
	root.setProperty("--csw_purple", display);
	root.setProperty("--apple_brand", display);
	root.setProperty("--qr_theme_base", display);
	root.setProperty("--theme_tone", palette.tone);
	if (palette.fill) root.setProperty("--theme_fill", palette.fill); else root.removeProperty("--theme_fill");
	set_theme_icons(root, !more_contrast ? palette.light : document.documentElement.getAttribute("data-theme") === "dark" ? "#FFFFFF" : "#000000");
	return palette;
}
/* 본인이 고른 테마 색(설정 › 화면 › 테마 색). 교회 색보다 우선하고, 계정에 저장해 로그인한 기기마다 같습니다.
   로그인하지 않았으면 교회 색을 씁니다. 시연에서 고른 색은 이 탭에만 남습니다.
   theme_user_suffix: 예전에 기기에 저장하던 색. 로그인한 분의 계정으로 한 번 옮긴 뒤 지웁니다. */
var theme_user_suffix = "_theme_hex_user";
var theme_member_key = "ffwpu_qr_check_member_v1"; /* js/member_server.js의 member_link_key와 같은 값 */
/* 지금 누구의 색을 쓰는지: { kind: "demo|admin|member|none", theme_hex } */
function theme_account() {
	var session = typeof admin_session_get === "function" ? admin_session_get() : null;
	try {
		if (!app_config.api_base_url || (session && session.mode === "demo")) return { kind: "demo", theme_hex: sessionStorage.getItem(app_config.storage_key + theme_user_suffix) };
		if (session) return { kind: "admin", theme_hex: session.theme_hex };
		var link = JSON.parse(localStorage.getItem(theme_member_key) || "null");
		if (link && link.device_secret && link.data) return { kind: "member", theme_hex: link.data.theme_hex };
	} catch (error) { /* 저장값이 깨져 있으면 로그인하지 않은 것으로 봅니다. */ }
	return { kind: "none", theme_hex: "" };
}
function old_device_theme_hex() {
	try {
		var hex = localStorage.getItem(app_config.storage_key + theme_user_suffix);
		return theme_valid_hex(hex) ? hex.toUpperCase() : "";
	} catch (error) { return ""; }
}
function user_theme_hex() {
	var account = theme_account();
	if (theme_valid_hex(account.theme_hex)) return account.theme_hex.toUpperCase();
	return account.kind === "admin" || account.kind === "member" ? old_device_theme_hex() : "";
}
/* 서버가 알려 준 색을 이 기기의 로그인 정보에 적고 화면에 입힙니다. */
function keep_account_theme(kind, theme_hex) {
	try {
		if (kind === "admin") {
			var session = admin_session_get();
			if (session) { session.theme_hex = theme_hex; sessionStorage.setItem(admin_session_key, JSON.stringify(session)); }
		} else {
			var link = JSON.parse(localStorage.getItem(theme_member_key) || "null");
			if (link && link.data) { link.data.theme_hex = theme_hex; localStorage.setItem(theme_member_key, JSON.stringify(link)); }
		}
	} catch (error) {}
	apply_theme_color(saved_theme_hex());
}
/* 내 정보를 새로 받았을 때 부릅니다. 계정에 색이 없고 예전에 기기에서 고른 색이 있으면 계정으로 옮깁니다. */
function account_theme_received(kind, theme_hex) {
	if (theme_hex === undefined) return; /* 색을 모르는 예전 서버 */
	keep_account_theme(kind, theme_hex);
	if (theme_account().kind !== kind) return;
	var old_hex = old_device_theme_hex();
	if (old_hex && !theme_hex && old_hex !== church_theme_hex()) save_user_theme_hex(old_hex).catch(function () {});
	else forget_old_device_theme();
}
function forget_old_device_theme() {
	try { localStorage.removeItem(app_config.storage_key + theme_user_suffix); } catch (error) {}
}
/* 고른 순서대로 하나씩 보내, 빨리 여러 번 골라도 마지막 색이 남습니다. 실패하면 저장된 색으로 되돌립니다. */
var theme_save_queue = Promise.resolve();
function save_user_theme_hex(hex) {
	var value = theme_valid_hex(hex) ? hex.toUpperCase() : "";
	var kind = theme_account().kind;
	if (kind === "none") return Promise.resolve();
	if (kind === "demo") {
		try { sessionStorage.setItem(app_config.storage_key + theme_user_suffix, value); } catch (error) {}
		apply_theme_color(saved_theme_hex());
		return Promise.resolve();
	}
	apply_theme_color(value || church_theme_hex());
	var sent = theme_save_queue.then(function () {
		var options = { method: "PUT", body: { theme_hex: value } };
		return kind === "admin" ? admin_api("/api/admin/me/theme", options) : member_api("/api/pass/me/theme", options);
	}).then(function (result) {
		forget_old_device_theme();
		keep_account_theme(kind, result.theme_hex);
	}, function (error) {
		apply_theme_color(saved_theme_hex());
		throw error;
	});
	theme_save_queue = sent.catch(function () {});
	return sent;
}
/* 교회가 정한 테마 색: 공용 키 → (예전 저장값) 관리자 보조 저장소 순서로 찾습니다. */
function church_theme_hex() {
	try {
		var hex = localStorage.getItem(app_config.storage_key + theme_storage_suffix);
		if (theme_valid_hex(hex)) return hex.toUpperCase();
		var aux = JSON.parse(localStorage.getItem(app_config.storage_key + "_admin_aux_v1") || "null");
		if (aux && aux.branding && theme_valid_hex(aux.branding.theme_hex)) return aux.branding.theme_hex.toUpperCase();
	} catch (error) { /* 저장값이 깨져 있으면 기본색 */ }
	return theme_default_hex;
}
/* 화면에 실제로 쓰는 테마 색: 본인이 고른 색 → 교회 색 */
function saved_theme_hex() {
	return user_theme_hex() || church_theme_hex();
}
/* 교회 색 저장(관리자 → 로고·테마, 서버 기관 정보). 식구님이 고른 색이 있으면 화면은 그 색을 유지합니다. */
function save_theme_hex(hex) {
	var value = theme_valid_hex(hex) ? hex.toUpperCase() : theme_default_hex;
	try { localStorage.setItem(app_config.storage_key + theme_storage_suffix, value); } catch (error) {}
	apply_theme_color(saved_theme_hex());
	return value;
}
/* ---------- 테마 색 목록: 기본 색(고정) + 관리자가 추가한 색 ----------
   기본 색(천심원 퍼플과 theme_color_presets)은 늘 이 파일의 값을 쓰므로 관리자 화면·저장값·서버로 바꿀 수 없습니다.
   저장하는 것은 관리자가 추가한 색 { id, name, hex } 뿐입니다.
   저장 위치: localStorage "<storage_key>_theme_palette". 서버 연결 시 기관 정보(theme_palette)와 맞춥니다. */
var theme_palette_suffix = "_theme_palette";
var theme_palette_max = 12; /* 관리자가 추가하는 색의 수(기본 색은 세지 않음) */
var theme_palette_name_max = 20;
function default_theme_palette() {
	return theme_color_presets.map(function (preset) {
		return { id: preset.key.replace("theme_name_", ""), name: "", name_key: preset.key, hex: preset.hex };
	});
}
/* 천심원 퍼플이나 기본 기관 색과 같은 색인지 */
function is_fixed_theme_hex(hex) {
	var value = String(hex).toUpperCase();
	return value === theme_default_hex || theme_color_presets.some(function (preset) { return preset.hex.toUpperCase() === value; });
}
/* 관리자가 추가한 색만 남깁니다. 깨졌거나 규칙(최대 12개·#RRGGBB·같은 색 중복 금지·이름 필수)에 맞지 않는 항목과,
   예전 방식으로 함께 저장된 기본 색(이름 없이 name_key만 있거나 색이 같은 항목)은 버립니다. */
function clean_theme_palette(list) {
	if (!Array.isArray(list)) return [];
	var seen = {};
	var result = [];
	list.forEach(function (item) {
		if (!item || result.length >= theme_palette_max || !theme_valid_hex(item.hex)) return;
		var hex = String(item.hex).toUpperCase();
		var name = String(item.name || "").trim().slice(0, theme_palette_name_max);
		if (seen[hex] || !name || is_fixed_theme_hex(hex)) return;
		seen[hex] = true;
		var id = /^[a-z0-9_-]{1,40}$/.test(item.id || "") ? item.id : "color_" + hex.slice(1).toLowerCase();
		result.push({ id: id, name: name, hex: hex });
	});
	return result;
}
/* 관리자가 추가한 색 */
function custom_theme_palette() {
	try {
		return clean_theme_palette(JSON.parse(localStorage.getItem(app_config.storage_key + theme_palette_suffix) || "null"));
	} catch (error) { return []; }
}
/* 고를 수 있는 색 전체: 기본 기관 색 + 추가한 색 */
function theme_palette_list() {
	return default_theme_palette().concat(custom_theme_palette());
}
/* 추가한 색을 저장하고, 저장한(정리된) 목록을 돌려줍니다. */
function save_theme_palette(list) {
	var cleaned = clean_theme_palette(list);
	try {
		if (cleaned.length) localStorage.setItem(app_config.storage_key + theme_palette_suffix, JSON.stringify(cleaned));
		else localStorage.removeItem(app_config.storage_key + theme_palette_suffix);
	} catch (error) {}
	return cleaned;
}
/* ---------- 교회 모습: 로고·테마 색·추가한 색 (관리자·식구님·스캐너 공용) ----------
   관리자 → 로고·테마 색에서 정하고, 이 기기에 저장해 두어 인터넷이 없어도 그대로 보입니다. */
var church_logo_key = app_config.storage_key + "_church_logo";
var church_look_key = app_config.storage_key + "_church_look_at";
var church_logo_default_src = "img/logo_church.png";
/* 머리글과 첫 화면의 로고를 바꿉니다. 빈 값이면 기본 로고입니다. */
function show_church_logo(src) {
	document.querySelectorAll(".org_logo, .welcome_icon").forEach(function (image) {
		image.toggleAttribute("data-uploaded", Boolean(src));
		if (image.getAttribute("src") !== (src || church_logo_default_src)) image.src = src || church_logo_default_src;
	});
}
function saved_church_logo() {
	try { return localStorage.getItem(church_logo_key) || ""; } catch (error) { return ""; }
}
/* 서버에서 받은 교회 모습을 저장하고 이 화면에 바로 적용합니다. */
function church_look_received(org) {
	if (!org) return;
	if (org.logo_url !== undefined) {
		try {
			if (org.logo_url) localStorage.setItem(church_logo_key, org.logo_url);
			else localStorage.removeItem(church_logo_key);
		} catch (error) {}
		show_church_logo(org.logo_url || "");
	}
	if (theme_valid_hex(org.theme_hex) && org.theme_hex.toUpperCase() !== church_theme_hex()) save_theme_hex(org.theme_hex);
	if (Array.isArray(org.theme_palette)) save_theme_palette(org.theme_palette);
	if (Array.isArray(org.stamp_designs) && Array.isArray(org.used_stamp_ids)) {
		try { localStorage.setItem(church_stamps_key, JSON.stringify({ list: org.stamp_designs, used: org.used_stamp_ids })); } catch (error) {}
		document.dispatchEvent(new CustomEvent("church_stamps_updated"));
	}
}
/* 10분에 한 번만 새로 받습니다. 시연 관리자는 이 브라우저에 저장한 모습을 쓰므로 받지 않습니다. */
function load_church_look() {
	show_church_logo(saved_church_logo());
	if (!app_config.api_base_url) return;
	try {
		if (JSON.parse(sessionStorage.getItem("ffwpu_admin_session") || "{}").mode === "demo") return;
		if (Math.abs(Date.now() - Number(localStorage.getItem(church_look_key))) < 10 * 60 * 1000) return;
	} catch (error) {}
	fetch(app_config.api_base_url + "/api/public/look").then(function (response) {
		return response.ok ? response.json() : null;
	}).then(function (look) {
		if (!look) return;
		church_look_received(look);
		try { localStorage.setItem(church_look_key, String(Date.now())); } catch (error) {}
	}).catch(function () { /* 인터넷이 없으면 저장해 둔 모습 그대로 */ });
}
load_church_look();
/* 화면에 보일 색 이름: 관리자가 정한 이름 → 언어별 기본 이름 */
function theme_palette_label(item) {
	if (item.name) return item.name;
	return item.name_key && typeof t === "function" ? t(item.name_key) : item.hex;
}
/* 고르는 화면의 색 목록: 기본 색 → 교회 지정 색(기본과 다를 때) → 기관 색·관리자가 추가한 색. 같은 색은 한 번만 넣습니다.
   설정의 테마 색, 관리자의 로고·테마 색, 프로필 그림이 같이 씁니다. */
function theme_choice_list(palette, church_hex) {
	var list = [];
	[{ hex: theme_default_hex, name_key: "theme_name_default" }, { hex: church_hex, name_key: "theme_color_church" }].concat(palette).forEach(function (item) {
		if (!theme_valid_hex(item.hex)) return;
		var hex = item.hex.toUpperCase();
		if (!list.some(function (choice) { return choice.hex === hex; })) list.push({ hex: hex, label: theme_palette_label(item) });
	});
	return list;
}
/* 손으로 적은 색 코드를 #RRGGBB로 맞춥니다. #은 빼고 적어도 됩니다. 틀리면 "" */
function parse_hex_input(text) {
	var value = String(text).trim();
	if (value && value.charAt(0) !== "#") value = "#" + value;
	return theme_valid_hex(value) ? value.toUpperCase() : "";
}
/* 색 고르기 칸(picker)과 색 코드 칸(code), 색 이름(name)을 묶습니다. 돌려주는 함수에 색을 넣으면 세 곳이 함께 바뀝니다.
   live: 끄는 동안에도 on_change를 부릅니다. 아니면 다 고른 뒤 한 번 부릅니다. */
function bind_color_inputs(options) {
	function show(hex) {
		options.picker.value = hex.toLowerCase();
		mark_color_picker(options.picker, hex.toUpperCase(), false);
		options.code.value = hex.toUpperCase();
		if (options.name) options.name.textContent = color_name(hex);
	}
	function change(hex) {
		show(hex);
		if (options.on_change) options.on_change(hex);
	}
	options.picker.addEventListener("input", function () {
		var hex = options.picker.value.toUpperCase();
		if (options.live) change(hex); else show(hex);
	});
	if (!options.live) options.picker.addEventListener("change", function () { change(options.picker.value.toUpperCase()); });
	options.code.addEventListener("change", function () {
		var hex = parse_hex_input(options.code.value);
		if (hex) change(hex);
		else if (options.on_invalid) options.on_invalid();
	});
	return show;
}
/* 직접 고른 색의 이름. 목록에 있는 색이면 그 이름, 아니면 색상·밝기로 정한 이름(예: 진한 파랑)입니다. */
function color_name(hex) {
	if (!theme_valid_hex(hex)) return "";
	hex = hex.toUpperCase();
	if (hex === theme_default_hex) return t("theme_name_default");
	var known = theme_palette_list().filter(function (item) { return item.hex.toUpperCase() === hex; })[0];
	if (known) return theme_palette_label(known);
	var rgb = theme_hex_to_rgb(hex).map(function (value) { return value / 255; });
	var high = Math.max.apply(null, rgb);
	var low = Math.min.apply(null, rgb);
	var range = high - low;
	var light = (high + low) / 2;
	if (light < 0.08) return t("color_black");
	if (light > 0.96) return t("color_white");
	var shade = light < 0.3 ? "color_dark" : light > 0.72 ? "color_light" : "";
	var key = "gray";
	if (range >= 0.08) {
		var hue = high === rgb[0] ? (rgb[1] - rgb[2]) / range : high === rgb[1] ? (rgb[2] - rgb[0]) / range + 2 : (rgb[0] - rgb[1]) / range + 4;
		hue = (hue * 60 + 360) % 360;
		/* [이 각도보다 작으면, 이름] */
		key = [[14, "red"], [42, "orange"], [66, "yellow"], [92, "lime"], [160, "green"], [190, "teal"], [205, "sky"], [241, "blue"], [255, "indigo"], [290, "purple"], [325, "magenta"], [345, "pink"], [361, "red"]]
			.filter(function (step) { return hue < step[0]; })[0][1];
		if (key === "orange" && light < 0.42) key = "brown";
		if (key === "sky" && light < 0.45) key = "blue";
		if (key === "red" && light > 0.72) { key = "pink"; shade = light > 0.85 ? shade : ""; }
	}
	var name = t("color_" + key);
	return shade ? t(shade, { color: name }) : name;
}
(function apply_saved_theme_color() {
	apply_theme_color(saved_theme_hex());
	/* 다른 탭(예: 관리자 화면)에서 테마를 바꾸면 열려 있는 화면도 바로 바뀝니다. */
	window.addEventListener("storage", function (event) {
		if (event.key === app_config.storage_key + theme_storage_suffix || event.key === theme_member_key) apply_theme_color(saved_theme_hex());
	});
})();

/* ---------- 상태 문구 알림: 눌러서(Esc) 닫기 · 일반 문구는 10초 뒤 자동 닫기 ----------
   .status_line은 화면 아래 알림으로 뜹니다(css/components/status.css). 오류(data-status_kind="error")는 직접 닫을 때까지 남습니다.
   알림은 한 줄 자리뿐이라 같은 문구가 여러 번 와도 늘어나지 않고, 문구가 바뀌면 그 자리에서 바뀝니다. */
(function () {
	var hide_delay_ms = 10000;
	function watch_status_line(node) {
		var timer = 0;
		function hide() { node.setAttribute("data-toast_hidden", ""); }
		function show_again() {
			window.clearTimeout(timer);
			/* 빈 자리에 이름이 붙어 있으면 화면 낭독기가 알림이 없을 때도 읽습니다. */
			if (!node.textContent) { node.removeAttribute("title"); return; }
			node.title = t("toast_close");
			node.removeAttribute("data-toast_hidden");
			if (node.getAttribute("data-status_kind") !== "error") timer = window.setTimeout(hide, hide_delay_ms);
		}
		new MutationObserver(show_again).observe(node, { childList: true, characterData: true, subtree: true, attributes: true, attributeFilter: ["data-status_kind"] });
		node.addEventListener("status_refresh", show_again);
		node.addEventListener("click", hide);
		document.addEventListener("keydown", function (event) { if (event.key === "Escape" && node.textContent) hide(); });
		show_again();
	}
	function start() {
		var nodes = document.querySelectorAll(".status_line");
		for (var i = 0; i < nodes.length; i++) watch_status_line(nodes[i]);
	}
	if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
	else start();
})();

/* ---------- 유리 스위치: 바뀔 때 잠깐 유리로 변하고, 손잡이를 끌어서도 켜고 끕니다 ----------
   모양과 움직임은 css/components/glass_control.css. 값 변경은 input.click()으로 해서 원래 change 처리가 그대로 실행됩니다.
   화면을 처음 열 때(저장된 값을 넣을 때)는 change가 없으므로 움직이지 않습니다. */
(function () {
	var switch_selector = '.settings_switch_row input[type="checkbox"], .field input[type="checkbox"]';
	var glass_hold_ms = 320;
	var drag_start_px = 5;
	var drag = null;
	var blocked_input = null;

	function is_switch(node) {
		return Boolean(node && node.matches && node.matches(switch_selector) && !node.closest(".scanner_consent"));
	}
	document.addEventListener("change", function (event) {
		var input = event.target;
		if (!is_switch(input)) return;
		input.classList.add("switch_glass");
		window.setTimeout(function () { input.classList.remove("switch_glass"); }, glass_hold_ms);
	}, true);

	document.addEventListener("pointerdown", function (event) {
		var input = event.target;
		if (!is_switch(input) || input.disabled || event.button !== 0 || !event.isPrimary) return;
		var rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
		var travel = parseFloat(getComputedStyle(input).getPropertyValue("--qr_switch_travel")) * rem; /* 모양마다 다릅니다(tokens.css) */
		drag = { input: input, id: event.pointerId, start_x: event.clientX, travel: travel, moved: false, on: input.checked };
	});
	document.addEventListener("pointermove", function (event) {
		if (!drag || event.pointerId !== drag.id) return;
		var distance = event.clientX - drag.start_x;
		if (!drag.moved) {
			if (Math.abs(distance) < drag_start_px) return;
			drag.moved = true;
			drag.input.classList.add("switch_drag");
			try { drag.input.setPointerCapture(event.pointerId); } catch (error) { /* 이미 손을 뗀 경우 */ }
		}
		var place = Math.max(0, Math.min(drag.travel, (drag.input.checked ? drag.travel : 0) + distance));
		drag.on = place > drag.travel / 2;
		drag.input.style.setProperty("--switch_x", place + "px");
		drag.input.toggleAttribute("data-drag_on", drag.on);
	});
	function finish_drag(event) {
		if (!drag || event.pointerId !== drag.id) return;
		var done = drag;
		drag = null;
		if (!done.moved) return;
		done.input.classList.remove("switch_drag");
		done.input.removeAttribute("data-drag_on");
		done.input.style.removeProperty("--switch_x");
		if (event.type === "pointercancel") return;
		if (done.on !== done.input.checked) done.input.click();
		/* 손을 뗄 때 브라우저가 보내는 click이 값을 한 번 더 뒤집지 않게 막습니다. */
		blocked_input = done.input;
		window.setTimeout(function () { blocked_input = null; }, 60);
	}
	document.addEventListener("pointerup", finish_drag);
	document.addEventListener("pointercancel", finish_drag);
	document.addEventListener("click", function (event) {
		if (!blocked_input) return;
		var label = event.target.closest ? event.target.closest("label") : null;
		if (event.target !== blocked_input && !(label && label.control === blocked_input)) return;
		event.preventDefault();
		event.stopPropagation();
	}, true);
})();

/* ---------- 말풍선: 아이콘만 보이는 단추·색·도장의 이름을 마우스와 키보드 초점에 보여 줍니다 ----------
   이름은 data-tooltip → aria-label → 화면에 숨긴 글자 순서로 찾고, 글자가 이미 보이는 요소에는 띄우지 않습니다.
   낭독기는 요소의 원래 이름만 읽습니다(말풍선은 aria-hidden, title·aria-describedby를 쓰지 않음).
   Esc로 닫히고, 말풍선 위로 마우스를 옮겨도 유지됩니다(WCAG 1.4.13). 터치에는 띄우지 않습니다. */
(function () {
	var target_selector = '[data-tooltip], button, a[href], label, summary, [role="button"], [role="img"][aria-label]:not(canvas)';
	var show_delay_ms = 400;
	var hide_delay_ms = 120;
	var tip = null;
	var current = null;
	var timer = 0;

	function shows_text(node) {
		var walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
		while (walker.nextNode()) {
			var parent = walker.currentNode.parentElement;
			if (!/[\p{L}\p{N}]/u.test(walker.currentNode.data) || parent.closest('[aria-hidden="true"]')) continue;
			var box = parent.getBoundingClientRect();
			if (box.width > 1 && box.height > 1) return true;
		}
		return false;
	}
	function tooltip_text(node) {
		if (node.dataset.tooltip) return node.dataset.tooltip;
		/* 입력 칸이 따로 보이는 label과 글자가 보이는 요소는 이름을 이미 알 수 있습니다. */
		if (shows_text(node)) return "";
		var image = node.querySelector("img[alt]");
		return (node.getAttribute("aria-label") || node.textContent || (image && image.alt) || "").replace(/\s+/g, " ").trim();
	}
	function hide() {
		window.clearTimeout(timer);
		current = null;
		if (!tip || tip.hidden) return;
		if (tip.hidePopover && tip.matches(":popover-open")) tip.hidePopover();
		tip.hidden = true;
	}
	function show(node, text) {
		if (!node.isConnected) return hide();
		if (!tip) {
			tip = document.createElement("div");
			tip.className = "tooltip";
			tip.setAttribute("aria-hidden", "true");
			tip.setAttribute("popover", "manual");
		}
		if (tip.showPopover && tip.isConnected && tip.matches(":popover-open")) tip.hidePopover();
		/* 열린 대화상자 안이면 그 안에 두어야 마우스를 받을 수 있습니다. */
		(node.closest("dialog") || document.body).appendChild(tip);
		tip.textContent = text;
		tip.hidden = false;
		if (tip.showPopover) tip.showPopover();
		var box = node.getBoundingClientRect();
		var size = tip.getBoundingClientRect();
		var top = box.bottom + 4;
		if (top + size.height > window.innerHeight - 8) top = Math.max(8, box.top - size.height - 4);
		tip.style.top = top + "px";
		tip.style.left = Math.max(8, Math.min(box.left + (box.width - size.width) / 2, document.documentElement.clientWidth - size.width - 8)) + "px";
	}
	function enter(origin) {
		if (tip && tip.contains(origin)) { window.clearTimeout(timer); return; }
		var node = origin.closest ? origin.closest(target_selector) : null;
		if (node && node === current) {
			if (tip && !tip.hidden) window.clearTimeout(timer);
			return;
		}
		var text = node ? tooltip_text(node) : "";
		var was_open = Boolean(tip && !tip.hidden);
		window.clearTimeout(timer);
		if (!text) {
			if (was_open) timer = window.setTimeout(hide, hide_delay_ms); else current = null;
			return;
		}
		current = node;
		timer = window.setTimeout(function () { show(node, text); }, was_open ? hide_delay_ms : show_delay_ms);
	}
	document.addEventListener("pointerover", function (event) { if (event.pointerType !== "touch") enter(event.target); });
	document.documentElement.addEventListener("pointerleave", hide);
	document.addEventListener("focusin", function (event) {
		if (event.target.matches(":focus-visible")) enter(event.target); else hide();
	});
	document.addEventListener("focusout", hide);
	document.addEventListener("pointerdown", function (event) {
		if (tip && tip.contains(event.target)) return;
		var pressed = current;
		hide();
		current = pressed; /* 누른 뒤 마우스가 그대로 있으면 다시 띄우지 않습니다. */
	});
	document.addEventListener("keydown", function (event) { if (event.key === "Escape") hide(); });
	document.addEventListener("scroll", hide, true);
	window.addEventListener("resize", hide);
})();

/* 긴 낱말 줄바꿈(영어·필리핀어): 낱말 하나가 칸보다 길어 중간에서 끊길 때만 음절 자리에 붙임표가 나오게 합니다.
   한 줄에 들어가는 낱말은 건드리지 않습니다. 화면 폭이나 글자 크기가 바뀌면 원래 글로 되돌리고 다시 잽니다.
   브라우저의 hyphens: auto 는 필리핀어 사전이 없어 쓰지 않습니다. */
var soft_hyphen = "\u00AD";

/* 모음 사이 자음 묶음에서 마지막 소리 하나를 다음 음절로 보냅니다: kapanganakan → ka-pa-nga-na-kan.
   필리핀어의 gr·gl은 mag-·pag- 뒤에서 만나는 일이 많아 나눕니다: mag-re-his-tro */
function hyphenate_word(word, language) {
	var units = language === "fil" ? "ng|ch|sh|ph|th|[bcdfkpt][lr]|[^aeiou]" : "ch|sh|ph|th|[bcdfgkpt][lr]|[^aeiou]";
	var pattern = new RegExp("([aeiou])((?:[^aeiou])*?)((?:" + units + "))(?=[aeiou])", "gi");
	var cuts = [], match;
	while ((match = pattern.exec(word))) {
		/* 묶음 안에서 뒤쪽 소리 단위를 가장 길게 잡습니다. */
		var cluster = match[2] + match[3];
		var last = cluster.match(new RegExp("(?:" + units + ")$", "i"))[0];
		cuts.push(match.index + 1 + cluster.length - last.length);
		pattern.lastIndex = match.index + 1 + cluster.length;
	}
	/* 앞 2글자, 뒤 3글자보다 짧은 조각은 만들지 않습니다. */
	return cuts.filter(function (cut) { return cut >= 2 && word.length - cut >= 3; }).reverse().reduce(function (text, cut) {
		return text.slice(0, cut) + soft_hyphen + text.slice(cut);
	}, word);
}

(function keep_long_words_readable() {
	if (!window.MutationObserver || !window.ResizeObserver || !document.createTreeWalker) return;
	var skip = "script, style, textarea, select, svg, [contenteditable], [translate='no'], .visually_hidden, .a11y-txt";
	/* 상태 알림은 나중에 글을 바꾸면 화면 낭독기가 다시 읽습니다. 그래서 문구가 들어온 순간(화면에 그리기 전) 한 번만 나누고,
	   그 뒤 화면 폭이 바뀌어도 되돌리지 않습니다(한 줄에 들어가면 붙임표는 보이지 않습니다). */
	var live = "[role='status'], [role='alert'], [aria-live]";
	var changed = [], timer = 0, must_restore = false, last_width = 0;

	function restore() {
		changed.forEach(function (item) { if (item.node.data === item.after) item.node.data = item.before; });
		changed = [];
	}
	function is_broken(node, start, end) {
		var range = document.createRange();
		range.setStart(node, start);
		range.setEnd(node, end);
		var rects = range.getClientRects();
		return rects.length > 1 && Math.abs(rects[rects.length - 1].top - rects[0].top) > rects[0].height / 2;
	}
	/* roots 안에서 끊긴 낱말을 찾아 나누고, 바꾼 글을 돌려줍니다. */
	function split_words(roots, is_live) {
		var language = document.documentElement.lang, found = [];
		if (language !== "fil" && language !== "en") return found;
		Array.prototype.forEach.call(roots, function (root) {
			var walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), node;
			while ((node = walker.nextNode())) {
				if (!/[a-z]{8}/i.test(node.data) || node.data.indexOf(soft_hyphen) >= 0 || node.parentElement.closest(skip)) continue;
				if (!is_live && node.parentElement.closest(live)) continue;
				var text = node.data, after = "", from = 0, token, tokens = /[^\s\-\/]+/g;
				while ((token = tokens.exec(text))) {
					/* 메일·주소·번호가 섞인 낱말은 그대로 둡니다. */
					if (!/[a-z]{8}/i.test(token[0]) || /[@\d_]|\.\w/.test(token[0])) continue;
					if (!is_broken(node, token.index, token.index + token[0].length)) continue;
					after += text.slice(from, token.index) + token[0].replace(/[a-z]{8,}/gi, function (word) { return hyphenate_word(word, language); });
					from = token.index + token[0].length;
				}
				if (from) found.push({ node: node, before: text, after: after + text.slice(from) });
			}
		});
		found.forEach(function (item) { item.node.data = item.after; });
		return found;
	}
	function fix() {
		timer = 0;
		if (must_restore) { restore(); must_restore = false; }
		changed = changed.filter(function (item) { return item.node.isConnected; }).concat(split_words([document.body], false));
		observer.takeRecords(); /* 방금 직접 바꾼 것은 다시 살피지 않습니다. */
	}
	function fix_live() {
		split_words(document.querySelectorAll(live), true);
		observer.takeRecords();
	}
	function plan(restore_first) {
		must_restore = must_restore || restore_first;
		if (!timer) timer = setTimeout(fix, 60);
	}
	var observer = new MutationObserver(function (records) {
		fix_live();
		plan(records.some(function (record) { return record.target === document.documentElement && record.type === "attributes"; }));
	});
	function start() {
		observer.observe(document.documentElement, { attributes: true, attributeFilter: ["lang", "style", "data-font-family", "data-design"] });
		observer.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ["hidden", "open"] });
		new ResizeObserver(function () {
			var width = document.body.clientWidth;
			plan(width !== last_width);
			last_width = width;
		}).observe(document.body);
		if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { plan(true); });
		fix_live();
		plan(false);
	}
	if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
	else start();
})();
