"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { audioStreamUrl } from "@/lib/env";
import {
  getSpeechRecognitionCtor,
  type SpeechRecognitionLike,
} from "@/lib/speech-recognition";
import { AudioStreamClient } from "@/services/audio-stream-client";
import type { PaymentRequest, RawOrder, RawOrderItem, SupportedLanguage } from "@/types/api";
import type {
  AiResponseEvent,
  OrderUpdateEvent,
  PaymentEvent,
  TranscriptEvent,
} from "@/types/stream";
import { SPEECH_LANG } from "@/features/order/constants";

export type StreamStatus =
  | "idle"
  | "connecting"
  | "listening"
  | "speaking"
  | "processing"
  | "error";

export interface VadState {
  isSpeaking: boolean;
  rms: number;
  bufferDuration: number;
}

export interface StreamTranscript {
  text: string;
  language?: string;
  confidence?: number;
  timestamp: number;
}

/** A turn's result, normalised from the server's `ai_response` / `order_update` events. */
export interface AiResponseData {
  text?: string;
  /** Raw cart lines (may be undefined if the event carried none). */
  orderItems?: RawOrderItem[];
  order: { items: RawOrderItem[]; total: number };
  total?: number;
  order_version?: number;
  action?: string;
  session_id?: string;
  payment?: PaymentRequest | null;
}

export interface UseAudioStreamOptions {
  sessionId?: string | null;
  language?: SupportedLanguage;
  /** Override the WebSocket URL (defaults to `<NEXT_PUBLIC_WS_BASE_URL>/ws/audio-stream`). */
  wsUrl?: string;
  onTranscript?: (data: StreamTranscript) => void;
  onAiResponse?: (data: AiResponseData) => void;
  onOrderUpdate?: (data: AiResponseData) => void;
  onPaymentRequired?: (data: PaymentEvent) => void;
  onError?: (error: { message: string }) => void;
  onSessionCreated?: (sessionId: string) => void;
}

const ZERO_VAD: VadState = { isSpeaking: false, rms: 0, bufferDuration: 0 };

function normalizeOrder(order: RawOrder | undefined, topLevelTotal?: number) {
  const items = order?.items;
  const total = order?.total ?? topLevelTotal;
  return {
    orderItems: items,
    order: {
      items: Array.isArray(items) ? items : [],
      total: Number.isFinite(total as number) ? (total as number) : 0,
    },
    total,
    order_version: order?.order_version,
  };
}

