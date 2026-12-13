# Migration map: legacy `QuickServe/frontend` → `quickserve-frontend`

Legacy project: `d:\Projects\QuickServe\frontend` (frozen, tag `pre-restructure`).
Status: ✅ migrated · 🔄 redesigned · ❌ dropped (with reason)

## Pages and components

| Legacy | New | Status |
|---|---|---|
| `app/layout.tsx` | `app/layout.tsx` | ✅ One font system (Geist via `next/font`; the legacy loaded fonts twice), real metadata, `lang`, viewport, no forced dark class. |
| `app/page.tsx`, `components/landingpage.tsx`, `FeaturesSection`, `AboutUsSection`, `CTASection`, `NavBar`, `ui/tubelight-navbar`, `ui/ripple` | `features/landing/**` | 🔄 **Redesigned** in the order screen's visual language (see below). |
| `app/order/page.tsx` (1,272 lines, 25 `useState`, 12 effects) | `app/order/page.tsx` + `features/order/**` | ✅ Same look and behaviour, split into components, hooks and pure logic. |
| `hooks/use-audio-stream.ts` | `hooks/use-audio-stream.ts` | ✅ Typed; URL from env; unused outputs removed. |
| `services/audioStreamClient.js` | `services/audio-stream-client.ts` | ✅ TypeScript port, same protocol; injectable socket for tests. |
| order page: `buildFoodFallbackDataUri`, price parsing, image resolution, suggestions, totals | `features/order/lib/*` | ✅ Pure functions with unit tests. |
| order page: payment popup | `features/order/components/payment-sheet.tsx` + `hooks/use-payment-flow.ts` | ✅ |

## Dropped (never imported by the two live pages)

| Legacy | Reason |
|---|---|
| `hooks/use-voice-recorder.ts` (900 lines) and `components/voice/{voice-recorder, voice-order-dashboard, menu-display, VoiceStreamOverlay, order-confirmation}.tsx` | An older REST-based recording flow; only referenced by each other. |
| `components/menu/dynamic-menu-display.tsx`, `components/MicrophoneSVG.tsx`, `components/ui/{ai-voice-input, wavy-background, shape-landing-page}.tsx` | Unused. |
| `public/Screenshot 2025-09-19 124457.png` | A screenshot of **another company's website** (Yum Brands) used as the hero "product shot". Replaced by a live replica of the real UI. |
| `public/{Quickserve.png, github-header-banner.png, file.svg, globe.svg, next.svg, vercel.svg, window.svg}` | Diagram / banner / create-next-app leftovers. |
| deps: `@deepgram/sdk`, `three`, `@types/three`, `gsap`, `simplex-noise`, `react-icons`, `class-variance-authority`, `tailwind-animate`, `tailwindcss-animate`, `tw-animate-css` | No longer imported. |
| root `lib/utils.ts` duplicate, unused shadcn palette, `components.json`, `tailwind.config.js` | Tailwind 4 is configured in CSS; tokens replace the unused palette. |

## Landing page redesign

- **Same language as the order screen:** canvas `#f7f6f6`, white 30 px cards, brand red gradient
  actions, uppercase brand-red eyebrow labels, `font-black` tight headings, Geist. (Legacy: a dark
  `#030303` page with indigo/rose shapes and a different font, so the two pages looked like different products.)
- **Hero shows the real product:** an animated replica of the order screen (speak → assistant
  answers → cart fills in, ₹467 subtotal) built from the same components' markup and the same
  `calculateTotals`, replacing the third-party screenshot.
- **Content corrected.** Removed a "Smart Analytics" feature that does not exist and a CTA paragraph
  copied from a lab-instruments template ("Your laboratory instruments should serve you…"); removed a
  "Contact Support" button that did nothing. Every claim now matches what the app does. No performance
  numbers are claimed.
- New sections: how it works (3 steps), languages with native-script samples, a closing call to action, a footer.
- Responsive from 390 px, mobile menu, skip link, reduced-motion support.

## Behaviour changes and bug fixes

1. **Backend URL is configuration**, not code: `NEXT_PUBLIC_API_BASE_URL` / `NEXT_PUBLIC_WS_BASE_URL`;
   `wss://` when the API is `https://` (legacy always used `ws://host:8000`, which cannot work on HTTPS).
2. **Default backend port 8001** (the v2 backend).
3. **Wake word matched substrings**, so "they want a burger" (contains "hey") started the microphone.
   Now whole-word matching.
4. **Duplicate chat bubble:** the legacy page rendered the latest spoken line a second time after the
   assistant's reply. Removed.
5. **Stale live captions:** the browser recogniser kept producing guesses after an utterance ended and
   while the reply played. Captions are muted from "processing" until the next turn.
6. **Mock checkout opened a dead tab** (`checkout.quickserve.local`). In demo mode the sheet now offers only
   "I have paid".
7. **"Payment Complete" flashed for half a second** before the screen reset; it now stays 2.5 s, and the
   mic and wake word stay locked during that window.
8. **Cart lines showed "Chef Special"** (the LLM cart has no category); the category is now resolved from
   the menu, which also improves suggestions.
9. **Menu load failure showed "No items available"**; now an explanatory message with *Try again*.
10. **Error text no longer lingers** after the next utterance; a closed socket no longer hides an error status.
11. **`prefers-reduced-motion` is live** (Framer's hook cached the first answer); scroll reveals are CSS-only and
    cannot hide content when JavaScript or the feature is unavailable.
12. **`session` cached in `localStorage` removed:** the legacy wrote it and deleted it again on mount, so it never
    restored anything.
13. Dead code removed from the stream hook: the unused Audio-element TTS player, the ignored `silenceDuration`
    option (the legacy client never sent it) and several unused return values.
14. Accessibility: labels, roles, `aria-live`, dialog semantics, Escape to close (legacy had none).
15. New: **mobile cart bar** (the cart sits far below a long menu on phones), 404 page, real page titles.

## Requires backend changes (done in quickserve-backend)

- `/api/payment/{session,create,mock-confirm}` routes (ported ahead of the planned Phase 4).
- `mock-confirm` refused unless `PAYMENT_GATEWAY_MODE=mock` (legacy let anyone mark an order paid in live mode).
- CORS allows only configured origins (default `http://localhost:3000`).

## Versions

Kept on the major lines the legacy app used (Next 15, React 19, Tailwind 4, Framer Motion 12, TypeScript 5,
ESLint 9, lucide 0.x) at their latest patch releases, rather than jumping to Next 16 / TypeScript 7 /
ESLint 10 mid-migration. Upgrading is a separate, testable step.
