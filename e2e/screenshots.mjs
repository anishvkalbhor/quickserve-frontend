/**
 * Screenshots of the landing page and the order screen (desktop + mobile).
 *
 *   npm run build && npm start         # in one terminal (and the backend running)
 *   npm run shots                      # in another
 *
 * Options (env): BASE_URL (default http://localhost:3000), BROWSER_CHANNEL (default msedge;
 * use "chrome" for Chrome). Uses the browser that is already installed: no download.
 * Output: e2e/output/*.png
 */
import { chromium } from "playwright-core";
import { mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";

const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const CHANNEL = process.env.BROWSER_CHANNEL ?? "msedge";
const OUT = fileURLToPath(new URL("./output/", import.meta.url));
mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({ channel: CHANNEL });

async function open(url, viewport, { wait, reducedMotion = "no-preference" } = {}) {
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: 1, reducedMotion });
  const page = await ctx.newPage();
  const problems = [];
  page.on("pageerror", (e) => problems.push(`pageerror: ${e.message}`));
  page.on("console", (m) => m.type() === "error" && problems.push(`console: ${m.text()}`));
  await page.goto(url, { waitUntil: "networkidle" });
  if (wait) await wait(page);
  await page.waitForTimeout(600);
  return { ctx, page, problems };
}

const report = (name, problems) =>
  console.log(`saved ${name}.png`, problems.length ? `(problems: ${problems.join(" | ")})` : "(no console errors)");

const menuLoaded = (page) => page.waitForSelector("article", { timeout: 15000 });
const heroAnswered = (page) =>
  page.waitForSelector("text=Added 2 Chicken Zinger Burgers", { timeout: 15000 }).catch(() => {});

// Full-page captures. Chromium renders these beyond the viewport, so scroll-driven reveals
// never fire; use the reduced-motion state (a supported mode that shows everything) instead.
for (const [name, url, viewport, wait] of [
  ["landing-desktop", `${BASE}/`, { width: 1440, height: 900 }, heroAnswered],
  ["landing-mobile", `${BASE}/`, { width: 390, height: 844 }, undefined],
  ["order-tablet", `${BASE}/order`, { width: 820, height: 1180 }, menuLoaded],
  ["order-mobile", `${BASE}/order`, { width: 390, height: 844 }, menuLoaded],
]) {
  const { ctx, page, problems } = await open(url, viewport, { wait, reducedMotion: "reduce" });
  await page.screenshot({ path: `${OUT}${name}.png`, fullPage: true });
  report(name, problems);
  await ctx.close();
}

// mobile, scrolled like a visitor
{
  const { ctx, page, problems } = await open(`${BASE}/`, { width: 390, height: 844 });
  await page.screenshot({ path: `${OUT}m-1-hero.png` });
  for (const [i, id] of ["how-it-works", "features", "languages", "about"].entries()) {
    await page.evaluate((sel) => document.querySelector(sel)?.scrollIntoView({ block: "start" }), `#${id}`);
    await page.waitForTimeout(900);
    await page.screenshot({ path: `${OUT}m-${i + 2}-${id}.png` });
  }
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await page.waitForTimeout(900);
  await page.screenshot({ path: `${OUT}m-6-end.png` });
  report("m-1..6 (mobile scrolled)", problems);
  await ctx.close();
}

// viewport-sized captures while scrolling: this is what a visitor really sees
{
  const { ctx, page, problems } = await open(`${BASE}/`, { width: 1440, height: 900 }, { wait: heroAnswered });
  await page.screenshot({ path: `${OUT}landing-1-hero.png` });
  for (const [i, id] of ["how-it-works", "features", "languages", "about"].entries()) {
    await page.locator(`#${id}`).scrollIntoViewIfNeeded();
    await page.evaluate((sel) => document.querySelector(sel)?.scrollIntoView({ block: "start" }), `#${id}`);
    await page.waitForTimeout(900); // let the scroll-driven reveal settle
    await page.screenshot({ path: `${OUT}landing-${i + 2}-${id}.png` });
  }
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await page.waitForTimeout(900);
  await page.screenshot({ path: `${OUT}landing-6-footer.png` });
  report("landing-1..6 (scrolled)", problems);
  await ctx.close();
}

{
  const { ctx, page, problems } = await open(`${BASE}/order`, { width: 1440, height: 900 }, { wait: menuLoaded });
  await page.screenshot({ path: `${OUT}order-desktop.png` });
  report("order-desktop", problems);
  await ctx.close();
}

await browser.close();
