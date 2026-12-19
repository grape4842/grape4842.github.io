import { spawn } from "node:child_process";
import { setTimeout as delay } from "node:timers/promises";
import { createRequire } from "node:module";
import { readFile } from "node:fs/promises";
import { chromium, firefox, webkit } from "playwright";

const require = createRequire(import.meta.url);
const axeSource = await readFile(require.resolve("axe-core/axe.min.js"), "utf8");
const server = spawn("npm", ["run", "preview", "--", "--host", "127.0.0.1", "--port", "4173", "--strictPort"], {
  cwd: process.cwd(),
  stdio: "ignore",
  shell: process.platform === "win32",
});
const baseUrl = "http://127.0.0.1:4173/";
const engines = [
  ["chromium", chromium],
  ["firefox", firefox],
  ["webkit", webkit],
];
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
  { name: "mobile-320", width: 320, height: 844, fontScale: 1 },
  { name: "tablet-640-text-200", width: 640, height: 900, fontScale: 2 },
  { name: "desktop-1280", width: 1280, height: 900, fontScale: 1 },
];
let activeBrowser;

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

async function scanState(page, label, failures, warnings) {
  // Contrast/layout audits must inspect settled states, not intermediate transition frames.
  await page.evaluate(() => {
    if (!document.getElementById("a11y-test-settled-styles")) {
      const style = document.createElement("style");
      style.id = "a11y-test-settled-styles";
      style.textContent = "*, *::before, *::after { animation: none !important; transition: none !important; scroll-behavior: auto !important; }";
      document.head.append(style);
    }
    for (const animation of document.getAnimations({ subtree: true })) {
      try {
        animation.finish();
      } catch {
        // Some infinite or non-finishable animations are left untouched.
      }
    }
  });
  await page.waitForTimeout(50);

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
    failures.push(`${label}: horizontal page overflow (${dimensions.scrollWidth}px > ${dimensions.clientWidth}px); offenders=${JSON.stringify(offenders)}`);
    await page.screenshot({ path: `a11y-overflow-${label.replace(/[^a-z0-9-]/gi, "-")}.png`, fullPage: true });
  }

  await page.addScriptTag({ content: axeSource });
  const report = await page.evaluate(async () => window.axe.run(document, {
    runOnly: {
      type: "tag",
      values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"],
    },
  }));
  for (const violation of report.violations) {
    const summary = `${label}: [${violation.impact}] ${violation.id} — ${violation.help} (${violation.nodes.length} node(s))`;
    const sample = await Promise.all(violation.nodes.map(async (node) => {
      const selector = node.target[0];
      const computed = await page.evaluate((target) => {
        const element = target ? document.querySelector(target) : null;
        if (!element) return null;
        const style = getComputedStyle(element);
        const parentStyle = element.parentElement ? getComputedStyle(element.parentElement) : null;
        const root = document.documentElement;
        return {
          color: style.color,
          backgroundColor: style.backgroundColor,
          backgroundImage: style.backgroundImage,
          parentBackground: parentStyle?.backgroundColor ?? null,
          rootColorScheme: getComputedStyle(root).colorScheme,
          rootTheme: root.dataset.theme ?? null,
          rootMatchesDark: root.matches('html[data-theme="dark"]'),
          headerCount: document.querySelectorAll(".app_header").length,
          navCount: document.querySelectorAll(".app_nav").length,
          closestHeader: Boolean(element.closest(".app_header")),
          closestNav: Boolean(element.closest(".app_nav")),
          navDarkSelectorMatches: element.matches('html[data-theme="dark"] .app_header .btn_small'),
          inlineBackground: element.style.backgroundColor || element.style.background || null,
          uiSurface: getComputedStyle(root).getPropertyValue("--ui-color-surface-container").trim(),
          uiSurfaceHigh: getComputedStyle(root).getPropertyValue("--ui-color-surface-container-high").trim(),
          legacySurfaceHigh: getComputedStyle(root).getPropertyValue("--surface_container_high").trim(),
          uiText: getComputedStyle(root).getPropertyValue("--ui-color-on-surface").trim(),
        };
      }, selector);
      return `${selector} ${JSON.stringify(computed)} ${node.failureSummary ?? ""}`;
    }));
    const message = `${summary}; ${sample.join(" | ")}`;
    await page.screenshot({ path: `a11y-violation-${label.replace(/[^a-z0-9-]/gi, "-")}.png`, fullPage: true });
    if (violation.impact === "critical" || violation.impact === "serious") failures.push(message);
    else warnings.push(message);
  }
}

