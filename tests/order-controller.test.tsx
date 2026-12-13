/**
 * The order screen's controller, with the network and the voice stream mocked:
 * this is where the cart, session, payment and next-customer behaviour lives.
 */
import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { FRESH_SESSION_START_DELAY_MS, NEXT_ORDER_DELAY_MS } from "@/features/order/constants";
import { useOrderController } from "@/features/order/hooks/use-order-controller";
import type { AiResponseData, UseAudioStreamOptions } from "@/hooks/use-audio-stream";
import type { MenuData, PaymentRequest, SessionData } from "@/types/api";

// ── mocks ────────────────────────────────────────────────────────────────

const h = vi.hoisted(() => ({
  api: {
    getMenu: vi.fn(),
    getSession: vi.fn(),
    deleteSession: vi.fn(),
    getPaymentSession: vi.fn(),
    createPayment: vi.fn(),
    confirmMockPayment: vi.fn(),
  },
  stream: {
    status: "idle" as string,
    isStreaming: false,
    vad: { isSpeaking: false, rms: 0, bufferDuration: 0 },
    partialTranscript: "",
    finalTranscripts: [] as string[],
    error: null as string | null,
    isTtsPlaying: false,
    startStreaming: vi.fn(),
    stopStreaming: vi.fn(),
    cancelCurrent: vi.fn(),
  },
  options: null as UseAudioStreamOptions | null,
  wake: vi.fn(),
}));

vi.mock("@/lib/api", () => ({ api: h.api, ApiError: class ApiError extends Error {} }));
vi.mock("@/hooks/use-audio-stream", () => ({
  useAudioStream: (opts: UseAudioStreamOptions) => {
    h.options = opts;
    return h.stream;
  },
}));
vi.mock("@/features/order/hooks/use-wake-word", () => ({ useWakeWord: (args: unknown) => h.wake(args) }));

const MENU: MenuData = {
  burgers: [
    { id: 1, name: "Chicken Zinger Burger", price: 169, category: "burgers", image_url: "/menu-images/zinger.jpg", popular: true },
    { id: 2, name: "Veg Zinger Burger", price: 139, category: "burgers" },
  ],
  sides: [{ id: 10, name: "Large Fries", price: 129, category: "sides" }],
};

const PENDING: PaymentRequest = { payment_id: "pay_1", status: "pending", amount: 504, currency: "INR", mode: "mock", provider: "razorpay" };

const SESSION: SessionData = {
  session_id: "session_1",
  conversation_history: [
    { role: "user", content: "hello" },
    { role: "assistant", content: "Welcome!" },
  ],
  current_order: { items: [{ name: "Large Fries", price: 129, quantity: 1 }], total: 129 },
};

/** A cart update as the stream hook delivers it. */
const update = (over: Partial<AiResponseData> = {}): AiResponseData => ({
  text: "",
  orderItems: [{ name: "Chicken Zinger Burger", price: 169, quantity: 2 }],
  order: { items: [{ name: "Chicken Zinger Burger", price: 169, quantity: 2 }], total: 338 },
  total: 338,
  order_version: 1,
  session_id: "session_1",
  ...over,
});

beforeEach(() => {
  vi.clearAllMocks();
  Object.assign(h.stream, { status: "idle", isStreaming: false, partialTranscript: "", error: null, isTtsPlaying: false });
  h.api.getMenu.mockResolvedValue(MENU);
  // a fresh object per call, like a parsed network response (the same reference would hide changes from React)
  h.api.getSession.mockImplementation(async () => structuredClone(SESSION));
  h.api.deleteSession.mockResolvedValue(undefined);
  h.api.confirmMockPayment.mockResolvedValue({ success: true, session_id: "session_1", order_id: "order_42", payment: { ...PENDING, status: "paid" } });
});

