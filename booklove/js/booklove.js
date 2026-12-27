"use strict";
/**
 * booklove 공용 스크립트
 * 1. [data-booklove_part] 자리에 공용 조각(booklove_parts.js의 목차·푸터)을 끼웁니다.
 *    파일을 직접 열어도(file://) 동작하도록 fetch를 쓰지 않습니다.
 * 2. 목차에서 지금 보는 화에 aria-current="page"를 붙이고, 그 부 아코디언을 펼칩니다.
 * 3. 목차 서랍을 부드럽게 닫습니다(닫기 버튼·[목차] 버튼·Esc·바깥 클릭). 닫으면 [목차] 버튼으로 포커스를 돌려줍니다.
 * 4. 보기 설정(글자 크기·글자 간격·줄 간격·글꼴·화면 모드)을 적용하고 저장합니다.
 *    숫자 설정은 [−][숫자 칸][+]: 버튼으로 조금씩 바꾸거나 직접 입력합니다.
 * 5. 장·화 바로 가기: 장(부)과 화를 골라 [이동]으로 갑니다.
 *    한 페이지로 보기(전체·부)에서는 페이지 안의 그 자리로, 화별 페이지에서는 그 페이지로 갑니다.
 *    고르기만 해서는 이동하지 않습니다(WCAG 3.2.2 입력 시 예측 가능).
 *    목차와 보기 설정을 여는 것 자체는 <details>라서 스크립트 없이도 동작합니다.
 * 6. 넓은 화면(본문 옆 여백에 목차가 들어가는 폭)에서는 왼쪽 여백에 목차를 늘 펼쳐 둡니다.
 *    지금 보는 부를 펼치고, 지금 보는 화가 목차 칸 가운데쯤 오도록 목차만 스크롤합니다.
 * 7. 목차 맨 위 "화 번호 찾기": 입력한 숫자로 시작하는 화만 남기고, Enter로 그 번호의 화로 갑니다.
 * 8. 한 페이지로 보기(부·전체)에서 [이전] [다음]은 페이지 안의 앞뒤 화로 갑니다.
 */

/* booklove 폴더 주소: 이 스크립트(booklove/js/booklove.js)의 한 단계 위 */
const booklove_base_url = new URL("../", document.currentScript.src);
const drawer_close_duration = 300; /* ms, CSS의 gnb_unload와 같게 */
const side_toc_media = "(min-width: 1400px)"; /* CSS의 .side_toc 표시 조건, root.css에서 본문 폭이 60dvw가 되는 폭 */

/* ---------- 1. 조각 끼우기 ---------- */
function create_part_fragment(part_html) {
	const part_template = document.createElement("template");
	part_template.innerHTML = part_html;

	for (const link of part_template.content.querySelectorAll("[data-booklove_href]")) {
		link.href = new URL(link.dataset.booklove_href, booklove_base_url).href;
	}
	for (const image of part_template.content.querySelectorAll("[data-booklove_src]")) {
		image.src = new URL(image.dataset.booklove_src, booklove_base_url).href;
	}
	return part_template.content;
}

function insert_parts() {
	const parts = window.booklove_parts ?? {};

	for (const placeholder of document.querySelectorAll("[data-booklove_part]")) {
		const part_html = parts[placeholder.dataset.booklove_part];
		if (!part_html) {
			continue; /* 조각이 없으면 자리표시자 안의 대체 링크를 그대로 둡니다. */
		}
		placeholder.replaceWith(create_part_fragment(part_html));
	}
}

/* ---------- 2. 현재 화 표시 + 그 부 펼치기 ---------- */
function page_address(address) {
	const url = new URL(address);
	url.hash = "";
	url.search = "";
	if (url.pathname.endsWith("/")) {
		url.pathname += "index.html";
	}
	return url.href;
}