try {
  await waitForServer();
  const failures = [];
  const warnings = [];
  let scanned = 0;

  for (const [engineName, engine] of engines) {
    activeBrowser = await engine.launch({ headless: true, args: engineName === "chromium" ? ["--no-sandbox"] : [] });
    const page = await activeBrowser.newPage();

    for (const [routeName, hash] of routes) {
      for (const viewport of viewports) {
        for (const theme of ["light", "dark"]) {
          await page.setViewportSize({ width: viewport.width, height: viewport.height });
          await page.goto(`${baseUrl}${hash}`, { waitUntil: "networkidle" });
          await page.evaluate(({ themeName, scale }) => {
            document.documentElement.dataset.theme = themeName;
            document.documentElement.style.colorScheme = themeName;
            document.documentElement.style.setProperty("--font_scale", String(scale));
          }, { themeName: theme, scale: viewport.fontScale });
          await page.waitForTimeout(150);

          if (!(await page.locator("main h1, h1").first().count())) {
            failures.push(`${engineName} / ${routeName}: page heading missing`);
          }

          const label = `${engineName} / ${routeName} / ${viewport.name} / ${theme}`;
          await scanState(page, label, failures, warnings);
          scanned += 1;

          // The skip link must be the first keyboard stop and move focus to main content.
          if (routeName === "home" && viewport.name === "desktop-1280" && theme === "light") {
            await page.goto(baseUrl, { waitUntil: "networkidle" });
            await page.keyboard.press("Tab");
            const firstFocus = await page.evaluate(() => document.activeElement?.className ?? "");
            if (firstFocus !== "skip_link") failures.push(`${engineName}: skip link is not the first keyboard focus target (${firstFocus})`);
            await page.keyboard.press("Enter");
            const mainFocused = await page.evaluate(() => document.activeElement?.id === "main");
            if (!mainFocused) failures.push(`${engineName}: skip link did not move focus to main content`);
          }

          // Audit the self-registration and lookup flows, not only their entry screen.
          if (routeName === "pass" && viewport.name === "mobile-320" && theme === "light") {
            await page.locator(".onboard_choice").first().click().catch(() => {});
            await page.waitForTimeout(100);
            if (await page.locator("#wizard_heading").count()) {
              await scanState(page, `${label} / registration-consent`, failures, warnings);
              scanned += 1;
            }
            await page.goto(`${baseUrl}#pass`, { waitUntil: "networkidle" });
            const choices = page.locator(".onboard_choice");
            if (await choices.count() > 1) {
              await choices.nth(1).click();
              await page.waitForTimeout(100);
              await scanState(page, `${label} / pass-lookup`, failures, warnings);
              scanned += 1;
            }
          }

          // Audit the scanner registration wizard's initial consent step.
          if (routeName === "scanner" && viewport.name === "mobile-320" && theme === "light") {
            const registerButton = page.getByRole("button", { name: /처음 오신 분 등록/ });
            if (await registerButton.count()) {
              await registerButton.click();
              await page.waitForTimeout(100);
              await scanState(page, `${label} / registration-consent`, failures, warnings);
              scanned += 1;
            }
          }

          // Audit the revealed theme editor and native confirmation dialog.
          if (routeName === "admin-branding" && viewport.name === "mobile-320" && theme === "light") {
            const addTheme = page.getByRole("button", { name: "새 테마 추가" });
            if (await addTheme.count()) {
              await addTheme.click();
              await page.waitForTimeout(150);
              await scanState(page, `${label} / theme-editor`, failures, warnings);
              scanned += 1;
            }
            await page.goto(`${baseUrl}#admin-branding`, { waitUntil: "networkidle" });
            const resetButton = page.getByRole("button", { name: "데모 데이터 처음 상태로 되돌리기" });
            if (await resetButton.count()) {
              await resetButton.click();
              await page.waitForTimeout(100);
              await scanState(page, `${label} / reset-dialog`, failures, warnings);
              scanned += 1;
            }
          }
        }
      }
    }
    await activeBrowser.close();
    activeBrowser = undefined;
  }

  console.log(`Cross-browser WCAG 2.2 AA smoke test: ${scanned} page states scanned across Chromium, Firefox, and WebKit.`);
  console.log(`Blocking findings: ${failures.length}; moderate/minor warnings: ${warnings.length}.`);
  for (const warning of warnings) console.warn(`WARNING: ${warning}`);
  for (const failure of failures) console.error(`FAIL: ${failure}`);
  if (failures.length) process.exitCode = 1;
} finally {
  if (activeBrowser) await activeBrowser.close();
  server.kill("SIGTERM");
}
