import { CheckCircle2, CreditCard, Loader2, ShoppingCart } from "lucide-react";

import { FoodImage } from "@/features/order/components/food-image";
import { ORDER_PANEL_ID } from "@/features/order/components/mobile-cart-bar";
import type { OrderController } from "@/features/order/hooks/use-order-controller";
import { formatRupees } from "@/features/order/lib/order-math";

/** The right column: the cart, totals and the pay button. */
export function OrderPanel({
  order,
  payment,
}: {
  order: OrderController["order"];
  payment: OrderController["payment"];
}) {
  const { items, totals } = order;
  const count = items.length;

  return (
    <aside
      id={ORDER_PANEL_ID}
      aria-label="Your order"
      className="flex flex-col bg-canvas px-5 py-5 pb-24 md:px-6 md:py-6 lg:h-full lg:min-h-0 lg:overflow-hidden lg:pb-6"
    >
      <div className="mb-4 flex items-center justify-between">
        <h3 className="text-[20px] font-black tracking-[-0.03em] text-ink md:text-[25px]">Your Order</h3>
        <span className="rounded-full bg-[#f7e7eb] px-4 py-1 text-xs font-bold text-brand">
          {count} item{count === 1 ? "" : "s"}
        </span>
      </div>

      <div className="scrollbar-slim flex-1 lg:min-h-0 lg:overflow-y-auto" aria-live="polite">
        {count === 0 ? (
          <div className="flex min-h-[190px] flex-col items-center justify-center rounded-[30px] border-[1.5px] border-dashed border-[#ddd6d3] bg-white/60 px-6 text-center">
            <ShoppingCart className="h-10 w-10 text-subtle" aria-hidden />
            <p className="mt-3 text-sm text-muted">
              Order is empty.
              <br />
              Speak to add items.
            </p>
          </div>
        ) : (
          <ul className="space-y-4">
            {items.map((item, index) => (
              <li key={`${item.id}-${index}`} className="flex items-start gap-4">
                <FoodImage
                  src={item.image_url}
                  alt={item.name}
                  label={item.category || "food"}
                  className="h-14 w-14 rounded-[18px] object-cover"
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-base leading-6 font-bold text-ink">{item.name}</p>
                  <p className="text-sm text-subtle capitalize">{(item.category || "Chef Special").replace(/_/g, " ")}</p>
                  <div className="mt-1.5 flex items-center justify-between">
                    <p className="text-sm font-semibold text-body">Qty: {item.quantity}</p>
                    <p className="text-lg font-bold text-ink">{formatRupees(item.price * item.quantity)}</p>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="mt-4 border-t border-line pt-4">
        <dl className="space-y-2 text-muted">
          <div className="flex items-center justify-between text-base">
            <dt>Subtotal</dt>
            <dd className="font-semibold">{formatRupees(totals.subtotal)}</dd>
          </div>
          <div className="flex items-center justify-between text-base">
            <dt>Tax (8%)</dt>
            <dd className="font-semibold">{formatRupees(totals.tax)}</dd>
          </div>
          <div className="flex items-center justify-between pt-2 text-[16px] leading-tight font-black md:text-[20px]">
            <dt className="text-ink">Total Payable</dt>
            <dd className="text-brand">{formatRupees(totals.grandTotal)}</dd>
          </div>
        </dl>

        {payment.status === "paid" ? (
          <div className="mt-4 rounded-lg border border-[#86efac] bg-[#ecfdf3] p-4" role="status">
            <div className="flex items-center gap-2 text-green-700">
              <CheckCircle2 className="h-5 w-5" aria-hidden />
              <span className="font-semibold">Payment Complete</span>
            </div>
            {payment.orderRef && <p className="mt-1 text-xs text-[#166534]">{payment.orderRef}</p>}
          </div>
        ) : (
          <button
            type="button"
            onClick={payment.startCheckout}
            disabled={!order.canPay}
            className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-brand to-brand-bright px-5 py-3 text-base font-bold text-white shadow-brand transition hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {payment.status === "processing" ? (
              <>
                <Loader2 className="h-5 w-5 animate-spin" aria-hidden />
                Processing...
              </>
            ) : (
              <>
                <CreditCard className="h-5 w-5" aria-hidden />
                {payment.request ? "Place Order" : "Say 'confirm order' to pay"}
              </>
            )}
          </button>
        )}

        <p className="mt-5 text-center text-[11px] font-bold tracking-[0.2em] text-subtle uppercase">
          Enjoy Your Meal!
        </p>
      </div>
    </aside>
  );
}
