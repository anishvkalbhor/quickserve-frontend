"use client";

import { useEffect, useRef } from "react";

import { SPEECH_LANG } from "@/features/order/constants";
import { isWakeWord } from "@/features/order/lib/wake-word";
import { getSpeechRecognitionCtor } from "@/lib/speech-recognition";
import type { SupportedLanguage } from "@/types/api";

/**
 * Hands-free start: while `enabled`, the browser's speech recogniser listens
 * for "hello" / "hey" and calls `onWake`. It never sends audio to our server.
 * Does nothing in browsers without SpeechRecognition (e.g. Firefox).
 */
export function useWakeWord({
  enabled,
  language,
  onWake,
}: {
  enabled: boolean;
  language: SupportedLanguage;
  onWake: () => void;
}) {
  const onWakeRef = useRef(onWake);
  useEffect(() => {
    onWakeRef.current = onWake;
  });

  useEffect(() => {
    if (!enabled) return;
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) return;

    const rec = new Ctor();
    rec.continuous = true;
    rec.interimResults = true;
    rec.lang = SPEECH_LANG[language] ?? "en-US";

    let active = true;
    let restartTimer: ReturnType<typeof setTimeout> | undefined;

    rec.onresult = (e) => {
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const result = e.results[i];
        if (result && isWakeWord(result[0].transcript)) {
          active = false;
          try {
            rec.stop();
          } catch {
            /* already stopped */
          }
          onWakeRef.current();
          return;
        }
      }
    };
    rec.onerror = (e) => {
      if (e.error !== "no-speech" && e.error !== "aborted") {
        console.warn("Wake word error:", e.error);
      }
    };
    rec.onend = () => {
      // browsers end continuous recognition on their own now and then: keep listening
      if (!active) return;
      restartTimer = setTimeout(() => {
        if (!active) return;
        try {
          rec.start();
        } catch {
          /* already started */
        }
      }, 500);
    };

    try {
      rec.start();
    } catch {
      /* already started */
    }

    return () => {
      active = false;
      if (restartTimer) clearTimeout(restartTimer);
      try {
        rec.abort();
      } catch {
        /* ignore */
      }
    };
  }, [enabled, language]);
}
