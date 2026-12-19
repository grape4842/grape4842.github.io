import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, resolve, sep } from "node:path";
import { chromium } from "playwright";

const root = resolve(process.cwd(), "prototype");
const pages = [
	"admin.html",
	"field.html",
	"index.html",
	"scanner.html",
	"server_setup.html",
	"settings.html",
	"settings_access.html",
	"settings_font_family.html",
	"settings_font_size.html",
	"settings_language.html",
	"settings_theme.html",
	"visitor.html",
	"demo-open.html#settings"
];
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
	let controlsChecked = 0;
	let labelsChecked = 0;

	for (const route of pages) {
		await page.goto(`http://127.0.0.1:${address.port}/${route}`, { waitUntil: "load" });
		const controls = await page.locator('input[type="radio"], input[type="checkbox"]').evaluateAll((elements) =>
			elements.map((element) => {
				const style = getComputedStyle(element);
				const labelElements = element.labels ? Array.from(element.labels) : [];
				return {
					type: element.type,
					id: element.id || element.name || "(unnamed)",
					width: Math.round(parseFloat(style.width)),
					height: Math.round(parseFloat(style.height)),
					isSwitch: element.type === "checkbox" && Boolean(element.closest(".field")) && !element.closest(".scanner_consent"),
					labels: labelElements.map((label) => {
						const labelStyle = getComputedStyle(label);
						return {
							minBlockSize: Math.round(parseFloat(labelStyle.minBlockSize)),
							display: labelStyle.display
						};
					})
				};
			})
		);

		for (const control of controls) {
			controlsChecked++;
			const expected = control.isSwitch ? { width: 56, height: 32 } : { width: 24, height: 24 };
			if (control.width !== expected.width || control.height !== expected.height) {
				failures.push(`${route} ${control.id}: expected ${expected.width}×${expected.height}px, got ${control.width}×${control.height}px`);
			}
			if (!control.labels.length) {
				failures.push(`${route} ${control.id}: missing programmatic label`);
				continue;
			}
			for (const label of control.labels) {
				labelsChecked++;
				if (label.minBlockSize < 44) {
					failures.push(`${route} ${control.id}: label touch target min-block-size is ${label.minBlockSize}px (expected ≥44px)`);
				}
			}
		}
	}

	if (failures.length) {
		console.error(failures.join("\n"));
		process.exitCode = 1;
	} else {
		console.log(`Passed: ${controlsChecked} radio/checkbox controls and ${labelsChecked} associated label touch targets across ${pages.length} prototype pages.`);
	}
} finally {
	if (browser) await browser.close();
	server.close();
}
