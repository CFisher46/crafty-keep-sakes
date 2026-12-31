import type { DeliveryTier } from '../types';

export const deliveryTiers: DeliveryTier[] = [
  'printable',
  'small',
  'medium',
  'large',
  'largest'
];

export function calculateDelivery(
  items: Array<{ delivery_tier?: DeliveryTier | null; quantity: number }>
): number | null {

  // Keep this preview in sync with server/src/ts-common/delivery.ts, which controls checkout.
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

  // Printable items do not contribute towards physical delivery.
  const total =
    quantities.small +
    quantities.medium +
    quantities.large +
    quantities.largest;

  // Printable-only orders have free delivery.
  if (total === 0) return 0;

  // Over 50 physical items or two largest shipments cost £20.
  if (
    total > 50 ||
    quantities.largest >= 2 ||
    (quantities.large > 20 && quantities.largest >= 1)
  ) return 20;

  // Over 20 medium items use the large rate.
  if (
    quantities.largest > 0 ||
    quantities.large > 0 ||
    quantities.medium > 20
  ) return 10;

  // Over 20 small items use the medium rate.
  if (
    quantities.medium > 0 ||
    quantities.small > 20
  ) return 6;

  // Small items use the standard small delivery rate.
  return 4;
}