/** Render, wait for the menu, and (optionally) open a session. */
async function setup({ session = true }: { session?: boolean } = {}) {
  const hook = renderHook(() => useOrderController());
  await waitFor(() => expect(hook.result.current.menu.loading).toBe(false));
  if (session) {
    await act(async () => h.options!.onSessionCreated!("session_1"));
    await waitFor(() => expect(h.api.getSession).toHaveBeenCalledWith("session_1"));
  }
  return hook;
}

const emit = async (fn: () => void) => act(async () => fn());

// ── menu ─────────────────────────────────────────────────────────────────

describe("menu", () => {
  it("loads the menu into categories and shows everything by default", async () => {
    const { result } = await setup({ session: false });
    expect(result.current.menu.categories).toEqual(["all", "burgers", "sides"]);
    expect(result.current.menu.items.map((i) => i.name)).toEqual([
      "Chicken Zinger Burger", "Veg Zinger Burger", "Large Fries",
    ]);
    expect(result.current.menu.error).toBeNull();
  });

  it("filters by category", async () => {
    const { result } = await setup({ session: false });
    act(() => result.current.menu.setActiveCategory("sides"));
    expect(result.current.menu.items.map((i) => i.name)).toEqual(["Large Fries"]);
  });

  it("reports a failed load and recovers on retry", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    h.api.getMenu.mockRejectedValueOnce(new Error("offline"));
    const { result } = renderHook(() => useOrderController());
    await waitFor(() => expect(result.current.menu.error).toMatch(/couldn't load the menu/));
    expect(result.current.menu.loading).toBe(false);

    act(() => result.current.menu.retry());
    await waitFor(() => expect(result.current.menu.error).toBeNull());
    await waitFor(() => expect(result.current.menu.categories).toContain("burgers"));
  });
});

// ── session + cart ───────────────────────────────────────────────────────

describe("session and cart", () => {
  it("starts without a session, empty cart and zero totals", async () => {
    const { result } = await setup({ session: false });
    expect(result.current.control.sessionId).toBeNull();
    expect(result.current.order.items).toEqual([]);
    expect(result.current.order.totals).toEqual({ subtotal: 0, tax: 0, grandTotal: 0 });
    expect(result.current.order.canPay).toBe(false);
  });

  it("loads history and cart when the server announces a session", async () => {
    const { result } = await setup();
    await waitFor(() => expect(result.current.chat.history).toHaveLength(2));
    expect(result.current.control.sessionId).toBe("session_1");
    expect(result.current.order.items).toMatchObject([{ name: "Large Fries", price: 129, quantity: 1 }]);
    expect(result.current.order.totals.subtotal).toBe(129);
  });

  it("forgets a session the server no longer has", async () => {
    h.api.getSession.mockResolvedValue(null);
    const { result } = await setup();
    await waitFor(() => expect(result.current.control.sessionId).toBeNull());
  });

  it("applies cart updates, mapping prices and photos from the menu", async () => {
    const { result } = await setup();
    await emit(() => h.options!.onOrderUpdate!(update()));
    expect(result.current.order.items).toEqual([
      { id: 1, name: "Chicken Zinger Burger", price: 169, quantity: 2, category: "burgers", image_url: "/menu-images/zinger.jpg" },
    ]);
    expect(result.current.order.totals.subtotal).toBe(338);
    expect(result.current.order.totals.tax).toBeCloseTo(27.04, 2);
  });

  it("ignores an update whose order version was already applied (ai_response repeats order_update)", async () => {
    const { result } = await setup();
    await emit(() => h.options!.onOrderUpdate!(update({ order_version: 2 })));
    const second = update({
      order_version: 2,
      orderItems: [{ name: "Veg Zinger Burger", price: 139, quantity: 9 }],
      order: { items: [], total: 1251 },
      total: 1251,
    });
    await emit(() => h.options!.onAiResponse!(second));
    await emit(() => h.options!.onOrderUpdate!({ ...second, order_version: 1 })); // an older one, late
    expect(result.current.order.items.map((i) => i.name)).toEqual(["Chicken Zinger Burger"]);

    await emit(() => h.options!.onOrderUpdate!({ ...second, order_version: 3 }));
    expect(result.current.order.items.map((i) => i.name)).toEqual(["Veg Zinger Burger"]);
  });

  it("falls back to the sum of the lines when the server sends no total", async () => {
    const { result } = await setup();
    await emit(() => h.options!.onOrderUpdate!(update({ total: undefined })));
    expect(result.current.order.totals.subtotal).toBe(338);
  });

  it("re-reads the session when an update carries no items", async () => {
    const { result } = await setup();
    h.api.getSession.mockClear();
    await emit(() => h.options!.onOrderUpdate!(update({ orderItems: undefined, order: { items: [], total: 0 }, order_version: 5 })));
    await waitFor(() => expect(h.api.getSession).toHaveBeenCalledWith("session_1"));
    // the stored session (one Large Fries) becomes the cart, not the empty update
    await waitFor(() => expect(result.current.order.items.map((i) => i.name)).toEqual(["Large Fries"]));
    expect(result.current.order.totals.subtotal).toBe(129);
  });

  it("adds spoken lines and replies to the conversation", async () => {
    const { result } = await setup();
    await waitFor(() => expect(result.current.chat.history).toHaveLength(2));
    await emit(() => h.options!.onTranscript!({ text: "add fries", timestamp: 1 }));
    await emit(() => h.options!.onAiResponse!(update({ text: "Added fries.", order_version: 7 })));
    expect(result.current.chat.history.slice(-2).map((m) => [m.role, m.content])).toEqual([
      ["user", "add fries"],
      ["assistant", "Added fries."],
    ]);
  });

  it("suggests more from the categories in the cart, and brings them back for the next change", async () => {
    const { result } = await setup();
    await emit(() => h.options!.onOrderUpdate!(update({ order_version: 1 })));
    expect(result.current.menu.showingSuggestions).toBe(true);
    expect(result.current.menu.items.every((i) => i.category === "burgers")).toBe(true);

    act(() => result.current.menu.dismissSuggestions());
    expect(result.current.menu.showingSuggestions).toBe(false);
    expect(result.current.menu.items).toHaveLength(3);

    await emit(() => h.options!.onOrderUpdate!(update({ order_version: 2 })));
    expect(result.current.menu.showingSuggestions).toBe(true);
  });
});

// ── microphone ───────────────────────────────────────────────────────────

describe("microphone", () => {
  it("toggles the stream", async () => {
    const { result, rerender } = await setup({ session: false });
    act(() => result.current.control.toggleMic());
    expect(h.stream.startStreaming).toHaveBeenCalledTimes(1);

    h.stream.isStreaming = true;
    rerender();
    act(() => result.current.control.toggleMic());
    expect(h.stream.stopStreaming).toHaveBeenCalledTimes(1);
  });

  it("maps stream status to labels and disables the mic while connecting", async () => {
    h.stream.status = "connecting";
    const { result } = await setup({ session: false });
    expect(result.current.control.statusLabel).toBe("CONNECTING");
    expect(result.current.control.micDisabled).toBe(true);
  });

  it("listens for the wake word only when idle and unlocked, then starts after a beat", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const { result, rerender } = await setup({ session: false });
    expect(h.wake).toHaveBeenLastCalledWith(expect.objectContaining({ enabled: true, language: "english" }));

    h.stream.isStreaming = true;
    rerender();
    expect(h.wake).toHaveBeenLastCalledWith(expect.objectContaining({ enabled: false }));
    h.stream.isStreaming = false;

    act(() => result.current.control.setLanguage("hindi"));
    expect(h.wake).toHaveBeenLastCalledWith(expect.objectContaining({ enabled: true, language: "hindi" }));

    const { onWake } = h.wake.mock.lastCall![0] as { onWake: () => void };
    act(() => onWake());
    expect(h.stream.startStreaming).not.toHaveBeenCalled();
    await act(async () => void (await vi.advanceTimersByTimeAsync(400)));
    expect(h.stream.startStreaming).toHaveBeenCalledTimes(1);
  });
});