function mark_current_page() {
	const current_address = page_address(location.href);

	for (const list_link of document.querySelectorAll(".gnb_list a[href]")) {
		if (page_address(list_link.href) === current_address) {
			list_link.setAttribute("aria-current", "page");
			list_link.closest("details.gnb_part")?.setAttribute("open", "");
		}
	}
}

/* ---------- 3. 목차 서랍 ---------- */
function close_drawer(toc_box, return_focus = true) {
	if (!toc_box.open || toc_box.dataset.closing === "true") {
		return;
	}
	toc_box.dataset.closing = "true";

	window.setTimeout(() => {
		toc_box.open = false;
		delete toc_box.dataset.closing;
		if (return_focus) {
			toc_box.querySelector(":scope > summary")?.focus();
		}
	}, drawer_close_duration);
}

function connect_toc_drawers() {
	const toc_boxes = [...document.querySelectorAll(".gnb_box")];

	for (const toc_box of toc_boxes) {
		const summary = toc_box.querySelector(":scope > summary");

		/* 열려 있을 때 [목차] 버튼을 누르면 바로 닫지 않고 부드럽게 닫기 */
		summary?.addEventListener("click", (click_event) => {
			if (toc_box.open) {
				click_event.preventDefault();
				close_drawer(toc_box);
			}
		});

		toc_box.querySelector(".gnb_close")?.addEventListener("click", () => close_drawer(toc_box));

		/* 열리면 다른 목차는 닫고, 지금 보는 화(없으면 닫기 버튼)로 포커스 */
		toc_box.addEventListener("toggle", () => {
			if (!toc_box.open) {
				return;
			}
			for (const other_box of toc_boxes) {
				if (other_box !== toc_box && other_box.open) {
					other_box.open = false;
				}
			}
			const focus_target = toc_box.querySelector('.gnb_list a[aria-current="page"]') ?? toc_box.querySelector(".gnb_close");
			requestAnimationFrame(() => focus_target?.focus());
		});
	}

	/* 서랍 바깥을 누르면 닫기 */
	document.addEventListener("click", (click_event) => {
		for (const toc_box of toc_boxes) {
			if (toc_box.open && !toc_box.contains(click_event.target)) {
				close_drawer(toc_box, false);
			}
		}
	});
}

function handle_escape_key(key_event) {
	if (key_event.key !== "Escape") {
		return;
	}
	const open_toc = document.querySelector(".gnb_box[open]");
	if (open_toc) {
		close_drawer(open_toc);
		return;
	}
	const open_settings = document.querySelector(".reader_settings_box[open]");
	if (open_settings) {
		open_settings.open = false;
		open_settings.querySelector(":scope > summary")?.focus();
	}
}

/* ---------- 4. 보기 설정 ---------- */
const reader_settings_state = window.booklove_settings;

function apply_reader_settings(settings) {
	const root = document.documentElement;
	root.style.setProperty("--reader_font_scale", settings.font_scale);
	root.style.setProperty("--reader_line_scale", settings.line_scale);
	root.style.setProperty("--reader_letter_spacing", settings.letter_spacing);
	root.dataset.reader_font = settings.font_family;
	root.dataset.theme = settings.theme;
}

function save_reader_settings(settings) {
	try {
		localStorage.setItem(reader_settings_state.storage_key, JSON.stringify(settings));
	} catch (storage_error) {
		/* 저장할 수 없는 환경(사생활 보호 모드 등)에서는 이번 방문에만 적용됩니다. */
	}
}

/* 숫자 칸(글자 크기·글자 간격·줄 간격): 화면에는 %로 보이고, 저장값은 배율(%÷data-factor)입니다.
   name이 없어 FormData에는 들어가지 않고 data-setting으로 저장값과 이어집니다. */
function stepper_inputs(settings_form) {
	return [...settings_form.querySelectorAll("input[data-setting]")];
}

function stepper_label(stepper_input) {
	return settings_label_text(stepper_input.labels?.[0]);
}

function settings_label_text(label) {
	const label_copy = label?.cloneNode(true);
	label_copy?.querySelectorAll(".setting_hint, .setting_unit").forEach((hint) => hint.remove());
	return label_copy?.textContent.trim() ?? "";
}

