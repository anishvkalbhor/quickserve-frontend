/* eslint-disable @typescript-eslint/no-explicit-any -- test doubles for browser APIs and a client whose callbacks are loosely typed */
/**
 * useAudioStream with the WebSocket client and the browser recogniser faked:
 * state transitions, normalised events, and live-caption muting.
 */
import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { useAudioStream, type UseAudioStreamOptions } from "@/hooks/use-audio-stream";
import type { AudioStreamClientOptions } from "@/services/audio-stream-client";

const h = vi.hoisted(() => ({
  clients: [] as { opts: Record<string, any>; start: any; stop: any; cancel: any }[],
  recognisers: [] as any[],
  startShouldFail: null as Error | null,
}));

vi.mock("@/services/audio-stream-client", () => ({
  AudioStreamClient: class {
    start = vi.fn(async () => {
      if (h.startShouldFail) throw h.startShouldFail;
    });
    stop = vi.fn();
    cancel = vi.fn();
    constructor(public opts: AudioStreamClientOptions) {
      h.clients.push(this as never);
    }
  },
}));

class FakeRecogniser {
  continuous = false;
  interimResults = false;
  lang = "";
  onresult: ((e: any) => void) | null = null;
  onerror: ((e: any) => void) | null = null;
  onend: (() => void) | null = null;
  start = vi.fn();
  stop = vi.fn();
  abort = vi.fn();
  constructor() {
    h.recognisers.push(this);
  }
  say(text: string, isFinal = false) {
    this.onresult?.({ resultIndex: 0, results: [{ isFinal, 0: { transcript: text } }] });
  }
}

beforeEach(() => {
  h.clients.length = 0;
  h.recognisers.length = 0;
  h.startShouldFail = null;
  (window as any).webkitSpeechRecognition = FakeRecogniser;
});

const lastClient = () => h.clients.at(-1)!;
const emit = (name: string, payload?: unknown) => act(() => lastClient().opts[name](payload));

async function started(options: UseAudioStreamOptions = {}) {
  const hook = renderHook(() => useAudioStream(options));
  await act(async () => void (await hook.result.current.startStreaming()));
  return hook;
}

describe("starting and stopping", () => {
  it("connects to the configured WebSocket URL with the chosen language and session", async () => {
    await started({ sessionId: "s1", language: "hindi", wsUrl: "ws://example/ws/audio-stream" });
    expect(lastClient().opts).toMatchObject({ wsUrl: "ws://example/ws/audio-stream", sessionId: "s1", language: "hindi" });
  });

  it("defaults the URL from the environment (ws://localhost:8001)", async () => {
    await started();
    expect(lastClient().opts.wsUrl).toBe("ws://localhost:8001/ws/audio-stream");
  });

  it("goes connecting -> listening and reports the session the server created", async () => {
    const onSessionCreated = vi.fn();
    const { result } = renderHook(() => useAudioStream({ onSessionCreated }));
    let starting!: Promise<void>;
    act(() => void (starting = result.current.startStreaming()));
    expect(result.current.status).toBe("connecting");
    await act(async () => void (await starting));

    emit("onListening", { type: "listening", session_id: "sess-9" });
    expect(result.current.status).toBe("listening");
    expect(result.current.isStreaming).toBe(true);
    expect(onSessionCreated).toHaveBeenCalledWith("sess-9");
  });

  it("surfaces a failed start (e.g. microphone denied) as an error", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    h.startShouldFail = new Error("Permission denied");
    const onError = vi.fn();
    const { result } = renderHook(() => useAudioStream({ onError }));
    await act(async () => void (await result.current.startStreaming()));
    expect(result.current.status).toBe("error");
    expect(result.current.error).toBe("Permission denied");
    expect(result.current.isStreaming).toBe(false);
    expect(onError).toHaveBeenCalledWith({ message: "Permission denied" });
  });

  it("stopStreaming stops the client and returns to idle", async () => {
    const { result } = await started();
    emit("onListening", { type: "listening" });
    act(() => result.current.stopStreaming());
    expect(lastClient().stop).toHaveBeenCalled();
    expect(result.current.status).toBe("idle");
    expect(result.current.isStreaming).toBe(false);
  });

  it("keeps an error visible when the socket closes afterwards", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { result } = await started();
    emit("onError", { message: "boom" });
    emit("onStopped");
    expect(result.current.status).toBe("error");
    expect(result.current.error).toBe("boom");
  });

  it("stops the client when the component unmounts", async () => {
    const { unmount } = await started();
    const client = lastClient();
    unmount();
    expect(client.stop).toHaveBeenCalled();
  });
});

