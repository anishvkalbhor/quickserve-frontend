import { ShoppingCart } from "lucide-react";

import type { OrderController } from "@/features/order/hooks/use-order-controller";
import { formatRupees } from "@/features/order/lib/order-math";

export const ORDER_PANEL_ID = "order-panel";

/**
 * On narrow screens the layout stacks, which puts the cart far below a long menu.
 * This sticky bar keeps the running total in view and jumps to the order.
 * Hidden on large screens (the cart is a visible column there) and while empty.
 */
export function MobileCartBar({ order }: { order: OrderController["order"] }) {
  const count = order.items.length;
  if (count === 0) return null;

  return (
    <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-white/95 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-[0_-12px_30px_rgba(15,23,42,0.08)] backdrop-blur lg:hidden">
      <a
        href={`#${ORDER_PANEL_ID}`}
        className="flex items-center justify-between gap-3 rounded-lg bg-gradient-to-r from-brand to-brand-bright px-5 py-3 text-white shadow-brand"
      >
        <span className="flex items-center gap-2 text-sm font-bold">
          <ShoppingCart className="h-5 w-5" aria-hidden />
          View order · {count} item{count === 1 ? "" : "s"}
        </span>
        <span className="text-base font-black">{formatRupees(order.totals.grandTotal)}</span>
      </a>
    </div>
  );
}
