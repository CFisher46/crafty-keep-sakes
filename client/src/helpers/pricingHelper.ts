/**
 * Calculate the sale price of a product after applying discount.
 * Rounds unit price first, then multiplies by quantity.
 * This matches server-side pricing logic.
 *
 * @param unitPrice - Base price of the product
 * @param salePercent - Discount percentage (0-100)
 * @param onSale - Whether the product is currently on sale
 * @param quantity - Number of items (optional, defaults to 1)
 * @returns Sale price as a number rounded to 2 decimal places
 */
export const calculateSalePrice = (
  unitPrice: number,
  salePercent: number = 0,
  onSale: boolean = false,
  quantity: number = 1
): number => {
  if (!Number.isFinite(unitPrice) || unitPrice < 0) {
    return 0;
  }

  const salePercentNormalized = Math.max(0, Math.min(100, salePercent || 0));
  const finalUnitPrice = onSale
    ? unitPrice * (1 - salePercentNormalized / 100)
    : unitPrice;

  // Round unit price first to 2 decimal places
  const roundedUnitPrice = Math.round(finalUnitPrice * 100) / 100;

  // Then multiply by quantity and round result
  const lineTotal = quantity * roundedUnitPrice;
  return Math.round(lineTotal * 100) / 100;
};

/**
 * Get the display price for a single item (quantity 1).
 * Useful for price display in product cards and listings.
 *
 * @param unitPrice - Base price of the product
 * @param salePercent - Discount percentage (0-100)
 * @param onSale - Whether the product is currently on sale
 * @returns Display price rounded to 2 decimal places
 */
export const getDisplayPrice = (
  unitPrice: number,
  salePercent: number = 0,
  onSale: boolean = false
): number => {
  return calculateSalePrice(unitPrice, salePercent, onSale, 1);
};