/* 범위 밖이면 끝값으로, 숫자가 아니면 null */
function clamp_stepper_value(stepper_input, raw_value) {
	const value = Math.round(Number.parseFloat(raw_value));
	if (!Number.isFinite(value)) {
		return null;
	}
	return Math.min(Number(stepper_input.max), Math.max(Number(stepper_input.min), value));
}

function fill_settings_form(settings_form, settings) {
	for (const [setting_name, setting_value] of Object.entries(settings)) {
		const field = settings_form.elements.namedItem(setting_name);
		if (field) {
			field.value = setting_value;
		}
	}
	for (const stepper_input of stepper_inputs(settings_form)) {
		const factor = Number(stepper_input.dataset.factor);
		stepper_input.value = String(Math.round(Number(settings[stepper_input.dataset.setting]) * factor));
	}
}

function read_settings_form(settings_form) {
	const settings = { ...reader_settings_state.default_settings, ...Object.fromEntries(new FormData(settings_form)) };
	for (const stepper_input of stepper_inputs(settings_form)) {
		const setting_name = stepper_input.dataset.setting;
		const value = clamp_stepper_value(stepper_input, stepper_input.value);
		/* 비우거나 잘못 입력하면 지금 값 그대로 */
		settings[setting_name] = value === null
			? reader_settings_state.settings[setting_name]
			: String(value / Number(stepper_input.dataset.factor));
	}
	return settings;
}

function update_settings(settings_form, settings) {
	reader_settings_state.settings = settings;
	fill_settings_form(settings_form, settings);
	apply_reader_settings(settings);
	save_reader_settings(settings);
}

/* 바뀐 값을 화면 읽기 프로그램에 알림(± 버튼은 포커스가 버튼에 있어 값이 읽히지 않으므로) */
function announce_setting(settings_form, message) {
	const status = settings_form.querySelector(".settings_status");
	if (!status) {
		return;
	}
	status.textContent = "";
	window.setTimeout(() => {
		status.textContent = message;
	}, 50);
}

function connect_reader_settings() {
	const settings_form = document.querySelector(".reader_settings_form");
	if (!settings_form || !reader_settings_state) {
		return;
	}
	fill_settings_form(settings_form, reader_settings_state.settings);

	settings_form.addEventListener("change", () => {
		update_settings(settings_form, read_settings_form(settings_form));
	});

	/* 숫자 칸에서 Enter: 보내지 않고 값만 적용 */
	settings_form.addEventListener("submit", (submit_event) => {
		submit_event.preventDefault();
		update_settings(settings_form, read_settings_form(settings_form));
	});

	/* [−] [+]: data-button_step만큼 줄이거나 늘림, [초기화]: 그 항목만 기본값으로 */
	settings_form.addEventListener("click", (click_event) => {
		const reset_button = click_event.target.closest(".stepper_reset");
		if (reset_button) {
			const reset_input = document.getElementById(reset_button.getAttribute("aria-controls"));
			if (!reset_input) {
				return;
			}
			const setting_name = reset_input.dataset.setting;
			update_settings(settings_form, { ...reader_settings_state.settings, [setting_name]: reader_settings_state.default_settings[setting_name] });
			announce_setting(settings_form, `${stepper_label(reset_input)} ${reset_input.value}%로 되돌렸습니다.`);
			return;
		}
		const step_button = click_event.target.closest(".stepper_button");
		if (!step_button) {
			return;
		}
		const stepper_input = document.getElementById(step_button.getAttribute("aria-controls"));
		if (!stepper_input) {
			return;
		}
		const current_value = clamp_stepper_value(stepper_input, stepper_input.value) ?? 0;
		const step_size = Number(stepper_input.dataset.button_step) * Number(step_button.dataset.step);
		const next_value = clamp_stepper_value(stepper_input, current_value + step_size);
		stepper_input.value = String(next_value);
		update_settings(settings_form, read_settings_form(settings_form));

		const edge_text = next_value === current_value
			? (step_size < 0 ? " (가장 작은 값)" : " (가장 큰 값)")
			: "";
		announce_setting(settings_form, `${stepper_label(stepper_input)} ${next_value}%${edge_text}`);
	});

	settings_form.addEventListener("reset", (reset_event) => {
		reset_event.preventDefault();
		update_settings(settings_form, { ...reader_settings_state.default_settings });
		announce_setting(settings_form, "보기 설정을 기본값으로 되돌렸습니다.");
	});
}

