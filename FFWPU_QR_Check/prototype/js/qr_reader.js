// QR 읽기: 카메라 열기, 영상·사진에서 QR 찾기. 스캐너(js/scanner.js)와 장소 QR 출석(js/place_checkin.js)이 같이 씁니다.
// 브라우저의 BarcodeDetector가 있으면 그것을, 없거나 실패하면 저장소 안의 jsQR을 씁니다(외부 주소는 광고 차단에 막힐 수 있음).
// 읽은 뒤 할 일과 안내 문구는 각 화면에서 정합니다. 오류 문구 sc_*는 js/scanner_i18n.js에 있습니다.
var qr_reader = (function () {
	var barcode_detector = null;
	var jsqr_loading = null;
	var canvas = document.createElement("canvas");

	function load_jsqr() {
		if (window.jsQR) return Promise.resolve("jsqr");
		if (!jsqr_loading) {
			jsqr_loading = new Promise(function (resolve, reject) {
				var script = document.createElement("script");
				script.src = "js/jsqr.min.js";
				script.async = true;
				script.onload = function () { if (window.jsQR) resolve("jsqr"); else reject(new Error(t("sc_jsqr_load_fail"))); };
				script.onerror = function () { reject(new Error(t("sc_qr_file_load_fail"))); };
				document.head.appendChild(script);
			}).catch(function (error) { jsqr_loading = null; throw error; }); /* 다음에 다시 받을 수 있게 비웁니다. */
		}
		return jsqr_loading;
	}

	/* 장소 QR이면 장소 id(형식이 틀리면 ""), 장소 QR이 아니면 null.
	   서버 QR(QRCHECK:PLACE:<id>[:분 코드]), 인쇄용 주소(place_checkin.html?place=<id>), 옛 형식(ffwpu-place:, place:)을 읽습니다. */
	function place_id(raw_text) {
		var text = String(raw_text || "").trim();
		var prefixed = /^(?:qrcheck:place|ffwpu-place|place):([^:]*)/i.exec(text);
		var id = prefixed ? prefixed[1].trim() : null;
		if (/^https?:\/\//i.test(text)) {
			try {
				var url = new URL(text);
				if (/place_checkin\.html$/.test(url.pathname)) id = url.searchParams.get("place") || "";
			} catch (error) { /* 주소로 읽지 못하면 장소 QR이 아닙니다. */ }
		}
		return id === null ? null : /^[A-Za-z0-9_-]{1,64}$/.test(id) ? id : "";
	}

	/* 화면용 장소 QR의 확인 값(1분마다 바뀜). 없으면 "". */
	function place_code(raw_text) {
		var match = /(?:[?&]code=|^qrcheck:place:[^:]+:)([0-9a-f]{10})(?![0-9a-z])/i.exec(String(raw_text || "").trim());
		return match ? match[1] : "";
	}

	/* 인식기를 준비하고 종류("barcode_detector" 또는 "jsqr")를 알려 줍니다. */
	function prepare() {
		if (!window.BarcodeDetector) return load_jsqr();
		return Promise.resolve().then(function () {
			return window.BarcodeDetector.getSupportedFormats ? window.BarcodeDetector.getSupportedFormats() : ["qr_code"];
		}).then(function (formats) {
			if (formats.indexOf("qr_code") === -1) return load_jsqr();
			barcode_detector = new window.BarcodeDetector({ formats: ["qr_code"] });
			return "barcode_detector";
		}).catch(load_jsqr);
	}

	function read_with_jsqr(source, width, height, max_side) {
		if (!window.jsQR || !width || !height) return "";
		var scale = Math.min(1, max_side / Math.max(width, height));
		canvas.width = Math.max(1, Math.round(width * scale));
		canvas.height = Math.max(1, Math.round(height * scale));
		var context = canvas.getContext("2d", { willReadFrequently: true });
		context.drawImage(source, 0, 0, canvas.width, canvas.height);
		var image = context.getImageData(0, 0, canvas.width, canvas.height);
		var decoded = window.jsQR(image.data, image.width, image.height, { inversionAttempts: "attemptBoth" });
		return decoded && decoded.data ? decoded.data : "";
	}

	/* 지금 영상 한 장에서 QR 글자를 찾습니다. 없으면 "". */
	function read_video(video) {
		if (!barcode_detector) return Promise.resolve().then(function () { return read_with_jsqr(video, video.videoWidth, video.videoHeight, 640); });
		return barcode_detector.detect(video).then(function (codes) {
			return codes && codes.length ? codes[0].rawValue || "" : "";
		}).catch(function () {
			return load_jsqr().then(function () { return read_with_jsqr(video, video.videoWidth, video.videoHeight, 640); });
		});
	}

	/* 사진 파일에서 QR 글자를 찾습니다. 없으면 "". */
	function read_file(file) {
		return load_jsqr().then(function () {
			return new Promise(function (resolve, reject) {
				var image = new Image();
				var object_url = URL.createObjectURL(file);
				image.onload = function () {
					var text = read_with_jsqr(image, image.naturalWidth, image.naturalHeight, 1600);
					URL.revokeObjectURL(object_url);
					resolve(text);
				};
				image.onerror = function () {
					URL.revokeObjectURL(object_url);
					reject(new Error(t("sc_photo_open_fail")));
				};
				image.src = object_url;
			});
		});
	}

	/* 뒤쪽 카메라를 엽니다. 누르는 처리 안에서 바로 불러야 일부 모바일 브라우저가 권한 창을 띄웁니다. */
	function open_camera() {
		return navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" } }, audio: false }).catch(function (error) {
			if (["OverconstrainedError", "NotFoundError", "NotReadableError"].indexOf(error && error.name) === -1) throw error;
			return navigator.mediaDevices.getUserMedia({ video: true, audio: false });
		});
	}

	return { place_id: place_id, place_code: place_code, prepare: prepare, read_video: read_video, read_file: read_file, open_camera: open_camera };
})();
