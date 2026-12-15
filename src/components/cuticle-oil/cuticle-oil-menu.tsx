import { ArrowUpRight } from "lucide-react";

import type { CuticleOilSale, CuticleOilScent } from "@/lib/cuticle-oil";
import { salePrice } from "@/lib/cuticle-oil-limits";

/** "Order now" button, or "Ordering opens soon" until Gabs pastes the form link. */
export function CuticleOilOrderButton({ orderUrl }: { orderUrl: string }) {
  if (!orderUrl) {
    return <span className="oil-order-status">Ordering opens soon</span>;
  }

  return (
    <a className="oil-order-link" href={orderUrl} target="_blank" rel="noopener noreferrer">
      Order now
      <ArrowUpRight size={16} aria-hidden />
    </a>
  );
}

export function CuticleOilPrice({ price, sale }: { price: string; sale: CuticleOilSale }) {
  const discounted = sale.active && price ? salePrice(price, sale.percent) : null;

  return (
    <div className="oil-pricing">
      <div className="oil-price-row">
        {price ? (
          <span className="oil-price">{discounted ?? price}</span>
        ) : (
          <span className="oil-order-status">Price coming soon</span>
        )}
        {discounted && (
          <s className="oil-original-price">
            <span className="sr-only">Regular price </span>
            {price}
          </s>
        )}
      </div>
      {sale.active && <span className="oil-sale-badge">{sale.percent}% off</span>}
    </div>
  );
}

export function CuticleOilScents({ scents }: { scents: CuticleOilScent[] }) {
  return (
    <div className="oil-scents">
      <h3 className="oil-scents-title">Scents</h3>
      {scents.length === 0 ? (
        <span className="text-muted-foreground">Scents coming soon.</span>
      ) : (
        <ul className="oil-scent-list" role="list">
          {scents.map(({ id, name, soldOut }) => (
            <li key={id} className="oil-scent">
              <span>{soldOut ? <s>{name}</s> : name}</span>
              {soldOut && <span className="oil-scent-status">Sold out</span>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
