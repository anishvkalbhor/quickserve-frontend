"use client";

import { AnimatePresence, motion } from "framer-motion";
import { CheckCircle2, ExternalLink, Loader2, X } from "lucide-react";
import { useEffect } from "react";

import { FoodImage } from "@/features/order/components/food-image";
import type { OrderController } from "@/features/order/hooks/use-order-controller";
import { formatRupeesExact } from "@/features/order/lib/order-math";

/** Bottom sheet shown when an order is confirmed: summary, QR code and the pay actions. */
export function PaymentSheet({
  payment,
  order,
}: {
  payment: OrderController["payment"];
  order: OrderController["order"];
}) {
  const { open, request, status, error } = payment;

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") payment.dismiss();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, payment]);

  const isMock = String(request?.mode ?? "").toLowerCase() === "mock";
  const items = order.items;

  return (
    <AnimatePresence>
      {open && request && (
        <>
          <motion.div
            className="fixed inset-0 z-40 bg-black/60 backdrop-blur-[1px]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={payment.dismiss}
          />

          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="payment-title"
            className="fixed inset-x-0 bottom-0 z-50 h-[84vh] w-full overflow-hidden rounded-t-[28px] border-x border-t border-[#f0e7e8] bg-[#fffaf9] shadow-[0_-24px_80px_rgba(0,0,0,0.25)]"
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%" }}
            transition={{ type: "spring", stiffness: 210, damping: 26 }}
          >
            <div className="mx-auto flex h-full w-full max-w-7xl flex-col px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] sm:px-6">
              <div className="mb-3 flex items-center justify-between">
                <div className="mx-auto h-1.5 w-16 rounded-full bg-[#d6d3d1]" aria-hidden />
              </div>

              <div className="mb-4 flex items-center justify-between border-b border-[#f0e7e8] pb-4">
                <div>
                  <p className="text-xs tracking-[0.25em] text-brand uppercase">Payment Gateway</p>
                  <h2 id="payment-title" className="mt-1 text-3xl font-black tracking-tight text-ink">
                    QuickServe
                  </h2>
                  <p className="mt-1 text-sm text-muted">Complete payment to place your order</p>
                </div>
                <button
                  type="button"
                  onClick={payment.dismiss}
                  className="rounded-md p-2 text-muted transition-colors hover:bg-[#f1eceb] hover:text-ink"
                  aria-label="Close payment popup"
                >
                  <X className="h-5 w-5" aria-hidden />
                </button>
              </div>

              <div className="grid min-h-0 flex-1 gap-4 md:grid-cols-[1.2fr_0.8fr]">
                {/* summary */}
                <div className="scrollbar-slim min-h-0 overflow-y-auto rounded-2xl border border-[#f0e7e8] bg-white p-4">
                  <div className="mb-3 flex items-center justify-between">
                    <h3 className="text-lg font-semibold text-ink">Order Summary</h3>
                    <span className="rounded-full border border-[#e7dfdf] px-3 py-1 text-xs text-muted uppercase">
                      {items.length} item{items.length === 1 ? "" : "s"}
                    </span>
                  </div>

                  <ul className="space-y-2">
                    {items.map((item, index) => (
                      <motion.li
                        key={`${item.id}-${index}`}
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: index * 0.04 }}
                        className="flex items-start justify-between gap-3 rounded-lg border border-[#f1eceb] bg-[#fffaf9] px-3 py-2"
                      >
                        <FoodImage
                          src={item.image_url}
                          alt={item.name}
                          label={item.category || "food"}
                          className="h-10 w-10 rounded object-cover"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-medium text-ink">{item.name}</p>
                          <p className="text-xs text-muted">Qty {item.quantity}</p>
                        </div>
                        <p className="text-sm font-semibold text-ink">
                          {formatRupeesExact(item.price * item.quantity)}
                        </p>
                      </motion.li>
                    ))}
                  </ul>

                  <div className="mt-4 rounded-xl border border-[#f9d2da] bg-[#fff3f5] p-4">
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-body">Total Payable</span>
                      <span className="text-2xl font-bold tracking-tight text-brand">
                        {(request.currency || "INR").toUpperCase()} {Number(request.amount || 0).toFixed(2)}
                      </span>
                    </div>
                  </div>
                </div>

                {/* pay */}
                <div className="flex min-h-0 flex-col rounded-2xl border border-[#f0e7e8] bg-white p-4">
                  <div className="mb-3 flex items-center justify-between">
                    <p className="text-sm text-muted">Provider</p>
                    <p className="text-sm font-semibold text-ink uppercase">{request.provider || "gateway"}</p>
                  </div>

                  <div className="mb-4 flex flex-1 items-center justify-center rounded-2xl border border-[#f1eceb] bg-[#fffaf9] p-3">
                    {request.qr_code_url ? (
                      <img
                        src={request.qr_code_url}
                        alt="Payment QR code"
                        className="h-56 w-56 rounded-xl bg-white p-2 shadow-lg"
                      />
                    ) : (
                      <p className="text-sm text-muted">QR unavailable</p>
                    )}
                  </div>

                  {error && (
                    <div
                      role="alert"
                      className="mb-3 rounded-md border border-[#fecaca] bg-tint px-3 py-2 text-xs text-[#b91c1c]"
                    >
                      {error}
                    </div>
                  )}

                  {isMock && (
                    <div className="mb-3 rounded-md border border-[#fde68a] bg-[#fffbeb] px-3 py-2 text-xs text-[#92400e]">
                      Mock payment mode is active. Do not send real money. Use the &quot;I have paid&quot; button
                      to simulate the payment.
                    </div>
                  )}

                  <div className="mt-auto grid gap-2">
                    {/* the mock gateway's checkout URL is a placeholder host, so there is nothing to open */}
                    {!isMock && (
                      <button
                        type="button"
                        onClick={payment.startCheckout}
                        className="flex items-center justify-center gap-2 rounded-md bg-gradient-to-r from-brand to-brand-bright px-4 py-3 text-sm font-semibold text-white transition hover:brightness-105"
                      >
                        <ExternalLink className="h-4 w-4" aria-hidden />
                        Open Checkout
                      </button>
                    )}
                    {isMock && (
                      <button
                        type="button"
                        onClick={payment.confirmMock}
                        disabled={status === "processing" || !payment.hasSession}
                        className="flex items-center justify-center gap-2 rounded-md bg-gradient-to-r from-brand to-brand-bright px-4 py-3 text-sm font-semibold text-white transition hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-70"
                      >
                        {status === "processing" ? (
                          <>
                            <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                            Confirming...
                          </>
                        ) : (
                          <>
                            <CheckCircle2 className="h-4 w-4" aria-hidden />I have paid
                          </>
                        )}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