// ── payment ──────────────────────────────────────────────────────────────

describe("payment", () => {
  it("opens the checkout sheet when the server asks for payment, and pauses the mic", async () => {
    h.stream.isStreaming = true;
    const { result } = await setup();
    await emit(() => h.options!.onAiResponse!(update({ text: "Your total is Rs 504.", payment: PENDING })));

    expect(result.current.payment.open).toBe(true);
    expect(result.current.payment.request).toMatchObject({ payment_id: "pay_1", amount: 504 });
    expect(result.current.control.micDisabled).toBe(true);
    expect(h.stream.stopStreaming).toHaveBeenCalled();
    expect(h.wake).toHaveBeenLastCalledWith(expect.objectContaining({ enabled: false }));
    expect(h.api.createPayment).not.toHaveBeenCalled(); // the event already carried a pending payment
  });

  it("also opens from a dedicated payment_required event", async () => {
    const { result } = await setup();
    await emit(() => h.options!.onPaymentRequired!({ type: "payment_required", session_id: "session_1", payment: PENDING }));
    expect(result.current.payment.open).toBe(true);
  });

  it("falls back to the session's pending payment, then to creating one", async () => {
    const { result } = await setup();
    // the assistant mentions payment but the event had none attached
    h.api.getPaymentSession.mockResolvedValueOnce({ success: true, session_id: "session_1", payment: PENDING });
    await emit(() => h.options!.onAiResponse!(update({ text: "A payment window is now open.", order_version: 4 })));
    await waitFor(() => expect(result.current.payment.open).toBe(true));
    expect(h.api.createPayment).not.toHaveBeenCalled();

    act(() => result.current.payment.dismiss());
    h.api.getPaymentSession.mockResolvedValueOnce({ success: true, session_id: "session_1", payment: { status: "none" } });
    h.api.createPayment.mockResolvedValueOnce({ success: true, session_id: "session_1", payment: { ...PENDING, payment_id: "pay_2" } });
    await emit(() => h.options!.onAiResponse!(update({ text: "Please complete payment.", order_version: 5 })));
    await waitFor(() => expect(result.current.payment.request?.payment_id).toBe("pay_2"));
  });

  it("ignores transcripts and cart updates while the sheet is open", async () => {
    const { result } = await setup();
    await emit(() => h.options!.onOrderUpdate!(update({ order_version: 1 })));
    await emit(() => h.options!.onPaymentRequired!({ type: "payment_required", session_id: "session_1", payment: PENDING }));
    const before = result.current.chat.history.length;

    await emit(() => h.options!.onTranscript!({ text: "background chatter", timestamp: 1 }));
    await emit(() => h.options!.onOrderUpdate!(update({ order_version: 9, orderItems: [{ name: "Large Fries", price: 129, quantity: 1 }], order: { items: [], total: 129 } })));
    expect(result.current.chat.history).toHaveLength(before);
    expect(result.current.order.items.map((i) => i.name)).toEqual(["Chicken Zinger Burger"]);
  });

  it("the sheet can be dismissed without paying", async () => {
    const { result } = await setup();
    await emit(() => h.options!.onPaymentRequired!({ type: "payment_required", session_id: "session_1", payment: PENDING }));
    act(() => result.current.payment.dismiss());
    expect(result.current.payment.open).toBe(false);
    expect(result.current.payment.request).not.toBeNull(); // 'Place Order' can reopen the flow
    expect(result.current.order.canPay).toBe(true);
  });

  it("surfaces a confirmation failure and lets the customer try again", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    h.api.confirmMockPayment.mockRejectedValueOnce(new Error("No pending payment found for this session"));
    const { result } = await setup();
    await emit(() => h.options!.onPaymentRequired!({ type: "payment_required", session_id: "session_1", payment: PENDING }));

    await act(async () => result.current.payment.confirmMock());
    expect(result.current.payment.error).toBe("No pending payment found for this session");
    expect(result.current.payment.status).toBe("idle");
    expect(result.current.payment.open).toBe(true);

    await act(async () => result.current.payment.confirmMock());
    expect(result.current.payment.status).toBe("paid");
  });

  it("does nothing without a session", async () => {
    const { result } = await setup({ session: false });
    await act(async () => result.current.payment.confirmMock());
    expect(h.api.confirmMockPayment).not.toHaveBeenCalled();
  });
});

