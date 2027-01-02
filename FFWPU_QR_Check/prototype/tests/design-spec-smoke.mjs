/* 부품 치수 점검: 아이폰·One UI·맥(넓은 화면) 모양에서 부품의 크기·글자가 정한 값 그대로인지 모든 화면에서 봅니다.
   한 곳을 고치다가 다른 화면의 모양이 바뀌면 여기서 걸립니다.
   값의 근거는 docs/decisions_ios_demo.md 「공식 iOS 27 UI Kit 치수 대조」와 css/components/one_ui.css·mac.css·side_menu.css 머리말입니다.
   모양을 일부러 바꿀 때는 그 문서와 이 표를 함께 고칩니다.
   실행: FFWPU_QR_Check 폴더에서 npm run check:spec (다른 엔진은 TEST_BROWSER=chromium) */
import { readFileSync, readdirSync } from "node:fs";
import { webkit, chromium } from "playwright";
import { base_path, prepare_context, start_site, stop_site } from "./test_site.mjs";

const browser_type = process.env.TEST_BROWSER === "chromium" ? chromium : webkit;
const designs = process.env.TEST_DESIGN ? [process.env.TEST_DESIGN] : ["apple", "one_ui", "mac"];

/* [부품, 선택자, 세 모양의 값]. 값: height(보이는 높이), min(이 높이 이상), 나머지는 CSS 속성. 배열이면 [아이폰, One UI, 맥] */
const text_input = 'select, input:is([type="text"], [type="tel"], [type="email"], [type="password"], [type="date"], [type="time"])';
const specs = [
	["큰 제목", "main > h1:not(.visually_hidden, .welcome_title)", { "font-size": [34, 34, 26], "font-weight": ["700", "400", "700"], "text-align": ["start", "center", "start"] }],
	["묶음 제목", "main h2.settings_group_title", { "font-size": [20, 13, 15], "line-height": [25, 18, 20], "font-weight": "600" }],
	["큰 버튼", "main :is(.primary_button, .secondary_button, .danger_button, .btn:not(.calendar_nav))", { min: [50, 50, 32], "font-size": [17, 15, 15], "font-weight": ["400", "700", "400"] }],
	["작은 버튼", "main .row_button", { min: [34, 34, 28], "font-size": [15, 15, 13] }],
	["목록 행", ".settings_list .settings_item:not(.account_item)", { min: [52, 52, 42], "padding-left": 16, "padding-right": 16 }],
	["고르는 행", ".settings_card .settings_option", { min: [52, 52, 42], "padding-left": 16 }],
	["글자만 있는 고르는 행", '.settings_option:has(input[name="theme"], input[name="language"])', { height: [52, 52, 42] }],
	["묶음 모서리", ":is(ul.settings_list, div.settings_card, .admin_card:not(:is(.admin_card, .feature_section) .admin_card))", { "border-top-left-radius": [26, 28, 12] }],
	["입력 칸", `main .field :is(${text_input}):not(.settings_switch_row *)`, { min: [52, 48, 32], "font-size": [17, 17, 15], "border-top-left-radius": [26, 28, 8] }],
	["한 줄 입력 칸", 'main .field input:is([type="text"], [type="tel"], [type="password"], [type="date"], [type="time"])', { height: [52, 48, 32] }],
	["검색 칸", 'main .field input[type="search"]', { height: [48, 58, 32] }],
	["스위치", '.settings_switch_row input[type="checkbox"]', { height: [28, 22, 24], width: [64, 40, 54] }],
	["고른 항목 글자(덧선 없음)", "label:has(input:checked)", { "-webkit-text-stroke-width": 0 }],
	["라디오", ".choice_item input", { height: [22, 22, 16], width: [22, 22, 16] }],
	["메뉴 칸", ".menu_nav .menu_link", { height: [54, 46, 36], "font-size": [10, 10, 15] }],
	["카드 속 카드", ":is(.admin_card, .feature_section) .admin_card", { "padding-left": 0 }]
];
/* 큰 제목은 카드 밖에 있어야 두 모양의 제목 규칙이 먹습니다. */
const forbidden = [["카드 안의 큰 제목", "main section h1:not(.welcome_title, .visually_hidden)"], ["이름표 없는 묶음 제목", "main:not(.privacy_page) > h2:not([class])"]];

const pages = readdirSync(new URL("..", import.meta.url)).filter((name) => name.endsWith(".html")
	&& !/http-equiv="refresh"/.test(readFileSync(new URL(`../${name}`, import.meta.url), "utf8")));

