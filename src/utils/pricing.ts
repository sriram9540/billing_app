import { Product, TierProduct, TierType, BillItem } from '../types/index.ts';

/**
 * Enforces price visibility strictly at the data layer.
 * Strips purchase price and any other tier's price so unauthorized rates never enter memory in that mode.
 */
export function sanitizeProductForTier(product: Product, tier: TierType): TierProduct {
  let tierPrice: number;
  if (tier === 'customer') {
    tierPrice = product.customerPrice;
  } else if (tier === 'mechanic') {
    tierPrice = product.mechanicPrice;
  } else if (tier === 'wholesale') {
    tierPrice = product.wholesalePrice;
  } else {
    tierPrice = product.customerPrice;
  }

  // Returns ONLY id, name, image, mrp, tierPrice, tier, barcode
  // Strictly omits purchasePrice, and the other tier prices!
  return {
    id: product.id,
    name: product.name,
    image: product.image,
    mrp: product.mrp,
    tierPrice,
    tier,
    barcode: product.barcode,
  };
}

/**
 * Recalculates bill totals accurately without precision issues
 */
export function calculateBillTotals(items: BillItem[]): {
  totalItems: number;
  totalQty: number;
  grandTotal: number;
} {
  let totalQty = 0;
  let grandTotal = 0;

  for (const item of items) {
    const qty = Number(item.qty) || 0;
    const rate = Number(item.rate) || 0;
    totalQty += qty;
    grandTotal += qty * rate;
  }

  // Round grandTotal to 2 decimal places
  grandTotal = Math.round((grandTotal + Number.EPSILON) * 100) / 100;

  return {
    totalItems: items.length,
    totalQty,
    grandTotal,
  };
}

/**
 * Formats a number to standard financial display (e.g. 1983.00 -> "1,983.00")
 * Does not prepend currency symbols per strict prompt instructions.
 */
export function formatAmount(value: number): string {
  const num = Number(value) || 0;
  return num.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}
