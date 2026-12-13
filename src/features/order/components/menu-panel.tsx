import { Loader2, Utensils } from "lucide-react";

import { MenuCard } from "@/features/order/components/menu-card";
import type { OrderController } from "@/features/order/hooks/use-order-controller";
import { cn } from "@/lib/cn";

/** The centre column: category filter, "based on your order" suggestions and the item grid. */
export function MenuPanel({ menu }: { menu: OrderController["menu"] }) {
  const { loading, error, categories, activeCategory, items, showingSuggestions } = menu;

  return (
    <section
      aria-label="Digital menu"
      className="flex flex-col border-b border-line bg-white lg:h-full lg:min-h-0 lg:border-r lg:border-b-0"
    >
      <div className="border-b border-line-soft px-6 py-5 md:px-8">
        <h2 className="text-3xl font-black tracking-[-0.03em] text-ink md:text-[25px]">Digital Menu</h2>
        <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Menu categories">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => menu.setActiveCategory(cat)}
              aria-pressed={activeCategory === cat}
              className={cn(
                "rounded-full px-4 py-1.5 text-xs font-bold capitalize transition",
                activeCategory === cat
                  ? "bg-brand text-white"
                  : "bg-[#e8e6e6] text-body hover:bg-[#dddada]",
              )}
            >
              {cat.replace(/_/g, " ")}
            </button>
          ))}
        </div>

        {showingSuggestions && (
          <div className="mt-4 flex items-center justify-between rounded-2xl border border-[#fee2e2] bg-[#fff5f6] px-4 py-2.5">
            <p className="text-xs font-semibold tracking-[0.08em] text-brand uppercase">Based on your order</p>
            <button
              type="button"
              onClick={menu.dismissSuggestions}
              className="text-xs font-bold text-brand hover:underline"
            >
              Show all items
            </button>
          </div>
        )}
      </div>

      <div className="scrollbar-slim p-5 md:p-6 lg:min-h-0 lg:flex-1 lg:overflow-y-auto">
        {loading ? (
          <div className="flex h-full items-center justify-center gap-3" role="status">
            <Loader2 className="h-5 w-5 animate-spin text-brand" aria-hidden />
            <span className="text-sm text-muted">Loading menu...</span>
          </div>
        ) : error ? (
          <div className="flex h-full flex-col items-center justify-center gap-3 text-center" role="alert">
            <Utensils className="h-8 w-8 text-subtle" aria-hidden />
            <p className="max-w-xs text-sm text-muted">{error}</p>
            <button
              type="button"
              onClick={menu.retry}
              className="rounded-full bg-brand px-4 py-1.5 text-xs font-bold text-white hover:brightness-105"
            >
              Try again
            </button>
          </div>
        ) : items.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center gap-2">
            <Utensils className="h-8 w-8 text-subtle" aria-hidden />
            <p className="text-sm text-muted">No items available</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {items.map((item) => (
              <MenuCard key={item.id} item={item} />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
