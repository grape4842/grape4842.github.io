// 시연 안내 투어: 고객에게 보여 줄 순서를 한 곳에 모았습니다.
// - 단계 목록(demo_tour_steps)은 이 파일 한 곳에서만 고칩니다. demo.html 목록도 여기서 만듭니다.
// - 투어 중에는 해당 페이지 위쪽에 "시연 n / 전체" 안내 막대가 나옵니다.
// - 실제 앱에는 없는 기능입니다. 정식 배포 때는 include.js 의 load_demo_tour() 한 줄을 지우면 됩니다.
// 이 파일은 js/include.js 가 모든 페이지에 불러옵니다.

var demo_tour_steps = [
	{ page: "index.html", title: "서비스 소개", tip: "처음 방문한 분께 소개와 함께 등록·로그인 버튼이 나옵니다." },
	{ page: "register.html", title: "처음 등록", tip: "이름, 생년월일, 축복을 한 화면에 하나씩 입력합니다." },
	{ page: "visitor.html", title: "내 출석 QR", tip: "등록 후에는 앱을 열자마자 이 QR이 나옵니다. 입구에서 보여 주시면 됩니다." },
	{ page: "calendar.html", title: "출석 달력", tip: "출석한 날에 도장이 찍힙니다. 날짜를 누르면 참석한 행사가 보입니다." },
	{ page: "scanner.html", title: "현장 스캐너", tip: "안내 담당자가 식구님 QR을 찍습니다. 시험 스캔으로 출석 처리를 확인해 보세요." },
	{ page: "admin.html", title: "출석 관리", tip: "명단, 통계, 미출석자, 승인 절차를 관리합니다." },
	{ page: "field.html", title: "현장 도구", tip: "장소 QR, 큰 화면 표시, 오프라인 대기열을 씁니다." }
];

var demo_tour_key = "demo_tour_step";

function demo_tour_get_step() {
	try {
		var raw = sessionStorage.getItem(demo_tour_key);
		if (raw === null) return -1;
		var step = Number(raw);
		return step >= 0 && step < demo_tour_steps.length ? step : -1;
	} catch (error) {
		return -1;
	}
}

function demo_tour_set_step(step) {
	try {
		if (step < 0) sessionStorage.removeItem(demo_tour_key);
		else sessionStorage.setItem(demo_tour_key, String(step));
	} catch (error) {
		// 저장이 안 되는 브라우저에서는 막대 없이 링크만 동작합니다.
	}
}

// 투어 단계로 이동합니다. 첫 화면은 자동 QR 이동을 막기 위해 ?home=1 을 붙입니다.
function demo_tour_go(step) {
	demo_tour_set_step(step);
	var page = demo_tour_steps[step].page;
	// 둘러보기는 시연 로그인으로 합니다. 실제 등록·출석이 서버에 남지 않습니다.
	if (typeof admin_session_get === "function" && !admin_session_get()) {
		admin_session_start_demo();
	}
	location.href = page === "index.html" ? "index.html?home=1" : page;
}

function demo_tour_current_page() {
	var path = location.pathname.split("/").pop() || "index.html";
	return path;
}

// 안내 막대를 헤더 바로 아래에 넣습니다. 사용자 입력이 없는 고정 문구만 넣습니다.
(function show_demo_tour_bar() {
	var step = demo_tour_get_step();
	if (step < 0) return;
	if (demo_tour_steps[step].page !== demo_tour_current_page()) return;
	var info = demo_tour_steps[step];
	var is_last = step === demo_tour_steps.length - 1;

	var bar = document.createElement("section");
	bar.className = "content_width demo_tour_bar";
	bar.setAttribute("aria-label", "시연 안내");

	var count = document.createElement("p");
	count.className = "demo_tour_count";
	count.textContent = "시연 " + (step + 1) + " / " + demo_tour_steps.length + " · " + info.title;

	var tip = document.createElement("p");
	tip.className = "demo_tour_tip";
	tip.textContent = info.tip;

	var actions = document.createElement("div");
	actions.className = "demo_tour_actions";

	function add_button(label, class_name, handler) {
		var button = document.createElement("button");
		button.type = "button";
		button.className = class_name;
		button.textContent = label;
		button.addEventListener("click", handler);
		actions.appendChild(button);
	}

	if (step > 0) add_button("이전", "secondary_button", function () { demo_tour_go(step - 1); });
	if (!is_last) add_button("다음: " + demo_tour_steps[step + 1].title, "primary_button", function () { demo_tour_go(step + 1); });
	add_button(is_last ? "시연 끝내기" : "그만 보기", "secondary_button", function () {
		demo_tour_set_step(-1);
		if (is_last) location.href = "demo.html";
		else bar.remove();
	});

	bar.appendChild(count);
	bar.appendChild(tip);
	bar.appendChild(actions);

	var main = document.getElementById("main");
	if (main && main.parentNode) main.parentNode.insertBefore(bar, main);
})();

// demo.html 의 단계 목록을 그립니다.
(function render_demo_tour_list() {
	var list = document.getElementById("demo_tour_list");
	if (!list) return;
	demo_tour_steps.forEach(function (info, index) {
		var item = document.createElement("li");
		var button = document.createElement("button");
		button.type = "button";
		button.className = "settings_item demo_tour_item";
		var text = document.createElement("span");
		text.className = "settings_item_text";
		var name = document.createElement("span");
		name.className = "settings_item_name";
		name.textContent = (index + 1) + ". " + info.title;
		var tip = document.createElement("span");
		tip.className = "settings_item_value";
		tip.textContent = info.tip;
		text.appendChild(name);
		text.appendChild(tip);
		button.appendChild(text);
		button.addEventListener("click", function () { demo_tour_go(index); });
		item.appendChild(button);
		list.appendChild(item);
	});
	/* 예시 식구님 화면은 시연 로그인으로 엽니다. 로그인한 사람이 없으면 소개 화면이 나오기 때문입니다. */
	document.querySelectorAll("[data-demo-login]").forEach(function (link) {
		link.addEventListener("click", function () { if (!admin_session_get()) admin_session_start_demo(); });
	});
	var start = document.getElementById("demo_tour_start");
	if (start) start.addEventListener("click", function () { demo_tour_go(0); });
})();
