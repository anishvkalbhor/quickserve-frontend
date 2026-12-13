/**
 * Runtime configuration. The only place that reads environment variables.
 *
 * `NEXT_PUBLIC_API_BASE_URL`  backend HTTP origin (default http://localhost:8001)
 * `NEXT_PUBLIC_WS_BASE_URL`   backend WebSocket origin; derived from the API URL
 *                             (http -> ws, https -> wss) when not set.
 */

export const DEFAULT_API_BASE_URL = "http://localhost:8001";

export function trimTrailingSlash(url: string): string {
  return url.trim().replace(/\/+$/, "");
}

/** http://host -> ws://host, https://host -> wss://host (anything else unchanged). */
export function toWebSocketBase(httpUrl: string): string {
  return trimTrailingSlash(httpUrl).replace(/^http(s?):\/\//i, (_m, s: string) => `ws${s.toLowerCase()}://`);
}

export type Env = { apiBaseUrl: string; wsBaseUrl: string };

export function resolveEnv(raw: { api?: string; ws?: string }): Env {
  const apiBaseUrl = trimTrailingSlash(raw.api?.trim() || DEFAULT_API_BASE_URL);
  const wsBaseUrl = raw.ws?.trim() ? trimTrailingSlash(raw.ws) : toWebSocketBase(apiBaseUrl);
  return { apiBaseUrl, wsBaseUrl };
}

// Next.js inlines these at build time, so they must be referenced literally.
export const env: Env = resolveEnv({
  api: process.env.NEXT_PUBLIC_API_BASE_URL,
  ws: process.env.NEXT_PUBLIC_WS_BASE_URL,
});

export const AUDIO_STREAM_PATH = "/ws/audio-stream";

export function audioStreamUrl(e: Env = env): string {
  return `${e.wsBaseUrl}${AUDIO_STREAM_PATH}`;
}
