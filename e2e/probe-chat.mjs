/**
 * Debug probe: speak the first utterance of a fixture and print the Live Chat contents every
 * 400 ms, plus every WebSocket event, so ordering problems in the UI are visible.
 *   node e2e/probe-chat.mjs <fixture.wav> [seconds]
 */
import { chromium } from "playwright-core";
import { resolve } from "node:path";

const wav = process.argv[2];
const seconds = Number(process.argv[3] ?? 30);
const BASE = process.env.BASE_URL ?? "http://localhost:3000";

const browser = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL ?? "msedge",
  args: [
    "--use-fake-ui-for-media-stream",
    "--use-fake-device-for-media-stream",
    `--use-file-for-fake-audio-capture=${resolve(wav)}%noloop`,
    "--autoplay-policy=no-user-gesture-required",
  ],
});
const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
const t0 = Date.now();
const stamp = () => `${((Date.now() - t0) / 1000).toFixed(1).padStart(5)}s`;

page.on("websocket", (ws) =>
  ws.on("framereceived", (f) => {
    if (typeof f.payload !== "string") return;
    try {
      const m = JSON.parse(f.payload);
      if (!["vad", "tts_audio_chunk", "tts_audio"].includes(m.type)) console.log(`${stamp()} WS ← ${m.type}`);
    } catch {
      /* binary */
    }
  }),
);
page.on("request", (r) => {
  if (r.url().includes("/api/session/")) console.log(`${stamp()} HTTP → ${r.method()} ${r.url().split("/api")[1]}`);
});

await page.goto(`${BASE}/order`, { waitUntil: "networkidle" });
await page.waitForSelector("article");
await page.getByRole("button", { name: "Start the microphone" }).click();

let last = "";
for (let i = 0; i < (seconds * 1000) / 400; i++) {
  await page.waitForTimeout(400);
  const bubbles = await page.getByRole("log", { name: "Conversation" }).locator("p.text-\\[13px\\]").allInnerTexts();
  const snapshot = JSON.stringify(bubbles.map((b) => b.slice(0, 40)));
  if (snapshot !== last) {
    console.log(`${stamp()} CHAT ${snapshot}`);
    last = snapshot;
  }
}
await browser.close();
