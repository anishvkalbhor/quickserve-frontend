"use client";

import { useCallback, useState } from "react";

import { api } from "@/lib/api";
import type { PaymentRequest } from "@/types/api";

export type PaymentStatus = "idle" | "processing" | "paid";

const isPending = (p?: PaymentRequest | null) =>
  ["pending", "created"].includes(String(p?.status ?? "").toLowerCase());

/** State machine for the checkout sheet that opens when an order is confirmed. */
export function usePaymentFlow() {
  const [status, setStatus] = useState<PaymentStatus>("idle");
  const [request, setRequest] = useState<PaymentRequest | null>(null);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [orderRef, setOrderRef] = useState<string | null>(null);

  const openSheet = useCallback(
    (payment: PaymentRequest) => {
      if (!payment) return;
      if (!open || payment.payment_id !== request?.payment_id) {
        setRequest(payment);
        setOpen(true);
      }
      setStatus("idle");
      setError(null);
    },
    [open, request?.payment_id],
  );

  /**
   * Open the sheet for `sessionId`: use the payment that arrived with the
   * event if it is pending, else the session's pending one, else create one.
   */
  const ensureSheet = useCallback(
    async (sessionId: string, incoming?: PaymentRequest | null) => {
      if (!sessionId) return;
      if (incoming && isPending(incoming)) {
        openSheet(incoming);
        return;
      }

      try {
        const existing = await api.getPaymentSession(sessionId).catch(() => null);
        if (existing && isPending(existing.payment)) {
          openSheet(existing.payment);
          return;
        }
        const created = await api.createPayment(sessionId);
        if (isPending(created.payment)) openSheet(created.payment);
      } catch (err) {
        console.error("Failed to open the payment sheet:", err);
      }
    },
    [openSheet],
  );

  /** "Open checkout". The mock gateway's URL is a placeholder host, so it is never opened. */
  const startCheckout = useCallback(() => {
    if (!request) return;
    setStatus("processing");
    setError(null);

    const isMock = String(request.mode ?? "").toLowerCase() === "mock";
    if (request.checkout_url && !isMock) {
      window.open(request.checkout_url, "_blank", "noopener,noreferrer");
    }
    // Real completion arrives from the backend; just release the button.
    setTimeout(() => setStatus("idle"), 300);
  }, [request]);

  /** Demo mode: simulate a successful payment. Resolves true on success. */
  const confirmMock = useCallback(
    async (sessionId: string): Promise<boolean> => {
      if (!sessionId) return false;
      try {
        setStatus("processing");
        setError(null);
        const data = await api.confirmMockPayment(sessionId);

        setStatus("paid");
        setOpen(false);
        setRequest((prev) => data.payment ?? prev);
        setOrderRef(
          data.order_id
            ? String(data.order_id)
            : `ORD-${sessionId.slice(-6).toUpperCase()}-${Date.now().toString().slice(-4)}`,
        );
        return true;
      } catch (err) {
        console.error("Mock payment confirmation failed:", err);
        setStatus("idle");
        setError(err instanceof Error ? err.message : "Unable to confirm payment right now.");
        return false;
      }
    },
    [],
  );

  const dismiss = useCallback(() => setOpen(false), []);

  const reset = useCallback(() => {
    setStatus("idle");
    setRequest(null);
    setOpen(false);
    setError(null);
    setOrderRef(null);
  }, []);

  return { status, request, open, error, orderRef, ensureSheet, startCheckout, confirmMock, dismiss, reset };
}
