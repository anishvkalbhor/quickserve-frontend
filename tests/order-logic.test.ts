import { describe, expect, it } from "vitest";

import { buildFoodFallbackDataUri } from "@/features/order/lib/fallback-image";
import {
  findMenuItemByName,
  mapOrderItems,
  parsePriceValue,
  resolveImageUrl,
  resolveTotal,
  sumOrder,
} from "@/features/order/lib/order-mapping";
import { calculateTotals, formatRupees, formatRupeesExact } from "@/features/order/lib/order-math";
import { computeSuggestions } from "@/features/order/lib/suggestions";
import { isWakeWord } from "@/features/order/lib/wake-word";
import type { MenuData, OrderItem } from "@/types/api";

const MENU: MenuData = {
  burgers: [
    { id: 1, name: "Chicken Zinger Burger", price: 169, category: "burgers", image_url: "/menu-images/zinger.jpg", popular: true },
    { id: 2, name: "Veg Zinger Burger", price: 139, category: "burgers" },
    { id: 3, name: "Classic Zinger Burger", price: 149, category: "burgers", popular: true },
    { id: 4, name: "Double Zinger", price: 229, category: "burgers" },
  ],
  sides: [
    { id: 10, name: "Large Fries", price: 129, category: "sides", image_url: "/menu-images/fries.jpg" },
    { id: 11, name: "Peri Peri Fries", price: 119, category: "sides", popular: true },
  ],
  beverages: [{ id: 20, name: "Pepsi", price: 60, category: "beverages" }],
};

describe("parsePriceValue", () => {
  it("accepts numbers, Mongo decimals and currency strings", () => {
    expect(parsePriceValue(169)).toBe(169);
    expect(parsePriceValue({ $numberDecimal: "129.50" })).toBe(129.5);
    expect(parsePriceValue("Rs 179")).toBe(179);
    expect(parsePriceValue("₹1,299.00".replace(",", ""))).toBe(1299);
  });

  it("falls back to the menu price by name for junk values", () => {
    expect(parsePriceValue("xxx", MENU, "Pepsi")).toBe(60);
    expect(parsePriceValue(undefined, MENU, "pepsi")).toBe(60); // case-insensitive
    expect(parsePriceValue(Number.NaN, MENU, "Large Fries")).toBe(129);
    expect(parsePriceValue("", MENU, "Large Fries")).toBe(129);
  });

  it("returns 0 when there is nothing to go on", () => {
    expect(parsePriceValue("xxx")).toBe(0);
    expect(parsePriceValue(null, MENU, "Unknown dish")).toBe(0);
  });
});

describe("resolveImageUrl", () => {
  it("prefers the line's own image, then id, then name", () => {
    expect(resolveImageUrl({ image_url: " /own.jpg " }, MENU)).toBe("/own.jpg");
    expect(resolveImageUrl({ id: 1 }, MENU)).toBe("/menu-images/zinger.jpg");
    expect(resolveImageUrl({}, MENU, "large fries")).toBe("/menu-images/fries.jpg");
  });

  it("is undefined when nothing matches or the match has no image", () => {
    expect(resolveImageUrl({ id: 999 }, MENU, "Nope")).toBeUndefined();
    expect(resolveImageUrl({ id: 2 }, MENU)).toBeUndefined();
  });
});

describe("mapOrderItems", () => {
  it("normalises the LLM-style cart the backend sends (no id/category)", () => {
    const items = mapOrderItems(
      [
        { name: "Chicken Zinger Burger", price: 169, quantity: 2, modifiers: [], subtotal: 338 },
        { name: "Large Fries", price: "xxx", quantity: "1" },
        { price: 10, quantity: 0 },
      ],
      MENU,
    );
    expect(items).toEqual([
      { id: 1, name: "Chicken Zinger Burger", price: 169, quantity: 2, category: "burgers", image_url: "/menu-images/zinger.jpg" },
      { id: 2, name: "Large Fries", price: 129, quantity: 1, category: "sides", image_url: "/menu-images/fries.jpg" },
      { id: 3, name: "Item 3", price: 10, quantity: 1, category: undefined, image_url: undefined },
    ]);
  });

  it("keeps a category the line already has", () => {
    const [item] = mapOrderItems([{ name: "Large Fries", price: 1, category: "combos" }], MENU);
    expect(item?.category).toBe("combos");
  });

  it("clamps quantity to at least 1 and keeps given ids", () => {
    const [item] = mapOrderItems([{ id: 77, name: "X", price: 1, quantity: -3 }], {});
    expect(item).toMatchObject({ id: 77, quantity: 1 });
  });

  it("sums and resolves totals", () => {
    const items = mapOrderItems([{ name: "A", price: 100, quantity: 2 }, { name: "B", price: 50, quantity: 1 }], {});
    expect(sumOrder(items)).toBe(250);
    expect(resolveTotal(300, items)).toBe(300);
    expect(resolveTotal(undefined, items)).toBe(250);
    expect(resolveTotal(Number.NaN, items)).toBe(250);
    expect(resolveTotal("300", items)).toBe(250);
  });

  it("finds menu items case-insensitively", () => {
    expect(findMenuItemByName(MENU, "  PEPSI ")?.id).toBe(20);
    expect(findMenuItemByName(MENU, undefined)).toBeUndefined();
  });
});

