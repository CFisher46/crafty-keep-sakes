import { useContext, useRef, useState } from 'react';
import { Box, Text, Image, Button, ResponsiveContext } from 'grommet';
import { FormClose } from 'grommet-icons';
import { Product } from '../../../types';
import { ui } from '../../../helpers/theme';
import { calculateSalePrice, getDisplayPrice } from '../../../helpers/pricingHelper';
import ActionButton from '../../landingPage/components/ActionButton';
import QuantityInput from '../../../components/quantity-input/quantity-input';
import { parseQuantity } from '../../../helpers/quantity';
import ProductReviews from './product-reviews';

function ProductModal({
  title,
  values,
  onClose,
  onAddToBasket,
  basketError,
}: {
  title: string;
  values?: Product;
  onClose?: () => void;
  onAddToBasket?: (product: Product, quantity: number) => void;
  basketError?: string | null;
}) {
  const [selectedImage, setSelectedImage] = useState(0);
  const [quantity, setQuantity] = useState('1');
  const isMobile = useContext(ResponsiveContext) === 'small';
  const touchStart = useRef<number | null>(null);
  const product = values;

  if (!product) {
    return null;
  }

  const images: string[] = product.images
    ? typeof product.images === 'string'
      ? JSON.parse(product.images)
      : product.images
    : [];

  const tag = {
    fontSize: '11px',
    letterSpacing: '0.16em',
    textTransform: 'uppercase' as const,
    color: ui.muted,
  };
  const categories = product.category
    ? product.category.split(',').map((c) => c.trim()).filter(Boolean)
    : [];
  const purchaseControls = onAddToBasket && (
    <Box gap={isMobile ? '12px' : 'small'} pad={{ top: 'small' }} style={{ borderTop: `1px solid ${ui.line}` }}>
      <Text size="small">Quantity</Text>
      <QuantityInput label={`Quantity for ${product.product_name}`} value={quantity} onChange={setQuantity} />
      {parseQuantity(quantity) !== null && (
        <Text>Total: £{calculateSalePrice(product.price, product.sale_percent, product.on_sale, parseQuantity(quantity) ?? 0).toFixed(2)}</Text>
      )}
      <ActionButton label="Add to Basket" disabled={parseQuantity(quantity) === null} onClick={() => {
        const amount = parseQuantity(quantity);
        if (amount !== null) onAddToBasket(product, amount);
      }} />
      {basketError && <Text role="alert" color="status-critical">{basketError}</Text>}
    </Box>
  );

  return (
    <Box background="white" style={{ position: 'relative', minWidth: 0, flex: '0 0 auto' }}>
      {onClose && (
        <Box direction="row" justify="end" background="white" style={{ position: 'sticky', top: 0, zIndex: 2 }}>
          <Button plain icon={<FormClose />} a11yTitle="Close" onClick={onClose} style={{ width: 44, height: 44 }} />
        </Box>
      )}
      <Box
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(min(280px, 100%), 1fr))',
        }}
      >
        <Box
          style={{ minWidth: 0 }}
          background={ui.sand}
          pad="medium"
          gap={isMobile ? '12px' : 'small'}
        >
          {images.length > 0 ? (
            <>
              <Box
                width="100%"
                overflow="hidden"
                style={{ height: 'clamp(200px, 70vw, 384px)', flex: '0 0 auto', ...(isMobile ? { touchAction: 'pan-y' } : {}) }}
                onTouchStart={(event) => { touchStart.current = event.touches[0]?.clientX ?? null; }}
                onTouchEnd={(event) => {
                  if (!isMobile || touchStart.current === null) return;
                  const delta = event.changedTouches[0].clientX - touchStart.current;
                  if (Math.abs(delta) > 50) setSelectedImage((current) => Math.max(0, Math.min(images.length - 1, current + (delta < 0 ? 1 : -1))));
                  touchStart.current = null;
                }}
              >
                <Image
                  src={images[selectedImage] ?? images[0]}
                  fit="contain"
                  alt={`${product.product_name}, image ${selectedImage + 1} of ${images.length}`}
                />
              </Box>
              {images.length > 1 && (
                <Box direction="row" gap="xsmall" wrap={!isMobile} justify={isMobile ? 'start' : 'center'} style={{ rowGap: '6px', overflowX: isMobile ? 'auto' : undefined }}>
                  {images.map((image, index) => (
                    <Button
                      key={index}
                      a11yTitle={`View image ${index + 1} of ${images.length} for ${product.product_name}`}
                      aria-pressed={selectedImage === index}
                      onClick={() => setSelectedImage(index)}
                      plain
                      style={{ flex: '0 0 auto' }}
                    >
                      <Box
                        height="56px"
                        width="56px"
                        overflow="hidden"
                        background="white"
                        style={{
                          border: `1px solid ${index === selectedImage ? ui.ink : ui.line}`,
                          opacity: index === selectedImage ? 1 : 0.7,
                          borderRadius: '2px',
                        }}
                      >
                        <Image
                          src={image}
                          fit="cover"
                          alt={`Thumbnail ${index + 1} of ${images.length} for ${product.product_name}`}
                        />
                      </Box>
                    </Button>
                  ))}
                </Box>
              )}
            </>
          ) : (
            <Box align="center" justify="center" style={{ height: 'clamp(200px, 70vw, 384px)', flex: '0 0 auto' }}>
              <Text color={ui.muted}>No Image</Text>
            </Box>
          )}
        </Box>

        <Box
          style={{ minWidth: 0 }}
          pad="medium"
          gap="small"
        >
          <Box as="section" aria-label="Product information" gap={isMobile ? '12px' : 'small'}>
            <Text
              as="h1"
              margin="none"
              style={{
                fontFamily: ui.serif,
                fontSize: isMobile ? '1.375rem' : 'clamp(24px, 2vw, 30px)',
                lineHeight: 1.2,
                color: ui.ink,
                overflowWrap: 'anywhere',
              }}
            >
              {title || product.product_name}
            </Text>
            {product.on_sale ? (
              <Box direction="row" gap="small" align="baseline" wrap>
                <Text size="large" weight="bold" color="status-critical" style={isMobile ? { fontSize: '1.125rem', lineHeight: 1.4 } : undefined}>
                  £{getDisplayPrice(product.price, product.sale_percent, product.on_sale).toFixed(2)} ({product.sale_percent}% off)
                </Text>
                <Text size="small" color={ui.muted} style={{ textDecoration: 'line-through' }}>
                  RRP:£{Number(product.price).toFixed(2)}
                </Text>
              </Box>
            ) : (
              <Text size="large" color={ui.ink} style={isMobile ? { fontSize: '1.125rem', lineHeight: 1.4 } : undefined}>RRP: £{Number(product.price).toFixed(2)}</Text>
            )}
            {isMobile && purchaseControls}
            <Box style={{ borderTop: `1px solid ${ui.line}` }} margin={{ vertical: 'xsmall' }} />
            <Text
              as="p"
              margin="none"
              color={ui.muted}
              style={{ fontSize: '16px', lineHeight: 1.6, overflowWrap: 'anywhere' }}
            >
              Description: {product.description}
            </Text>
            {categories.length > 0 && (
              <Box direction="row" gap="xsmall" wrap align="center" margin={{ top: 'xsmall' }}>
                <Text style={tag}>Category:</Text>
                {categories.map((c) => (
                  <Text
                    key={c}
                    size="small"
                    style={{
                      border: `1px solid ${ui.line}`,
                      padding: '2px 10px',
                      borderRadius: '2px',
                      color: ui.ink,
                      maxWidth: '100%',
                      overflowWrap: 'anywhere',
                    }}
                  >
                    {c}
                  </Text>
                ))}
              </Box>
            )}

            {!isMobile && purchaseControls}
          </Box>
        </Box>
      </Box>
      <ProductReviews key={String(product.id)} productId={String(product.id)} />
    </Box>
  );
}
export default ProductModal;
