import { buildFoodFallbackDataUri } from "@/features/order/lib/fallback-image";

/** A menu / cart photo that swaps in placeholder artwork if the image is missing. */
export function FoodImage({
  src,
  alt,
  label,
  className,
}: {
  src?: string;
  alt: string;
  /** Text drawn on the placeholder (usually the category). */
  label: string;
  className?: string;
}) {
  const fallback = buildFoodFallbackDataUri(label);
  return (
    <img
      src={src || fallback}
      alt={alt}
      loading="lazy"
      onError={(e) => {
        if (e.currentTarget.src !== fallback) e.currentTarget.src = fallback;
      }}
      className={className}
    />
  );
}
