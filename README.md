# QuickServe Frontend

The web app for QuickServe, a voice-first restaurant ordering platform: a marketing
**landing page** and the **voice ordering screen** where a customer speaks their order,
watches the cart build, and pays with a UPI QR code.

Next.js 15 (App Router) · React 19 · TypeScript (strict) · Tailwind CSS 4 · Framer Motion · Vitest.
Talks to the [quickserve-backend](../quickserve-backend) over REST and one WebSocket.

> **Status:** v2 rewrite. See [MIGRATION_MAP.md](MIGRATION_MAP.md) for what changed from the
> legacy `QuickServe/frontend`.

## Quick start

```bash
npm install
cp .env.example .env.local        # Windows: copy .env.example .env.local
npm run dev                       # http://localhost:3000
```

The backend must be running for the order screen (default `http://localhost:8001`; see its README).
Allow the microphone when asked. Voice needs a secure context: `localhost` or HTTPS.

| Script | What it does |
|---|---|
| `npm run dev` | dev server with Turbopack |
| `npm run build` / `npm start` | production build / serve it |
| `npm run typecheck` | `tsc --noEmit` (strict, `noUncheckedIndexedAccess`) |
| `npm run lint` | ESLint (Next core-web-vitals + TypeScript) |
| `npm test` | 159 unit and component tests (no backend, browser or network needed) |
| `npm run check` | typecheck + lint + test |
| `npm run shots` | screenshots of every page at desktop / tablet / mobile into `e2e/output/` |

## Configuration

Only two variables, both public (visible to visitors; never put secrets here):

| Variable | Default | Purpose |
|---|---|---|
| `NEXT_PUBLIC_API_BASE_URL` | `http://localhost:8001` | Backend HTTP origin |
| `NEXT_PUBLIC_WS_BASE_URL` | derived from the API URL (`http`→`ws`, `https`→`wss`) | Backend WebSocket origin |

They are read in one place, [src/lib/env.ts](src/lib/env.ts). The legacy app hard-coded
`localhost:8000` in ten files and built `ws://` URLs by hand.

## Structure

```
src/
  app/                    routes only; each page is a few lines
    layout.tsx  globals.css (design tokens)  page.tsx (landing)  order/page.tsx  not-found.tsx
  features/
    landing/              marketing page: header, hero, animated product preview, how-it-works,
                          features, languages, about, CTA band, footer
    order/
      components/         ControlPanel · LiveChat · CommandsCard · MenuPanel · MenuCard ·
                          OrderPanel · PaymentSheet · MobileCartBar · FoodImage · OrderScreen
      hooks/              use-order-controller (the screen's brain) · use-menu · use-payment-flow ·
                          use-suggestions · use-wake-word · use-clock
      lib/                pure logic: order-mapping, order-math, suggestions, wake-word, fallback-image
      constants.ts
  components/ui/          Logo, Button / ButtonLink (shared by both features)
  hooks/                  use-audio-stream, use-prefers-reduced-motion
  services/               audio-stream-client (WebSocket + microphone + reply playback)
  lib/                    env, api (typed REST client), cn, speech-recognition (typing shim)
  types/                  api.ts (DTOs) · stream.ts (WebSocket events)
tests/  e2e/  docs/
```

**Rule of thumb:** pages compose; features own their UI and logic; `lib/` is pure and testable
without React; only `lib/env.ts` reads the environment and only `lib/api.ts` calls `fetch`.

### How a voice order flows through the code

```
mic ─▶ services/audio-stream-client ──WebSocket──▶ backend (VAD → Whisper → LLM → TTS)
            ▲ typed events (types/stream.ts)               │
            │                                              ▼
   hooks/use-audio-stream  ◀──── ai_response / order_update / payment_required / tts_audio
            │  normalises events, owns mic / captions state
            ▼
   features/order/hooks/use-order-controller
            │  cart (versioned: duplicates ignored) · session · payment sheet · next customer
            ▼
   order-screen.tsx ─▶ ControlPanel · LiveChat · MenuPanel · OrderPanel · PaymentSheet
```

The WebSocket protocol is documented in the backend repo: `docs/websocket-protocol.md`.

## Design system

