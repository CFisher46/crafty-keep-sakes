import React from 'react';
import { Box, Text } from 'grommet';
import { ui } from '../../../helpers/theme';

export interface Product {
  id: number | string;
  product_name: string;
  price: number;
  image_url?: string;
  on_sale?: boolean;
  sale_percent?: number;
}

export const calculateSalePrice = (product: Product): number => {
  return product.on_sale && product.sale_percent
    ? product.price * (1 - product.sale_percent / 100)
    : product.price;
};

interface PriceDisplayProps {
  product: Product;
  size?: 'small' | 'large';
}

export const PriceDisplay: React.FC<PriceDisplayProps> = ({ product, size = 'small' }) => {
  const salePrice = calculateSalePrice(product);
  const fontSize = size === 'large' ? 'large' : 'small';

  if (product.on_sale) {
    return (
      <Box direction="row" gap="small" align="baseline" wrap>
        <Text
          as="p"
          size={fontSize}
          weight="normal"
          style={{
            textDecoration: 'line-through',
            color: ui.muted,
            fontSize: size === 'large' ? '14px' : '12px',
          }}
        >
          £{product.price.toFixed(2)}
        </Text>
        <Text
          as="p"
          size={fontSize}
          weight="bold"
          style={{
            color: ui.accent,
            fontSize: size === 'large' ? '16px' : '12px',
            fontWeight: 600,
          }}
        >
          £{salePrice.toFixed(2)}
        </Text>
      </Box>
    );
  }

  return (
    <Text
      as="p"
      size={fontSize}
      weight="bold"
      style={{
        color: ui.accent,
        fontSize: size === 'large' ? '16px' : '12px',
        fontWeight: 600,
      }}
    >
      £{product.price.toFixed(2)}
    </Text>
  );
};
