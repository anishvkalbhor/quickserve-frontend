/** Shapes exchanged with the QuickServe backend (REST + WebSocket). */

export type SupportedLanguage = "english" | "hindi" | "marathi";

export type MenuItem = {
  id: number;
  name: string;
  price: number;
  description?: string;
  category: string;
  image_url?: string;
  popular?: boolean;
  spicy?: boolean;
  available?: boolean;
};

/** Menu items grouped by category key (e.g. "burgers", "rice_bowls"). */
export type MenuData = Record<string, MenuItem[]>;

/** A line in the cart as the UI shows it (after normalisation). */
export type OrderItem = {
  id: number;
  name: string;
  price: number;
  quantity: number;
  category?: string;
  image_url?: string;
};

export type OrderSnapshot = { items: OrderItem[]; total: number };

/**
 * A cart line exactly as the backend sends it. Fields are loose on purpose:
 * prices may be numbers, Mongo decimals or strings, and `id`/`category` are
 * often absent (the LLM cart is keyed by name).
 */
export type RawOrderItem = {
  id?: number;
  name?: string;
  price?: unknown;
  quantity?: unknown;
  category?: string;
  image_url?: string;
  modifiers?: string[];
  subtotal?: number;
  [key: string]: unknown;
};

export type RawOrder = {
  items?: RawOrderItem[];
  total?: number;
  order_version?: number;
};

export type ConversationMessage = {
  role: "user" | "assistant" | "system";
  content: string;
  timestamp?: number | string;
};

export type SessionData = {
  session_id: string;
  conversation_history: ConversationMessage[];
  current_order: { items: RawOrderItem[]; total: number; order_version?: number };
  order_version?: number;
  last_activity?: string;
};

export type PaymentRequest = {
  payment_id?: string;
  provider?: string;
  status?: string;
  amount?: number;
  currency?: string;
  mode?: "mock" | "live" | string;
  checkout_url?: string | null;
  qr_code_url?: string | null;
  qr_payload?: string | null;
  [key: string]: unknown;
};

export type MenuResponse = {
  success: boolean;
  menu: MenuData;
  offers: unknown[];
  version: number;
};

export type SessionResponse = { success: boolean; session: SessionData };

export type PaymentSessionResponse = {
  success: boolean;
  session_id: string;
  payment: PaymentRequest;
  current_order?: RawOrder;
};

export type MockConfirmResponse = {
  success: boolean;
  session_id: string;
  order_id?: string | null;
  payment: PaymentRequest;
};
