/**
 * Normalising what the backend sends into what the UI renders.
 * Pure functions: the menu is passed in, so they can be tested without React.
 */

import type { MenuData, MenuItem, OrderItem, RawOrderItem } from "@/types/api";

const norm = (s: string) => s.trim().toLowerCase();

const allItems = (menu: MenuData): MenuItem[] => Object.values(menu).flat();

export function findMenuItemByName(menu: MenuData, name?: string): MenuItem | undefined {
  if (!name) return undefined;
  const wanted = norm(name);
  return allItems(menu).find((m) => norm(m.name) === wanted);
}

/**
 * Best-effort numeric price.
 * Accepts numbers, Mongo `{ $numberDecimal }`, and strings like "Rs 179";
 * placeholder strings ("xxx") and anything unparseable fall back to the menu
 * price for `itemName`, then 0.
 */
export function parsePriceValue(raw: unknown, menu: MenuData = {}, itemName?: string): number {
  if (typeof raw === "number" && Number.isFinite(raw)) return raw;

  if (raw && typeof raw === "object" && "$numberDecimal" in raw) {
    const v = Number((raw as { $numberDecimal: unknown }).$numberDecimal);
    if (Number.isFinite(v)) return v;
  }

  if (typeof raw === "string") {
    const text = norm(raw);
    if (!text.includes("xxx")) {
      const parsed = Number(text.replace(/[^0-9.-]/g, ""));
      if (text !== "" && Number.isFinite(parsed)) return parsed;
    }
  }

  const fromMenu = findMenuItemByName(menu, itemName);
  if (fromMenu && Number.isFinite(fromMenu.price)) return fromMenu.price;
  return 0;
}

/** Image for a cart line: its own URL, else the menu item matched by id, else by name. */
export function resolveImageUrl(
  raw: Pick<RawOrderItem, "id" | "image_url">,
  menu: MenuData,
  itemName?: string,
): string | undefined {
  const direct = typeof raw.image_url === "string" ? raw.image_url.trim() : "";
  if (direct) return direct;

  const rawId = Number(raw.id);
  if (Number.isFinite(rawId)) {
    const byId = allItems(menu).find((m) => m.id === rawId);
    if (byId?.image_url) return byId.image_url;
  }

  return findMenuItemByName(menu, itemName)?.image_url || undefined;
}

export function mapOrderItems(rawItems: RawOrderItem[], menu: MenuData): OrderItem[] {
  return rawItems.map((item, idx) => {
    const name = item.name || `Item ${idx + 1}`;
    return {
      id: item.id ?? idx + 1,
      name,
      price: parsePriceValue(item.price, menu, name),
      quantity: Math.max(1, Number(item.quantity) || 1),
      // the LLM cart carries no category; the menu knows it
      category: item.category ?? findMenuItemByName(menu, name)?.category,
      image_url: resolveImageUrl(item, menu, name),
    };
  });
}

export function sumOrder(items: OrderItem[]): number {
  return items.reduce((sum, i) => sum + i.price * i.quantity, 0);
}

/** Use the server total when it is a real number, otherwise recompute from the lines. */
export function resolveTotal(serverTotal: unknown, items: OrderItem[]): number {
  return typeof serverTotal === "number" && Number.isFinite(serverTotal)
    ? serverTotal
    : sumOrder(items);
}
