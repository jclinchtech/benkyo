import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";

const BASE_URL = process.env.QA_BASE_URL ?? "http://127.0.0.1:3000";
const OUT_DIR = path.resolve(process.cwd(), "screenshots");

const ROUTES = [
  { name: "home", path: "/" },
  { name: "dashboard", path: "/dashboard" },
  { name: "onboarding", path: "/onboarding" },
  { name: "learn-path", path: "/learn" },
  { name: "lesson-day-1", path: "/learn/1" },
  { name: "lesson-day-7-open", path: "/learn/7" },
  { name: "kana-lab", path: "/kana" },
  { name: "review", path: "/review" },
  { name: "billing", path: "/billing" },
  { name: "auth", path: "/auth" },
  { name: "admin", path: "/admin" },
];

const VIEWPORTS = [
  { label: "desktop", width: 1366, height: 900 },
  { label: "mobile", width: 390, height: 844 },
];

function resolveExecutablePath() {
  const defaultPath = chromium.executablePath();
  if (fs.existsSync(defaultPath)) return defaultPath;
  const cacheRoot = path.join(process.env.LOCALAPPDATA ?? "", "ms-playwright");
  if (fs.existsSync(cacheRoot)) {
    const dirs = fs
      .readdirSync(cacheRoot)
      .filter((d) => d.startsWith("chromium-"))
      .sort()
      .reverse();
    for (const dir of dirs) {
      const candidate = path.join(cacheRoot, dir, "chrome-win64", "chrome.exe");
      if (fs.existsSync(candidate)) return candidate;
    }
  }
  return undefined;
}

async function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const executablePath = resolveExecutablePath();
  console.log("Launching browser:", executablePath ?? "default");
  const browser = await chromium.launch({
    ...(executablePath ? { executablePath } : {}),
    headless: true,
    args: ["--disable-gpu", "--no-sandbox"],
  });
  const failures = [];

  try {
    for (const vp of VIEWPORTS) {
      console.log(`Viewport ${vp.label} (${vp.width}x${vp.height})`);
      const context = await browser.newContext({
        viewport: { width: vp.width, height: vp.height },
      });
      const page = await context.newPage();
      const consoleErrors = [];
      page.on("console", (msg) => {
        if (msg.type() === "error") consoleErrors.push(msg.text());
      });
      page.on("response", (res) => {
        if (res.status() >= 400) {
          consoleErrors.push(`HTTP ${res.status()} at ${res.url()}`);
        }
      });

      for (const route of ROUTES) {
        console.log(`Visiting ${route.path} [${vp.label}]`);
        await page.goto(`${BASE_URL}${route.path}`, { waitUntil: "domcontentloaded", timeout: 25000 });
        await page.waitForTimeout(350);
        const overflow = await page.evaluate(() => {
          return document.documentElement.scrollWidth > window.innerWidth;
        });
        if (overflow) {
          failures.push(`Horizontal overflow detected on ${route.path} at ${vp.label}`);
        }
        const outFile = path.join(OUT_DIR, `${route.name}-${vp.label}.png`);
        await page.screenshot({ path: outFile, fullPage: false, animations: "disabled", timeout: 15000 });
      }

      if (consoleErrors.length > 0) {
        failures.push(`Console errors (${vp.label}): ${consoleErrors.join(" | ")}`);
      }
      await context.close();
    }
  } finally {
    await Promise.race([browser.close(), new Promise((resolve) => setTimeout(resolve, 3000))]);
  }

  if (failures.length > 0) {
    console.error("QA failures:\n" + failures.join("\n"));
    process.exit(1);
  }
  console.log("Screenshot QA passed with zero overflow and zero console errors.");
  process.exit(0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
