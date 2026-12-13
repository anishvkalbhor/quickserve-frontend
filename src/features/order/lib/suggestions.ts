import { SUGGESTIONS_PER_CATEGORY } from "@/features/order/constants";
import { findMenuItemByName } from "@/features/order/lib/order-mapping";
import type { MenuData, MenuItem, OrderItem } from "@/types/api";

/**
 * "Based on your order": for every category already in the cart, the most
 * popular items of that category (deduplicated, up to 3 per category).
 */
export function computeSuggestions(orderItems: OrderItem[], menu: MenuData): MenuItem[] {
  if (orderItems.length === 0) return [];
  if (Object.keys(menu).length === 0) return [];

  const categories = new Set<string>();
  for (const item of orderItems) {
    if (item.category) categories.add(item.category);
    const found = findMenuItemByName(menu, item.name);
    if (found) categories.add(found.category);
  }

  const picked: MenuItem[] = [];
  for (const category of categories) {
    const byPopularity = [...(menu[category] ?? [])].sort(
      (a, b) => Number(Boolean(b.popular)) - Number(Boolean(a.popular)),
    );
    picked.push(...byPopularity.slice(0, SUGGESTIONS_PER_CATEGORY));
  }

  const seen = new Set<number>();
  return picked.filter((item) => !seen.has(item.id) && seen.add(item.id));
}
