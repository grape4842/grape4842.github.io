// 장소 QR 출석 (식구님 앱). 화면은 place_checkin.html 에서 고칩니다.
// - 교회장님이 인쇄해 붙인 장소 QR을 식구님이 자기 휴대폰으로 찍어 출석합니다.
// - 휴대폰 기본 카메라로 찍으면 이 화면이 ?place=<장소 id> 로 열려 바로 처리됩니다.
// - 정한 예배 시간(시작 30분 전부터 끝날 때까지)에만 인정하고, 같은 회차에는 한 번만 기록합니다.
// - 일정 계산(자정을 넘는 철야정성 포함)은 js/common.js 의 load_schedule·event_open_occurrence 를 씁니다.
(function () {
	var place_i18n = {
		ko: {
			pc_title: "장소 QR 출석",
			pc_camera_aria: "장소 QR 스캔 카메라 화면",
			pc_stage_off: "카메라가 꺼져 있습니다. 아래 ‘카메라 켜기’를 눌러 주세요.",
			pc_lead: "예배 장소에 붙어 있는 QR을 비추면 출석이 됩니다. 휴대폰 기본 카메라로 찍어도 됩니다. 예배 시작 30분 전부터 끝날 때까지 인정됩니다.",
			pc_camera_start: "카메라 켜기",
			pc_camera_stop: "카메라 끄기",
			pc_photo: "사진으로 찍기",
			pc_go_calendar: "출석 달력 보기",
			pc_no_pass: "먼저 내 출석 QR을 찾아 주세요. 내 정보 → 내 패스 찾기에서 찾을 수 있어요.",
			pc_pending: "아직 등록 승인을 기다리고 있어요. 승인되면 출석할 수 있어요.",
			pc_not_place: "장소 QR이 아니에요. 예배 장소에 붙은 QR을 비춰 주세요.",
			pc_unknown_place: "이 교회의 장소 QR이 아니에요. 안내 봉사자에게 말씀해 주세요.",
			pc_none_scheduled: "{place}에 정한 예배가 없어요. 안내 봉사자에게 말씀해 주세요.",
			pc_closed: "{place}에서 지금은 출석을 받는 예배 시간이 아니에요.",
			pc_next: "다음 예배: {event} · {when}. 시작 30분 전부터 출석할 수 있어요.",
			pc_ok: "{name}님, {place} · {event} 출석했어요.",
			pc_duplicate: "{event} 출석은 이미 되어 있어요.",
			pc_camera_denied: "카메라를 쓸 수 없어요. ‘사진으로 찍기’나 휴대폰 기본 카메라로 장소 QR을 찍어 주세요.",
			pc_photo_none: "사진에서 QR을 찾지 못했어요. QR이 화면 가운데에 크게 나오게 다시 찍어 주세요."
		},
		en: {
			pc_title: "Place QR check-in",
			pc_camera_aria: "Camera view for scanning the place QR",
			pc_stage_off: "The camera is off. Tap ‘Turn on camera’ below.",
			pc_lead: "Point your camera at the QR posted at the service venue to check in. Your phone’s camera app works too. Check-in is accepted from 30 minutes before the service until it ends.",
			pc_camera_start: "Turn on camera",
			pc_camera_stop: "Turn off camera",
			pc_photo: "Take a photo",
			pc_go_calendar: "View attendance calendar",
			pc_no_pass: "Please find your attendance QR first. Go to My info → Find my pass.",
			pc_pending: "Your registration is waiting for approval. You can check in once it is approved.",
			pc_not_place: "This is not a place QR. Point at the QR posted at the venue.",
			pc_unknown_place: "This is not a place QR of this church. Please ask an usher.",
			pc_none_scheduled: "No service is set for {place}. Please ask an usher.",
			pc_closed: "It is not service time at {place} right now.",
			pc_next: "Next service: {event} · {when}. Check-in opens 30 minutes before.",
			pc_ok: "{name}, you are checked in to {event} at {place}.",
			pc_duplicate: "You are already checked in to {event}.",
			pc_camera_denied: "The camera is not available. Use ‘Take a photo’ or your phone’s camera app.",
			pc_photo_none: "No QR found in the photo. Please retake it with the QR large in the center."
		},
		ja: {
			pc_title: "場所QRで出席",
			pc_camera_aria: "場所QRを読み取るカメラ画面",
			pc_stage_off: "カメラがオフです。下の「カメラをオン」を押してください。",
			pc_lead: "礼拝場所に貼られたQRを映すと出席になります。スマートフォンのカメラアプリで撮っても大丈夫です。礼拝開始30分前から終了まで認められます。",
			pc_camera_start: "カメラをオン",
			pc_camera_stop: "カメラをオフ",
			pc_photo: "写真で撮る",
			pc_go_calendar: "出席カレンダーを見る",
			pc_no_pass: "先に自分の出席QRを探してください。「マイ情報 → パスを探す」で探せます。",
			pc_pending: "登録の承認待ちです。承認されると出席できます。",
			pc_not_place: "場所QRではありません。礼拝場所に貼られたQRを映してください。",
			pc_unknown_place: "この教会の場所QRではありません。案内係にお知らせください。",
			pc_none_scheduled: "{place}には礼拝が設定されていません。案内係にお知らせください。",
			pc_closed: "{place}では今は出席を受け付ける礼拝時間ではありません。",
			pc_next: "次の礼拝：{event} · {when}。開始30分前から出席できます。",
			pc_ok: "{name}さん、{place} · {event}に出席しました。",
			pc_duplicate: "{event}はすでに出席済みです。",
			pc_camera_denied: "カメラを使えません。「写真で撮る」かカメラアプリで場所QRを撮ってください。",
			pc_photo_none: "写真からQRが見つかりませんでした。QRを中央に大きく写して撮り直してください。"
		},
		"zh-TW": {
			pc_title: "場地 QR 出席",
			pc_camera_aria: "掃描場地 QR 的相機畫面",
			pc_stage_off: "相機已關閉。請按下方「開啟相機」。",
			pc_lead: "對準禮拜場地張貼的 QR 即可出席。用手機內建相機拍攝也可以。從禮拜開始前 30 分鐘到結束都可出席。",
			pc_camera_start: "開啟相機",
			pc_camera_stop: "關閉相機",
			pc_photo: "拍照",
			pc_go_calendar: "查看出席日曆",
			pc_no_pass: "請先找到我的出席 QR。可在「我的資料 → 找回通行證」找到。",
			pc_pending: "登記正在等待核准。核准後即可出席。",
			pc_not_place: "這不是場地 QR。請對準禮拜場地張貼的 QR。",
			pc_unknown_place: "這不是本教會的場地 QR。請告知接待同工。",
			pc_none_scheduled: "{place}沒有設定禮拜。請告知接待同工。",
			pc_closed: "{place}現在不是接受出席的禮拜時間。",
			pc_next: "下一場禮拜：{event} · {when}。開始前 30 分鐘起可出席。",
			pc_ok: "{name}，已在{place}出席{event}。",
			pc_duplicate: "{event}已經出席過了。",
			pc_camera_denied: "無法使用相機。請用「拍照」或手機內建相機拍攝場地 QR。",
			pc_photo_none: "照片中找不到 QR。請讓 QR 大大地位於畫面中央後重拍。"
		},
		"zh-CN": {
			pc_title: "场地 QR 出席",
			pc_camera_aria: "扫描场地 QR 的相机画面",
			pc_stage_off: "相机已关闭。请点下方“打开相机”。",
			pc_lead: "对准礼拜场地张贴的 QR 即可出席。用手机自带相机拍也可以。从礼拜开始前 30 分钟到结束都可出席。",
			pc_camera_start: "打开相机",
			pc_camera_stop: "关闭相机",
			pc_photo: "拍照",
			pc_go_calendar: "查看出席日历",
			pc_no_pass: "请先找到我的出席 QR。可在“我的信息 → 找回通行证”找到。",
			pc_pending: "登记正在等待批准。批准后即可出席。",
			pc_not_place: "这不是场地 QR。请对准礼拜场地张贴的 QR。",
			pc_unknown_place: "这不是本教会的场地 QR。请告诉接待同工。",
			pc_none_scheduled: "{place}没有设定礼拜。请告诉接待同工。",
			pc_closed: "{place}现在不是接受出席的礼拜时间。",
			pc_next: "下一场礼拜：{event} · {when}。开始前 30 分钟起可出席。",
			pc_ok: "{name}，已在{place}出席{event}。",
			pc_duplicate: "{event}已经出席过了。",
			pc_camera_denied: "无法使用相机。请用“拍照”或手机自带相机拍场地 QR。",
			pc_photo_none: "照片中没有找到 QR。请让 QR 大一些、位于画面中央后重拍。"
		},
		fil: {
			pc_title: "Check-in gamit ang place QR",
			pc_camera_aria: "Camera para sa pag-scan ng place QR",
			pc_stage_off: "Naka-off ang camera. Pindutin ang ‘I-on ang camera’ sa ibaba.",
			pc_lead: "Itapat ang camera sa QR na nakadikit sa lugar ng pagsamba para mag-check in. Puwede rin ang camera app ng telepono. Tinatanggap mula 30 minuto bago magsimula hanggang matapos.",
			pc_camera_start: "I-on ang camera",
			pc_camera_stop: "I-off ang camera",
			pc_photo: "Kumuha ng litrato",
			pc_go_calendar: "Tingnan ang attendance calendar",
			pc_no_pass: "Hanapin muna ang iyong attendance QR. Pumunta sa My info → Find my pass.",
			pc_pending: "Naghihintay pa ng pag-apruba ang iyong rehistro. Makakapag-check in ka kapag naaprubahan.",
			pc_not_place: "Hindi ito place QR. Itapat sa QR na nakadikit sa lugar.",
			pc_unknown_place: "Hindi ito place QR ng simbahang ito. Magtanong sa usher.",
			pc_none_scheduled: "Walang nakatakdang pagsamba sa {place}. Magtanong sa usher.",
			pc_closed: "Hindi pa oras ng pagsamba sa {place} ngayon.",
			pc_next: "Susunod: {event} · {when}. Bukas ang check-in 30 minuto bago magsimula.",
			pc_ok: "{name}, naka-check in ka na sa {event} sa {place}.",
			pc_duplicate: "Naka-check in ka na sa {event}.",
			pc_camera_denied: "Hindi magamit ang camera. Gamitin ang ‘Kumuha ng litrato’ o ang camera app.",
			pc_photo_none: "Walang QR sa litrato. Kunan muli nang malaki ang QR sa gitna."
		}
	};
	Object.keys(place_i18n).forEach(function (language) {
		if (!i18n[language]) return;
		Object.keys(place_i18n[language]).forEach(function (key) { i18n[language][key] = place_i18n[language][key]; });
	});
	apply_prefs(load_prefs());

	var place_id_pattern = /^[A-Za-z0-9_-]{1,64}$/;
	var status_node = document.getElementById("place_status");
	var result_actions = document.getElementById("place_result_actions");
	var video = document.getElementById("place_video");
	var stage_note = document.getElementById("place_stage_note");
	var scan_canvas = document.getElementById("place_scan_canvas");
	var camera_button = document.getElementById("place_camera_button");
	var photo_button = document.getElementById("place_photo_button");
	var photo_input = document.getElementById("place_photo_input");
	var camera_stream = null;
	var busy = false;

	function show(message, ok) {
		status_node.textContent = message;
		status_node.setAttribute("data-result", ok ? "ok" : "info");
		result_actions.hidden = !ok;
	}

	/* 내 패스: 내 패스 찾기로 정한 것(my_pass_id). 시연에서는 없으면 첫 데모 식구입니다. */
	function my_visitor() {
		var visitors = get_state().visitors.filter(function (item) { return !item.deleted_at; });
		var saved = "";
		try { saved = localStorage.getItem("my_pass_id") || ""; } catch (error) {}
		return visitors.find(function (item) { return item.id === saved; }) || visitors[0] || null;
	}

	/* 찍은 값에서 장소 id만 꺼냅니다. 장소 QR이 아니면 "" */
	function parse_place_text(raw_text) {
		var text = String(raw_text || "").trim();
		var id = "";
		var server_place = /^QRCHECK:PLACE:([A-Za-z0-9_-]{1,64})(?::\d+)?$/i.exec(text);
		if (server_place) id = server_place[1];
		else if (/^ffwpu-place:/i.test(text)) id = text.slice(12).trim();
		else if (/^place:/i.test(text)) id = text.slice(6).trim().split(":")[0];
		else if (/^https?:\/\//i.test(text)) {
			try {
				var url = new URL(text);
				if (/place_checkin\.html$/.test(url.pathname)) id = url.searchParams.get("place") || "";
			} catch (error) { id = ""; }
		}
		return place_id_pattern.test(id) ? id : "";
	}

	function format_when(date) {
		var language = tts_language[current_language()] || "ko-KR";
		return new Intl.DateTimeFormat(language, { month: "long", day: "numeric", weekday: "short", hour: "2-digit", minute: "2-digit" }).format(date);
	}

	/* 출석이 되면 짧게 두 번 진동합니다(설정 → 출석 시 진동을 끄면 생략). */
	function vibrate_ok() {
		if (load_prefs().vibration !== false && navigator.vibrate) navigator.vibrate([60, 40, 60]);
	}

	/* 실제 출석: 서버가 예배 시간과 중복을 확인합니다. */
	function check_in_place_on_server(place_id, scanned_text) {
		if (!member_link()) { show(t("pc_no_pass"), false); announce(status_node.textContent); return; }
		show(t("mb_sending"), false);
		var text = String(scanned_text || "").trim();
		member_api("/api/pass/place-check-in", { method: "POST", body: {
			scanned_value: /^QRCHECK:PLACE:/i.test(text) ? text : "QRCHECK:PLACE:" + place_id
		} }).then(function (result) {
			var place = result.place_name || "";
			var event_name = result.event_name || "";
			if (result.status === "ok") {
				show(t("pc_ok", { name: my_visitor().name, place: place, event: event_name }), true);
				vibrate_ok();
				member_refresh().catch(function () {});
			} else if (result.status === "duplicate") {
				show(t("pc_duplicate", { event: event_name }), true);
			} else if (result.status === "pending") {
				show(t("pc_pending"), false);
			} else if (result.status === "closed") {
				var next = result.next_schedule;
				if (!next) { show(t("pc_none_scheduled", { place: place }), false); }
				else {
					var day = new Intl.DateTimeFormat(tts_language[current_language()] || "ko-KR", { month: "long", day: "numeric", weekday: "long", timeZone: "UTC" }).format(new Date(next.date + "T00:00:00Z"));
					show(t("pc_closed", { place: place }) + " " + t("pc_next", { event: next.name, when: day + " " + next.start_time }), false);
				}
			} else {
				show(t(result.status === "unknown_visitor" ? "pc_no_pass" : "pc_unknown_place"), false);
			}
			announce(status_node.textContent);
		}).catch(function (error) {
			show(error.message, false);
			announce(status_node.textContent);
		});
	}

	/* 장소 출석 처리. 예배 시간 외 출석은 관리자가 장소에 예외(allow_any_time)를 켰을 때만 인정합니다. */
	function check_in_place(place_id, scanned_text, is_demo_panel) {
		if (member_uses_server() && !is_demo_panel) { check_in_place_on_server(place_id, scanned_text); return; }
		var visitor = my_visitor();
		if (!visitor) { show(t("pc_no_pass"), false); return; }
		var schedule = load_schedule();
		var place = (schedule.places || []).find(function (item) { return item.id === place_id; });
		if (!place) { show(t("pc_unknown_place"), false); return; }
		var place_events = (schedule.events || []).filter(function (item) { return item.place_id === place.id && item.time; });
		if (!place_events.length) { show(t("pc_none_scheduled", { place: place.name }), false); return; }
		var now = new Date();
		var target = null;
		for (var i = 0; i < place_events.length && !target; i++) {
			var day = event_open_occurrence(place_events[i], now, place_qr_open_before_min, 0);
			if (day) target = { event_item: place_events[i], day: day };
		}
		if (!target && place.allow_any_time === true) target = { event_item: place_events[0], day: local_midnight(now) };
		if (!target) {
			var next = null;
			place_events.forEach(function (item) {
				var at = event_next_start(item, now);
				if (at && (!next || at < next.at)) next = { at: at, event_item: item };
			});
			show(t("pc_closed", { place: place.name }) + (next ? " " + t("pc_next", { event: next.event_item.name, when: format_when(next.at) }) : ""), false);
			announce(status_node.textContent);
			return;
		}
		var outcome = record_place_check_in(visitor.id, target.event_item, occurrence_key(target.event_item.id, target.day), place.id);
		if (outcome.status === "ok") {
			show(t("pc_ok", { name: visitor.name, place: place.name, event: target.event_item.name }), true);
			vibrate_ok();
		} else if (outcome.status === "duplicate") {
			show(t("pc_duplicate", { event: target.event_item.name }), true);
		} else if (outcome.status === "pending") {
			show(t("pc_pending"), false);
		} else {
			show(t("pc_no_pass"), false);
		}
		announce(status_node.textContent);
	}

	function handle_scanned(text) {
		var place_id = parse_place_text(text);
		if (!place_id) { show(t("pc_not_place"), false); return; }
		stop_camera();
		check_in_place(place_id, text);
	}

	/* ---------- 카메라 (jsQR, 스캐너 앱과 같은 인식기) ---------- */
	var jsqr_loading = null;
	function load_jsqr() {
		if (window.jsQR) return Promise.resolve(window.jsQR);
		if (jsqr_loading) return jsqr_loading;
		jsqr_loading = new Promise(function (resolve, reject) {
			var script = document.createElement("script");
			script.src = "js/jsqr.min.js";
			script.async = true;
			script.onload = function () { if (window.jsQR) resolve(window.jsQR); else reject(new Error("jsQR")); };
			script.onerror = function () { reject(new Error("jsQR")); };
			document.head.appendChild(script);
		});
		return jsqr_loading;
	}

	function decode_source(source, width, height, max_side) {
		var scale = Math.min(1, max_side / Math.max(width, height));
		scan_canvas.width = Math.max(1, Math.round(width * scale));
		scan_canvas.height = Math.max(1, Math.round(height * scale));
		var context = scan_canvas.getContext("2d", { willReadFrequently: true });
		context.drawImage(source, 0, 0, scan_canvas.width, scan_canvas.height);
		var image_data = context.getImageData(0, 0, scan_canvas.width, scan_canvas.height);
		var decoded = window.jsQR(image_data.data, image_data.width, image_data.height, { inversionAttempts: "attemptBoth" });
		return decoded && decoded.data ? decoded.data : "";
	}

	function scan_loop() {
		if (!camera_stream) return;
		if (!busy && window.jsQR && video.videoWidth) {
			var text = decode_source(video, video.videoWidth, video.videoHeight, 640);
			if (text) { busy = true; handle_scanned(text); busy = false; }
		}
		if (camera_stream) window.requestAnimationFrame(scan_loop);
	}

	function stop_camera() {
		if (camera_stream) camera_stream.getTracks().forEach(function (track) { track.stop(); });
		camera_stream = null;
		video.srcObject = null;
		video.hidden = true;
		stage_note.hidden = false;
		camera_button.textContent = t("pc_camera_start");
		camera_button.setAttribute("aria-pressed", "false");
	}

	function start_camera() {
		if (camera_stream) return;
		if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { stage_note.textContent = t("pc_camera_denied"); return; }
		/* 클릭 처리 안에서 바로 카메라를 요청해야 일부 모바일 브라우저가 권한 창을 띄웁니다. */
		navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" } }, audio: false })
			.catch(function () { return navigator.mediaDevices.getUserMedia({ video: true, audio: false }); })
			.then(function (stream) {
				camera_stream = stream;
				video.srcObject = stream;
				video.hidden = false;
				stage_note.hidden = true;
				camera_button.textContent = t("pc_camera_stop");
				camera_button.setAttribute("aria-pressed", "true");
				return load_jsqr();
			})
			.then(function () { window.requestAnimationFrame(scan_loop); })
			.catch(function () {
				stop_camera();
				stage_note.textContent = t("pc_camera_denied");
			});
	}

	camera_button.addEventListener("click", function () {
		if (camera_stream) stop_camera(); else start_camera();
	});
	photo_button.addEventListener("click", function () { photo_input.click(); });
	photo_input.addEventListener("change", function () {
		var file = photo_input.files && photo_input.files[0];
		photo_input.value = "";
		if (!file) return;
		load_jsqr().then(function () {
			return window.createImageBitmap(file).then(function (bitmap) {
				var text = decode_source(bitmap, bitmap.width, bitmap.height, 1600);
				if (bitmap.close) bitmap.close();
				return text;
			});
		}).then(function (text) {
			if (text) handle_scanned(text); else show(t("pc_photo_none"), false);
		}).catch(function () { show(t("pc_photo_none"), false); });
	});
	window.addEventListener("pagehide", stop_camera);

	/* ---------- 시연 패널 ---------- */
	var demo_place = document.getElementById("demo_place");
	if (demo_place) {
		(load_schedule().places || []).forEach(function (place) {
			var option = document.createElement("option");
			option.value = place.id;
			option.textContent = place.name;
			demo_place.appendChild(option);
		});
		var demo_default = (load_schedule().places || []).find(function (place) { return place.id === "place_2"; });
		if (demo_default) demo_place.value = demo_default.id;
		document.getElementById("demo_place_scan").addEventListener("click", function () {
			check_in_place(demo_place.value, "", true);
			status_node.scrollIntoView({ block: "center" });
		});
	}

	/* 휴대폰 기본 카메라로 찍어 ?place= 로 열렸으면 바로 처리합니다. */
	var from_url = new URLSearchParams(location.search).get("place") || "";
	if (place_id_pattern.test(from_url)) check_in_place(from_url);
	else if (from_url) show(t("pc_not_place"), false);
})();
