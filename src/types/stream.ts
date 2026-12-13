/**
 * Server -> client events of the `/ws/audio-stream` protocol.
 * Reference: quickserve-backend/docs/websocket-protocol.md
 */

import type { PaymentRequest, RawOrder } from "@/types/api";

export type ListeningEvent = { type: "listening"; session_id?: string; ws_session_id?: string };
export type VadEvent = { type: "vad"; is_speaking: boolean; rms: number; buffer_duration: number };
export type ProcessingEvent = { type: "processing" };
export type TranscriptEvent = {
  type: "transcript";
  text: string;
  language?: string;
  confidence?: number;
  message?: string;
};
export type OrderUpdateEvent = {
  type: "order_update";
  order?: RawOrder;
  session_id?: string;
  order_version?: number;
};
export type AiResponseEvent = {
  type: "ai_response";
  text: string;
  order?: RawOrder;
  action?: string;
  session_id?: string;
  payment?: PaymentRequest | null;
  language?: string;
  order_finalized?: boolean;
  error?: string;
};
export type PaymentEvent = {
  type: "payment_required" | "payment_status";
  session_id?: string;
  payment?: PaymentRequest;
  order?: RawOrder;
};
export type TtsStartEvent = { type: "tts_start" };
export type TtsAudioEvent = { type: "tts_audio"; audio: string; format?: string; size?: number };
export type TtsChunkEvent = { type: "tts_audio_chunk"; audio: string; seq: number; format?: string };
export type TtsAudioEndEvent = { type: "tts_audio_end"; format?: string };
export type TtsEndEvent = { type: "tts_end" };
export type StreamStoppedEvent = { type: "stream_stopped" };
export type ServerErrorEvent = { type: "error"; message: string };

export type ServerEvent =
  | ListeningEvent
  | VadEvent
  | ProcessingEvent
  | TranscriptEvent
  | OrderUpdateEvent
  | AiResponseEvent
  | PaymentEvent
  | TtsStartEvent
  | TtsAudioEvent
  | TtsChunkEvent
  | TtsAudioEndEvent
  | TtsEndEvent
  | StreamStoppedEvent
  | ServerErrorEvent;
