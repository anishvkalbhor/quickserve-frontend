/** Placeholder artwork (an inline SVG) for menu items whose photo fails to load. */
export function buildFoodFallbackDataUri(label: string): string {
  const normalized = (label || "food").replace(/[^a-zA-Z0-9 ]/g, "").toUpperCase();
  const shortLabel = normalized.slice(0, 14) || "FOOD";
  const svg = `
    <svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 320 220'>
      <defs>
        <linearGradient id='g' x1='0' y1='0' x2='1' y2='1'>
          <stop offset='0%' stop-color='#27272a' />
          <stop offset='100%' stop-color='#18181b' />
        </linearGradient>
      </defs>
      <rect width='320' height='220' fill='url(#g)' />
      <circle cx='258' cy='48' r='52' fill='#f97316' opacity='0.22' />
      <circle cx='52' cy='192' r='62' fill='#fb923c' opacity='0.18' />
      <text x='50%' y='52%' dominant-baseline='middle' text-anchor='middle'
            fill='#f4f4f5' font-family='Arial, sans-serif' font-size='22' font-weight='700'>
        ${shortLabel}
      </text>
    </svg>
  `;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}
