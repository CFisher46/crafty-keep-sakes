import React from 'react';
import { Box, Image, Text } from 'grommet';
import { ContentBlock, ParagraphBlock, ImageBlock, QuoteBlock, GalleryBlock, ProductBlock, ImageSize } from '../types';
import { ui } from '../../../helpers/theme';

interface BlockRendererProps {
  block: ContentBlock;
  images: Array<{ url: string; alt: string }>;
  products?: Array<{ 
    id: number | string; 
    product_name: string; 
    price: number; 
    image_url?: string;
    on_sale?: boolean;
    sale_percent?: number;
  }>;
}

const getSizeClasses = (size: ImageSize): { width: string; height: string } => {
  const sizeMap: Record<ImageSize, { width: string; height: string }> = {
    small: { width: '200px', height: 'auto' },
    medium: { width: '320px', height: 'auto' },
    large: { width: '500px', height: 'auto' },
  };
  return sizeMap[size];
};

export const BlockRenderer: React.FC<BlockRendererProps> = ({ block, images, products = [] }) => {
  if (block.type === 'paragraph') {
    const paraBlock = block as ParagraphBlock;
    const layout = paraBlock.layout || 'block';

    if (layout === 'float-left' || layout === 'float-right') {
      return (
        <div style={{ display: 'flow-root', marginTop: '0', marginBottom: '16px' }}>
          <div
            style={{
              float: layout === 'float-left' ? 'left' : 'right',
              marginRight: layout === 'float-left' ? '16px' : '0',
              marginLeft: layout === 'float-right' ? '16px' : '0',
              maxWidth: '45%',
            }}
          >
            <Text as="p" margin={{ vertical: '0' }}>
              {paraBlock.text}
            </Text>
          </div>
        </div>
      );
    }

    return (
      <Text as="p" margin={{ vertical: 'medium' }}>
        {paraBlock.text}
      </Text>
    );
  }

  if (block.type === 'image') {
    const imageBlock = block as ImageBlock;
    const image = images[imageBlock.imageIndex];

    if (!image) return null;

    const sizeConfig = getSizeClasses(imageBlock.size);
    const isFullWidth = imageBlock.layout === 'full-width';
    const isCentered = imageBlock.layout === 'center';
    const isFloated = imageBlock.layout === 'left' || imageBlock.layout === 'right';

    // For floated images, use a wider wrapper to allow float positioning
    if (isFloated) {
      return (
        <div style={{ display: 'flow-root', marginTop: '0', marginBottom: '16px' }}>
          <div
            style={{
              float: imageBlock.layout as 'left' | 'right',
              marginRight: imageBlock.layout === 'left' ? '16px' : '0',
              marginLeft: imageBlock.layout === 'right' ? '16px' : '0',
            }}
          >
            <Image
              src={image.url}
              alt={image.alt}
              style={{
                width: sizeConfig.width,
                height: 'auto',
                borderRadius: '4px',
                display: 'block',
              }}
            />
            {imageBlock.caption && (
              <Text size="small" color={ui.muted} margin={{ top: 'small' }} style={{ maxWidth: sizeConfig.width }}>
                {imageBlock.caption}
              </Text>
            )}
          </div>
        </div>
      );
    }

    // For centered and full-width, use Grommet Box
    const floatStyle: React.CSSProperties = {
      marginTop: '16px',
      marginBottom: '16px',
      marginLeft: 'auto',
      marginRight: 'auto',
    };

    return (
      <Box
        style={isFullWidth || isCentered ? { margin: '16px auto' } : floatStyle}
        align={isCentered ? 'center' : 'start'}
      >
        <Image
          src={image.url}
          alt={image.alt}
          style={{
            width: isFullWidth ? '100%' : sizeConfig.width,
            height: 'auto',
            borderRadius: '4px',
            display: 'block',
          }}
        />
        {imageBlock.caption && (
          <Text size="small" color={ui.muted} margin={{ top: 'small' }} style={{ maxWidth: sizeConfig.width }}>
            {imageBlock.caption}
          </Text>
        )}
      </Box>
    );
  }

  if (block.type === 'quote') {
    const quoteBlock = block as QuoteBlock;
    return (
      <Box
        border={{ color: ui.accent, side: 'left', size: 'medium' }}
        pad={{ left: 'medium' }}
        margin={{ vertical: 'medium' }}
        background={ui.sand}
        style={{ borderRadius: '2px' }}
      >
        <Text as="p" style={{ fontStyle: 'italic', color: ui.ink }}>
          "{quoteBlock.text}"
        </Text>
        {quoteBlock.author && (
          <Text size="small" color={ui.muted} margin={{ top: 'small' }}>
            — {quoteBlock.author}
          </Text>
        )}
      </Box>
    );
  }

  if (block.type === 'divider') {
    return <Box height="1px" background={ui.line} margin={{ vertical: 'medium' }} />;
  }

  if (block.type === 'gallery') {
    const galleryBlock = block as GalleryBlock;
    const galleryImages = galleryBlock.imageIndexes
      .map((idx) => images[idx])
      .filter((img) => img !== undefined);

    if (galleryImages.length === 0) return null;

    return (
      <Box
        gap="medium"
        margin={{ vertical: 'medium' }}
        direction="row"
        wrap
      >
        {galleryImages.map((img, idx) => (
          <Box
            key={idx}
            width="200px"
            height="200px"
            overflow="hidden"
            style={{ borderRadius: '2px', backgroundColor: ui.sand }}
          >
            <Image
              src={img.url}
              alt={img.alt}
              fit="cover"
              style={{ width: '100%', height: '100%', display: 'block' }}
            />
          </Box>
        ))}
      </Box>
    );
  }

  if (block.type === 'product') {
    const productBlock = block as ProductBlock;
    const product = products.find((p) => p.id === productBlock.productId);

    if (!product) {
      return (
        <Box
          pad="medium"
          background={ui.sand}
          border={{ color: ui.line }}
          round="xsmall"
          margin={{ vertical: 'medium' }}
          style={{ borderRadius: '2px' }}
        >
          <Text size="small" color={ui.muted}>Product not found</Text>
        </Box>
      );
    }

    const layout = productBlock.layout || 'card';
    const salePrice = product.on_sale && product.sale_percent 
      ? product.price * (1 - product.sale_percent / 100) 
      : product.price;

    if (layout === 'inline') {
      return (
        <Box
          pad="medium"
          background={ui.sand}
          border={{ color: ui.line, side: 'left', size: 'medium' }}
          margin={{ vertical: 'medium' }}
          style={{ borderRadius: '2px' }}
          gap="small"
        >
          <Box gap="xsmall">
            <Text as="p" weight="bold" margin="none" style={{ fontFamily: ui.serif, color: ui.ink }}>
              {product.product_name}
            </Text>
            {product.on_sale && (
              <Text size="xsmall" weight="bold" style={{ color: '#d9534f', letterSpacing: '0.08em' }}>
                {product.sale_percent}% OFF
              </Text>
            )}
          </Box>
          <Box direction="row" gap="small" align="baseline" wrap>
            {product.on_sale ? (
              <>
                <Text as="p" size="small" weight="bold" style={{ textDecoration: 'line-through', color: ui.muted }}>
                  £{product.price.toFixed(2)}
                </Text>
                <Text as="p" size="small" weight="bold" style={{ color: ui.accent }}>
                  £{salePrice.toFixed(2)}
                </Text>
              </>
            ) : (
              <Text as="p" size="small" weight="bold" style={{ color: ui.accent }}>
                £{product.price.toFixed(2)}
              </Text>
            )}
          </Box>
          <a 
            href={`/Shop?product=${product.id}`} 
            style={{
              display: 'inline-block',
              marginTop: '8px',
              color: ui.accent,
              textDecoration: 'underline',
              fontSize: '12px',
              fontWeight: 500,
              letterSpacing: '0.08em',
              cursor: 'pointer',
            }}
          >
            View Product →
          </a>
        </Box>
      );
    }

    // Card layout
    return (
      <Box
        pad="medium"
        background="white"
        border={{ color: ui.line }}
        gap="small"
        margin={{ vertical: 'medium' }}
        style={{ borderRadius: '2px' }}
      >
        <Box style={{ position: 'relative' }}>
          {product.image_url && (
            <Box
              style={{
                width: '100%',
                height: '250px',
                overflow: 'hidden',
                borderRadius: '2px',
                backgroundColor: ui.sand,
              }}
            >
              <Image
                src={product.image_url}
                alt={product.product_name}
                fit="cover"
                style={{
                  width: '100%',
                  height: '100%',
                  display: 'block',
                }}
              />
            </Box>
          )}
          {product.on_sale && (
            <div
              style={{
                position: 'absolute',
                top: '12px',
                left: '12px',
                background: ui.ink,
                color: 'white',
                fontSize: '11px',
                letterSpacing: '0.1em',
                textTransform: 'uppercase',
                padding: '4px 10px',
                borderRadius: '2px',
                fontWeight: 600,
              }}
            >
              {product.sale_percent}% off
            </div>
          )}
        </Box>
        <Box gap="small">
          <Text as="h3" margin={{ vertical: 'small' }} weight="bold" style={{ fontFamily: ui.serif, color: ui.ink }}>
            {product.product_name}
          </Text>
          <Box direction="row" gap="small" align="baseline" wrap>
            {product.on_sale ? (
              <>
                <Text as="p" size="small" style={{ textDecoration: 'line-through', color: ui.muted }}>
                  £{product.price.toFixed(2)}
                </Text>
                <Text as="p" size="large" weight="bold" style={{ color: ui.accent }}>
                  £{salePrice.toFixed(2)}
                </Text>
              </>
            ) : (
              <Text as="p" size="large" weight="bold" style={{ color: ui.accent }}>
                £{product.price.toFixed(2)}
              </Text>
            )}
          </Box>
          <a 
            href={`/Shop?product=${product.id}`} 
            style={{
              display: 'inline-block',
              color: ui.accent,
              textDecoration: 'underline',
              fontSize: '12px',
              fontWeight: 600,
              letterSpacing: '0.08em',
              marginTop: '8px',
              cursor: 'pointer',
            }}
          >
            View Product & Buy →
          </a>
        </Box>
      </Box>
    );
  }

  return null;
};