/* ---------- 5. 장·화 바로 가기 ---------- */
function create_option(label, value, is_selected = false) {
	const option = document.createElement("option");
	option.textContent = label;
	option.value = value;
	option.selected = is_selected;
	return option;
}

/* 장(부) 선택지: 한 페이지 안에 있으면 "#part_N", 아니면 부 페이지 주소 */
function part_choices(page) {
	const choices = window.booklove_index.map(({ part, title }) => {
		const is_on_this_page = page.type === "whole" || (page.type === "part" && part === page.part);
		return {
			label: title,
			value: is_on_this_page ? `#part_${part}` : new URL(`${part}/index.html`, booklove_base_url).href,
			is_selected: part === page.part,
		};
	});
	if (page.type !== "whole") {
		choices.push({ label: "전체 한 페이지로 보기", value: new URL("booklove.html", booklove_base_url).href, is_selected: false });
	}
	return choices;
}

/* 화 선택지: 전체 보기는 부마다 묶고, 부·화 페이지는 그 부의 화만 */
function episode_select_options(page) {
	const parts = page.type === "whole" ? window.booklove_index : window.booklove_index.filter(({ part }) => part === page.part);
	const make_options = ({ part, episodes }) => episodes.map(([slug, title]) => create_option(
		title,
		page.type === "episode" ? new URL(`${part}/${slug}.html`, booklove_base_url).href : `#ep_${part}_${slug}`,
		page.type === "episode" && slug === page.episode,
	));

	if (page.type !== "whole") {
		return parts.flatMap(make_options);
	}
	return parts.map((part_item) => {
		const option_group = document.createElement("optgroup");
		option_group.label = part_item.title;
		option_group.append(...make_options(part_item));
		return option_group;
	});
}

function create_jump_form(field_id, label_text, options) {
	const jump_form = document.createElement("form");
	jump_form.className = "jump_form";

	const label = document.createElement("label");
	label.htmlFor = field_id;
	label.textContent = label_text;

	const select = document.createElement("select");
	select.id = field_id;
	select.append(...options);

	const button = document.createElement("button");
	button.type = "submit";
	button.innerHTML = `이동<span class="hidden"> (${label_text})</span>`;

	jump_form.append(label, select, button);
	jump_form.addEventListener("submit", (submit_event) => {
		submit_event.preventDefault();
		go_to_jump_target(select.value);
	});
	return jump_form;
}

/* 한 페이지로 보기는 아주 길어서, 부드러운 스크롤(root.css) 중에 지나가는 장이 그려지며 높이가 바뀌면
   목표가 밀려납니다. 그래서 바로 이동하고, 그려진 뒤 위치를 한 번 더 맞춥니다. */
function scroll_to_element(target) {
	const scroll_now = () => target.scrollIntoView({ block: "start", behavior: "instant" });
	scroll_now();
	requestAnimationFrame(() => requestAnimationFrame(scroll_now));
}

/* 한 페이지로 보기에서 [↓]도 같은 이유로 바로 이동 */
function connect_long_page_bottom_link() {
	const page_type = document.body.dataset.page_type;
	const bottom_link = document.getElementById("gobottom");
	const footer = document.getElementById("footer");
	if ((page_type !== "whole" && page_type !== "part") || !bottom_link || !footer) {
		return;
	}
	bottom_link.addEventListener("click", (click_event) => {
		click_event.preventDefault();
		history.pushState(null, "", "#footer");
		scroll_to_element(footer);
	});
}

