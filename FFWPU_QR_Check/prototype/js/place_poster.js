/* 장소 QR 포스터 그리기: 인쇄용(field_place.html)과 입구 화면용(place_screen.html)이 같이 씁니다. */
function show_place_poster(place, qr_text) {
	function node(id) { return document.getElementById(id); }
	var title = place.title || place.name;
	node("place_poster_org").textContent = app_config.organization_short_name;
	node("place_poster_title").textContent = title;
	node("place_poster_name").textContent = place.title ? place.name : "";
	node("place_poster_name").hidden = !place.title;
	node("place_poster_notice").textContent = place.notice || place_notice_default;
	node("place_qr").setAttribute("aria-label", title + " · " + place.name + " 장소 출석 QR");
	draw_church_qr(node("place_qr"), qr_text, 1600); /* A4로 크게 인쇄해도 또렷하게 */
	fit_place_poster();
}

/* 글이 길면 글자를 70%까지 줄여 QR이 종이 너비를 꽉 채우게 합니다. */
function fit_place_poster() {
	var poster = document.querySelector(".place_poster");
	var qr_box = document.getElementById("place_qr").parentNode;
	for (var percent = 100; percent >= 70; percent -= 5) {
		poster.style.setProperty("--poster_text", String(percent / 100));
		if (qr_box.clientHeight >= qr_box.clientWidth - 1) return;
	}
}
