<p align="center">
  <img src="docs/images/banner.png" alt="QuickServe: AI that listens, service that delivers" width="100%">
</p>

# QuickServe Frontend

**The web app for QuickServe, a voice-first restaurant ordering assistant.** Customers speak
their order (English, हिन्दी, मराठी or Hinglish), watch the cart fill in as they talk, hear
the assistant answer, and pay with a UPI QR code. No kiosk to tap, nothing to type.

[![CI](https://github.com/anishvkalbhor/quickserve-frontend/actions/workflows/ci.yml/badge.svg)](https://github.com/anishvkalbhor/quickserve-frontend/actions/workflows/ci.yml)
![Next.js 15](https://img.shields.io/badge/Next.js-15-black)
![React 19](https://img.shields.io/badge/React-19-61DAFB)
![TypeScript strict](https://img.shields.io/badge/TypeScript-strict-3178C6)
![Tailwind CSS 4](https://img.shields.io/badge/Tailwind-4-38BDF8)

| | |
|---|---|
| **Live app** | <https://quickserve-mu.vercel.app> (voice ordering: [/order](https://quickserve-mu.vercel.app/order)) |
| **Backend repo** | [quickserve-backend](https://github.com/anishvkalbhor/quickserve-backend) (FastAPI, speech recognition, order engine) |
| **Live API** | <https://quickserve-api-19k4.onrender.com> |

> The live backend runs on a free instance that sleeps after 15 minutes without traffic. If
> the menu does not appear straight away, give it about a minute to wake up.

<p align="center">
  <img src="docs/images/landing.png" alt="Landing page" width="49%">
  <img src="docs/images/order-screen.png" alt="Voice ordering screen" width="49%">
</p>

---

## Contents

- [Features](#features)
- [How it works](#how-it-works)
- [Run it locally](#run-it-locally)
- [Configuration](#configuration)
- [Project structure](#project-structure)
- [Design system](#design-system)
- [Testing](#testing)
- [Deployment](#deployment)
- [Browser support and known limitations](#browser-support-and-known-limitations)

## Features

**Landing page (`/`)**: hero with an animated product preview, how it works, features,
supported languages, about, and a call to action. Responsive, and respects reduced motion.

**Voice ordering screen (`/order`)**:
- **Talk to order.** Tap the mic, or say "hello" / "hey" hands-free in Chrome/Edge. Audio
  streams live to the backend; the assistant replies out loud.
- **Live chat.** What you said and what the assistant answered. In Chrome/Edge, a
  *live preview* caption shows your words while you are still speaking.
- **Cart that builds as you speak**, with quantities, prices, tax and total. Stale or duplicate
  updates are ignored (the cart is versioned).
- **Digital menu** with category filters and "based on your order" suggestions.
- **Language selector**: English, Hindi, Marathi.
- **Checkout.** Say "confirm order" and a payment sheet opens with the order summary and a UPI
  QR code (mock mode: "I have paid" simulates payment). After paying, the screen resets for
  the next customer.
- **Mobile layout** with a sticky cart bar.

## How it works

The frontend is a thin, typed client. Speech recognition, order understanding, speech
synthesis and payments all happen in the backend.

```
            ┌──────────────── browser ────────────────┐
 microphone ─▶ services/audio-stream-client             │   16 kHz 16-bit PCM, 100 ms chunks
            │     (WebSocket + mic capture + playback) ─┼──────────────▶  wss://<api>/ws/audio-stream
            │                                           │                   backend: end of sentence
            │  hooks/use-audio-stream  ◀────────────────┼── events ────     → Whisper → order engine
            │     normalises events, mic/caption state  │   transcript       → Edge TTS
            │                                           │   order_update
            │  features/order/hooks/use-order-controller│   ai_response
            │     cart · session · payment · next guest │   tts_audio
            │                                           │   payment_required
            │  order-screen.tsx                         │
            │     ControlPanel · LiveChat · MenuPanel ·  │   REST (lib/api.ts):
            │     OrderPanel · PaymentSheet             ─┼──────────────▶  /api/menu, /api/chat,
            └───────────────────────────────────────────┘                  /api/payment/...
```

A spoken turn, step by step:

1. **Start.** The page opens a WebSocket to `/ws/audio-stream` and sends `start` (session id, language).
2. **Speak.** Microphone audio is streamed continuously. The backend detects the pause at the
   end of a sentence (0.8 s), transcribes it and sends `transcript`.
3. **Update.** `order_update` replaces the cart and `ai_response` adds the assistant's reply
   to the chat.
4. **Listen to the reply.** `tts_start` pauses the mic, so the app doesn't hear itself.
   The reply MP3 arrives (`tts_audio`) and plays. The client then sends `client_tts_done`
   and the mic is live again.
5. **Pay.** On "confirm order" the backend sends `payment_required`. The payment sheet loads
   or creates the payment (`/api/payment/...`) and shows the QR code. In mock mode,
   "I have paid" confirms it. The order is then complete and the screen resets.

The full message reference is in the backend repo:
[`docs/websocket-protocol.md`](https://github.com/anishvkalbhor/quickserve-backend/blob/main/docs/websocket-protocol.md).

## Run it locally

### Prerequisites

- **Node.js 20.9 or newer** (developed on 22) and npm
- The **[backend](https://github.com/anishvkalbhor/quickserve-backend#run-it-locally)** running
  locally (default `http://localhost:8001`), with its menu loaded. Its README walks through it:
  Python 3.11, MongoDB, and a free Groq key for voice.
- A browser with a microphone. Chrome or Edge give the extra live captions and wake word.

> Pointing a local frontend at the **live** API does not work out of the box: the API only
> accepts requests from the origins in its `CORS_ORIGINS`, which lists the deployed site.

### Steps

```bash
git clone https://github.com/anishvkalbhor/quickserve-frontend.git
cd quickserve-frontend
npm install
cp .env.example .env.local        # Windows: copy .env.example .env.local
npm run dev                       # http://localhost:3000
```

Open <http://localhost:3000/order>, allow the microphone, and say something like
*"two chicken zinger burgers and a large fries"*. Then *"that's it, confirm order"*.

Voice needs a secure context: `localhost` works; any other host must be HTTPS.

### Scripts

| Script | What it does |
|---|---|
| `npm run dev` | dev server with Turbopack on port 3000 |
| `npm run build` / `npm start` | production build / serve it |
| `npm run typecheck` | `tsc --noEmit` (strict, `noUncheckedIndexedAccess`) |
| `npm run lint` | ESLint (Next core-web-vitals + TypeScript) |
| `npm test` | 159 unit and component tests (no backend, browser or network needed) |
| `npm run check` | typecheck + lint + test |
| `npm run shots` | screenshots of every page at desktop / tablet / mobile into `e2e/output/` |

## Configuration

Only two variables, both **public**. They are compiled into the JavaScript every visitor
downloads, so never put secrets here.

| Variable | Default | Purpose |
|---|---|---|
| `NEXT_PUBLIC_API_BASE_URL` | `http://localhost:8001` | backend HTTP origin |
| `NEXT_PUBLIC_WS_BASE_URL` | derived from the API URL (`http`→`ws`, `https`→`wss`) | backend WebSocket origin; set only if it differs |

Both are read in one place, [`src/lib/env.ts`](src/lib/env.ts). They are fixed at **build
time**: after changing them, rebuild (or redeploy on Vercel).

## Project structure

```
src/
  app/                    routes only; each page is a few lines
    layout.tsx  globals.css (design tokens)  page.tsx (landing)  order/page.tsx  not-found.tsx
  features/
    landing/              header, hero + animated preview, how it works, features, languages,
                          about, CTA band, footer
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
  types/                  api.ts (REST DTOs) · stream.ts (WebSocket events)
public/                   logo, menu images
tests/                    Vitest + Testing Library
e2e/                      real-browser scripts (voice flow, screenshots)
```

**Rules of thumb:** pages compose; features own their UI and logic; `lib/` is pure and
testable without React; only `lib/env.ts` reads the environment and only `lib/api.ts` calls `fetch`.

## Design system

The landing page and the order screen share one visual language, defined once as tokens in
[`globals.css`](src/app/globals.css) (`@theme`) and used as Tailwind utilities
(`bg-brand`, `text-ink`, `border-line`, `shadow-card`...):

| Token | Value | Use |
|---|---|---|
| `brand` / `brand-bright` | `#b60020` / `#e4002b` | primary actions, accents, the mic |
| `canvas` | `#f7f6f6` | page background |
| `panel` | `#f0eeee` | chat and command panels, section backdrops |
| `line`, `line-soft` | `#ecebea`, `#f1f0ef` | borders |
| `ink` / `body` / `muted` / `subtle` | `#1a1c1c` / `#57534e` / `#78716c` / `#a8a29e` | text ladder |
| `tint`, `tint-strong` | `#fff1f2`, `#fde9eb` | soft brand fills |

Patterns: white cards with a 30 px radius and soft shadow, pill chips, `eyebrow` labels (small
uppercase brand red), `font-black` headings with tight tracking, Geist font. One light theme.

**Accessibility:**
- semantic landmarks, a skip link and labelled controls
- the chat is a `role="log"`; status and cart updates use `aria-live`
- dialogs have dialog semantics and close with Escape
- focus rings are visible
- `prefers-reduced-motion` is honoured: scroll reveals degrade to visible content and the hero demo becomes static

## Testing

- **Unit / component (`npm test`, 159 tests):** pure logic, the REST client, the WebSocket
  client (fake socket and fake audio), every order component, the landing page,
  `useAudioStream`, and `useOrderController` with network and stream mocked.
- **Real-browser end to end (`e2e/voice-flow.mjs`):** drives Edge or Chrome through the whole
  journey with a **fake microphone fed from a WAV file**, against a real backend. Speak an
  order → cart fills in at the right prices → spoken reply → "confirm and pay" → payment
  sheet → pay → reset for the next customer.

  ```bash
  # in the backend repo: build the spoken test file (needs internet + ffmpeg)
  python scripts/make_voice_fixture.py order.wav silence:2 \
    "say:I would like two chicken zinger burgers and one large fries please" silence:40 \
    "say:That's it. I would like to confirm and pay." silence:8
  # with the backend (:8001) and frontend (:3000) running:
  node e2e/voice-flow.mjs order.wav
  ```

  Playwright drives the Edge/Chrome already installed, so there is no browser download
  (`BROWSER_CHANNEL=chrome` to switch).

CI ([`.github/workflows/ci.yml`](.github/workflows/ci.yml)) runs typecheck, lint, tests and a
production build on every push and pull request.

## Deployment

The live site is on **Vercel** (Hobby, free), talking to the backend on Render:

1. Vercel → **Add New → Project** → import this repo. Framework preset **Next.js**; defaults for everything else.
2. Add the environment variable for Production and Preview:
   `NEXT_PUBLIC_API_BASE_URL=https://quickserve-api-19k4.onrender.com` (your backend's **https** URL).
3. Deploy. Then add the site's URL (e.g. `https://quickserve-mu.vercel.app`, no trailing path)
   to the backend's `CORS_ORIGINS`.

Every push to `main` redeploys automatically, and other branches get preview URLs.
After changing an environment variable, use **Deployments → ⋯ → Redeploy**, because values
are compiled in. Browsers only allow the microphone on HTTPS and block `ws://` from an HTTPS
page, so both ends must use TLS in production (Vercel and Render provide it).

Backend, database and speech setup:
[backend `docs/deployment.md`](https://github.com/anishvkalbhor/quickserve-backend/blob/main/docs/deployment.md).

## Browser support and known limitations

- **Voice ordering works in every modern browser with a microphone:** transcription happens on the server.
- **Chrome and Edge only:** the instant live-preview captions and the "hello" wake word use the
  browser's `SpeechRecognition`. Elsewhere they are simply absent. The wake word never sends
  audio to the server.
- Microphone capture uses `ScriptProcessorNode` (deprecated but universally supported). Moving
  to an `AudioWorklet` is a planned follow-up.
- The payment sheet closes with Escape but has no focus trap yet.
- The mock QR code is rendered by `api.qrserver.com`, so the payment reference goes to a third
  party. That is fine for demos; use a local QR renderer before real payments.
- Live (non-mock) payments are not wired end to end: the backend has no confirmation webhook yet.

History: v2 rewrite of the original QuickServe frontend.
[MIGRATION_MAP.md](MIGRATION_MAP.md) records what changed.
