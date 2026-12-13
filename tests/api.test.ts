import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { api, ApiError } from "@/lib/api";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

let fetchMock: ReturnType<typeof vi.fn>;

beforeEach(() => {
  fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => vi.unstubAllGlobals());

const lastUrl = () => fetchMock.mock.calls.at(-1)![0] as string;
const lastInit = () => fetchMock.mock.calls.at(-1)![1] as RequestInit;

describe("api", () => {
  it("getMenu returns the grouped menu and never caches", async () => {
    fetchMock.mockResolvedValue(json({ success: true, menu: { burgers: [{ id: 1 }] }, offers: [], version: 3 }));
    expect(await api.getMenu()).toEqual({ burgers: [{ id: 1 }] });
    expect(lastUrl()).toBe("http://localhost:8001/api/menu");
    expect(lastInit().cache).toBe("no-store");
  });

  it("getMenu tolerates a missing menu field", async () => {
    fetchMock.mockResolvedValue(json({ success: true }));
    expect(await api.getMenu()).toEqual({});
  });

  it("getSession returns the session, or null when it no longer exists", async () => {
    fetchMock.mockResolvedValueOnce(json({ success: true, session: { session_id: "s1" } }));
    expect(await api.getSession("s1")).toEqual({ session_id: "s1" });

    fetchMock.mockResolvedValueOnce(json({ detail: "Session not found" }, 404));
    expect(await api.getSession("gone")).toBeNull();

    fetchMock.mockResolvedValueOnce(json({ detail: "boom" }, 500));
    await expect(api.getSession("s1")).rejects.toMatchObject({ status: 500, message: "boom" });
  });

  it("encodes session ids in the path", async () => {
    fetchMock.mockImplementation(async () => json({ success: true, session: {} }));
    await api.getSession("a/b c");
    expect(lastUrl()).toBe("http://localhost:8001/api/session/a%2Fb%20c");
  });

  it("deleteSession uses DELETE", async () => {
    fetchMock.mockResolvedValue(json({ success: true }));
    await api.deleteSession("s1");
    expect(lastInit().method).toBe("DELETE");
    expect(lastUrl()).toContain("/api/session/s1");
  });

  it("payment calls hit the documented routes", async () => {
    // a fresh Response per call: a body can only be read once
    fetchMock.mockImplementation(async () => json({ success: true, payment: {} }));
    await api.getPaymentSession("s1");
    expect(lastUrl()).toContain("/api/payment/session/s1");
    await api.createPayment("s1");
    expect(lastUrl()).toContain("/api/payment/create/s1");
    expect(lastInit().method).toBe("POST");
    await api.confirmMockPayment("s1");
    expect(lastUrl()).toContain("/api/payment/mock-confirm/s1");
    expect(lastInit().method).toBe("POST");
  });

  it("turns FastAPI error bodies into ApiError with the detail", async () => {
    fetchMock.mockResolvedValue(json({ detail: "No pending payment found for this session" }, 400));
    const err = await api.confirmMockPayment("s1").catch((e) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect(err).toMatchObject({ status: 400, message: "No pending payment found for this session" });
  });

  it("falls back to the raw body or a generic message when the error is not JSON", async () => {
    fetchMock.mockResolvedValueOnce(new Response("Bad gateway", { status: 502 }));
    await expect(api.getPaymentSession("s")).rejects.toMatchObject({ status: 502, message: "Bad gateway" });
    fetchMock.mockResolvedValueOnce(new Response("", { status: 503 }));
    await expect(api.getPaymentSession("s")).rejects.toMatchObject({ message: "Request failed (503)" });
  });
});
