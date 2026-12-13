"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import {
  FRESH_SESSION_START_DELAY_MS,
  NEXT_ORDER_DELAY_MS,
  WAKE_START_DELAY_MS,
} from "@/features/order/constants";
import { useClock } from "@/features/order/hooks/use-clock";
import { useMenu } from "@/features/order/hooks/use-menu";
import { usePaymentFlow } from "@/features/order/hooks/use-payment-flow";
import { useSuggestions } from "@/features/order/hooks/use-suggestions";
import { useWakeWord } from "@/features/order/hooks/use-wake-word";
import { mapOrderItems, resolveTotal, sumOrder } from "@/features/order/lib/order-mapping";
import { calculateTotals } from "@/features/order/lib/order-math";
import {
  useAudioStream,
  type AiResponseData,
  type StreamStatus,
  type StreamTranscript,
} from "@/hooks/use-audio-stream";
import { api } from "@/lib/api";
import type {
  ConversationMessage,
  MenuItem,
  OrderSnapshot,
  PaymentRequest,
  SessionData,
  SupportedLanguage,
} from "@/types/api";
import type { PaymentEvent } from "@/types/stream";

const EMPTY_ORDER: OrderSnapshot = { items: [], total: 0 };

export const STATUS_LABEL: Record<StreamStatus, string> = {
  idle: "STANDBY",
  connecting: "CONNECTING",
  listening: "LISTENING",
  speaking: "VOICE INPUT",
  processing: "PROCESSING",
  error: "ERROR",
};

/**
 * The order screen's brain: wires the voice stream, session, cart, menu and
 * payment together and exposes a flat view-model for the presentational
 * components. (Previously ~800 lines inside the page component.)
 */