describe("events", () => {
  it("tracks voice activity and processing", async () => {
    const { result } = await started();
    emit("onListening", { type: "listening" });
    emit("onVad", { is_speaking: true, rms: 0.4, buffer_duration: 1.2 });
    expect(result.current.status).toBe("speaking");
    expect(result.current.vad).toEqual({ isSpeaking: true, rms: 0.4, bufferDuration: 1.2 });

    emit("onProcessing", { type: "processing" });
    expect(result.current.status).toBe("processing");
    emit("onVad", { is_speaking: false, rms: 0, buffer_duration: 0 });
    expect(result.current.status).toBe("processing"); // VAD does not override processing
  });

  it("passes transcripts on and ignores empty ones", async () => {
    const onTranscript = vi.fn();
    const { result } = await started({ onTranscript });
    emit("onTranscript", { type: "transcript", text: "", message: "No speech detected" });
    expect(onTranscript).not.toHaveBeenCalled();

    emit("onTranscript", { type: "transcript", text: "two burgers", language: "english", confidence: 0.95 });
    expect(onTranscript).toHaveBeenCalledWith(expect.objectContaining({ text: "two burgers", language: "english" }));
    expect(result.current.finalTranscripts).toEqual(["two burgers"]);
  });

  it("normalises an ai_response and asks for payment when one is pending", async () => {
    const onAiResponse = vi.fn();
    const onPaymentRequired = vi.fn();
    await started({ onAiResponse, onPaymentRequired });
    const payment = { status: "pending", payment_id: "p1", amount: 504 };
    emit("onAiResponse", {
      type: "ai_response",
      text: "Your total is Rs 504.",
      order: { items: [{ name: "Large Fries" }], total: 129, order_version: 3 },
      action: "payment_required",
      session_id: "s1",
      payment,
    });

    expect(onAiResponse).toHaveBeenCalledWith(
      expect.objectContaining({
        text: "Your total is Rs 504.",
        orderItems: [{ name: "Large Fries" }],
        order: { items: [{ name: "Large Fries" }], total: 129 },
        total: 129,
        order_version: 3,
        session_id: "s1",
        payment,
      }),
    );
    expect(onPaymentRequired).toHaveBeenCalledWith(expect.objectContaining({ type: "payment_required", payment, session_id: "s1" }));
  });

  it("does not ask for payment when the payment is not pending", async () => {
    const onPaymentRequired = vi.fn();
    await started({ onPaymentRequired });
    emit("onAiResponse", { type: "ai_response", text: "ok", payment: { status: "paid" } });
    expect(onPaymentRequired).not.toHaveBeenCalled();
  });

  it("tolerates an ai_response without an order", async () => {
    const onAiResponse = vi.fn();
    await started({ onAiResponse });
    emit("onAiResponse", { type: "ai_response", text: "Sorry?" });
    expect(onAiResponse).toHaveBeenCalledWith(expect.objectContaining({ order: { items: [], total: 0 }, orderItems: undefined }));
  });

  it("normalises an order_update, taking the version from either place", async () => {
    const onOrderUpdate = vi.fn();
    await started({ onOrderUpdate });
    emit("onOrderUpdate", { type: "order_update", order: { items: [{ name: "X" }], total: 10 }, session_id: "s1", order_version: 4 });
    expect(onOrderUpdate).toHaveBeenCalledWith(expect.objectContaining({ order_version: 4, order: { items: [{ name: "X" }], total: 10 }, text: "" }));
  });

  it("shows the AI Speaking state from tts_start until the reply ends or the mic re-opens", async () => {
    const { result } = await started();
    emit("onTtsStart", { type: "tts_start" });
    expect(result.current.isTtsPlaying).toBe(true);
    expect(result.current.status).toBe("processing");
    emit("onTtsEnd", {});
    expect(result.current.isTtsPlaying).toBe(false);

    emit("onTtsStart", { type: "tts_start" });
    emit("onListening", { type: "listening" });
    expect(result.current.isTtsPlaying).toBe(false);
    expect(result.current.status).toBe("listening");
  });
});

describe("live captions (the browser's own recogniser)", () => {
  it("shows interim guesses while the customer speaks, in the chosen language", async () => {
    const { result } = await started({ language: "hindi" });
    const rec = h.recognisers.at(-1)!;
    expect(rec.lang).toBe("hi-IN");
    expect(rec.start).toHaveBeenCalled();

    emit("onListening", { type: "listening" });
    act(() => rec.say("add a zin"));
    expect(result.current.partialTranscript).toBe("add a zin");
    act(() => rec.say("add a zinger"));
    expect(result.current.partialTranscript).toBe("add a zinger");
  });

  it("ignores final results (Whisper is authoritative)", async () => {
    const { result } = await started();
    act(() => h.recognisers.at(-1)!.say("final words", true));
    expect(result.current.partialTranscript).toBe("");
  });

  it("clears and mutes captions once the utterance is being processed, so none go stale", async () => {
    const { result } = await started();
    const rec = h.recognisers.at(-1)!;
    emit("onListening", { type: "listening" });
    act(() => rec.say("i would like two"));
    expect(result.current.partialTranscript).toBe("i would like two");

    emit("onProcessing", { type: "processing" });
    expect(result.current.partialTranscript).toBe("");
    act(() => rec.say("late guess that arrives after the utterance ended"));
    expect(result.current.partialTranscript).toBe(""); // muted

    emit("onTtsStart", { type: "tts_start" });
    expect(rec.abort).toHaveBeenCalled(); // the recogniser must not hear the reply
    act(() => rec.say("the assistant's own voice"));
    expect(result.current.partialTranscript).toBe("");

    emit("onListening", { type: "listening" }); // next turn: live again
    act(() => rec.say("add fries"));
    expect(result.current.partialTranscript).toBe("add fries");
  });

  it("clears the Whisper transcript's live guess", async () => {
    const { result } = await started();
    emit("onListening", { type: "listening" });
    act(() => h.recognisers.at(-1)!.say("add a zin"));
    emit("onTranscript", { type: "transcript", text: "add a zinger burger" });
    expect(result.current.partialTranscript).toBe("");
  });

  it("works without any recogniser (e.g. Firefox)", async () => {
    delete (window as any).webkitSpeechRecognition;
    const { result } = await started();
    emit("onListening", { type: "listening" });
    expect(result.current.partialTranscript).toBe("");
    expect(h.recognisers).toHaveLength(0);
  });

  it("stops the recogniser with the stream", async () => {
    const { result } = await started();
    const rec = h.recognisers.at(-1)!;
    act(() => result.current.stopStreaming());
    expect(rec.abort).toHaveBeenCalled();
  });
});
