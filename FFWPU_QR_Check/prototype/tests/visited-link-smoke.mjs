/* 방문한 링크의 색이 바뀌지 않는지 모든 화면에서 봅니다.
   브라우저는 개인정보 때문에 방문한 링크의 색을 알려 주지 않으므로, CSS의 :visited를 우선순위가 같은 [href]로 바꿔 내려주고
   바꾸기 전 색과 견줍니다. 실행(FFWPU_QR_Check 폴더): node prototype/tests/visited-link-smoke.mjs */
import { readdir } from "node:fs/promises";
import { chromium } from "playwright";
import { base_path, prepare_context, start_site, stop_site } from "./test_site.mjs";

const site = await start_site();
const browser = await chromium.launch();
const pages = (await readdir("prototype")).filter((name) => name.endsWith(".html"));
async function read_colors(as_visited) {
	const context = await browser.newContext({ viewport: { width: 390, height: 844 }, colorScheme: "dark", serviceWorkers: "block" });
	await prepare_context(context);
	await context.route("**/*.css", async (route) => {
		try {
			const response = await route.fetch();
			const css = await response.text();
			await route.fulfill({ response, body: css.replaceAll(":visited", as_visited ? "[href]" : ":not(*)") });
		} catch { /* 화면을 닫는 중에 온 요청 */ }
	});
	const found = {};
	await Promise.all([0, 1, 2, 3, 4, 5].map(async (lane) => {
		const page = await context.newPage();
		for (const name of pages.filter((_, index) => index % 6 === lane)) {
			await page.goto(site + base_path + name, { waitUntil: "load" }).catch(() => {});
			await page.waitForTimeout(250);
			found[name] = await page.evaluate(() => [...document.querySelectorAll("a[href]")].map((link) =>
				[link.className || "(class 없음)", link.getAttribute("href"), getComputedStyle(link).color])).catch(() => []);
		}
	}));
	await context.close();
	return found;
}
const [before, after] = await Promise.all([read_colors(false), read_colors(true)]);
await browser.close();
stop_site();
const changed = new Set();
let count = 0;
for (const name of pages) before[name].forEach(([class_name, href, color], index) => {
	count += 1;
	const next = after[name][index];
	if (next && next[1] === href && next[2] !== color) changed.add(`${class_name}: ${color} → ${next[2]} (${name})`);
});
console.log(`화면 ${pages.length}개, 링크 ${count}개, 방문하면 색이 바뀌는 것 ${changed.size}개`);
[...changed].slice(0, 30).forEach((line) => console.log("-", line));
process.exit(changed.size || !count ? 1 : 0);
