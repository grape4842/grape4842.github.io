import { spawn } from "node:child_process";
import { setTimeout as delay } from "node:timers/promises";
import { createRequire } from "node:module";
import { readFile } from "node:fs/promises";
import { chromium } from "playwright";

const require = createRequire(import.meta.url);
const axeSource = await readFile(require.resolve("axe-core/axe.min.js"), "utf8");
const server = spawn("npm", ["run", "preview", "--", "--host", "127.0.0.1", "--port", "4173", "--strictPort"], {
  cwd: process.cwd(),
  stdio: "ignore",
  shell: process.platform === "win32",
});
const baseUrl = "http://127.0.0.1:4173/";
const routes = [
  ["home", ""],
  ["pass", "#pass"],
  ["scanner", "#scanner"],
  ["admin-visitors", "#admin-visitors"],
  ["admin-trash", "#admin-trash"],
  ["admin-fields", "#admin-fields"],
  ["admin-branding", "#admin-branding"],
  ["admin-events", "#admin-events"],
  ["admin-audit", "#admin-audit"],
];
const viewports = [
  { name: "mobile-320", width: 320, height: 844 },
  { name: "desktop-1280", width: 1280, height: 900 },
];
let browser;

async function waitForServer() {
  for (let attempt = 0; attempt < 60; attempt += 1) {
    try {
      const response = await fetch(baseUrl);
      if (response.ok) return;
    } catch {
      // Vite preview is still starting.
    }
    await delay(500);
  }
  throw new Error("Vite preview server did not become ready.");
}

try {
  await waitForServer();
  browser = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
  const page = await browser.newPage();

  const failures = [];
  const warnings = [];
  for (const [routeName, hash] of routes) {
    for (const viewport of viewports) {
      for (const theme of ["light", "dark"]) {
        await page.setViewportSize({ width: viewport.width, height: viewport.height });
        await page.goto(`${baseUrl}${hash}`, { waitUntil: "networkidle" });
        await page.evaluate((value) => {
          document.documentElement.dataset.theme = value;
          document.documentElement.style.colorScheme = value;
        }, theme);
        await page.waitForTimeout(200);
        if (!(await page.locator("main h1, h1").first().count())) {
          failures.push(`${routeName} / ${viewport.name} / ${theme}: page heading missing`);
        }

        const dimensions = await page.evaluate(() => ({
          scrollWidth: document.documentElement.scrollWidth,
          clientWidth: document.documentElement.clientWidth,
        }));
        if (dimensions.scrollWidth > dimensions.clientWidth + 2) {
          const offenders = await page.evaluate(() => Array.from(document.body.querySelectorAll("*")).map((element) => {
            const rect = element.getBoundingClientRect();
            return {
              element: element.tagName.toLowerCase(),
              id: element.id,
              className: typeof element.className === "string" ? element.className : "",
              right: Math.round(rect.right),
              left: Math.round(rect.left),
              width: Math.round(rect.width),
              text: (element.textContent ?? "").trim().replace(/\\s+/g, " ").slice(0, 70),
            };
          }).filter((item) => item.width > 0 && (item.right > window.innerWidth + 2 || item.left < -2))
            .sort((a, b) => b.right - a.right).slice(0, 12));
          failures.push(`${routeName} / ${viewport.name} / ${theme}: horizontal page overflow (${dimensions.scrollWidth}px > ${dimensions.clientWidth}px); offenders=${JSON.stringify(offenders)}`);
          await page.screenshot({ path: `a11y-overflow-${routeName}-${viewport.name}-${theme}.png`, fullPage: true });
        }

        await page.addScriptTag({ content: axeSource });
        const report = await page.evaluate(async () => window.axe.run(document, {
          runOnly: {
            type: "tag",
            values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"],
          },
        }));
        for (const violation of report.violations) {
          const summary = `${routeName} / ${viewport.name} / ${theme}: [${violation.impact}] ${violation.id} — ${violation.help} (${violation.nodes.length} node(s))`;
          const sample = violation.nodes.slice(0, 3).map((node) => node.target.join(" ")).join("; ");
          const message = sample ? `${summary}; target: ${sample}` : summary;
          if (violation.impact === "critical" || violation.impact === "serious") failures.push(message);
          else warnings.push(message);
        }
        await page.evaluate(() => { delete document.documentElement.dataset.theme; });
      }
    }
  }

  console.log(`Axe WCAG 2.2 AA smoke test: ${routes.length * viewports.length * 2} page states scanned.`);
  console.log(`Blocking findings: ${failures.length}; moderate/minor warnings: ${warnings.length}.`);
  for (const warning of warnings) console.warn(`WARNING: ${warning}`);
  for (const failure of failures) console.error(`FAIL: ${failure}`);
  if (failures.length) process.exitCode = 1;
} finally {
  if (browser) await browser.close();
  server.kill("SIGTERM");
}