export function useAudioStream(options: UseAudioStreamOptions = {}) {
  const { sessionId: currentSessionId = null, language = "english", wsUrl } = options;

  const [status, setStatus] = useState<StreamStatus>("idle");
  const [isStreaming, setIsStreaming] = useState(false);
  const [vad, setVad] = useState<VadState>(ZERO_VAD);
  const [partialTranscript, setPartialTranscript] = useState("");
  const [finalTranscripts, setFinalTranscripts] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [isTtsPlaying, setIsTtsPlaying] = useState(false);

  const clientRef = useRef<AudioStreamClient | null>(null);
  const liveRecRef = useRef<SpeechRecognitionLike | null>(null);
  const isProcessingRef = useRef(false);
  /**
   * Live captions are only meaningful while the customer is speaking. The browser's
   * recogniser keeps delivering guesses after the utterance ended (and while the reply
   * plays), which left a stale caption on screen; mute them from "processing" until the
   * next "listening".
   */
  const captionsMutedRef = useRef(false);

  // Latest callbacks, so the client (created once per start) never holds stale ones.
  const cbRef = useRef(options);
  useEffect(() => {
    cbRef.current = options;
  });

  // ── live captions from the browser's own recogniser (Whisper stays authoritative) ──

  const startLiveRecognition = useCallback((lang: SupportedLanguage) => {
    liveRecRef.current?.abort();
    liveRecRef.current = null;

    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) return;

    const rec = new Ctor();
    rec.continuous = true;
    rec.interimResults = true;
    rec.maxAlternatives = 1;
    rec.lang = SPEECH_LANG[lang] ?? "en-US";

    rec.onresult = (e) => {
      if (captionsMutedRef.current) return;
      let interim = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const result = e.results[i];
        if (result && !result.isFinal) interim += result[0].transcript;
      }
      if (interim) setPartialTranscript(interim);
    };
    rec.onerror = (e) => {
      if (e.error !== "no-speech" && e.error !== "aborted") {
        console.warn("Live recognition error:", e.error);
      }
    };
    rec.onend = () => {
      if (liveRecRef.current === rec) {
        try {
          rec.start();
        } catch {
          /* already started */
        }
      }
    };

    liveRecRef.current = rec;
    try {
      rec.start();
    } catch (err) {
      console.warn("Failed to start live recognition:", err);
    }
  }, []);

  const stopLiveRecognition = useCallback(() => {
    liveRecRef.current?.abort();
    liveRecRef.current = null;
    setPartialTranscript("");
  }, []);

  useEffect(
    () => () => {
      clientRef.current?.stop();
      clientRef.current = null;
      liveRecRef.current?.abort();
      liveRecRef.current = null;
    },
    [],
  );

  // ── start / stop ──

  const startStreaming = useCallback(async () => {
    clientRef.current?.stop();
    clientRef.current = null;

    setStatus("connecting");
    setError(null);
    setPartialTranscript("");
    setFinalTranscripts([]);
    isProcessingRef.current = false;
    captionsMutedRef.current = false;

    const client = new AudioStreamClient({
      wsUrl: wsUrl ?? audioStreamUrl(),
      sessionId: currentSessionId,
      language,

      onListening: (data) => {
        setStatus("listening");
        setIsStreaming(true);
        isProcessingRef.current = false;
        captionsMutedRef.current = false; // a new turn: captions are live again
        setIsTtsPlaying(false); // reply finished: the mic is open again
        if (data.session_id) cbRef.current.onSessionCreated?.(data.session_id);
      },

      onVad: (data) => {
        setVad({ isSpeaking: data.is_speaking, rms: data.rms, bufferDuration: data.buffer_duration });
        if (!isProcessingRef.current) setStatus(data.is_speaking ? "speaking" : "listening");
      },

      onProcessing: () => {
        setError(null); // a new utterance supersedes an earlier error message
        setStatus("processing");
        isProcessingRef.current = true;
        captionsMutedRef.current = true;
        setPartialTranscript("");
        setVad((prev) => ({ ...prev, isSpeaking: false }));
      },

      onTranscript: (data: TranscriptEvent) => {
        if (!data.text) return;
        const entry: StreamTranscript = {
          text: data.text,
          language: data.language,
          confidence: data.confidence,
          timestamp: Date.now(),
        };
        setPartialTranscript(""); // Whisper replaces the live guess
        setFinalTranscripts((prev) => [...prev, data.text]);
        cbRef.current.onTranscript?.(entry);
      },

      onAiResponse: (data: AiResponseEvent) => {
        const response: AiResponseData = {
          text: data.text,
          ...normalizeOrder(data.order),
          action: data.action,
          session_id: data.session_id,
          payment: data.payment,
        };
        if (data.session_id) cbRef.current.onSessionCreated?.(data.session_id);

        isProcessingRef.current = false; // status returns to "listening" once the reply has played
        cbRef.current.onAiResponse?.(response);

        const payment = data.payment;
        if (payment && ["created", "pending"].includes(String(payment.status ?? "").toLowerCase())) {
          cbRef.current.onPaymentRequired?.({
            type: "payment_required",
            payment,
            session_id: data.session_id,
            order: data.order,
          });
        }
      },

      onOrderUpdate: (data: OrderUpdateEvent) => {
        const response: AiResponseData = {
          text: "",
          ...normalizeOrder(
            data.order ? { ...data.order, order_version: data.order.order_version ?? data.order_version } : undefined,
          ),
          order_version: data.order?.order_version ?? data.order_version,
          action: "order_update",
          session_id: data.session_id,
        };
        if (data.session_id) cbRef.current.onSessionCreated?.(data.session_id);
        cbRef.current.onOrderUpdate?.(response);
      },

      onTtsStart: () => {
        setIsTtsPlaying(true);
        setStatus("processing");
        captionsMutedRef.current = true;
        setPartialTranscript("");
        liveRecRef.current?.abort(); // keep the live captions from hearing the reply
      },

      onTtsEnd: () => {
        // The mic re-opens when the server answers the client's `client_tts_done`
        // with `listening`; only the live captions restart here.
        const rec = liveRecRef.current;
        if (rec) {
          rec.lang = SPEECH_LANG[language] ?? "en-US";
          try {
            rec.start();
          } catch {
            /* already running */
          }
        }
        setIsTtsPlaying(false);
      },

      onPaymentRequired: (data) => cbRef.current.onPaymentRequired?.(data),

      onError: (data) => {
        setError(data.message);
        setStatus("error");
        isProcessingRef.current = false;
        setIsTtsPlaying(false);
        cbRef.current.onError?.(data);
      },

      onStopped: () => {
        setIsStreaming(false);
        setStatus((prev) => (prev === "error" ? prev : "idle"));
        isProcessingRef.current = false;
        setIsTtsPlaying(false);
        setVad(ZERO_VAD);
      },
    });

    clientRef.current = client;

    try {
      await client.start();
      startLiveRecognition(language);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to start streaming";
      setError(message);
      setStatus("error");
      setIsStreaming(false);
      cbRef.current.onError?.({ message });
    }
  }, [currentSessionId, language, wsUrl, startLiveRecognition]);

  const stopStreaming = useCallback(() => {
    clientRef.current?.stop();
    clientRef.current = null;

    setIsStreaming(false);
    setStatus("idle");
    isProcessingRef.current = false;
    setVad(ZERO_VAD);
    stopLiveRecognition();
  }, [stopLiveRecognition]);

  const cancelCurrent = useCallback(() => clientRef.current?.cancel(), []);

  return {
    status,
    isStreaming,
    vad,
    partialTranscript,
    finalTranscripts,
    error,
    isTtsPlaying,
    startStreaming,
    stopStreaming,
    cancelCurrent,
  };
}
