import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { CommandsCard } from "@/features/order/components/commands-card";
import { ControlPanel } from "@/features/order/components/control-panel";
import { FoodImage } from "@/features/order/components/food-image";
import { LiveChat } from "@/features/order/components/live-chat";
import { MenuPanel } from "@/features/order/components/menu-panel";
import { MobileCartBar } from "@/features/order/components/mobile-cart-bar";
import { OrderPanel } from "@/features/order/components/order-panel";
import { PaymentSheet } from "@/features/order/components/payment-sheet";
import type { OrderController } from "@/features/order/hooks/use-order-controller";
import { calculateTotals } from "@/features/order/lib/order-math";
import type { ConversationMessage, MenuItem, OrderItem, PaymentRequest } from "@/types/api";

// ── fixtures ─────────────────────────────────────────────────────────────

const control = (over: Partial<OrderController["control"]> = {}): OrderController["control"] => ({
  sessionId: null,
  status: "idle",
  statusLabel: "STANDBY",
  isStreaming: false,
  isTtsPlaying: false,
  micDisabled: false,
  clock: "07:35 PM",
  language: "english",
  setLanguage: vi.fn(),
  toggleMic: vi.fn(),
  error: null,
  ...over,
});

const ITEMS: OrderItem[] = [
  { id: 1, name: "Chicken Zinger Burger", price: 169, quantity: 2, category: "burgers", image_url: "/menu-images/z.jpg" },
  { id: 2, name: "Large Fries", price: 129, quantity: 1, category: "rice_bowls" },
];

const orderVm = (over: Partial<OrderController["order"]> = {}): OrderController["order"] => ({
  items: ITEMS,
  totals: calculateTotals(467),
  canPay: true,
  ...over,
});

const paymentVm = (over: Partial<OrderController["payment"]> = {}): OrderController["payment"] => ({
  status: "idle",
  request: null,
  open: false,
  error: null,
  orderRef: null,
  hasSession: true,
  startCheckout: vi.fn(),
  confirmMock: vi.fn(),
  dismiss: vi.fn(),
  ...over,
});

const PENDING: PaymentRequest = {
  payment_id: "pay_1",
  provider: "razorpay",
  status: "pending",
  amount: 467,
  currency: "INR",
  mode: "mock",
  qr_code_url: "https://qr.example/x.png",
  checkout_url: "https://checkout.quickserve.local/x",
};

// ── ControlPanel ─────────────────────────────────────────────────────────

describe("ControlPanel", () => {
  it("shows the status, session and a start-the-mic button when idle", () => {
    render(<ControlPanel control={control({ sessionId: "session_1797060734_abcd1234" })} />);
    expect(screen.getByText("STANDBY")).toBeInTheDocument();
    expect(screen.getByText("SES-ABCD1234")).toBeInTheDocument();
    expect(screen.getByText("Tap mic to start")).toBeInTheDocument();
    const mic = screen.getByRole("button", { name: "Start the microphone" });
    expect(mic).toHaveAttribute("aria-pressed", "false");
  });

  it("shows 'New Session' before a session exists, and toggles the mic on click", () => {
    const c = control();
    render(<ControlPanel control={c} />);
    expect(screen.getByText("New Session")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Start the microphone" }));
    expect(c.toggleMic).toHaveBeenCalledTimes(1);
  });

  it("reflects a live stream: pause button, hint, language locked", () => {
    render(<ControlPanel control={control({ isStreaming: true, status: "listening", statusLabel: "LISTENING" })} />);
    expect(screen.getByRole("button", { name: "Pause the microphone" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByText("Speak your order, tap mic to pause")).toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: "Ordering language" })).toBeDisabled();
  });

  it("disables the mic while connecting or locked", () => {
    render(<ControlPanel control={control({ micDisabled: true, status: "connecting", statusLabel: "CONNECTING" })} />);
    expect(screen.getByRole("button", { name: /microphone/ })).toBeDisabled();
  });

  it("lets the customer pick Hindi or Marathi", () => {
    const c = control();
    render(<ControlPanel control={c} />);
    const select = screen.getByRole("combobox", { name: "Ordering language" });
    expect(within(select).getAllByRole("option").map((o) => o.textContent)).toEqual(["English", "Hindi", "Marathi"]);
    fireEvent.change(select, { target: { value: "marathi" } });
    expect(c.setLanguage).toHaveBeenCalledWith("marathi");
  });

  it("announces errors", () => {
    render(<ControlPanel control={control({ error: "WebSocket connection error" })} />);
    expect(screen.getByRole("alert")).toHaveTextContent("WebSocket connection error");
  });

  it("only reveals 'AI Speaking' while the reply plays", () => {
    const { rerender } = render(<ControlPanel control={control()} />);
    expect(screen.getByText("AI Speaking").parentElement).toHaveClass("opacity-0");
    rerender(<ControlPanel control={control({ isTtsPlaying: true })} />);
    expect(screen.getByText("AI Speaking").parentElement).toHaveClass("opacity-100");
  });
});