describe("totals and formatting", () => {
  it("adds 8% tax on top of the subtotal", () => {
    const t = calculateTotals(467);
    expect(t.subtotal).toBe(467);
    expect(t.tax).toBeCloseTo(37.36, 2);
    expect(t.grandTotal).toBeCloseTo(504.36, 2);
  });

  it("is safe for bad input", () => {
    expect(calculateTotals(Number.NaN)).toEqual({ subtotal: 0, tax: 0, grandTotal: 0 });
    expect(formatRupees(Number.NaN)).toBe("₹0");
  });

  it("formats whole and exact rupees", () => {
    expect(formatRupees(504.36)).toBe("₹504");
    expect(formatRupees(169)).toBe("₹169");
    expect(formatRupeesExact(467)).toBe("₹467.00");
  });
});

describe("computeSuggestions", () => {
  const order = (...names: string[]): OrderItem[] =>
    names.map((name, i) => ({ id: i, name, price: 1, quantity: 1 }));

  it("is empty for an empty cart or empty menu", () => {
    expect(computeSuggestions([], MENU)).toEqual([]);
    expect(computeSuggestions(order("Pepsi"), {})).toEqual([]);
  });

  it("suggests popular items from the categories already ordered, 3 per category", () => {
    const names = computeSuggestions(order("Chicken Zinger Burger"), MENU).map((i) => i.name);
    expect(names).toHaveLength(3);
    expect(names.slice(0, 2).sort()).toEqual(["Chicken Zinger Burger", "Classic Zinger Burger"]); // popular first
  });

  it("covers every category in the cart without duplicates", () => {
    const result = computeSuggestions(order("Chicken Zinger Burger", "Large Fries", "Large Fries"), MENU);
    expect(result.map((i) => i.id)).toEqual([...new Set(result.map((i) => i.id))]);
    expect(new Set(result.map((i) => i.category))).toEqual(new Set(["burgers", "sides"]));
  });

  it("uses a line's own category when the name is not on the menu", () => {
    const lines: OrderItem[] = [{ id: 1, name: "Mystery", price: 1, quantity: 1, category: "beverages" }];
    expect(computeSuggestions(lines, MENU).map((i) => i.name)).toEqual(["Pepsi"]);
  });
});

describe("isWakeWord", () => {
  it("matches the wake phrases as whole words", () => {
    for (const phrase of ["hello", "Hello there", "hey", "oh hey!", "hi there", "well, hello", "HEY THERE"]) {
      expect(isWakeWord(phrase), phrase).toBe(true);
    }
  });

  it("does not trigger on words that merely contain a wake phrase", () => {
    // the legacy substring check started the microphone on all of these
    for (const phrase of ["they want a burger", "chello", "wheyprotein shake", "shell", "this", "hi"]) {
      expect(isWakeWord(phrase), phrase).toBe(false);
    }
  });
});

describe("fallback image", () => {
  it("renders a labelled SVG data URI", () => {
    const uri = buildFoodFallbackDataUri("rice_bowls");
    expect(uri.startsWith("data:image/svg+xml;utf8,")).toBe(true);
    expect(decodeURIComponent(uri)).toContain("RICEBOWLS");
    expect(decodeURIComponent(buildFoodFallbackDataUri(""))).toContain("FOOD");
    expect(decodeURIComponent(buildFoodFallbackDataUri("a-very-long-category-name"))).toContain("AVERYLONGCATEG");
  });
});
