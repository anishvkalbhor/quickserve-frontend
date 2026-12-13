"use client";

import { useCallback, useMemo, useState } from "react";

import { computeSuggestions } from "@/features/order/lib/suggestions";
import type { MenuData, OrderItem } from "@/types/api";

/**
 * "Based on your order" suggestions. Dismissing them ("Show all items") lasts
 * until the order changes, when they come back for the new cart.
 */
export function useSuggestions(orderItems: OrderItem[], menu: MenuData) {
  const computed = useMemo(() => computeSuggestions(orderItems, menu), [orderItems, menu]);
  const [dismissedFor, setDismissedFor] = useState<OrderItem[] | null>(null);

  const dismiss = useCallback(() => setDismissedFor(orderItems), [orderItems]);
  const suggestions = dismissedFor === orderItems ? [] : computed;

  return { suggestions, dismiss };
}