/* 같은 페이지 안이면 그 자리로 스크롤하고 제목으로 포커스를 옮김, 아니면 그 페이지로 */
function go_to_jump_target(target_value) {
	if (!target_value.startsWith("#")) {
		location.href = target_value;
		return;
	}
	const target = document.getElementById(target_value.slice(1));
	if (!target) {
		return;
	}
	history.pushState(null, "", target_value);
	scroll_to_element(target);
	const heading = target.matches("h2, h3") ? target : target.querySelector("h2, h3");
	if (heading) {
		heading.tabIndex = -1;
		heading.focus({ preventScroll: true });
	}
}

function build_jump_nav() {
	const placeholder = document.querySelector("[data-booklove_jump]");
	const page_type = document.body.dataset.page_type;
	if (!placeholder || !page_type || !Array.isArray(window.booklove_index)) {
		placeholder?.remove();
		return;
	}
	const page = { type: page_type, part: document.body.dataset.part ?? "", episode: document.body.dataset.episode ?? "" };

	const jump_nav = document.createElement("nav");
	jump_nav.className = "jump_nav content_width";
	jump_nav.setAttribute("aria-label", "장·화 바로 가기");
	jump_nav.append(
		create_jump_form("jump_part", "장", part_choices(page).map(({ label, value, is_selected }) => create_option(label, value, is_selected))),
		create_jump_form("jump_episode", "화", episode_select_options(page)),
	);
	placeholder.replaceWith(jump_nav);
}

/* ---------- 6. 넓은 화면 옆 목차 ---------- */
/* 서랍 목차(booklist)와 같은 목록을 쓰되 닫기 버튼은 빼고, 본문 바로 뒤에 둡니다.
   (본문 앞에 두면 키보드로 화 이동 버튼까지 가기 전에 목차 링크를 모두 지나야 하므로)
   좁은 화면에서는 CSS가 display: none으로 숨겨 보조 기술에도 나타나지 않습니다. */
function build_side_toc() {
	const booklist_html = window.booklove_parts?.booklist;
	const main_element = document.getElementById("booklove_main");
	if (!booklist_html || !main_element) {
		return;
	}
	const side_fragment = create_part_fragment(booklist_html);
	const side_toc = side_fragment.querySelector(".gnb_list");
	if (!side_toc) {
		return;
	}
	side_toc.classList.add("side_toc");
	side_toc.setAttribute("aria-label", "전체 목차(옆 칸)");
	side_toc.querySelector(".gnb_close")?.remove();
	main_element.after(side_fragment);
}

/* 지금 보는 화가 목차 칸 가운데쯤 오도록 목차 목록만 스크롤(페이지는 움직이지 않음) */
function scroll_side_toc_to_current() {
	const side_list = document.querySelector(".side_toc > ol");
	const current_link = side_list?.querySelector('a[aria-current="page"]');
	if (!current_link || side_list.clientHeight === 0) {
		return;
	}
	const offset = current_link.getBoundingClientRect().top - side_list.getBoundingClientRect().top;
	side_list.scrollTop += offset - (side_list.clientHeight - current_link.offsetHeight) / 2;
}

function connect_side_toc() {
	const wide_screen = window.matchMedia(side_toc_media);
	requestAnimationFrame(scroll_side_toc_to_current);
	wide_screen.addEventListener("change", () => {
		if (wide_screen.matches) {
			requestAnimationFrame(scroll_side_toc_to_current);
		}
	});
}

/* ---------- 7. 목차에서 화 번호 찾기 ---------- */
/* 목차(서랍·옆 칸) 맨 위에 검색 칸을 둡니다. 입력한 숫자로 시작하는 화만 남기고 그 부를 펼칩니다.
   Enter: 번호가 딱 맞는 화가 있으면 그 화로 가고, 없으면 첫 결과로 포커스를 옮깁니다.
   지우면 원래 목차(펼침 상태 포함)로 돌아갑니다. 결과 수는 role="status"로 알립니다. */