// ── LiveChat ─────────────────────────────────────────────────────────────

describe("LiveChat", () => {
  const msg = (role: ConversationMessage["role"], content: string): ConversationMessage => ({ role, content });

  it("invites the customer to speak when empty", () => {
    render(<LiveChat history={[]} partialTranscript="" />);
    expect(screen.getByText(/to get started/)).toBeInTheDocument();
  });

  it("shows the latest messages with who said them", () => {
    render(<LiveChat history={[msg("user", "two zinger burgers"), msg("assistant", "Added two. Anything else?")]} partialTranscript="" />);
    const log = screen.getByRole("log", { name: "Conversation" });
    expect(within(log).getByText("two zinger burgers")).toBeInTheDocument();
    expect(within(log).getByText("Added two. Anything else?")).toBeInTheDocument();
    expect(within(log).getByText("You")).toBeInTheDocument();
    expect(within(log).getByText("Assistant")).toBeInTheDocument();
    expect(screen.queryByText(/to get started/)).toBeNull();
  });

  it("keeps only the last six messages", () => {
    const history = Array.from({ length: 9 }, (_, i) => msg(i % 2 ? "assistant" : "user", `message ${i}`));
    render(<LiveChat history={history} partialTranscript="" />);
    expect(screen.queryByText("message 2")).toBeNull();
    expect(screen.getByText("message 3")).toBeInTheDocument();
    expect(screen.getByText("message 8")).toBeInTheDocument();
  });

  it("shows what the browser is hearing right now", () => {
    render(<LiveChat history={[]} partialTranscript="add a zinger" />);
    expect(screen.getByText("add a zinger...")).toBeInTheDocument();
    expect(screen.queryByText(/to get started/)).toBeNull();
  });

  it("scrolls to the newest message", () => {
    const { rerender } = render(<LiveChat history={[]} partialTranscript="" />);
    rerender(<LiveChat history={[msg("user", "hi")]} partialTranscript="" />);
    expect(Element.prototype.scrollIntoView).toHaveBeenCalled();
  });
});

describe("CommandsCard", () => {
  it("lists the voice shortcuts", () => {
    render(<CommandsCard />);
    expect(screen.getByText(/I would like to confirm and pay/)).toBeInTheDocument();
    expect(screen.getByText(/I would like to start again/)).toBeInTheDocument();
    expect(screen.getAllByRole("listitem")).toHaveLength(3);
  });
});

// ── MenuPanel ────────────────────────────────────────────────────────────