The landing page and the order screen share one visual language, defined once as tokens in
[`globals.css`](src/app/globals.css) (`@theme`) and used as Tailwind utilities
(`bg-brand`, `text-ink`, `border-line`, `shadow-card`...):

| Token | Value | Use |
|---|---|---|
| `brand` / `brand-bright` | `#b60020` / `#e4002b` | every primary action, accents, the mic |
| `canvas` | `#f7f6f6` | page background |
| `panel` | `#f0eeee` | chat and command panels, section backdrops |
| `line`, `line-soft` | `#ecebea`, `#f1f0ef` | borders |
| `ink` / `body` / `muted` / `subtle` | `#1a1c1c` / `#57534e` / `#78716c` / `#a8a29e` | text ladder |
| `tint`, `tint-strong` | `#fff1f2`, `#fde9eb` | soft brand fills |

Patterns: white cards with 30 px radius and soft shadow, pill chips, `eyebrow` (small uppercase
brand-red labels), `font-black` headings with tight tracking, Geist. One light theme.

Accessibility: semantic landmarks, skip link, labelled controls, `role="log"` chat, `aria-live`
status and cart, dialog semantics with Escape to close, visible focus rings, and `prefers-reduced-motion`
honoured (scroll reveals are CSS-only and degrade to visible content; the hero demo becomes static).

## Testing

- **Unit / component (`npm test`)**: pure logic, the REST client, the WebSocket client (with a fake
  socket and fake audio), every order component, the landing page, `useAudioStream`, and
  `useOrderController` with the network and stream mocked.
- **Real-browser end to end (`e2e/voice-flow.mjs`)**: drives Edge (or Chrome) through the whole
  customer journey with a **fake microphone fed from a WAV file**, against the real backend: speak
  an order → cart fills in at the right prices → spoken reply → "confirm and pay" → payment sheet
  → pay → reset for the next customer.

  ```bash
  # backend repo: build the spoken fixture (needs internet + ffmpeg)
  python scripts/make_voice_fixture.py order.wav silence:2 \
    "say:I would like two chicken zinger burgers and one large fries please" silence:40 \
    "say:That's it. I would like to confirm and pay." silence:8
  # with backend (:8001) and frontend (:3000) running:
  node e2e/voice-flow.mjs order.wav
  ```
  No browser download is needed: Playwright drives the Edge/Chrome already installed
  (`BROWSER_CHANNEL=chrome` to switch). To run it without an OpenRouter key, point the backend at
  the backend repo's `scripts/fake_openrouter.py`.

## Deploying (Vercel or any Node host)

1. Set `NEXT_PUBLIC_API_BASE_URL` to the backend's **https** URL (the WebSocket URL follows as `wss://`).
2. Add the site's origin to the backend's `CORS_ORIGINS`.
3. Browsers only allow the microphone on HTTPS (or localhost), and block `ws://` from an HTTPS page,
   so both ends must be TLS in production.

Reference setup (free): Vercel → import this repo, set
`NEXT_PUBLIC_API_BASE_URL=https://<hf-user>-quickserve-api.hf.space` for Production and Preview,
deploy. `NEXT_PUBLIC_*` values are baked in at build time, so redeploy after changing them.
The backend side (Hugging Face Space, Atlas, Groq) is in the backend repo's `docs/deployment.md`.

CI (`.github/workflows/ci.yml`) runs typecheck, lint, tests and a production build on every
push/PR; Vercel deploys on its own through its Git integration.

## Browser support and known limitations

- **Works everywhere with a microphone:** the voice stream itself (audio is transcribed server-side).
- **Chromium only (Chrome, Edge):** the instant live captions and the hands-free "say hello" wake word
  use the browser's `SpeechRecognition`; without it they are simply absent.
- The microphone capture uses `ScriptProcessorNode` (deprecated but universally supported); moving to
  an `AudioWorklet` is a worthwhile follow-up.
- The payment sheet has Escape-to-close but no focus trap.
- The mock QR code is rendered by `api.qrserver.com`, so the payment reference leaves for a third party.
  Fine for demos; use a local QR renderer before real payments.
- Live (non-mock) payments are not wired end to end: there is no confirmation webhook yet.