// ── next customer ────────────────────────────────────────────────────────

describe("after payment", () => {
  it("shows the confirmation, then resets and reopens the mic for the next customer", async () => {
    const { result } = await setup();
    await emit(() => h.options!.onOrderUpdate!(update()));
    await emit(() => h.options!.onPaymentRequired!({ type: "payment_required", session_id: "session_1", payment: PENDING }));
    await waitFor(() => expect(result.current.payment.open).toBe(true));

    vi.useFakeTimers({ shouldAdvanceTime: true });
    await act(async () => result.current.payment.confirmMock());

    // the confirmation is visible, the mic is locked, nothing has been reset yet
    expect(result.current.payment.status).toBe("paid");
    expect(result.current.payment.orderRef).toBe("order_42");
    expect(result.current.payment.open).toBe(false);
    expect(result.current.control.micDisabled).toBe(true);
    expect(h.wake).toHaveBeenLastCalledWith(expect.objectContaining({ enabled: false }));
    expect(result.current.order.items).toHaveLength(1);

    await act(async () => void (await vi.advanceTimersByTimeAsync(NEXT_ORDER_DELAY_MS)));
    expect(h.api.deleteSession).toHaveBeenCalledWith("session_1");
    expect(result.current.control.sessionId).toBeNull();
    expect(result.current.order.items).toEqual([]);
    expect(result.current.chat.history).toEqual([]);
    expect(result.current.payment.status).toBe("idle");
    expect(result.current.payment.request).toBeNull();
    expect(result.current.control.micDisabled).toBe(false);

    expect(h.stream.startStreaming).not.toHaveBeenCalled();
    await act(async () => void (await vi.advanceTimersByTimeAsync(FRESH_SESSION_START_DELAY_MS)));
    expect(h.stream.startStreaming).toHaveBeenCalledTimes(1);
  });

  it("a fresh session starts counting order versions from zero again", async () => {
    const { result } = await setup();
    await emit(() => h.options!.onOrderUpdate!(update({ order_version: 5 })));
    await emit(() => h.options!.onPaymentRequired!({ type: "payment_required", session_id: "session_1", payment: PENDING }));

    vi.useFakeTimers({ shouldAdvanceTime: true });
    await act(async () => result.current.payment.confirmMock());
    await act(async () => void (await vi.advanceTimersByTimeAsync(NEXT_ORDER_DELAY_MS)));

    await act(async () => h.options!.onSessionCreated!("session_2"));
    await emit(() => h.options!.onOrderUpdate!(update({ order_version: 1, session_id: "session_2" })));
    expect(result.current.order.items.map((i) => i.name)).toEqual(["Chicken Zinger Burger"]);
  });

  it("does not leave a timer behind if the screen is closed during the confirmation", async () => {
    const { result, unmount } = await setup();
    await emit(() => h.options!.onPaymentRequired!({ type: "payment_required", session_id: "session_1", payment: PENDING }));
    vi.useFakeTimers({ shouldAdvanceTime: true });
    await act(async () => result.current.payment.confirmMock());
    unmount();
    await vi.advanceTimersByTimeAsync(NEXT_ORDER_DELAY_MS + 1000);
    expect(h.api.deleteSession).not.toHaveBeenCalled();
  });
});
