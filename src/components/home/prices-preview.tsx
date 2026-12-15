import type { ServiceCategory, ServiceItem } from "@/types/services";

const ROWS_PER_GROUP = 4;

/**
 * A short, varied sample of one category: items with a price not yet shown
 * come first (so four identical $28 rows don't crowd out French or Gel
 * Manicure), topped up in menu order, then shown in menu order.
 */
export function previewItems(items: ServiceItem[], max = ROWS_PER_GROUP): ServiceItem[] {
  const seenPrices = new Set<string>();
  const picked = new Set<ServiceItem>();
  for (const item of items) {
    if (picked.size >= max) break;
    if (seenPrices.has(item.price)) continue;
    seenPrices.add(item.price);
    picked.add(item);
  }
  for (const item of items) {
    if (picked.size >= max) break;
    picked.add(item);
  }
  return items.filter((item) => picked.has(item));
}

/** Names and prices from the live menu, grouped, two groups per row on desktop. */
export function PricesPreview({ menu }: { menu: ServiceCategory[] }) {
  const groups = menu
    .map((category) => ({ ...category, items: previewItems(category.items) }))
    .filter((category) => category.items.length > 0)
    .slice(0, 2);

  if (groups.length === 0) return null;

  return (
    <div className="home-prices-groups">
      {groups.map((group) => (
        <section key={group.id} aria-labelledby={`home-prices-${group.id}`}>
          <h3 id={`home-prices-${group.id}`} className="kicker home-prices-group-title">
            {group.title}
          </h3>
          <ul className="home-prices-list" data-reveal-children>
            {group.items.map((item) => (
              <li key={item.id} className="home-prices-row">
                <span className="home-prices-name">{item.name}</span>
                <span className="home-prices-leader" aria-hidden="true" />
                <span className="home-prices-price">{item.price}</span>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