let toc_search_count = 0;

function episode_number(link) {
	return link.textContent.trim().match(/^\d+/)?.[0] ?? "";
}

function create_toc_search(toc_list) {
	const list_root = toc_list.querySelector(":scope > ol");
	if (!list_root) {
		return;
	}
	toc_search_count += 1;
	const field_id = `toc_search_${toc_search_count}`;
	const status_id = `${field_id}_status`;

	const search_form = document.createElement("form");
	search_form.className = "toc_search";
	search_form.setAttribute("role", "search");
	search_form.setAttribute("aria-label", "화 번호 찾기");
	search_form.innerHTML = `
		<label for="${field_id}">화 번호 찾기</label>
		<input type="search" id="${field_id}" inputmode="numeric" enterkeyhint="go" autocomplete="off" spellcheck="false" placeholder="예: 125" aria-describedby="${status_id}">
		<p id="${status_id}" class="toc_search_status" role="status"></p>`;
	list_root.before(search_form);

	const search_input = search_form.querySelector("input");
	const status = search_form.querySelector(".toc_search_status");
	const part_items = [...list_root.children];
	let saved_open_states = null;
	let status_timer = 0;

	const restore_list = () => {
		for (const part_item of part_items) {
			part_item.hidden = false;
			for (const item of part_item.querySelectorAll("li")) {
				item.hidden = false;
			}
		}
		if (saved_open_states) {
			saved_open_states.forEach((was_open, part_box) => {
				part_box.open = was_open;
			});
			saved_open_states = null;
		}
	};

	const filter_list = () => {
		const query = search_input.value.replace(/\D/g, "").replace(/^0+(?=\d)/, "");
		window.clearTimeout(status_timer);
		if (!query) {
			restore_list();
			status.textContent = "";
			return [];
		}
		if (!saved_open_states) {
			saved_open_states = new Map(part_items.map((part_item) => part_item.querySelector("details")).filter(Boolean).map((part_box) => [part_box, part_box.open]));
		}

		const matched_links = [];
		for (const part_item of part_items) {
			let part_matches = 0;
			for (const item of part_item.querySelectorAll("li")) {
				const link = item.querySelector("a");
				const is_match = Boolean(link) && !item.classList.contains("gnb_part_all") && episode_number(link).startsWith(query);
				item.hidden = !is_match;
				if (is_match) {
					part_matches += 1;
					matched_links.push(link);
				}
			}
			part_item.hidden = part_matches === 0;
			const part_box = part_item.querySelector("details");
			if (part_box && part_matches > 0 && !part_box.open) {
				part_box.open = true;
			}
		}
		list_root.scrollTop = 0;

		/* 입력이 멈춘 뒤에 한 번만 알림(글자마다 읽지 않도록) */
		status_timer = window.setTimeout(() => {
			status.textContent = matched_links.length > 0
				? `${query}(으)로 시작하는 화 ${matched_links.length}개`
				: `${query}(으)로 시작하는 화가 없습니다`;
		}, 400);
		return matched_links;
	};

	search_input.addEventListener("input", filter_list);
	search_form.addEventListener("submit", (submit_event) => {
		submit_event.preventDefault();
		const matched_links = filter_list();
		const query = search_input.value.replace(/\D/g, "").replace(/^0+(?=\d)/, "");
		const exact_link = matched_links.find((link) => episode_number(link) === query);
		if (exact_link) {
			location.href = exact_link.href;
		} else {
			matched_links[0]?.focus();
		}
	});
}

function build_toc_searches() {
	document.querySelectorAll(".gnb_list").forEach(create_toc_search);
}