describe("MenuPanel", () => {
  const items: MenuItem[] = [
    { id: 1, name: "Chicken Zinger Burger", price: 169, category: "burgers", popular: true, spicy: true, description: "Spicy fillet" },
    { id: 2, name: "Pepsi", price: 60, category: "beverages" },
  ];
  const vm = (over: Partial<OrderController["menu"]> = {}): OrderController["menu"] => ({
    loading: false,
    error: null,
    retry: vi.fn(),
    categories: ["all", "burgers", "rice_bowls"],
    activeCategory: "all",
    setActiveCategory: vi.fn(),
    items,
    showingSuggestions: false,
    dismissSuggestions: vi.fn(),
    ...over,
  });

  it("renders item cards with price, badges and category", () => {
    render(<MenuPanel menu={vm()} />);
    const card = screen.getByText("Chicken Zinger Burger").closest("article") as HTMLElement;
    expect(within(card).getByText("₹169")).toBeInTheDocument();
    expect(within(card).getByText("Popular")).toBeInTheDocument();
    expect(within(card).getByText("Spicy")).toBeInTheDocument();
    expect(within(card).getByText("Spicy fillet")).toBeInTheDocument();
    expect(within(card).getByText("burgers")).toBeInTheDocument();
    expect(screen.getAllByRole("article")).toHaveLength(2);
  });

  it("filters by category and marks the active one", () => {
    const m = vm({ activeCategory: "burgers" });
    render(<MenuPanel menu={m} />);
    const group = screen.getByRole("group", { name: "Menu categories" });
    expect(within(group).getByRole("button", { name: "burgers" })).toHaveAttribute("aria-pressed", "true");
    expect(within(group).getByRole("button", { name: "all" })).toHaveAttribute("aria-pressed", "false");
    fireEvent.click(within(group).getByRole("button", { name: "rice bowls" })); // underscores are shown as spaces
    expect(m.setActiveCategory).toHaveBeenCalledWith("rice_bowls");
  });

  it("explains and dismisses suggestions", () => {
    const m = vm({ showingSuggestions: true });
    render(<MenuPanel menu={m} />);
    expect(screen.getByText("Based on your order")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Show all items" }));
    expect(m.dismissSuggestions).toHaveBeenCalled();
  });

  it("shows loading, error with retry, and empty states", () => {
    const { rerender } = render(<MenuPanel menu={vm({ loading: true, items: [] })} />);
    expect(screen.getByRole("status")).toHaveTextContent("Loading menu...");

    const m = vm({ error: "We couldn't load the menu. Check that the backend is running.", items: [] });
    rerender(<MenuPanel menu={m} />);
    expect(screen.getByRole("alert")).toHaveTextContent("couldn't load the menu");
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(m.retry).toHaveBeenCalled();

    rerender(<MenuPanel menu={vm({ items: [] })} />);
    expect(screen.getByText("No items available")).toBeInTheDocument();
  });
});

// ── OrderPanel ───────────────────────────────────────────────────────────

describe("OrderPanel", () => {
  it("invites speech when the cart is empty and still shows zero totals", () => {
    render(<OrderPanel order={orderVm({ items: [], totals: calculateTotals(0), canPay: false })} payment={paymentVm()} />);
    expect(screen.getByText(/Order is empty/)).toBeInTheDocument();
    expect(screen.getByText("0 items")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Say 'confirm order' to pay/ })).toBeDisabled();
  });

  it("lists lines with quantity and line totals, and adds tax", () => {
    render(<OrderPanel order={orderVm()} payment={paymentVm()} />);
    expect(screen.getByText("2 items")).toBeInTheDocument();
    const burger = screen.getByText("Chicken Zinger Burger").closest("li") as HTMLElement;
    expect(within(burger).getByText("Qty: 2")).toBeInTheDocument();
    expect(within(burger).getByText("₹338")).toBeInTheDocument();
    expect(within(burger).getByText("burgers")).toBeInTheDocument();
    expect(screen.getByText("rice bowls")).toBeInTheDocument(); // underscores shown as a space

    expect(screen.getByText("Subtotal").nextSibling).toHaveTextContent("₹467");
    expect(screen.getByText("Tax (8%)").nextSibling).toHaveTextContent("₹37");
    expect(screen.getByText("Total Payable").nextSibling).toHaveTextContent("₹504");
  });

  it("singularises '1 item'", () => {
    render(<OrderPanel order={orderVm({ items: [ITEMS[0]!] })} payment={paymentVm()} />);
    expect(screen.getByText("1 item")).toBeInTheDocument();
  });

  it("enables 'Place Order' once a payment exists and starts checkout", () => {
    const p = paymentVm({ request: PENDING });
    render(<OrderPanel order={orderVm()} payment={p} />);
    const button = screen.getByRole("button", { name: /Place Order/ });
    expect(button).toBeEnabled();
    fireEvent.click(button);
    expect(p.startCheckout).toHaveBeenCalled();
  });

  it("shows progress while processing", () => {
    render(<OrderPanel order={orderVm({ canPay: false })} payment={paymentVm({ request: PENDING, status: "processing" })} />);
    expect(screen.getByRole("button", { name: /Processing/ })).toBeDisabled();
  });

  it("replaces the button with a confirmation once paid", () => {
    render(<OrderPanel order={orderVm()} payment={paymentVm({ status: "paid", orderRef: "order_123" })} />);
    expect(screen.getByRole("status")).toHaveTextContent("Payment Complete");
    expect(screen.getByText("order_123")).toBeInTheDocument();
    expect(screen.queryByRole("button")).toBeNull();
  });
});

// ── MobileCartBar ────────────────────────────────────────────────────────

