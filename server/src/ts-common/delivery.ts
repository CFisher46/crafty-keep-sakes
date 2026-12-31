export type DeliveryTier = 'printable' | 'small' | 'medium' | 'large' | 'largest';

export function parseDeliveryTier(value: unknown): DeliveryTier {
  if (value === 'printable' || value === 'small' || value === 'medium' || value === 'large' || value === 'largest') {
    return value;
  }
  throw new Error('Invalid delivery_tier');
}
export function calculateDelivery(
  items: Array<{ delivery_tier?: unknown; quantity: number }>
): number | null {

  // Keep the basket preview in client/src/helpers/delivery.ts in sync with these rules.
  const quantities = {
    printable: 0,
    small: 0,
    medium: 0,
    large: 0,
    largest: 0
  };

  for (const item of items) {
    switch (item.delivery_tier) {
      case 'printable':
      case 'small':
      case 'medium':
      case 'large':
      case 'largest':
        quantities[item.delivery_tier] += Number(item.quantity);
        break;
      default:
        return null;
    }
  }

  // Printable-only orders have no delivery charge.
  const physicalTotal =
    quantities.small +
    quantities.medium +
    quantities.large +
    quantities.largest;

  if (physicalTotal === 0) return 0;

  // Over 50 physical items or two largest shipments cost £20.
  if (
    physicalTotal > 50 ||
    quantities.largest >= 2 ||
    (quantities.large > 20 && quantities.largest >= 1)
  ) return 20;

  // Largest, large or over 20 medium items.
  if (
    quantities.largest > 0 ||
    quantities.large > 0 ||
    quantities.medium > 20
  ) return 10;

  // Medium or over 20 small items.
  if (
    quantities.medium > 0 ||
    quantities.small > 20
  ) return 6;

  // One or more small items.
  return 4;
}