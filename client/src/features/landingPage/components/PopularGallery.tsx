import React, { useContext, useState } from 'react';
import { Box, ResponsiveContext, Text } from 'grommet';
import { Product } from '../../../types';
import { ui } from '../../../helpers/theme';
import SectionHeading from './SectionHeading';

interface PopularGalleryProps {
  products: Product[];
  onOpenModal: (product: Product) => void;
}

export const getImage = (images: Product['images']): string | null => {
  if (Array.isArray(images)) return images[0] ?? null;
  if (typeof images !== 'string' || !images.trim()) return null;
  try {
    const parsed = JSON.parse(images);
    return Array.isArray(parsed) ? parsed[0] ?? null : null;
  } catch {
    return null;
  }
};

const price = (p: Product) =>
  p.on_sale ? p.price * (1 - p.sale_percent / 100) : p.price;

export const PopularGallery: React.FC<PopularGalleryProps> = ({ products, onOpenModal }) => {
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const isMobile = useContext(ResponsiveContext) === 'small';

  return (
    <Box gap="medium" fill>
      <SectionHeading title="Most Popular" subtitle="Our five best-selling keepsakes" />

      {products.length === 0 ? (
        <Text size="small" color="dark-4">No sales yet - check back soon!</Text>
      ) : (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: isMobile ? 'repeat(2, minmax(0, 1fr))' : 'repeat(4, minmax(0, 1fr))',
            gridTemplateRows: isMobile ? undefined : 'repeat(2, minmax(110px, 1fr))',
            gap: '10px',
            flex: 1,
            minHeight: isMobile ? undefined : '320px',
          }}
        >
          {products.map((product, index) => {
            const image = getImage(product.images);
            const featured = index === 0;
            const hovered = hoveredId === product.id;
            return (
              <div
                key={product.id}
                role="button"
                tabIndex={0}
                aria-label={`View ${product.product_name}`}
                onClick={() => onOpenModal(product)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') onOpenModal(product);
                }}
                onMouseEnter={() => setHoveredId(product.id)}
                onMouseLeave={() => setHoveredId(null)}
                style={{
                  gridColumn: !isMobile && featured ? 'span 2' : 'span 1',
                  gridRow: !isMobile && featured ? 'span 2' : 'span 1',
                  position: 'relative',
                  display: isMobile ? 'flex' : undefined,
                  flexDirection: isMobile ? 'column' : undefined,
                  overflow: 'hidden',
                  borderRadius: '2px',
                  cursor: 'pointer',
                  background: ui.sand,
                  boxShadow: hovered
                    ? '0px 8px 20px rgba(43, 38, 35, 0.18)'
                    : 'none',
                  transition: 'box-shadow 0.25s ease',
                }}
              >
                {image ? (
                  <img
                    src={image}
                    alt={product.product_name}
                    style={{
                      width: '100%',
                      height: isMobile ? 'auto' : '100%',
                      aspectRatio: isMobile ? '4 / 3' : undefined,
                      objectFit: 'cover',
                      display: 'block',
                      transform: hovered ? 'scale(1.06)' : 'scale(1)',
                      transition: 'transform 0.35s ease',
                    }}
                  />
                ) : (
                  <Box fill={!isMobile} align="center" justify="center" style={isMobile ? { aspectRatio: '4 / 3' } : undefined}>
                    <Text size="small" color="dark-4">No Image</Text>
                  </Box>
                )}
                <div
                  style={{
                    position: isMobile ? 'static' : 'absolute',
                    left: 0,
                    right: 0,
                    bottom: 0,
                    padding: isMobile ? '8px' : featured ? '24px 14px 12px' : '16px 8px 8px',
                    background: isMobile ? ui.page : 'linear-gradient(to top, rgba(0,0,0,0.65), rgba(0,0,0,0))',
                    color: isMobile ? ui.ink : 'white',
                  }}
                >
                  <Text as="div" size={featured && !isMobile ? 'medium' : 'small'} color={isMobile ? ui.ink : 'white'} truncate={!isMobile} style={{ fontFamily: ui.serif, overflowWrap: 'anywhere' }}>
                    {product.product_name}
                  </Text>
                  <Text as="div" size="xsmall" color={isMobile ? ui.ink : 'white'}>
                    £{price(product).toFixed(2)}
                  </Text>
                </div>
                <div
                  style={{
                    position: 'absolute',
                    top: 8,
                    left: 8,
                    background: 'white',
                    color: ui.ink,
                    borderRadius: '50%',
                    fontFamily: ui.serif,
                    width: 24,
                    height: 24,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: 12,
                    fontWeight: 700,
                  }}
                >
                  {index + 1}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </Box>
  );
};

export default PopularGallery;
