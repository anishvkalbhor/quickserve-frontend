"use client";

import { CommandsCard } from "@/features/order/components/commands-card";
import { ControlPanel } from "@/features/order/components/control-panel";
import { LiveChat } from "@/features/order/components/live-chat";
import { MenuPanel } from "@/features/order/components/menu-panel";
import { MobileCartBar } from "@/features/order/components/mobile-cart-bar";
import { OrderPanel } from "@/features/order/components/order-panel";
import { PaymentSheet } from "@/features/order/components/payment-sheet";
import { useOrderController } from "@/features/order/hooks/use-order-controller";

/**
 * The voice ordering screen: controls + chat (left), menu (centre), cart (right).
 * All state lives in `useOrderController`; everything below is presentational.
 */
export function OrderScreen() {
  const c = useOrderController();

  return (
    <div className="min-h-screen bg-canvas text-ink lg:h-screen lg:overflow-hidden">
      <div className="grid min-h-screen grid-cols-1 lg:h-full lg:min-h-0 lg:grid-cols-[360px_minmax(0,1fr)_320px]">
        <aside
          aria-label="Voice controls"
          className="flex flex-col border-b border-line lg:h-full lg:min-h-0 lg:overflow-hidden lg:border-r lg:border-b-0"
        >
          <ControlPanel control={c.control} />
          <LiveChat history={c.chat.history} partialTranscript={c.chat.partialTranscript} />
          <CommandsCard />
        </aside>

        <MenuPanel menu={c.menu} />
        <OrderPanel order={c.order} payment={c.payment} />
      </div>

      <MobileCartBar order={c.order} />
      <PaymentSheet payment={c.payment} order={c.order} />
    </div>
  );
}
