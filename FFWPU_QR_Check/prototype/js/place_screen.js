/* 입구 태블릿 화면: 1분마다 바뀌는 장소 QR을 띄웁니다. */
(function () {
	"use strict";
	var screen_key = location.hash.slice(1);
	var demo_id = new URLSearchParams(location.search).get("place");
	var status_node = document.getElementById("place_screen_status");
	var poster = document.getElementById("place_poster");
	var full_button = document.getElementById("place_screen_full");
	var valid_until = 0;
	var timer = null;

	function load() {
		if (!screen_key) {
			/* 시연: 서버 없이 분 번호를 붙여 바뀌는 모습만 보여 줍니다. */
			var place = (load_schedule().places || []).find(function (item) { return item.id === demo_id; });
			if (!place) return Promise.reject(Object.assign(new Error("관리자 화면의 「장소 QR」에서 열어 주세요."), { is_final: true }));
			return Promise.resolve({ name: place.name, qr_title: place.title, qr_notice: place.notice, place_token: place.id,
				code: Math.floor(Date.now() / 60000).toString(16).padStart(10, "0"), expires_in_ms: 60000 - Date.now() % 60000 });
		}
		return fetch(app_config.api_base_url + "/api/public/place-screen", {
			method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ screen_key: screen_key }), cache: "no-store"
		}).then(function (response) {
			return response.json().then(function (data) {
				if (!response.ok) throw Object.assign(new Error(data.message), { is_final: response.status === 404 });
				return data;
			});
		});
	}

	function refresh() {
		clearTimeout(timer);
		load().then(function (data) {
			valid_until = Date.now() + data.expires_in_ms + 60000; /* 서버는 지난 QR도 잠시 받습니다 */
			poster.hidden = false;
			status_node.hidden = true;
			show_place_poster({ name: data.name, title: data.qr_title, notice: data.qr_notice }, place_checkin_url(data.place_token, data.code));
			timer = setTimeout(refresh, data.expires_in_ms + 300);
		}).catch(function (error) {
			if (error.is_final || Date.now() > valid_until) {
				/* 못 쓰는 QR을 띄워 두지 않습니다. */
				poster.hidden = true;
				status_node.hidden = false;
				status_node.textContent = error.is_final ? error.message : "새 QR을 받지 못했습니다. 인터넷 연결을 확인해 주세요. 연결되면 저절로 다시 나옵니다.";
			}
			if (!error.is_final) timer = setTimeout(refresh, 5000);
		});
	}

	function keep_awake() { keep_screen_on().catch(function () { /* 지원하지 않는 기기는 기기 설정을 따릅니다 */ }); }
	document.addEventListener("visibilitychange", function () {
		if (document.visibilityState === "visible") { keep_awake(); refresh(); }
	});
	window.addEventListener("resize", function () { if (!poster.hidden) fit_place_poster(); });
	full_button.hidden = !document.documentElement.requestFullscreen; /* 아이폰에는 없습니다 */
	full_button.addEventListener("click", function () { document.documentElement.requestFullscreen().catch(function () {}); });
	keep_awake();
	refresh();
})();
