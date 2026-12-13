import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  AudioStreamClient,
  base64ToArrayBuffer,
  defaultTtsVoice,
  floatToPcm16,
  type AudioStreamClientOptions,
} from "@/services/audio-stream-client";
import type { ServerEvent } from "@/types/stream";

// ── test doubles ─────────────────────────────────────────────────────────

class FakeWebSocket {
  static CONNECTING = 0;
  static OPEN = 1;
  static CLOSING = 2;
  static CLOSED = 3;
  static instances: FakeWebSocket[] = [];

  readyState = FakeWebSocket.CONNECTING;
  sent: (string | ArrayBuffer)[] = [];
  onopen: (() => void) | null = null;
  onmessage: ((e: { data: string }) => void) | null = null;
  onerror: ((e: unknown) => void) | null = null;
  onclose: (() => void) | null = null;
  close = vi.fn(() => {
    this.readyState = FakeWebSocket.CLOSED;
    this.onclose?.();
  });

  constructor(public url: string) {
    FakeWebSocket.instances.push(this);
  }
  send(data: string | ArrayBuffer) {
    this.sent.push(data);
  }
  open() {
    this.readyState = FakeWebSocket.OPEN;
    this.onopen?.();
  }
  receive(event: ServerEvent) {
    this.onmessage?.({ data: JSON.stringify(event) });
  }
  json(): Record<string, unknown>[] {
    return this.sent.filter((s): s is string => typeof s === "string").map((s) => JSON.parse(s));
  }
}

type Processor = {
  connect: ReturnType<typeof vi.fn>;
  disconnect: ReturnType<typeof vi.fn>;
  onaudioprocess: ((e: { inputBuffer: { getChannelData: () => Float32Array } }) => void) | null;
};
let processors: Processor[] = [];
let audioContexts: FakeAudioContext[] = [];
let decodeResult: "ok" | "fail" = "ok";

class FakeAudioContext {
  state = "running";
  destination = {};
  close = vi.fn(async () => {
    this.state = "closed";
  });
  constructor(public opts?: { sampleRate?: number }) {
    audioContexts.push(this);
  }
  createMediaStreamSource() {
    return { connect: vi.fn() };
  }
  createScriptProcessor() {
    const p: Processor = { connect: vi.fn(), disconnect: vi.fn(), onaudioprocess: null };
    processors.push(p);
    return p;
  }
  async decodeAudioData() {
    if (decodeResult === "fail") throw new Error("bad audio");
    return {};
  }
  createBufferSource() {
    const node: { buffer: unknown; connect: () => void; onended: (() => void) | null; start: () => void } = {
      buffer: null,
      connect: () => {},
      onended: null,
      start: () => node.onended?.(), // finishes playback immediately
    };
    return node;
  }
}

const trackStop = vi.fn();