export function useOrderController() {
  const { menu, loading: menuLoading, error: menuError, retry: retryMenu } = useMenu();
  const clock = useClock();
  const payment = usePaymentFlow();
  // the flow object is new every render; the callbacks are stable, so depend on those
  const { ensureSheet, reset: resetPayment, confirmMock, open: paymentOpen } = payment;

  const [sessionId, setSessionId] = useState<string | null>(null);
  const [session, setSession] = useState<SessionData | null>(null);
  const [currentOrder, setCurrentOrder] = useState<OrderSnapshot>(EMPTY_ORDER);
  const [history, setHistory] = useState<ConversationMessage[]>([]);
  const [language, setLanguage] = useState<SupportedLanguage>("english");
  const [activeCategory, setActiveCategory] = useState("all");
  const [startFreshSession, setStartFreshSession] = useState(false);

  /** Highest order version applied, so a repeated event for the same cart is ignored. */
  const lastOrderVersionRef = useRef(0);
  const nextOrderTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // ── session ──────────────────────────────────────────────────────────

  const fetchSession = useCallback(async (sid: string) => {
    if (!sid) {
      setSession(null);
      return;
    }
    try {
      const data = await api.getSession(sid);
      if (data === null) {
        // expired or ended on the server: forget it
        setSession(null);
        setSessionId(null);
        return;
      }
      setSession(data);
      if (data.conversation_history) setHistory(data.conversation_history);
    } catch (err) {
      console.error("Failed to fetch session:", err);
    }
  }, []);

  useEffect(() => {
    if (sessionId) void fetchSession(sessionId);
  }, [sessionId, fetchSession]);

  // keep the cart in step with the stored session (and re-map when the menu arrives)
  useEffect(() => {
    if (!session?.current_order) return;
    const mapped = mapOrderItems(session.current_order.items ?? [], menu);
    setCurrentOrder({
      items: mapped,
      total: Number.isFinite(session.current_order.total)
        ? session.current_order.total
        : sumOrder(mapped),
    });
  }, [session, menu]);

  // ── voice stream callbacks ───────────────────────────────────────────

  const handleSessionCreated = useCallback((sid: string) => {
    setSessionId((prev) => (sid && sid !== prev ? sid : prev));
  }, []);

  const handleTranscript = useCallback(
    (data: StreamTranscript) => {
      if (paymentOpen || !data.text) return;
      setHistory((prev) => [...prev, { role: "user", content: data.text, timestamp: Date.now() }]);
    },
    [paymentOpen],
  );

  const handleOrderUpdate = useCallback(
    (data: AiResponseData) => {
      if (paymentOpen && !data.payment) return;

      if (data.text?.trim()) {
        const text = data.text;
        setHistory((prev) => [...prev, { role: "assistant", content: text, timestamp: Date.now() }]);
      }

      const sid = data.session_id || sessionId;
      const spoken = String(data.text ?? "").toLowerCase();
      const mentionsPayment =
        spoken.includes("payment window") ||
        spoken.includes("complete payment") ||
        spoken.includes("ready to pay");
      if (sid && (data.payment || mentionsPayment)) {
        void ensureSheet(sid, data.payment ?? null);
      }

      const version = data.order_version;
      if (typeof version === "number" && version > 0) {
        if (version <= lastOrderVersionRef.current) return; // already applied
        lastOrderVersionRef.current = version;
      }

      const rawItems = Array.isArray(data.orderItems)
        ? data.orderItems
        : Array.isArray(data.order?.items)
          ? data.order.items
          : null;

      if (!rawItems) {
        if (sid) void fetchSession(sid);
        return;
      }

      const items = mapOrderItems(rawItems, menu);
      const total = resolveTotal(data.total, items);
      setCurrentOrder({ items, total });
      setSession(
        (prev) =>
          ({
            ...(prev ?? {
              session_id: sessionId ?? "",
              conversation_history: [],
              current_order: { items: [], total: 0 },
            }),
            current_order: { items, total },
            order_version: version,
          }) as SessionData,
      );
      if (items.length === 0 && sid) void fetchSession(sid);
    },
    [sessionId, fetchSession, menu, paymentOpen, ensureSheet],
  );

  const handlePaymentRequired = useCallback(
    (payload: PaymentEvent) => {
      const incoming = (payload.payment ?? payload) as PaymentRequest;
      const sid = String(payload.session_id || sessionId || "");
      if (!sid) return;
      void ensureSheet(sid, incoming);
    },
    [ensureSheet, sessionId],
  );

  const stream = useAudioStream({
    sessionId,
    language,
    onTranscript: handleTranscript,
    onAiResponse: handleOrderUpdate,
    onOrderUpdate: handleOrderUpdate,
    onPaymentRequired: handlePaymentRequired,
    onSessionCreated: handleSessionCreated,
    onError: (err) => console.error("Stream error:", err.message),
  });
  const { isStreaming, startStreaming, stopStreaming } = stream;

  // The mic is locked while the checkout sheet is open or a payment just went through.
  const micLocked = paymentOpen || payment.status === "paid";

  useEffect(() => {
    if (paymentOpen && isStreaming) stopStreaming();
  }, [paymentOpen, isStreaming, stopStreaming]);

  const onWake = useCallback(() => {
    setTimeout(() => void startStreaming(), WAKE_START_DELAY_MS);
  }, [startStreaming]);

  useWakeWord({ enabled: !isStreaming && !micLocked, language, onWake });

  // ── next customer ────────────────────────────────────────────────────

  const beginNextOrder = useCallback(() => {
    if (isStreaming) stopStreaming();
    if (sessionId) {
      void api.deleteSession(sessionId).catch((err) => {
        console.warn("Unable to end the previous session cleanly:", err);
      });
    }

    resetPayment();
    setSessionId(null);
    setSession(null);
    setCurrentOrder(EMPTY_ORDER);
    setHistory([]);
    lastOrderVersionRef.current = 0;
    setStartFreshSession(true);
  }, [isStreaming, sessionId, stopStreaming, resetPayment]);

  // once the old session is gone, reopen the mic for the next customer
  useEffect(() => {
    if (!startFreshSession || sessionId !== null) return;
    const timer = setTimeout(() => {
      setStartFreshSession(false);
      void startStreaming();
    }, FRESH_SESSION_START_DELAY_MS);
    return () => clearTimeout(timer);
  }, [startFreshSession, sessionId, startStreaming]);

  useEffect(
    () => () => {
      if (nextOrderTimer.current) clearTimeout(nextOrderTimer.current);
    },
    [],
  );

  const confirmMockPayment = useCallback(async () => {
    if (!sessionId) return;
    const ok = await confirmMock(sessionId);
    if (ok) {
      // leave "Payment complete" visible for a moment, then reset for the next customer
      nextOrderTimer.current = setTimeout(beginNextOrder, NEXT_ORDER_DELAY_MS);
    }
  }, [sessionId, confirmMock, beginNextOrder]);

  // ── derived view state ───────────────────────────────────────────────

  const orderItems = currentOrder.items;
  const totals = useMemo(() => calculateTotals(currentOrder.total || 0), [currentOrder.total]);
  const { suggestions, dismiss: dismissSuggestions } = useSuggestions(orderItems, menu);

  const categories = useMemo(() => ["all", ...Object.keys(menu)], [menu]);
  const visibleMenuItems: MenuItem[] = useMemo(() => {
    if (suggestions.length > 0) return suggestions;
    return activeCategory === "all" ? Object.values(menu).flat() : (menu[activeCategory] ?? []);
  }, [suggestions, menu, activeCategory]);

  const toggleMic = useCallback(() => {
    if (isStreaming) stopStreaming();
    else void startStreaming();
  }, [isStreaming, startStreaming, stopStreaming]);

  return {
    control: {
      sessionId,
      status: stream.status,
      statusLabel: STATUS_LABEL[stream.status],
      isStreaming,
      isTtsPlaying: stream.isTtsPlaying,
      micDisabled: stream.status === "connecting" || micLocked,
      clock,
      language,
      setLanguage,
      toggleMic,
      error: stream.error,
    },
    chat: {
      history,
      partialTranscript: stream.partialTranscript,
    },
    menu: {
      loading: menuLoading,
      error: menuError,
      retry: retryMenu,
      categories,
      activeCategory,
      setActiveCategory,
      items: visibleMenuItems,
      showingSuggestions: suggestions.length > 0,
      dismissSuggestions,
    },
    order: {
      items: orderItems,
      totals,
      canPay: Boolean(sessionId && payment.request && payment.status !== "processing"),
    },
    payment: {
      status: payment.status,
      request: payment.request,
      open: payment.open,
      error: payment.error,
      orderRef: payment.orderRef,
      hasSession: Boolean(sessionId),
      startCheckout: payment.startCheckout,
      confirmMock: confirmMockPayment,
      dismiss: payment.dismiss,
    },
  };
}

export type OrderController = ReturnType<typeof useOrderController>;