/* 화면 너비마다 메뉴가 놓이는 자리(js/design.js apply_nav_layout): [모양, 너비, 높이, 자리, 메뉴 너비] */
const nav_cases = [
	["mac", 1440, 900, "sidebar", 240], ["mac", 1000, 800, "bar"],
	["one_ui", 1280, 800, "sidebar", 358], ["one_ui", 800, 1100, "rail", 88], ["one_ui", 390, 844, "bar"], ["one_ui", 844, 390, "bar"],
	["apple", 1180, 820, "bar"]
];
function measure_nav() {
	const nav = document.querySelector(".menu_nav").getBoundingClientRect();
	const main = document.querySelector("main").getBoundingClientRect();
	return { layout: document.documentElement.dataset.nav_layout, width: nav.width, is_covering: nav.right > main.left + 0.5, overflow: document.documentElement.scrollWidth > window.innerWidth };
}

function measure({ specs, forbidden, design_index }) {
	const problems = [];
	const seen = {};
	const shown = (element) => element.checkVisibility() && element.getBoundingClientRect().height > 0;
	const name_of = (element) => element.id ? `#${element.id}` : `${element.localName}.${element.className}`;
	for (const [part, selector, wanted] of specs) {
		for (const element of document.querySelectorAll(selector)) {
			if (!shown(element)) continue;
			seen[part] = (seen[part] || 0) + 1;
			const style = getComputedStyle(element);
			for (const [property, value] of Object.entries(wanted)) {
				const expected = Array.isArray(value) ? value[design_index] : value;
				const is_size = ["height", "width", "min"].includes(property);
				const found = is_size ? parseFloat(property === "width" ? style.width : style.height)
					: typeof expected === "number" ? parseFloat(style.getPropertyValue(property)) : style.getPropertyValue(property);
				const is_ok = property === "min" ? found >= expected - 0.6 : typeof expected === "number" ? Math.abs(found - expected) <= 0.6 : found === expected;
				if (!is_ok) problems.push(`${part} ${name_of(element)}: ${property} ${expected} 기대, ${found}`);
			}
		}
	}
	for (const [part, selector] of forbidden) {
		for (const element of document.querySelectorAll(selector)) if (shown(element)) problems.push(`${part}: ${element.textContent.trim().slice(0, 30)}`);
	}
	return { problems, seen };
}

let browser;
try {
	const origin = await start_site();
	browser = await browser_type.launch({ headless: true });
	const failures = [];
	const totals = {};
	const queue = designs.flatMap((design) => pages.map((page) => [design, page]));
	const worker = async () => {
		while (queue.length) {
			const [design, name] = queue.shift();
			const context = await browser.newContext({ viewport: design === "mac" ? { width: 1440, height: 900 } : { width: 390, height: 844 } });
			await prepare_context(context);
			const page = await context.newPage();
			await page.goto(`${origin}${base_path}${name}?design=${design}`, { waitUntil: "load" });
			await page.evaluate(() => document.fonts.ready);
			const { problems, seen } = await page.evaluate(measure, { specs, forbidden, design_index: ["apple", "one_ui", "mac"].indexOf(design) });
			for (const problem of problems) failures.push(`${design} ${name} · ${problem}`);
			for (const part in seen) totals[part] = (totals[part] || 0) + seen[part];
			await context.close();
		}
	};
	await Promise.all(Array.from({ length: 6 }, worker));
	for (const [design, width, height, layout, nav_width] of nav_cases.filter(([design]) => designs.includes(design))) {
		const context = await browser.newContext({ viewport: { width, height } });
		await prepare_context(context);
		const page = await context.newPage();
		for (const name of ["admin.html", "visitor.html"]) {
			await page.goto(`${origin}${base_path}${name}?design=${design}`, { waitUntil: "load" });
			const found = await page.evaluate(measure_nav);
			const label = `${design} ${width}×${height} ${name}`;
			if (found.layout !== layout) failures.push(`${label} · 메뉴 자리 ${layout} 기대, ${found.layout}`);
			if (nav_width && Math.abs(found.width - nav_width) > 1) failures.push(`${label} · 메뉴 너비 ${nav_width} 기대, ${found.width}`);
			if (layout !== "bar" && found.is_covering) failures.push(`${label} · 메뉴가 본문을 가림`);
			if (found.overflow) failures.push(`${label} · 가로로 넘침`);
		}
		await context.close();
	}
	/* 이름을 바꿔 아무것도 재지 않게 되는 일도 막습니다. */
	for (const [part] of specs) if (!totals[part]) failures.push(`${part}: 잰 것이 하나도 없음(이름이 바뀌었는지 확인)`);

	if (failures.length) {
		console.error(failures.join("\n"));
		process.exitCode = 1;
	} else {
		console.log(`${browser_type.name()}: ${designs.join(", ")} × ${pages.length}화면, 부품 ${Object.values(totals).reduce((sum, count) => sum + count, 0)}개 치수 통과`);
	}
} finally {
	if (browser) await browser.close();
	stop_site();
}