/* ---------- 8. 한 페이지로 보기의 [이전 화] [다음 화] ---------- */
/* 부·전체 한 페이지로 보기에서는 [이전] [다음]이 페이지 안의 앞뒤 화로 갑니다.
   지금 화 = 컨트롤바 바로 아래(읽는 자리)에 걸친 화. 스크롤할 때마다 링크 주소(#ep_…)를 바꿔 두므로
   새 탭으로 열기·주소 복사도 그 화를 가리킵니다. 맨 앞·맨 끝에서는 원래 링크(앞뒤 부 페이지)를 씁니다. */
function connect_in_page_episode_nav() {
	const page_type = document.body.dataset.page_type;
	if (page_type !== "whole" && page_type !== "part") {
		return;
	}
	const episodes = [...document.querySelectorAll('#booklove_main [id^="ep_"]')];
	const nav_links = [...document.querySelectorAll(".episode_nav .prefile, .episode_nav .nextfile")];
	if (episodes.length === 0 || nav_links.length === 0) {
		return;
	}
	/* 맨 앞·맨 끝에서 쓸 원래 링크 */
	for (const link of nav_links) {
		link.dataset.edge_href = link.getAttribute("href") ?? "";
	}

	const set_link = (link, target_href) => {
		if (target_href) {
			link.setAttribute("href", target_href);
			link.removeAttribute("aria-disabled");
		} else {
			link.removeAttribute("href");
			link.setAttribute("aria-disabled", "true");
		}
	};

	/* 바로 가기로 도착한 화의 윗변(scroll-padding + scroll-margin)보다 조금 아래를 읽는 자리로 봄 */
	const reading_line = () => {
		const bar = document.querySelector(".buttonlist:not(.buttonlist_bottom)");
		const bar_bottom = bar ? bar.getBoundingClientRect().bottom : 0;
		const scroll_padding = Number.parseFloat(getComputedStyle(document.documentElement).scrollPaddingBlockStart) || 0;
		return Math.max(bar_bottom, scroll_padding) + 32;
	};

	/* 읽는 자리에 걸친 화의 번호(첫 화보다 위면 -1) */
	const current_index = () => {
		const line = reading_line();
		let low = 0;
		let high = episodes.length - 1;
		let found = -1;
		while (low <= high) {
			const middle = (low + high) >> 1;
			if (episodes[middle].getBoundingClientRect().top <= line) {
				found = middle;
				low = middle + 1;
			} else {
				high = middle - 1;
			}
		}
		return found;
	};

	const update_links = () => {
		const index = current_index();
		const prev_episode = episodes[index - 1];
		const next_episode = episodes[index + 1];
		for (const link of nav_links) {
			if (link.classList.contains("prefile")) {
				set_link(link, prev_episode ? `#${prev_episode.id}` : link.dataset.edge_href);
			} else {
				set_link(link, next_episode ? `#${next_episode.id}` : link.dataset.edge_href);
			}
		}
	};

	let frame_pending = false;
	const schedule_update = () => {
		if (frame_pending) {
			return;
		}
		frame_pending = true;
		requestAnimationFrame(() => {
			frame_pending = false;
			update_links();
		});
	};

	for (const link of nav_links) {
		link.addEventListener("click", (click_event) => {
			const target_href = link.getAttribute("href") ?? "";
			if (!target_href.startsWith("#")) {
				return; /* 앞뒤 부 페이지로 */
			}
			click_event.preventDefault();
			go_to_jump_target(target_href);
			update_links();
		});
	}
	window.addEventListener("scroll", schedule_update, { passive: true });
	window.addEventListener("resize", schedule_update);
	update_links();
}

/* ---------- 시작 ---------- */
function init_booklove() {
	insert_parts();
	connect_reader_settings();
	build_side_toc();
	build_toc_searches();
	build_jump_nav();
	connect_long_page_bottom_link();
	connect_in_page_episode_nav();
	mark_current_page();
	connect_toc_drawers();
	connect_side_toc();
	document.addEventListener("keydown", handle_escape_key);
}

if (document.readyState === "loading") {
	document.addEventListener("DOMContentLoaded", init_booklove);
} else {
	init_booklove();
}
