// 이용 방법(guide.html)에 들어가는 화면 사진을 6개 언어로 다시 찍습니다.
// 쓰는 법: Playwright가 있는 곳에서  node prototype/tools/make_guide_shots.mjs (한 언어만: 끝에 fil처럼 적기)
// - 서버에는 아무것도 보내지 않습니다. 이름은 예시이고, QR 값도 등록되지 않은 것이라 비춰도 출석되지 않습니다.
import { chromium } from "playwright";
import http from "node:http";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { extname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const prototype_dir = resolve(fileURLToPath(import.meta.url), "../..");
const repo_dir = resolve(prototype_dir, "../..");
const api_url = "https://ffwpu-qr-check-api.grape4842.workers.dev";
const mime = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".webp": "image/webp", ".jpg": "image/jpeg" };
const names = { ko: "김민준", en: "Maria Santos", ja: "山田 花子", "zh-TW": "王小明", "zh-CN": "王小明", fil: "Maria Santos" };
const relatives = { ko: ["이서연", "김하늘"], en: ["Jose Santos", "Ana Santos"], ja: ["山田 太郎", "山田 さくら"], "zh-TW": ["陳美玲", "王小華"], "zh-CN": ["陈美玲", "王小华"], fil: ["Jose Santos", "Ana Santos"] };
const icons = ["star", "heart", "sun", "moon", "cloud", "tree", "book", "rose", "narcissus", "lily", "azalea", "family-mark", "cheonilguk-mark", "tongil-mark"];
const now = "2026-12-30T11:00:00+09:00";
const attended = ["2026-12-06", "2026-12-13", "2026-12-20", "2026-12-27"];
const shots = [
	{ page: "register.html" },
	{ page: "visitor.html", member: "pending" },
	{ page: "visitor.html", member: "approved" },
	{ page: "place_checkin.html", member: "approved" },
	{ page: "visitor.html", member: "approved", welcome: true },
	{ page: "calendar.html", member: "approved" },
	{ page: "family.html", member: "approved" },
	{ page: "profile_icon.html?app=member", member: "approved" },
	{ page: "home_screen.html", member: "approved" },
	{ page: "find.html" },
	{ page: "settings_font_size.html?app=member", member: "approved" }
];

const server = http.createServer(async (request, response) => {
	try {
		const path = decodeURIComponent(request.url.split("?")[0]);
		const file = resolve(repo_dir, "." + path);
		if (!file.startsWith(repo_dir)) throw new Error("outside");
		const data = await readFile(file);
		response.writeHead(200, { "content-type": mime[extname(file)] || "application/octet-stream" });
		response.end(data);
	} catch {
		response.writeHead(404);
		response.end();
	}
});
await new Promise((done) => server.listen(0, "127.0.0.1", done));
const base = `http://localhost:${server.address().port}/FFWPU_QR_Check/prototype/`;
// 로그인 화면의 카카오·Google 버튼이 나오도록 공개된 앱 번호만 읽어 옵니다.
const social = await fetch(`${api_url}/api/pass/social`).then((r) => r.json()).catch(() => ({}));
async function take(browser, encoder, language, index) {
	const shot = shots[index];
	const context = await browser.newContext({
		viewport: { width: 390, height: 780 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: language === "fil" ? "fil-PH" : language,
		timezoneId: "Asia/Seoul", colorScheme: "light", reducedMotion: "reduce", serviceWorkers: "block",
		userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1"
	});
	const visitor = {
		id: "guide", qr_token: "guide-sample-not-registered", approval_status: shot.member || "approved",
		attendance_count: shot.member === "pending" ? 0 : attended.length, profile_data: { f_name: names[language] }
	};
	const family = relatives[language].map((name, i) => ({ id: "guide" + i, name, is_companion: true }));
	const logs = shot.member === "pending" ? [] : attended.map((day, i) => ({ id: "g" + i, visitor_id: "guide", checked_in_at: `${day}T10:50:00+09:00`, cancelled_at: null }));
	await context.route(/workers\.dev/, (route) => {
		const url = route.request().url();
		const body = url.endsWith("/api/pass/social") ? social
			: url.includes("human-check") ? {}
			: url.includes("change-request") ? { request: null, current: null }
			: url.endsWith("/avatar") ? { icons: icons.map((id) => ({ id, name: id, image: null })), icon: null, color: null, icon_color: null, theme_colors: [] }
			: { visitor, logs, family, visitors: [], requests: [] };
		return route.fulfill({ status: 200, headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*" }, contentType: "application/json", body: JSON.stringify(body) });
	});
	if (shot.member) {
		await context.addInitScript((data) => {
			localStorage.setItem("ffwpu_qr_check_member_v1", JSON.stringify({ device_secret: "guide", data }));
		}, { visitor, logs, family, request: null });
	}
	const page = await context.newPage();
	await page.clock.setFixedTime(new Date(now));
	await page.goto(base + "privacy.html");
	await page.evaluate((value) => { const prefs = load_prefs(); prefs.language = value; save_prefs(prefs); }, language);
	await page.goto(base + shot.page);
	await page.addStyleTag({ content: ".app_switch, #app_switch { display: none !important; }" }); /* 개발용 앱 바꾸기 버튼은 사진에서 뺍니다. */
	await page.evaluate(() => document.fonts.ready);
	await page.waitForTimeout(2000);
	// 이 도구는 오프라인 저장을 막고 찍으므로, 실제 휴대폰에서 나오는 준비 완료 안내로 바꿉니다.
	await page.evaluate(() => {
		const status = document.getElementById("home_screen_status");
		if (status) status.textContent = t("hs_ready");
	});
	if (shot.welcome) {
		await page.evaluate((name) => document.dispatchEvent(new CustomEvent("member_checked_in", { detail: { name, count: 4 } })), names[language]);
		await page.waitForTimeout(1200);
	}
	const png = (await page.screenshot()).toString("base64");
	const webp = await encoder.evaluate(async (source) => {
		const image = new Image();
		image.src = "data:image/png;base64," + source;
		await image.decode();
		const canvas = document.createElement("canvas");
		canvas.width = image.naturalWidth;
		canvas.height = image.naturalHeight;
		canvas.getContext("2d").drawImage(image, 0, 0);
		return canvas.toDataURL("image/webp", 0.82).split(",")[1];
	}, png);
	await mkdir(`${prototype_dir}/img/guide/${language}`, { recursive: true });
	await writeFile(`${prototype_dir}/img/guide/${language}/${index + 1}.webp`, Buffer.from(webp, "base64"));
	await context.close();
}

// 날짜 칸은 브라우저 언어를 따르므로 언어마다 브라우저를 따로 엽니다. 한꺼번에 세 언어씩 찍습니다.
const languages = process.argv[2] ? process.argv[2].split(",") : Object.keys(names);
await Promise.all(Array.from({ length: 3 }, async () => {
	for (let language = languages.shift(); language; language = languages.shift()) {
		const browser = await chromium.launch({ args: [`--lang=${language}`] });
		const encoder = await browser.newPage();
		await Promise.all(shots.map((_, index) => take(browser, encoder, language, index)));
		await browser.close();
	}
}));
server.close();
console.log("화면 사진을 img/guide 에 저장했습니다.");
