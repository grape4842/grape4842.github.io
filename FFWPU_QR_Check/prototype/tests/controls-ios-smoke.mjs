/* iOS 기준 화면 점검: iPhone·iPad 프로필의 WebKit(Safari 엔진)으로 엽니다.
   1) 선택 컨트롤이 iOS 규격인지: 라디오·체크박스 22 × 22, 스위치 64 × 28 (iOS 26·27 Liquid Glass 스위치)
   2) 터치 영역이 44pt 이상인지 (HIG Accessibility: hit targets)
   3) 가로 스크롤이 생기지 않는지, 스크립트 오류가 없는지
   실행: FFWPU_QR_Check 폴더에서 node prototype/tests/controls-ios-smoke.mjs
   다른 엔진으로 비교하려면 TEST_BROWSER=chromium 을 붙입니다. */
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, resolve, sep } from "node:path";
import { webkit, chromium, devices } from "playwright";

/* ../../root/*.css 를 읽으려면 저장소 최상위를 내보내야 합니다. */
const site_root = resolve(process.cwd(), "..");
const base_path = "/FFWPU_QR_Check/prototype/";
const browser_type = process.env.TEST_BROWSER === "chromium" ? chromium : webkit;
const device_names = ["iPhone 16", "iPad (gen 11)"];

const mime_types = {
	".html": "text/html; charset=utf-8",
	".css": "text/css; charset=utf-8",
	".js": "text/javascript; charset=utf-8",
	".json": "application/json; charset=utf-8",
	".svg": "image/svg+xml",
	".png": "image/png",
	".woff2": "font/woff2"
};

const ios_choice = { width: 22, height: 22 };
const ios_switch = { width: 64, height: 28 };

/* 크기 점검: [화면, 선택자, 기대 크기] */
const size_cases = [
	["settings_language.html", 'input[name="language"]', ios_choice],
	["settings_theme.html", 'input[name="theme"]', ios_choice],
	["settings_font_family.html", 'input[name="font_family"]', ios_choice],
	["admin_masking.html", 'input[name="logo_type"]', ios_choice],
	["admin_masking.html", 'input[name="masking"]', ios_choice],
	["scanner.html?screen=register", "#consent_checkbox", ios_choice],
	["scanner.html", "#auto_mode_toggle", ios_switch],
	["scanner.html", "#sound_toggle", ios_switch],
	["settings_access.html", "#auto_open_pass", ios_switch],
	["settings_access.html", "#vibration", ios_switch],
	["settings_font_size.html", "#font_system", ios_switch]
];

/* 터치 영역 점검: [화면, 선택자] — 보이는 요소마다 높이 44px 이상 */
const target_cases = [
	["visitor.html", ".menu_nav a"],
	["scanner.html", "label:has(> #auto_mode_toggle)"],
	["settings_language.html", 'label:has(> input[name="language"])'],
	["settings_access.html", ".settings_switch_row"],
	["admin_login.html", "button:not([hidden])"],
	["calendar.html", ".stamp_tile"]
];

const overflow_pages = [
	"index.html?home=1", "visitor.html", "calendar.html", "scanner.html", "scanner.html?screen=manual", "scanner.html?screen=queue", "scanner.html?screen=register", "field.html",
	"admin.html", "admin_login.html", "admin_accounts.html", "admin_security.html", "settings.html",
	"admin_cancel.html", "admin_absent.html", "admin_change.html", "field_register.html", "find.html", "claim.html", "account.html?app=admin"
];

const server = createServer(async (request, response) => {
	try {
		const pathname = decodeURIComponent(new URL(request.url, "http://localhost").pathname);
		const file = resolve(site_root, "." + pathname);
		if (!file.startsWith(site_root + sep)) {
			response.writeHead(403).end("Forbidden");
			return;
		}
		const body = await readFile(file);
		response.writeHead(200, { "content-type": mime_types[extname(file)] || "application/octet-stream" });
		response.end(body);
	} catch {
		response.writeHead(404).end("Not found");
	}
});

/* 관리자·현장 화면은 로그인 게이트가 있으므로 시연 세션으로 엽니다. */
function start_demo_session() {
	try {
		sessionStorage.setItem("ffwpu_admin_session", JSON.stringify({
			mode: "demo",
			admin: { display_name: "시연 관리자", role: "owner", email: "" },
			last_active: Date.now()
		}));
	} catch (error) {}
}

async function check_device(browser, origin, device_name, failures) {
	const context = await browser.newContext({ ...devices[device_name] });
	await context.addInitScript(start_demo_session);
	/* 운영 API는 허용된 출처(github.io)만 받으므로 로컬·CI에서는 거절됩니다.
	   네트워크에 기대지 않도록 API는 '서버 점검 중'(503)으로 대신 답해, 화면이 서버 없이도 오류 없이 도는지 봅니다. */
	await context.route("https://ffwpu-qr-check-api.grape4842.workers.dev/**", (route) => route.fulfill({
		status: 503,
		contentType: "application/json",
		headers: { "access-control-allow-origin": "*" },
		body: JSON.stringify({ error: { code: "OFFLINE", message: "점검용 응답" } })
	}));
	const page = await context.newPage();
	let current = "";
	page.on("pageerror", (error) => failures.push(`${device_name} ${current}: 스크립트 오류 ${error.message}`));
	const open = async (path) => {
		current = path;
		await page.goto(origin + base_path + path, { waitUntil: "load" });
	};

	for (const [path, selector, expected] of size_cases) {
		await open(path);
		const controls = page.locator(selector);
		if (!(await controls.count())) {
			failures.push(`${device_name} ${path} ${selector}: 컨트롤 없음`);
			continue;
		}
		const size = await controls.first().evaluate((element) => {
			const style = getComputedStyle(element);
			return { width: Math.round(parseFloat(style.width)), height: Math.round(parseFloat(style.height)) };
		});
		if (size.width !== expected.width || size.height !== expected.height) {
			failures.push(`${device_name} ${path} ${selector}: ${expected.width}×${expected.height} 기대, ${size.width}×${size.height}`);
		}
	}

	for (const [path, selector] of target_cases) {
		await open(path);
		const heights = await page.locator(selector).evaluateAll((elements) => elements
			.filter((element) => element.getClientRects().length)
			.map((element) => Math.round(element.getBoundingClientRect().height)));
		if (!heights.length) {
			failures.push(`${device_name} ${path} ${selector}: 터치 영역 없음`);
			continue;
		}
		const smallest = Math.min(...heights);
		if (smallest < 44) failures.push(`${device_name} ${path} ${selector}: 높이 44 이상 기대, ${smallest}`);
	}

	for (const path of overflow_pages) {
		await open(path);
		const extra = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
		if (extra > 0) failures.push(`${device_name} ${path}: 가로 넘침 ${extra}px`);
	}
	await context.close();
}

let browser;
try {
	await new Promise((resolve_listen, reject) => {
		server.once("error", reject);
		server.listen(0, "127.0.0.1", resolve_listen);
	});
	const origin = `http://127.0.0.1:${server.address().port}`;
	browser = await browser_type.launch({ headless: true });
	const failures = [];
	for (const device_name of device_names) await check_device(browser, origin, device_name, failures);

	if (failures.length) {
		console.error(failures.join("\n"));
		process.exitCode = 1;
	} else {
		const total = size_cases.length + target_cases.length + overflow_pages.length;
		console.log(`${browser_type.name()} · ${device_names.join(", ")}: iOS 점검 ${total}개 × ${device_names.length}기기 통과`);
	}
} finally {
	if (browser) await browser.close();
	server.close();
}
