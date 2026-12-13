/**
 * Real-time voice client: streams the microphone to the backend over a
 * WebSocket and reacts to the server's events.
 *
 * Protocol reference: quickserve-backend/docs/websocket-protocol.md
 *
 *   mic -> 16 kHz mono PCM chunks -> server (VAD -> ASR -> LLM -> TTS)
 *   server events -> callbacks; the spoken reply is played here, and the
 *   microphone is muted until playback ends (echo prevention).
 *
 * Behaviour is a straight port of the legacy JavaScript client; the pure
 * helpers are exported so they can be unit-tested.
 */

import type { SupportedLanguage } from "@/types/api";
import type {
  AiResponseEvent,
  ListeningEvent,
  OrderUpdateEvent,
  PaymentEvent,
  ProcessingEvent,
  ServerEvent,
  TranscriptEvent,
  TtsAudioEvent,
  TtsEndEvent,
  TtsStartEvent,
  VadEvent,
} from "@/types/stream";

export const STREAM_DEFAULTS = {
  sampleRate: 16000,
  channels: 1,
  sampleWidth: 2,
  chunkSize: 4096,
  connectTimeoutMs: 10_000,
  /** Safety net if the server never finishes after `stop` (ASR + LLM + TTS can take a while). */
  stopTimeoutMs: 300_000,
} as const;

const DEFAULT_TTS_VOICE: Record<SupportedLanguage, string> = {
  english: "en-US-AriaNeural",
  hindi: "hi-IN-SwaraNeural",
  marathi: "mr-IN-AarohiNeural",
};

export function defaultTtsVoice(language: SupportedLanguage): string {
  return DEFAULT_TTS_VOICE[language] ?? DEFAULT_TTS_VOICE.english;
}

