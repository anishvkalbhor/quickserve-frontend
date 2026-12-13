import type { Metadata } from "next";

import { OrderScreen } from "@/features/order/components/order-screen";

export const metadata: Metadata = {
  title: "Order",
  description: "Speak your order and watch your cart update live.",
};

export default function OrderPage() {
  return <OrderScreen />;
}
