import { calculateSalePrice, getDisplayPrice } from './pricingHelper';

describe('pricingHelper', () => {
  describe('calculateSalePrice', () => {
    it('should return unit price when quantity is 1 and no sale', () => {
      expect(calculateSalePrice(10.00, 0, false, 1)).toBe(10.00);
    });

    it('should apply discount correctly', () => {
      expect(calculateSalePrice(10.00, 10, true, 1)).toBe(9.00);
    });

    it('should ignore discount when onSale is false', () => {
      expect(calculateSalePrice(10.00, 10, false, 1)).toBe(10.00);
    });

    it('should multiply quantity by rounded unit price', () => {
      // 1.99 * 6 = 11.94 at 10% = 10.746, rounds to 10.75
      // But with rounding unit price first: 1.99 → 1.99, then 1.99 * 6 = 11.94
      expect(calculateSalePrice(1.99, 0, false, 6)).toBe(11.94);
    });

    it('should handle fractional penny cases - example 1', () => {
      // 1.99 * 6 at 10% = 1.99 * 0.9 = 1.791, rounds to 1.79, then 1.79 * 6 = 10.74
      expect(calculateSalePrice(1.99, 10, true, 6)).toBe(10.74);
    });

    it('should handle fractional penny cases - example 2', () => {
      // 3.33 * 3 at 20% = 3.33 * 0.8 = 2.664, rounds to 2.66, then 2.66 * 3 = 7.98
      expect(calculateSalePrice(3.33, 20, true, 3)).toBe(7.98);
    });

    it('should handle edge case: very small price', () => {
      expect(calculateSalePrice(0.01, 0, false, 1)).toBe(0.01);
    });

    it('should handle edge case: zero price', () => {
      expect(calculateSalePrice(0, 0, false, 1)).toBe(0);
    });

    it('should handle edge case: large quantity', () => {
      expect(calculateSalePrice(1.99, 0, false, 100)).toBe(199.00);
    });

    it('should handle edge case: 100% discount', () => {
      expect(calculateSalePrice(10.00, 100, true, 1)).toBe(0.00);
    });

    it('should handle invalid input gracefully', () => {
      expect(calculateSalePrice(NaN, 0, false, 1)).toBe(0);
      expect(calculateSalePrice(-10, 0, false, 1)).toBe(0);
    });

    it('should normalize sale percent bounds', () => {
      // Over 100%
      expect(calculateSalePrice(10.00, 150, true, 1)).toBe(0.00);
      // Negative %
      expect(calculateSalePrice(10.00, -10, true, 1)).toBe(10.00);
    });
  });

  describe('getDisplayPrice', () => {
    it('should return unit price when no sale', () => {
      expect(getDisplayPrice(10.00, 0, false)).toBe(10.00);
    });

    it('should apply discount correctly', () => {
      expect(getDisplayPrice(10.00, 10, true)).toBe(9.00);
    });

    it('should round correctly for fractional results', () => {
      // 3.33 * 0.9 = 2.997, rounds to 3.00
      expect(getDisplayPrice(3.33, 10, true)).toBe(3.00);
    });

    it('should ignore discount when onSale is false', () => {
      expect(getDisplayPrice(10.00, 10, false)).toBe(10.00);
    });
  });
});
