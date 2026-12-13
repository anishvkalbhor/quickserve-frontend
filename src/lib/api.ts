/** Typed client for the QuickServe REST API. */

import { env } from "@/lib/env";
import type {
  MenuData,
  MenuResponse,
  MockConfirmResponse,
  PaymentSessionResponse,
  SessionData,
  SessionResponse,
} from "@/types/api";

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

type Init = RequestInit & { baseUrl?: string };

async function request<T>(path: string, init: Init = {}): Promise<T> {
  const { baseUrl = env.apiBaseUrl, ...rest } = init;
  const res = await fetch(`${baseUrl}${path}`, { cache: "no-store", ...rest });
  if (!res.ok) {
    // read the body once: FastAPI sends {"detail": "..."}, proxies may send plain text
    const raw = await res.text().catch(() => "");
    let detail = raw;
    try {
      const body = JSON.parse(raw);
      detail = typeof body?.detail === "string" ? body.detail : JSON.stringify(body);
    } catch {
      /* not JSON: keep the raw text */
    }
    throw new ApiError(res.status, detail || `Request failed (${res.status})`);
  }
  return (await res.json()) as T;
}

const sid = (id: string) => encodeURIComponent(id);

export const api = {
  async getMenu(signal?: AbortSignal): Promise<MenuData> {
    const data = await request<MenuResponse>("/api/menu", { signal });
    return data.menu ?? {};
  },

  /** `null` when the session no longer exists (expired / ended). */
  async getSession(sessionId: string): Promise<SessionData | null> {
    try {
      const data = await request<SessionResponse>(`/api/session/${sid(sessionId)}`);
      return data.success ? data.session : null;
    } catch (err) {
      if (err instanceof ApiError && err.status === 404) return null;
      throw err;
    }
  },

  async deleteSession(sessionId: string): Promise<void> {
    await request(`/api/session/${sid(sessionId)}`, { method: "DELETE" });
  },

  getPaymentSession(sessionId: string) {
    return request<PaymentSessionResponse>(`/api/payment/session/${sid(sessionId)}`);
  },

  createPayment(sessionId: string) {
    return request<PaymentSessionResponse>(`/api/payment/create/${sid(sessionId)}`, {
      method: "POST",
    });
  },

  confirmMockPayment(sessionId: string) {
    return request<MockConfirmResponse>(`/api/payment/mock-confirm/${sid(sessionId)}`, {
      method: "POST",
    });
  },
};
