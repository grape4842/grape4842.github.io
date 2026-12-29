// 출석 관리 첫 화면(admin.html)의 기능 검색: 이름, 비슷한 말, 초성으로 목록을 거릅니다.
// 새 기능 화면을 더하면 아래 feature_words 에 사람들이 쓸 만한 말을 함께 적어 주세요(없어도 이름으로는 찾습니다).
(function () {
	var input = document.getElementById("feature_search");
	if (!input) return;
	var feature_words = {
		"admin_roster.html": "회원 식구님 이름 찾기 전화번호 승인 대기 명부",
		"admin_newcomer.html": "신규 회원 가입 승인 대기 새 식구 새로 온 분 등록 요청 거절",
		"admin_register.html": "회원 추가 가입 신규 등록",
		"admin_change.html": "변경 요청 승인 로그인 요청 확인 번호 휴대폰 바꿈 기기 연결",
		"admin_merge.html": "두 번 등록 겹침 같은 사람 병합 통합",
		"admin_trash.html": "삭제한 식구 되살리기 복구 지우기",
		"admin_family.html": "부모 자녀 부부 가정",
		"admin_consent.html": "개인정보 동의서 보호자 동의",
		"admin_device.html": "휴대폰 단말 분실 연결 끊기 스캐너",
		"admin_event.html": "예배 일정 시간 모임 추가",
		"admin_cancel.html": "잘못 찍힌 출석 지우기",
		"admin_approval.html": "출석 고치기 수동 출석 승인",
		"admin_stage.html": "새가족 신입 첫 방문",
		"admin_absent.html": "결석 안 온 사람",
		"admin_pattern.html": "장기 결석 연속 결석 관심",
		"admin_weekly.html": "이번 주 출석부 표",
		"admin_stats.html": "그래프 인원 추이 출석률 보고",
		"admin_birthday.html": "생년월일 축하 축복 기념일",
		"admin_visit.html": "방문 상담 돌봄 메모",
		"admin_field.html": "등록 양식 질문 입력 칸 추가 필드",
		"admin_branding.html": "교회 이름 로고 색상 컬러 꾸미기",
		"admin_print.html": "명찰 스티커 라벨 프린트 종이 QR 출력",
		"admin_stamp.html": "스탬프 달력 그림",
		"admin_profile_icon.html": "프로필 아이콘 사진 아바타 얼굴 캐릭터",
		"admin_icon.html": "홈 화면 아이콘 앱 그림",
		"account.html?app=admin": "내 계정 프로필 그림 사진 이름 자동 로그아웃 로그인 방법 비밀번호 암호 패스키 지문 얼굴 소셜 구글 카카오 로그인 연결",
		"admin_accounts.html": "비밀번호 암호 초대 권한 매니저 스캐너 담당자 봉사자 추가",
		"admin_audit.html": "기록 이력 누가 바꿨는지 작업 내역 로그",
		"admin_import.html": "CSV 업로드 불러오기 명단 올리기",
		"admin_masking.html": "전화번호 숨기기 이름 가리기 보안",
		"admin_backup.html": "내보내기 다운로드 저장 탈퇴 삭제 복원 암호화 비밀번호",
		"admin_operation.html": "설정 옵션 스캔 시간",
		"server_setup.html": "처음 설정 연결 주소",
		"field_place.html": "벽 부착 셀프 출석 장소",
		"field_display.html": "화면 모니터 크게 띄우기",
		"field_register.html": "가입 주소 공유 초대",
		"field_vibrate.html": "알림 무음",
		"field_guardian.html": "아이 자녀 하원 인계",
		"field_queue.html": "인터넷 끊김 전송 대기 업로드",
		"field_voice.html": "소리 읽어 주기 어르신"
	};
	var initials = "ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ";
	var count = document.getElementById("feature_search_count");
	var empty = document.getElementById("feature_search_empty");
	var lists = Array.from(document.querySelectorAll("main .settings_list"));

	function squeeze(text) { return text.normalize("NFC").toLowerCase().replace(/[\s·]/g, ""); }
	function to_initials(text) {
		return Array.from(text).map(function (letter) {
			var code = letter.charCodeAt(0) - 0xAC00;
			return code >= 0 && code < 11172 ? initials[Math.floor(code / 588)] : letter;
		}).join("");
	}
	function row_name(row) {
		var name = row.querySelector(".settings_item_text > span") || row;
		return name.textContent;
	}
	function row_matches(row, words) {
		var name = squeeze(row_name(row));
		var all = name + " " + squeeze(feature_words[row.getAttribute("href")] || "");
		return words.every(function (word) {
			return /^[ㄱ-ㅎ]+$/.test(word) ? to_initials(name).indexOf(word) >= 0 : all.indexOf(word) >= 0;
		});
	}
	function filter_rows() {
		var words = input.value.trim().split(/\s+/).map(squeeze).filter(Boolean);
		var shown = [];
		lists.forEach(function (list) {
			var in_list = 0;
			list.querySelectorAll(".settings_item").forEach(function (row) {
				/* 권한이 없어 원래 숨긴 줄(js/admin_session.js)은 검색으로도 나오지 않습니다. */
				if (row.hidden && !row.hasAttribute("data-search-off")) return;
				var is_match = !words.length || row_matches(row, words);
				row.hidden = !is_match;
				row.toggleAttribute("data-search-off", !is_match);
				if (is_match) { in_list += 1; shown.push(row); }
			});
			var is_off = words.length ? !in_list : list.hasAttribute("data-search-only");
			list.hidden = is_off;
			var heading = list.previousElementSibling;
			if (heading && heading.tagName === "H2") heading.hidden = is_off;
		});
		document.getElementById("admin_account_footer").hidden = words.length > 0;
		empty.hidden = !words.length || shown.length > 0;
		count.textContent = words.length ? (shown.length ? shown.length + "개 찾음" : "찾는 기능 없음") : "";
		return words.length ? shown : [];
	}
	input.addEventListener("input", filter_rows);
	/* 하나만 남았을 때 Enter(검색)를 누르면 바로 엽니다. 한글을 조합하는 중의 Enter는 세지 않습니다. */
	input.addEventListener("keydown", function (event) {
		if (event.key !== "Enter" || event.isComposing) return;
		var shown = filter_rows();
		if (shown.length === 1 && shown[0].href) location.href = shown[0].href;
	});
	/* 결과를 열었다가 뒤로 오면 브라우저가 되살린 검색어로 다시 거릅니다. */
	window.addEventListener("pageshow", filter_rows);
})();
