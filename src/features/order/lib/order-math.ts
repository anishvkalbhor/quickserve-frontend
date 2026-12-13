import { TAX_RATE } from "@/features/order/constants";

export type Totals = { subtotal: number; tax: number; grandTotal: number };

export function calculateTotals(subtotal: number, taxRate: number = TAX_RATE): Totals {
  const safe = Number.isFinite(subtotal) ? subtotal : 0;
  const tax = safe * taxRate;
  return { subtotal: safe, tax, grandTotal: safe + tax };
}

/** Whole rupees, the way prices appear on the menu: "₹169". */
export function formatRupees(amount: number): string {
  return `₹${(Number.isFinite(amount) ? amount : 0).toFixed(0)}`;
}

/** Rupees with paise, used in the payment sheet: "₹467.00". */
export function formatRupeesExact(amount: number): string {
  return `₹${(Number.isFinite(amount) ? amount : 0).toFixed(2)}`;
}