/** Float samples in [-1, 1] -> 16-bit little-endian PCM (what the server expects). */
export function floatToPcm16(input: Float32Array): Int16Array {
  const out = new Int16Array(input.length);
  for (let i = 0; i < input.length; i++) {
    const s = Math.max(-1, Math.min(1, input[i] ?? 0));
    out[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
  }
  return out;
}

export function base64ToArrayBuffer(base64: string): ArrayBuffer {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes.buffer;
}

export interface AudioStreamCallbacks {
  onListening?: (e: ListeningEvent) => void;
  onVad?: (e: VadEvent) => void;
  onProcessing?: (e: ProcessingEvent) => void;
  onTranscript?: (e: TranscriptEvent) => void;
  onAiResponse?: (e: AiResponseEvent) => void;
  onOrderUpdate?: (e: OrderUpdateEvent) => void;
  onPaymentRequired?: (e: PaymentEvent) => void;
  onTts?: (e: TtsAudioEvent) => void;
  onTtsStart?: (e: TtsStartEvent) => void;
  onTtsEnd?: (e: TtsEndEvent | Record<string, never>) => void;
  onError?: (e: { message: string }) => void;
  onStopped?: () => void;
}

export interface AudioStreamClientOptions extends AudioStreamCallbacks {
  wsUrl: string;
  sessionId?: string | null;
  language?: SupportedLanguage;
  ttsVoice?: string | null;
  sampleRate?: number;
  channels?: number;
  sampleWidth?: number;
  chunkSize?: number;
  connectTimeoutMs?: number;
  stopTimeoutMs?: number;
  /** Override for tests. */
  createWebSocket?: (url: string) => WebSocket;
}

export class AudioStreamClient {
  private readonly opts: Required<
    Pick<
      AudioStreamClientOptions,
      "sampleRate" | "channels" | "sampleWidth" | "chunkSize" | "connectTimeoutMs" | "stopTimeoutMs"
    >
  > &
    AudioStreamClientOptions;

  private ws: WebSocket | null = null;
  private audioContext: AudioContext | null = null;
  private mediaStream: MediaStream | null = null;
  private processor: ScriptProcessorNode | null = null;

  private streaming = false;
  private ttsPlaying = false;
  private waitingForServerDone = false;
  private stopTimer: ReturnType<typeof setTimeout> | null = null;

  sessionId: string | null;

  constructor(options: AudioStreamClientOptions) {
    this.opts = { ...STREAM_DEFAULTS, ...options };
    this.sessionId = options.sessionId ?? null;
  }

  get isStreaming(): boolean {
    return this.streaming;
  }

  get isTtsPlaying(): boolean {
    return this.ttsPlaying;
  }

  async start(): Promise<void> {
    if (this.streaming) {
      console.warn("Already streaming");
      return;
    }
    this.waitingForServerDone = false;

    try {
      await this.connectWebSocket();

      this.mediaStream = await navigator.mediaDevices.getUserMedia({
        audio: {
          sampleRate: this.opts.sampleRate,
          channelCount: this.opts.channels,
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });

      this.audioContext = new AudioContext({ sampleRate: this.opts.sampleRate });
      const source = this.audioContext.createMediaStreamSource(this.mediaStream);
      this.processor = this.audioContext.createScriptProcessor(this.opts.chunkSize, 1, 1);

      this.processor.onaudioprocess = (event) => {
        if (!this.streaming || this.ttsPlaying || this.waitingForServerDone) return;
        if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
        const pcm = floatToPcm16(event.inputBuffer.getChannelData(0));
        this.ws.send(pcm.buffer);
      };

      source.connect(this.processor);
      this.processor.connect(this.audioContext.destination);
      this.streaming = true;
    } catch (error) {
      console.error("Failed to start audio streaming:", error);
      this.cleanup();
      throw error;
    }
  }

  /**
   * Stop capturing and ask the server to finish: it still answers what was
   * already said (ASR + LLM + TTS), so the socket stays open until it says so.
   */
  stop(): void {
    if (!this.streaming && !this.ws) return;

    this.stopAudioCapture();
    this.streaming = false;

    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      try {
        this.ws.send(JSON.stringify({ type: "stop" }));
        this.waitingForServerDone = true;
        this.stopTimer = setTimeout(() => {
          console.warn("Server did not finish after stop; closing");
          this.forceClose();
        }, this.opts.stopTimeoutMs);
      } catch (error) {
        console.error("Error sending stop:", error);
        this.forceClose();
      }
    } else {
      this.forceClose();
    }
  }

  /** Close immediately without waiting for the server. */
  cancel(): void {
    this.forceClose();
  }

  private forceClose(): void {
    this.clearStopTimer();
    this.waitingForServerDone = false;
    this.stopAudioCapture();

    if (this.ws) {
      try {
        this.ws.close();
      } catch {
        /* already closed */
      }
      this.ws = null;
    }

    this.streaming = false;
    this.opts.onStopped?.();
  }

  private clearStopTimer(): void {
    if (this.stopTimer) {
      clearTimeout(this.stopTimer);
      this.stopTimer = null;
    }
  }

  private stopAudioCapture(): void {
    if (this.processor) {
      try {
        this.processor.disconnect();
      } catch {
        /* ignore */
      }
      this.processor = null;
    }
    if (this.mediaStream) {
      this.mediaStream.getTracks().forEach((track) => track.stop());
      this.mediaStream = null;
    }
    if (this.audioContext && this.audioContext.state !== "closed") {
      void this.audioContext.close().catch(() => {});
      this.audioContext = null;
    }
  }

  private cleanup(): void {
    this.stopAudioCapture();
    if (this.ws) {
      try {
        this.ws.close();
      } catch {
        /* ignore */
      }
      this.ws = null;
    }
  }

  private connectWebSocket(): Promise<void> {
    return new Promise((resolve, reject) => {
      const ws = this.opts.createWebSocket
        ? this.opts.createWebSocket(this.opts.wsUrl)
        : new WebSocket(this.opts.wsUrl);
      this.ws = ws;

      ws.onopen = () => {
        const language = this.opts.language ?? "english";
        ws.send(
          JSON.stringify({
            type: "start",
            session_id: this.sessionId,
            language,
            tts_voice: this.opts.ttsVoice || defaultTtsVoice(language),
            config: {
              sample_rate: this.opts.sampleRate,
              channels: this.opts.channels,
              sample_width: this.opts.sampleWidth,
            },
          }),
        );
      };

      ws.onmessage = (event: MessageEvent) => {
        try {
          const data = JSON.parse(String(event.data)) as ServerEvent;
          this.handleMessage(data);
          if (data.type === "listening" && !this.streaming) {
            this.sessionId = data.session_id ?? null;
            resolve();
          }
        } catch (error) {
          console.error("Failed to handle WS message:", error);
        }
      };

      ws.onerror = (error) => {
        console.error("WebSocket error:", error);
        this.opts.onError?.({ message: "WebSocket connection error" });
        reject(error);
      };

      ws.onclose = () => {
        this.clearStopTimer();
        this.streaming = false;
        this.waitingForServerDone = false;
        this.opts.onStopped?.();
      };

      setTimeout(() => {
        if (this.ws === ws && ws.readyState === WebSocket.CONNECTING) {
          ws.close();
          reject(new Error("WebSocket connection timeout"));
        }
      }, this.opts.connectTimeoutMs);
    });
  }

  /** Dispatch one server event. Public so tests can drive it directly. */
  handleMessage(data: ServerEvent): void {
    const o = this.opts;
    switch (data.type) {
      case "listening":
        o.onListening?.(data);
        break;
      case "vad":
        o.onVad?.(data);
        break;
      case "processing":
        o.onProcessing?.(data);
        break;
      case "transcript":
        o.onTranscript?.(data);
        break;
      case "ai_response":
        o.onAiResponse?.(data);
        break;
      case "order_update":
        o.onOrderUpdate?.(data);
        break;
      case "payment_required":
      case "payment_status":
        o.onPaymentRequired?.(data);
        break;

      case "tts_start":
        this.ttsPlaying = true; // mic muted while the reply plays
        o.onTtsStart?.(data);
        break;
      case "tts_audio":
        o.onTts?.(data);
        void this.playTtsAudio(data.audio);
        break;
      case "tts_end": // the server produced no audio: nothing to wait for
        this.ttsPlaying = false;
        o.onTtsEnd?.(data);
        if (this.waitingForServerDone) this.forceClose();
        break;

      case "stream_stopped":
        // Server finished after our `stop`. If a reply is still playing,
        // playTtsAudio closes the connection when it ends.
        if (!this.ttsPlaying) this.forceClose();
        break;

      case "error":
        o.onError?.(data);
        break;

      case "tts_audio_chunk": // progressive chunks are for streaming clients; we play the whole clip
      case "tts_audio_end":
        break;

      default:
        console.warn("Unknown message type:", (data as { type?: string }).type);
    }
  }

  /** Play the spoken reply, then tell the server so it re-opens the mic. */
  async playTtsAudio(base64Audio: string): Promise<void> {
    const finish = () => {
      this.ttsPlaying = false;
      this.opts.onTtsEnd?.({});
      if (this.ws && this.ws.readyState === WebSocket.OPEN) {
        this.ws.send(JSON.stringify({ type: "client_tts_done" }));
      }
      if (this.waitingForServerDone) this.forceClose();
    };

    try {
      const audioCtx = new AudioContext();
      const audioBuffer = await audioCtx.decodeAudioData(base64ToArrayBuffer(base64Audio));
      const node = audioCtx.createBufferSource();
      node.buffer = audioBuffer;
      node.connect(audioCtx.destination);
      node.onended = () => {
        finish();
        void audioCtx.close().catch(() => {});
      };
      node.start();
    } catch (error) {
      console.error("Failed to play TTS audio:", error);
      finish();
    }
  }
}
