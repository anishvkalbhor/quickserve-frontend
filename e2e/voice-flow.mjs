/**
 * End-to-end: a customer orders by voice in a real browser.
 *
 *   node e2e/voice-flow.mjs <fixture.wav>
 *
 * The browser's microphone is fed from a WAV file (Chromium's fake audio device), so the
 * REAL stack runs: WebSocket -> VAD -> Whisper -> LLM -> TTS -> UI -> payment.
 * Build the WAV with quickserve-backend/scripts/make_voice_fixture.py: speak an order,
 * a long silence (the assistant replies meanwhile), then "that's it, confirm and pay".
 *
 * Needs the backend on :8001 and the frontend on :3000 (see README). Env: BASE_URL,
 * BROWSER_CHANNEL (default msedge), STEP_TIMEOUT_MS (default 120000).
 * Screenshots and a timeline go to e2e/output/.
 */
import { chromium } from "playwright-core";
import { mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";

const wav = process.argv[2];
if (!wav) {
  console.error("usage: node e2e/voice-flow.mjs <fixture.wav>");
  process.exit(2);
}

const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const STEP = Number(process.env.STEP_TIMEOUT_MS ?? 120_000);
const OUT = fileURLToPath(new URL("./output/", import.meta.url));
mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL ?? "msedge",
  args: [
    "--use-fake-ui-for-media-stream", // auto-accept the microphone prompt
    "--use-fake-device-for-media-stream",
    `--use-file-for-fake-audio-capture=${resolve(wav)}%noloop`,
    "--autoplay-policy=no-user-gesture-required",
  ],
});
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
await ctx.grantPermissions(["microphone"], { origin: BASE });
const page = await ctx.newPage();

const t0 = Date.now();
const stamp = () => `${((Date.now() - t0) / 1000).toFixed(1).padStart(6)}s`;
const results = [];
const logs = [];
page.on("pageerror", (e) => logs.push(`PAGEERROR ${e.message}`));
page.on("console", (m) => {
  const text = m.text();
  if (m.type() === "error" || /WebSocket|stream|TTS|payment/i.test(text)) logs.push(`console.${m.type()}: ${text.slice(0, 160)}`);
});
page.on("websocket", (ws) => {
  ws.on("framereceived", (f) => {
    if (typeof f.payload !== "string") return;
    try {
      const msg = JSON.parse(f.payload);
      if (!["vad", "tts_audio_chunk", "tts_audio"].includes(msg.type)) {
        console.log(`${stamp()}  ← ws ${msg.type}${msg.text ? `: ${JSON.stringify(msg.text).slice(0, 90)}` : ""}`);
      }
    } catch {
      /* binary */
    }
  });
});

async function step(name, fn) {
  const started = Date.now();
  try {
    const detail = await fn();
    results.push({ name, ok: true, detail });
    console.log(`${stamp()}  PASS  ${name}${detail ? `  (${detail})` : ""}  [+${((Date.now() - started) / 1000).toFixed(1)}s]`);
    return true;
  } catch (err) {
    results.push({ name, ok: false, detail: err.message.split("\n")[0] });
    console.log(`${stamp()}  FAIL  ${name}: ${err.message.split("\n")[0]}`);
    await page.screenshot({ path: `${OUT}e2e-FAIL-${name.replace(/\W+/g, "-")}.png` }).catch(() => {});
    return false;
  }
}
const shot = (name) => page.screenshot({ path: `${OUT}e2e-${name}.png` });

await page.goto(`${BASE}/order`, { waitUntil: "networkidle" });

let ok = await step("menu loads", async () => {
  await page.waitForSelector("article", { timeout: 15_000 });
  return `${await page.locator("article").count()} items`;
});
await shot("1-ready");

ok = ok && (await step("mic starts and the server is listening", async () => {
  await page.getByRole("button", { name: "Start the microphone" }).click();
  await page.getByRole("status").filter({ hasText: "LISTENING" }).waitFor({ timeout: 20_000 });
  await page.getByRole("button", { name: "Pause the microphone" }).waitFor({ timeout: 5_000 });
}));

ok = ok && (await step("what was said appears in the chat", async () => {
  // (the empty-state hint also mentions "Zinger", so match what Whisper actually heard)
  const log = page.getByRole("log", { name: "Conversation" });
  const heard = log.getByText(/I would like .*Chicken Zinger/i);
  await heard.first().waitFor({ timeout: STEP });
  return (await heard.first().innerText()).slice(0, 70);
}));
await shot("2-heard");

ok = ok && (await step("the cart fills in with the right prices", async () => {
  const order = page.getByRole("complementary", { name: "Your order" });
  await order.getByText("Chicken Zinger Burger").waitFor({ timeout: STEP });
  await order.getByText("Large Fries").waitFor({ timeout: 10_000 });
  const text = await order.innerText();
  const subtotal = /Subtotal\s*₹(\d+)/.exec(text)?.[1];
  if (subtotal !== "467") throw new Error(`expected subtotal ₹467 (2 x 169 + 129), got ${subtotal}\n${text}`);
  return `subtotal ₹${subtotal}, total ₹${/Total Payable\s*₹(\d+)/.exec(text)?.[1]}`;
}));
await shot("3-cart");

ok = ok && (await step("the assistant answers in the chat", async () => {
  const log = page.getByRole("log", { name: "Conversation" });
  await log.getByText(/added/i).first().waitFor({ timeout: 30_000 });
}));

ok = ok && (await step("the spoken reply plays and the mic re-opens", async () => {
  // after playback the client tells the server, which answers 'listening'
  await page.getByRole("status").filter({ hasText: "LISTENING" }).waitFor({ timeout: 45_000 });
}));

ok = ok && (await step("confirming opens the payment sheet", async () => {
  const dialog = page.getByRole("dialog", { name: "QuickServe" });
  await dialog.waitFor({ timeout: STEP + 60_000 });
  const amount = await dialog.getByText(/^INR /).innerText();
  return amount;
}));
await shot("4-payment");

ok = ok && (await step("the microphone is locked while paying", async () => {
  const mic = page.getByRole("button", { name: /microphone/i });
  if (!(await mic.isDisabled())) throw new Error("mic button should be disabled while the payment sheet is open");
}));

ok = ok && (await step("'I have paid' completes the order", async () => {
  await page.getByRole("button", { name: "I have paid" }).click();
  await page.getByText("Payment Complete").waitFor({ timeout: 15_000 });
  return (await page.getByText("Payment Complete").locator("xpath=../..").innerText()).replace(/\s+/g, " ");
}));
await shot("5-paid");

ok = ok && (await step("the screen resets for the next customer", async () => {
  await page.getByText(/Order is empty/).waitFor({ timeout: 15_000 });
  await page.getByText("New Session").waitFor({ timeout: 5_000 }).catch(() => {});
}));
await shot("6-reset");

await step("no uncaught page errors", async () => {
  const bad = logs.filter((l) => l.startsWith("PAGEERROR"));
  if (bad.length) throw new Error(bad.join(" | "));
});

console.log("\n" + results.map((r) => `${r.ok ? "PASS" : "FAIL"}  ${r.name}`).join("\n"));
if (logs.length) console.log("\nbrowser log:\n  " + logs.slice(-12).join("\n  "));
const failed = results.filter((r) => !r.ok).length;
console.log(`\n${results.length - failed}/${results.length} steps passed`);
await browser.close();
process.exit(failed ? 1 : 0);
