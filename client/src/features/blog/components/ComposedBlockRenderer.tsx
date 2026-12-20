import React, { useContext } from 'react';
import { ResponsiveContext } from 'grommet';
import { ContentBlock, ImageBlock, ParagraphBlock } from '../types';
import { BlockRenderer } from './BlockRenderer';

interface ContentBlockComposition {
  blocks: ContentBlock[];
  images: Array<{ url: string; alt: string }>;
  products?: Array<{ 
    id: number | string; 
    product_name: string; 
    price: number; 
    image_url?: string;
    on_sale?: boolean;
    sale_percent?: number;
  }>;
  productsStatus?: 'loading' | 'error' | 'ready';
}

export const ComposedBlockRenderer: React.FC<ContentBlockComposition> = ({ blocks, images, products = [], productsStatus = 'ready' }) => {
  const isMobile = useContext(ResponsiveContext) === 'small';
  const processed = new Set<string>();

  return (
    <>
      {blocks.map((block) => {
        // Skip if already processed as part of an image+paragraph group
        if (processed.has(block.id)) {
          return null;
        }

        // Check if this is an image with linked paragraphs
        if (block.type === 'image') {
          const imageBlock = block as ImageBlock;
          const linkedParagraphs = blocks.filter(
            (b) => b.type === 'paragraph' && (b as ParagraphBlock).linkedImageId === imageBlock.id
          ) as ParagraphBlock[];

          // If there are linked paragraphs, render in a grid layout
          if (linkedParagraphs.length > 0) {
            processed.add(imageBlock.id);
            linkedParagraphs.forEach((p) => processed.add(p.id));

            return (
              <div
                key={imageBlock.id}
                role="group"
                aria-label="Illustration and related text"
                style={{
                  display: 'grid',
                  gridTemplateColumns: isMobile ? 'minmax(0, 1fr)' : '1fr 1fr',
                  gap: '24px',
                  alignItems: 'flex-start',
                  marginBottom: '24px',
                }}
              >
                <div style={{ order: !isMobile && imageBlock.layout === 'right' ? 2 : 1, ...(isMobile ? { minWidth: 0 } : {}) }}>
                  <BlockRenderer block={imageBlock} images={images} products={products} productsStatus={productsStatus} />
                </div>
                <div style={{ order: !isMobile && imageBlock.layout === 'right' ? 1 : 2, ...(isMobile ? { minWidth: 0 } : {}) }}>
                  {linkedParagraphs.map((para) => (
                    <div key={para.id} style={{ marginBottom: '16px' }}>
                      <BlockRenderer block={{ ...para, layout: 'block' }} images={images} products={products} productsStatus={productsStatus} />
                    </div>
                  ))}
                </div>
              </div>
            );
          }
        }

        // For non-linked blocks, render normally
        // But skip if this paragraph is linked to any image
        if (block.type === 'paragraph') {
          const paraBlock = block as ParagraphBlock;
          if (paraBlock.linkedImageId) {
            // This paragraph is linked to an image, it should have been processed above
            return null;
          }
        }

        return (
          <div key={block.id}>
            <BlockRenderer block={block} images={images} products={products} productsStatus={productsStatus} />
          </div>
        );
      })}
    </>
  );
};
