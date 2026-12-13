import { FoodImage } from "@/features/order/components/food-image";
import { formatRupees } from "@/features/order/lib/order-math";
import type { MenuItem } from "@/types/api";

export function MenuCard({ item }: { item: MenuItem }) {
  return (
    <article className="group overflow-hidden rounded-[30px] border border-[#f3f2f1] bg-white p-1 shadow-card transition hover:-translate-y-0.5 hover:shadow-card-hover">
      <div className="relative overflow-hidden rounded-[24px]">
        <FoodImage
          src={item.image_url}
          alt={item.name}
          label={item.category}
          className="h-40 w-full object-cover transition duration-300 group-hover:scale-105"
        />
        <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
          {item.popular && (
            <span className="rounded-sm bg-brand px-2 py-0.5 text-[10px] font-bold tracking-[0.08em] text-white uppercase">
              Popular
            </span>
          )}
          {item.spicy && (
            <span className="rounded-sm bg-[#ff5722] px-2 py-0.5 text-[10px] font-bold tracking-[0.08em] text-white uppercase">
              Spicy
            </span>
          )}
        </div>
      </div>

      <div className="px-4 pt-3 pb-4">
        <div className="mb-1 flex items-start justify-between gap-2">
          <h4 className="text-base leading-5 font-bold text-ink">{item.name}</h4>
          <span className="text-sm font-bold text-brand">{formatRupees(item.price)}</span>
        </div>
        {item.description && (
          <p className="line-clamp-2 text-xs leading-4 text-muted">{item.description}</p>
        )}
        <div className="mt-3 inline-flex rounded-full bg-line-soft px-2.5 py-1 text-[10px] font-bold tracking-[0.08em] text-muted uppercase">
          {item.category}
        </div>
      </div>
    </article>
  );
}
