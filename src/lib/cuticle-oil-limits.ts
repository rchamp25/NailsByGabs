/** Limits shared by the owner editor, the server actions and migration 017's checks. */
export const CUTICLE_OIL_LIMITS = {
  scentName: 40,
  price: 20,
  orderUrl: 500,
} as const;

/** Sale percent range; migration 022's check allows the same. */
export const CUTICLE_OIL_SALE_PERCENT = { min: 1, max: 90, default: 25 } as const;

export function isValidSalePercent(value: number): boolean {
  return (
    Number.isInteger(value) &&
    value >= CUTICLE_OIL_SALE_PERCENT.min &&
    value <= CUTICLE_OIL_SALE_PERCENT.max
  );
}

/**
 * Sale price for the free-text price Gabs types (e.g. "$12" or "12.50"), or
 * null when it has no single number to discount (e.g. "Ask me"), in which
 * case only the "% off" badge is shown.
 */
export function salePrice(price: string, percent: number): string | null {
  // Also matches a leading decimal point ("$.99"), so it isn't read as 99.
  const numbers = price.match(/\d*\.\d+|\d+/g);
  if (!numbers || numbers.length !== 1) return null;
  const amount = Number(numbers[0]);
  if (!Number.isFinite(amount) || amount <= 0) return null;
  const discounted = (amount * (100 - percent)) / 100;
  return `$${discounted.toFixed(2)}`;
}

/** The only size sold; shown next to the price. */
export const CUTICLE_OIL_SIZE = "30 ml bottle";

/** Only https links are stored or rendered (the database enforces the same). */
export function isValidOrderUrl(value: string): boolean {
  if (value.length > CUTICLE_OIL_LIMITS.orderUrl) return false;
  try {
    return new URL(value).protocol === "https:";
  } catch {
    return false;
  }
}