describe("MobileCartBar", () => {
  it("is absent while the cart is empty", () => {
    const { container } = render(<MobileCartBar order={orderVm({ items: [], totals: calculateTotals(0) })} />);
    expect(container).toBeEmptyDOMElement();
  });

  it("shows the item count and payable total and jumps to the order panel", () => {
    render(<MobileCartBar order={orderVm()} />);
    const link = screen.getByRole("link", { name: /View order/ });
    expect(link).toHaveAttribute("href", "#order-panel");
    expect(link).toHaveTextContent("2 items");
    expect(link).toHaveTextContent("₹504"); // 467 + 8% tax
  });

  it("is hidden on large screens, where the cart is already a column", () => {
    render(<MobileCartBar order={orderVm({ items: [ITEMS[0]!] })} />);
    expect(screen.getByRole("link").parentElement).toHaveClass("lg:hidden");
    expect(screen.getByRole("link")).toHaveTextContent("1 item");
  });

  it("targets an element that exists: the order panel carries the anchor id", () => {
    render(<OrderPanel order={orderVm()} payment={paymentVm()} />);
    expect(document.getElementById("order-panel")).toBe(screen.getByRole("complementary", { name: "Your order" }));
  });
});

// ── PaymentSheet ─────────────────────────────────────────────────────────

describe("PaymentSheet", () => {
  const sheet = (p: OrderController["payment"]) => render(<PaymentSheet payment={p} order={orderVm()} />);

  it("renders nothing while closed", () => {
    sheet(paymentVm({ request: PENDING, open: false }));
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("shows the summary, QR code and amount when open", () => {
    sheet(paymentVm({ request: PENDING, open: true }));
    const dialog = screen.getByRole("dialog", { name: "QuickServe" });
    expect(dialog).toHaveAttribute("aria-modal", "true");
    expect(within(dialog).getByText("Chicken Zinger Burger")).toBeInTheDocument();
    expect(within(dialog).getByText("₹338.00")).toBeInTheDocument();
    expect(within(dialog).getByText("INR 467.00")).toBeInTheDocument();
    expect(within(dialog).getByText("razorpay")).toBeInTheDocument();
    expect(within(dialog).getByAltText("Payment QR code")).toHaveAttribute("src", "https://qr.example/x.png");
  });

  it("in demo mode offers only 'I have paid' (the mock checkout URL goes nowhere)", () => {
    const p = paymentVm({ request: { ...PENDING, mode: "mock" }, open: true });
    sheet(p);
    expect(screen.getByText(/Mock payment mode is active/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Open Checkout|Mock Checkout/ })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /I have paid/ }));
    expect(p.confirmMock).toHaveBeenCalled();
  });

  it("with a live gateway offers 'Open Checkout' and no way to self-confirm", () => {
    const p = paymentVm({ request: { ...PENDING, mode: "live" }, open: true });
    sheet(p);
    expect(screen.queryByText(/Mock payment mode/)).toBeNull();
    expect(screen.queryByRole("button", { name: /I have paid/ })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /Open Checkout/ }));
    expect(p.startCheckout).toHaveBeenCalled();
  });

  it("shows progress and errors", () => {
    sheet(paymentVm({ request: PENDING, open: true, status: "processing", error: "No pending payment found" }));
    expect(screen.getByRole("button", { name: /Confirming/ })).toBeDisabled();
    expect(screen.getByRole("alert")).toHaveTextContent("No pending payment found");
  });

  it("falls back when there is no QR code", () => {
    sheet(paymentVm({ request: { ...PENDING, qr_code_url: null }, open: true }));
    expect(screen.getByText("QR unavailable")).toBeInTheDocument();
  });

  it("closes with the close button and with Escape", () => {
    const p = paymentVm({ request: PENDING, open: true });
    sheet(p);
    fireEvent.click(screen.getByRole("button", { name: "Close payment popup" }));
    fireEvent.keyDown(window, { key: "Escape" });
    fireEvent.keyDown(window, { key: "Enter" });
    expect(p.dismiss).toHaveBeenCalledTimes(2);
  });
});

// ── FoodImage ────────────────────────────────────────────────────────────

describe("FoodImage", () => {
  it("uses the photo, and swaps to placeholder artwork if it fails to load", () => {
    render(<FoodImage src="/menu-images/pepsi.jpg" alt="Pepsi" label="beverages" />);
    const img = screen.getByAltText("Pepsi") as HTMLImageElement;
    expect(img.getAttribute("src")).toBe("/menu-images/pepsi.jpg");
    fireEvent.error(img);
    expect(img.getAttribute("src")).toMatch(/^data:image\/svg\+xml/);
    fireEvent.error(img); // no loop if the placeholder itself errors
    expect(img.getAttribute("src")).toMatch(/^data:image\/svg\+xml/);
  });

  it("goes straight to the placeholder when there is no image URL", () => {
    render(<FoodImage alt="Mystery" label="food" />);
    expect(screen.getByAltText("Mystery").getAttribute("src")).toMatch(/^data:image\/svg\+xml/);
  });
});
