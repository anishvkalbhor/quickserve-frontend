import { describe, expect, it } from "vitest";

import { cn } from "@/lib/cn";
import { audioStreamUrl, resolveEnv, toWebSocketBase, trimTrailingSlash } from "@/lib/env";

describe("env", () => {
  it("trims trailing slashes and whitespace", () => {
    expect(trimTrailingSlash(" http://a.example/// ")).toBe("http://a.example");
    expect(trimTrailingSlash("http://a.example")).toBe("http://a.example");
  });

  it("derives the WebSocket base from the API URL", () => {
    expect(toWebSocketBase("http://localhost:8001")).toBe("ws://localhost:8001");
    expect(toWebSocketBase("https://api.quickserve.dev/")).toBe("wss://api.quickserve.dev");
    expect(toWebSocketBase("HTTPS://Api.Example")).toBe("wss://Api.Example");
    expect(toWebSocketBase("ws://already")).toBe("ws://already");
  });

  it("defaults to the v2 backend port", () => {
    expect(resolveEnv({})).toEqual({ apiBaseUrl: "http://localhost:8001", wsBaseUrl: "ws://localhost:8001" });
    expect(resolveEnv({ api: "  ", ws: "" }).apiBaseUrl).toBe("http://localhost:8001");
  });

  it("uses an explicit WebSocket URL when given, otherwise follows the API URL", () => {
    expect(resolveEnv({ api: "https://api.x.dev", ws: "wss://stream.x.dev/" })).toEqual({
      apiBaseUrl: "https://api.x.dev",
      wsBaseUrl: "wss://stream.x.dev",
    });
    expect(resolveEnv({ api: "https://api.x.dev" }).wsBaseUrl).toBe("wss://api.x.dev");
  });

  it("builds the audio stream endpoint", () => {
    expect(audioStreamUrl({ apiBaseUrl: "http://h", wsBaseUrl: "ws://h:9" })).toBe("ws://h:9/ws/audio-stream");
  });
});

describe("cn", () => {
  it("joins classes, drops falsy values and lets the last conflicting utility win", () => {
    expect(cn("px-2", false && "hidden", null, "py-1")).toBe("px-2 py-1");
    expect(cn("px-2 text-sm", "px-4")).toBe("text-sm px-4");
  });
});