beforeEach(() => {
  FakeWebSocket.instances = [];
  processors = [];
  audioContexts = [];
  decodeResult = "ok";
  trackStop.mockClear();
  vi.stubGlobal("WebSocket", FakeWebSocket);
  vi.stubGlobal("AudioContext", FakeAudioContext);
  Object.defineProperty(navigator, "mediaDevices", {
    configurable: true,
    value: { getUserMedia: vi.fn().mockResolvedValue({ getTracks: () => [{ stop: trackStop }] }) },
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

function makeClient(overrides: Partial<AudioStreamClientOptions> = {}) {
  const callbacks = {
    onListening: vi.fn(),
    onVad: vi.fn(),
    onProcessing: vi.fn(),
    onTranscript: vi.fn(),
    onAiResponse: vi.fn(),
    onOrderUpdate: vi.fn(),
    onPaymentRequired: vi.fn(),
    onTts: vi.fn(),
    onTtsStart: vi.fn(),
    onTtsEnd: vi.fn(),
    onError: vi.fn(),
    onStopped: vi.fn(),
  };
  const client = new AudioStreamClient({ wsUrl: "ws://test/ws/audio-stream", ...callbacks, ...overrides });
  return { client, callbacks, ws: () => FakeWebSocket.instances.at(-1)! };
}

/** Start a client and complete the handshake. */
async function startedClient(overrides: Partial<AudioStreamClientOptions> = {}) {
  const ctx = makeClient(overrides);
  const starting = ctx.client.start();
  ctx.ws().open();
  ctx.ws().receive({ type: "listening", session_id: "sess-1", ws_session_id: "w1" });
  await starting;
  return ctx;
}

// ── pure helpers ─────────────────────────────────────────────────────────

describe("helpers", () => {
  it("floatToPcm16 scales, clamps and maps silence to zero", () => {
    const pcm = floatToPcm16(Float32Array.from([0, 1, -1, 0.5, -0.5, 2, -3]));
    expect(Array.from(pcm)).toEqual([0, 32767, -32768, 16383, -16384, 32767, -32768]);
  });

  it("base64ToArrayBuffer decodes bytes", () => {
    const buf = base64ToArrayBuffer(btoa("MP3\x00\xff"));
    expect(Array.from(new Uint8Array(buf))).toEqual([77, 80, 51, 0, 255]);
  });

  it("picks the right default voice per language", () => {
    expect(defaultTtsVoice("english")).toBe("en-US-AriaNeural");
    expect(defaultTtsVoice("hindi")).toBe("hi-IN-SwaraNeural");
    expect(defaultTtsVoice("marathi")).toBe("mr-IN-AarohiNeural");
  });
});

// ── connection ───────────────────────────────────────────────────────────

describe("start", () => {
  it("sends the start message and resolves on the server's 'listening'", async () => {
    const { client, callbacks, ws } = makeClient({ sessionId: "s-old", language: "hindi" });
    const starting = client.start();

    expect(ws().url).toBe("ws://test/ws/audio-stream");
    ws().open();
    expect(ws().json()[0]).toEqual({
      type: "start",
      session_id: "s-old",
      language: "hindi",
      tts_voice: "hi-IN-SwaraNeural",
      config: { sample_rate: 16000, channels: 1, sample_width: 2 },
    });

    ws().receive({ type: "listening", session_id: "s-new" });
    await starting;
    expect(client.sessionId).toBe("s-new");
    expect(client.isStreaming).toBe(true);
    expect(callbacks.onListening).toHaveBeenCalledWith({ type: "listening", session_id: "s-new" });
    expect((navigator.mediaDevices.getUserMedia as ReturnType<typeof vi.fn>)).toHaveBeenCalledTimes(1);
    expect(audioContexts[0]!.opts).toEqual({ sampleRate: 16000 });
  });

  it("honours an explicit voice and defaults to a new session", async () => {
    const { client, ws } = makeClient({ ttsVoice: "en-IN-NeerjaNeural" });
    const starting = client.start();
    ws().open();
    expect(ws().json()[0]).toMatchObject({ session_id: null, language: "english", tts_voice: "en-IN-NeerjaNeural" });
    ws().receive({ type: "listening", session_id: "x" });
    await starting;
  });

  it("rejects with a timeout when the server never answers", async () => {
    vi.useFakeTimers();
    const { client, ws } = makeClient({ connectTimeoutMs: 5000 });
    const outcome = client.start().catch((e: Error) => e);
    await vi.advanceTimersByTimeAsync(5000);
    expect((await outcome)).toMatchObject({ message: "WebSocket connection timeout" });
    expect(ws().close).toHaveBeenCalled();
  });

  it("reports connection errors and rejects", async () => {
    const { client, callbacks, ws } = makeClient();
    const outcome = client.start().catch((e: unknown) => e);
    ws().onerror?.({ type: "error" });
    await outcome;
    expect(callbacks.onError).toHaveBeenCalledWith({ message: "WebSocket connection error" });
    expect(client.isStreaming).toBe(false);
  });

  it("releases everything when the microphone is denied", async () => {
    (navigator.mediaDevices.getUserMedia as ReturnType<typeof vi.fn>).mockRejectedValueOnce(
      new DOMException("Permission denied", "NotAllowedError"),
    );
    const { client, ws } = makeClient();
    const starting = client.start();
    ws().open();
    ws().receive({ type: "listening", session_id: "s" });
    await expect(starting).rejects.toThrow("Permission denied");
    expect(ws().close).toHaveBeenCalled();
    expect(client.isStreaming).toBe(false);
  });

  it("ignores a second start while streaming", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const { client } = await startedClient();
    await client.start();
    expect(FakeWebSocket.instances).toHaveLength(1);
    expect(warn).toHaveBeenCalledWith("Already streaming");
  });
});

// ── microphone audio ─────────────────────────────────────────────────────

describe("audio capture", () => {
  const feed = (samples: number[]) =>
    processors[0]!.onaudioprocess!({ inputBuffer: { getChannelData: () => Float32Array.from(samples) } });

  it("streams 16-bit PCM to the server", async () => {
    const { ws } = await startedClient();
    feed([0, 1, -1]);
    const frame = ws().sent.find((s) => typeof s !== "string") as ArrayBuffer;
    expect(Array.from(new Int16Array(frame))).toEqual([0, 32767, -32768]);
  });

  it("mutes the microphone while the reply plays (echo prevention)", async () => {
    const { client, ws } = await startedClient();
    client.handleMessage({ type: "tts_start" });
    feed([0.5]);
    expect(ws().sent.filter((s) => typeof s !== "string")).toHaveLength(0);

    client.handleMessage({ type: "tts_end" });
    feed([0.5]);
    expect(ws().sent.filter((s) => typeof s !== "string")).toHaveLength(1);
  });
});

// ── server events ────────────────────────────────────────────────────────

describe("handleMessage", () => {
  const EVENTS: [ServerEvent, keyof ReturnType<typeof makeClient>["callbacks"]][] = [
    [{ type: "listening", session_id: "s" }, "onListening"],
    [{ type: "vad", is_speaking: true, rms: 0.3, buffer_duration: 1 }, "onVad"],
    [{ type: "processing" }, "onProcessing"],
    [{ type: "transcript", text: "hi" }, "onTranscript"],
    [{ type: "ai_response", text: "hello" }, "onAiResponse"],
    [{ type: "order_update", order: { items: [], total: 0 } }, "onOrderUpdate"],
    [{ type: "payment_required", payment: { status: "pending" } }, "onPaymentRequired"],
    [{ type: "payment_status", payment: { status: "paid" } }, "onPaymentRequired"],
    [{ type: "tts_start" }, "onTtsStart"],
    [{ type: "error", message: "nope" }, "onError"],
  ];

  it.each(EVENTS)("routes %j to %s", (event, callback) => {
    const { client, callbacks } = makeClient();
    client.handleMessage(event);
    expect(callbacks[callback]).toHaveBeenCalledWith(event);
  });

  it("ignores the progressive TTS events (the whole clip is played instead)", () => {
    const { client, callbacks } = makeClient();
    const play = vi.spyOn(client, "playTtsAudio");
    client.handleMessage({ type: "tts_audio_chunk", audio: "QQ==", seq: 0 });
    client.handleMessage({ type: "tts_audio_end" });
    expect(play).not.toHaveBeenCalled();
    expect(Object.values(callbacks).every((cb) => cb.mock.calls.length === 0)).toBe(true);
  });

  it("warns about unknown events without throwing", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const { client } = makeClient();
    expect(() => client.handleMessage({ type: "brand_new" } as unknown as ServerEvent)).not.toThrow();
    expect(warn).toHaveBeenCalledWith("Unknown message type:", "brand_new");
  });

  it("plays the reply when audio arrives", () => {
    const { client, callbacks } = makeClient();
    const play = vi.spyOn(client, "playTtsAudio").mockResolvedValue();
    client.handleMessage({ type: "tts_audio", audio: "QQ==", format: "mp3" });
    expect(callbacks.onTts).toHaveBeenCalled();
    expect(play).toHaveBeenCalledWith("QQ==");
  });

  it("tts_end (no audio produced) frees the mic and reports it", () => {
    const { client, callbacks } = makeClient();
    client.handleMessage({ type: "tts_start" });
    expect(client.isTtsPlaying).toBe(true);
    client.handleMessage({ type: "tts_end" });
    expect(client.isTtsPlaying).toBe(false);
    expect(callbacks.onTtsEnd).toHaveBeenCalled();
  });
});

// ── playback ─────────────────────────────────────────────────────────────

describe("playTtsAudio", () => {
  it("tells the server playback finished so it re-opens the mic", async () => {
    const { client, callbacks, ws } = await startedClient();
    client.handleMessage({ type: "tts_start" });
    await client.playTtsAudio(btoa("mp3-bytes"));

    expect(ws().json().at(-1)).toEqual({ type: "client_tts_done" });
    expect(client.isTtsPlaying).toBe(false);
    expect(callbacks.onTtsEnd).toHaveBeenCalledWith({});
    expect(audioContexts.at(-1)!.close).toHaveBeenCalled();
  });

  it("still releases the mic when the audio cannot be decoded", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    decodeResult = "fail";
    const { client, callbacks, ws } = await startedClient();
    client.handleMessage({ type: "tts_start" });
    await client.playTtsAudio(btoa("garbage"));

    expect(client.isTtsPlaying).toBe(false);
    expect(callbacks.onTtsEnd).toHaveBeenCalled();
    expect(ws().json().at(-1)).toEqual({ type: "client_tts_done" });
  });
});

// ── stopping ─────────────────────────────────────────────────────────────

describe("stop", () => {
  it("asks the server to finish, keeps the socket open, and closes when told", async () => {
    const { client, callbacks, ws } = await startedClient();
    client.stop();

    expect(ws().json().at(-1)).toEqual({ type: "stop" });
    expect(ws().close).not.toHaveBeenCalled(); // the server still answers what was said
    expect(client.isStreaming).toBe(false);
    expect(trackStop).toHaveBeenCalled(); // microphone released immediately

    ws().receive({ type: "stream_stopped" });
    expect(ws().close).toHaveBeenCalled();
    expect(callbacks.onStopped).toHaveBeenCalled();
  });

  it("waits for a reply that is still playing before closing", async () => {
    const { client, callbacks, ws } = await startedClient();
    client.handleMessage({ type: "tts_start" });
    client.stop();
    ws().receive({ type: "stream_stopped" });
    expect(ws().close).not.toHaveBeenCalled(); // reply still playing

    client.handleMessage({ type: "tts_end" });
    expect(ws().close).toHaveBeenCalled();
    expect(callbacks.onStopped).toHaveBeenCalled();
  });

  it("force-closes if the server never finishes", async () => {
    vi.useFakeTimers();
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const { client, ws } = makeClient({ stopTimeoutMs: 1000 });
    const starting = client.start();
    ws().open();
    ws().receive({ type: "listening", session_id: "s" });
    await vi.advanceTimersByTimeAsync(0);
    await starting;

    client.stop();
    await vi.advanceTimersByTimeAsync(1000);
    expect(ws().close).toHaveBeenCalled();
    expect(warn).toHaveBeenCalled();
  });

  it("closes straight away when there is no open connection", () => {
    const { client, callbacks } = makeClient();
    client.stop(); // nothing started: no-op
    expect(callbacks.onStopped).not.toHaveBeenCalled();
  });

  it("cancel closes immediately", async () => {
    const { client, callbacks, ws } = await startedClient();
    client.cancel();
    expect(ws().close).toHaveBeenCalled();
    expect(callbacks.onStopped).toHaveBeenCalled();
  });

  it("reports a server-side disconnect", async () => {
    const { callbacks, ws } = await startedClient();
    ws().onclose?.();
    expect(callbacks.onStopped).toHaveBeenCalled();
  });
});
