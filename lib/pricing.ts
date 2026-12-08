/** Flat nationwide delivery charge (PKR). */
export const DELIVERY_CHARGE = 300;

export function withDelivery(subtotal: number) {
  return subtotal + DELIVERY_CHARGE;
}

/** Site-wide sale percent. Selling price stays the same; list price is inflated. */
export const SITE_SALE_PERCENT = 40;

type Priced = { price: number; discountedPrice: number };

/**
 * Keeps the current amount customers pay (`price - discountedPrice`) and
 * sets a higher list price so the UI shows `percent` off.
 *
 * Example: pay 3300 → list 5500, discount 2200 → 40% off.
 */
export function applySiteSalePricing<T extends Priced>(
  product: T,
  percent: number = SITE_SALE_PERCENT,
): T {
  const final = Math.max(0, Number(product.price) - Number(product.discountedPrice || 0));
  if (final <= 0 || percent <= 0 || percent >= 100) return product;

  const listPrice = Math.round(final / (1 - percent / 100));
  const discountAmount = listPrice - final;
  if (discountAmount <= 0 || listPrice <= final) return product;

  return {
    ...product,
    price: listPrice,
    discountedPrice: discountAmount,
  };
}

export function applySiteSalePricingToList<T extends Priced>(
  products: T[],
  percent: number = SITE_SALE_PERCENT,
): T[] {
  return products.map((p) => applySiteSalePricing(p, percent));
}
