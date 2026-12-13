import type { SupportedLanguage } from "@/types/api";

/** Sales tax shown in the order summary (display only; the backend total is pre-tax). */
export const TAX_RATE = 0.08;

export const LANGUAGES: { value: SupportedLanguage; label: string }[] = [
  { value: "english", label: "English" },
  { value: "hindi", label: "Hindi" },
  { value: "marathi", label: "Marathi" },
];

/** BCP-47 tags for the browser's SpeechRecognition (live captions + wake word). */
export const SPEECH_LANG: Record<SupportedLanguage, string> = {
  english: "en-US",
  hindi: "hi-IN",
  marathi: "mr-IN",
};

/** How long the "Payment complete" state stays on screen before the next customer starts. */
export const NEXT_ORDER_DELAY_MS = 2500;
/** Pause before the voice stream restarts for the next customer. */
export const FRESH_SESSION_START_DELAY_MS = 450;
/** Pause between hearing the wake word and opening the stream. */
export const WAKE_START_DELAY_MS = 300;

export const SUGGESTIONS_PER_CATEGORY = 3;
