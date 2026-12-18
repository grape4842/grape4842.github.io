// 현장 스캐너 화면 동작. 화면 문구와 모양은 scanner.html 과 css/pages.css 에서 고칩니다.
(function () {
	var state = get_state();
	var event_select = document.getElementById("event_select");
	var demo_select = document.getElementById("demo_select");
	var result = document.getElementById("scan_result");

	state.events.forEach(function (event) {
		var option = document.createElement("option");
		option.value = event.id;
		option.textContent = event.name + " (" + event.date + ")";
		event_select.appendChild(option);
	});
	state.visitors.filter(function (v) { return !v.deleted_at; }).forEach(function (visitor) {
		var option = document.createElement("option");
		option.value = visitor.qr_token;
		option.textContent = visitor.name;
		demo_select.appendChild(option);
	});

	function show_result(outcome) {
		var ja = load_prefs().language === "ja";
		var messages = {
			ok: ja ? "出席しました。" : "출석했습니다.",
			duplicate: ja ? "すでに出席済みです。" : "이미 출석한 분입니다.",
			pending: ja ? "承認待ちです。" : "아직 승인 대기 중입니다.",
			not_found: ja ? "登録が見つかりません。" : "등록 정보를 찾지 못했습니다."
		};
		var name = outcome.visitor ? outcome.visitor.name + " · " : "";
		result.textContent = name + (messages[outcome.status] || outcome.status);
		result.hidden = false;
		set_status(result.textContent);
	}

	document.getElementById("demo_scan_button").addEventListener("click", function () {
		check_in(demo_select.value, event_select.value).then(show_result).catch(function (error) {
			set_status(error.message);
		});
	});

	document.getElementById("camera_button").addEventListener("click", function () {
		var video = document.getElementById("camera_video");
		if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
			set_status(load_prefs().language === "ja" ? "このブラウザではカメラを使えません。" : "이 브라우저에서는 카메라를 쓸 수 없습니다.");
			return;
		}
		navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } }).then(function (stream) {
			video.srcObject = stream;
			video.hidden = false;
			video.play();
			set_status(load_prefs().language === "ja" ? "カメラをオンにしました。QR認識は実機で確認してください。" : "카메라를 켰습니다. QR 인식은 실제 기기에서 확인해 주세요.");
		}).catch(function () {
			set_status(load_prefs().language === "ja" ? "カメラの許可が必要です。" : "카메라 권한이 필요합니다.");
		});
	});
})();
