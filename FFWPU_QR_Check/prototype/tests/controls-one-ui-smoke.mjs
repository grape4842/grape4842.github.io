import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, resolve, sep } from "node:path";
import { chromium } from "playwright";

const root = resolve(process.cwd(), "prototype");
const mime = {
	".html": "text/html; charset=utf-8",
	".css": "text/css; charset=utf-8",
	".js": "text/javascript; charset=utf-8",
	".json": "application/json; charset=utf-8",
	".svg": "image/svg+xml"
};

const server = createServer(async (request, response) => {
	try {
		const pathname = decodeURIComponent(new URL(request.url, "http://localhost").pathname);
		const file = resolve(root, "." + pathname);
		if (file !== root && !file.startsWith(root + sep)) {
			response.writeHead(403).end("Forbidden");
			return;
		}
		const body = await readFile(file);
		response.writeHead(200, { "content-type": mime[extname(file)] || "application/octet-stream" });
		response.end(body);
	} catch {
		response.writeHead(404).end("Not found");
	}
});

const cases = [
	{ page: "visitor.html", selector: 'input[name="find_method"]', width: 24, height: 24 },
	{ page: "visitor.html", selector: "#new_consent", width: 24, height: 24 },
	{ page: "scanner.html", selector: 'input[name="scan_mode"]', width: 24, height: 24 },
	{ page: "scanner.html", selector: "#auto_mode_toggle", width: 56, height: 32 },
	{ page: "scanner.html", selector: "#sound_toggle", width: 56, height: 32 },
	{ page: "scanner.html", selector: "#consent_checkbox", width: 24, height: 24 },
	{ page: "admin.html", selector: 'input[name="logo_type"]', width: 24, height: 24 },
	{ page: "admin.html", selector: 'input[name="masking"]', width: 24, height: 24 },
	{ page: "settings_language.html", selector: 'input[name="language"]', width: 24, height: 24 },
	{ page: "settings_theme.html", selector: 'input[name="theme"]', width: 24, height: 24 },
	{ page: "settings_font_family.html", selector: 'input[name="font_family"]', width: 24, height: 24 },
	{ page: "settings_access.html", selector: "#auto_open_pass", width: 56, height: 32 },
	{ page: "field.html", selector: "#big_text", width: 56, height: 32 },
	{ page: "demo-open.html#settings", selector: "#reduce_motion", width: 56, height: 32 }
];


const targetCases = [
	{ page: "admin.html", selector: '.field label:has(> input[name="masking"])', minHeight: 44 }
];

let browser;
try {
	await new Promise((resolveListen, reject) => {
		server.once("error", reject);
		server.listen(0, "127.0.0.1", resolveListen);
	});
	const address = server.address();
	browser = await chromium.launch({ headless: true });
	const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
	const failures = [];

	for (const test of cases) {
		await page.goto(`http://127.0.0.1:${address.port}/${test.page}`, { waitUntil: "load" });
		const locator = page.locator(test.selector).first();
		const count = await page.locator(test.selector).count();
		if (!count) {
			failures.push(`${test.page} ${test.selector}: control not found`);
			continue;
		}
		const size = await locator.evaluate((element) => {
			const style = getComputedStyle(element);
			return { width: Math.round(parseFloat(style.width)), height: Math.round(parseFloat(style.height)) };
		});
		if (size.width !== test.width || size.height !== test.height) {
			failures.push(`${test.page} ${test.selector}: expected ${test.width}×${test.height}px, got ${size.width}×${size.height}px`);
		}
	}


	for (const test of targetCases) {
		await page.goto(`http://127.0.0.1:${address.port}/${test.page}`, { waitUntil: "load" });
		const locator = page.locator(test.selector).first();
		if (!(await page.locator(test.selector).count())) {
			failures.push(`${test.page} ${test.selector}: touch target not found`);
			continue;
		}
		const height = await locator.evaluate((element) => Math.round(parseFloat(getComputedStyle(element).minBlockSize)));
		if (height < test.minHeight) {
			failures.push(`${test.page} ${test.selector}: expected at least ${test.minHeight}px target height, got ${height}px`);
		}
	}

	if (failures.length) {
		console.error(failures.join("\n"));
		process.exitCode = 1;
	} else {
		console.log(`Passed ${cases.length} One UI radio/checkbox geometry checks and ${targetCases.length} touch-target checks.`);
	}
} finally {
	if (browser) await browser.close();
	server.close();
}
