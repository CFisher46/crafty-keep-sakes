import React, { useState } from 'react';
import {
  Box,
  Button,
  FormField,
  Text,
  TextArea,
  Select,
} from 'grommet';
import { FormClose } from 'grommet-icons';
import {
  ContentBlock,
  ParagraphBlock,
  ImageBlock,
  QuoteBlock,
  GalleryBlock,
  ProductBlock,
} from '../types';
import { ui } from '../../../helpers/theme';

interface BlockEditorProps {
  block: ContentBlock;
  onUpdate: (block: ContentBlock) => void;
  onDelete: () => void;
  availableImages: Array<{ url: string; alt: string }>;
  allBlocks?: ContentBlock[];
  availableProducts?: Array<{ id: number; product_name: string; image_url?: string }>;
}

export const BlockEditor: React.FC<BlockEditorProps> = ({
  block,
  onUpdate,
  onDelete,
  availableImages,
  allBlocks = [],
  availableProducts = [],
}) => {
  const [isExpanded, setIsExpanded] = useState(true);

  const handleParagraphUpdate = (fieldOrText: string | keyof ParagraphBlock, value?: any) => {
    if (typeof fieldOrText === 'string' && value !== undefined) {
      // Handle field update (e.g., layout)
      const updated = { ...block, [fieldOrText]: value } as ParagraphBlock;
      onUpdate(updated);
    } else {
      // Handle text update (backward compatibility)
      const updated = { ...block, text: fieldOrText } as ParagraphBlock;
      onUpdate(updated);
    }
  };

  const handleImageUpdate = (field: keyof ImageBlock, value: any) => {
    const updated = { ...block, [field]: value } as ImageBlock;
    onUpdate(updated);
  };

  const handleQuoteUpdate = (field: keyof QuoteBlock, value: string) => {
    const updated = { ...block, [field]: value } as QuoteBlock;
    onUpdate(updated);
  };

  const toggleGalleryImage = (imageIndex: number) => {
    const gallery = block as GalleryBlock;
    const imageIndexes = gallery.imageIndexes || [];
    const updated = {
      ...gallery,
      imageIndexes: imageIndexes.includes(imageIndex)
        ? imageIndexes.filter(idx => idx !== imageIndex)
        : [...imageIndexes, imageIndex],
    } as GalleryBlock;
    onUpdate(updated);
  };

  const handleProductUpdate = (field: keyof ProductBlock, value: any) => {
    const updated = { ...block, [field]: value } as ProductBlock;
    onUpdate(updated);
  };

  const getBlockTitle = (): string => {
    const baseTitle = block.type.charAt(0).toUpperCase() + block.type.slice(1);
    if (block.type === 'product' && (block as ProductBlock).productName) {
      return `${baseTitle}: ${(block as ProductBlock).productName}`;
    }
    return baseTitle;
  };

  const blockTitle = getBlockTitle();

  return (
    <Box
      border={{ color: ui.line, side: 'all' }}
      pad="medium"
      margin={{ bottom: 'medium' }}
      style={{ borderRadius: '2px', backgroundColor: 'white' }}
    >
      <Box
        direction="row"
        justify="between"
        align="center"
        margin={{ bottom: 'medium' }}
      >
        <Button
          plain
          onClick={() => setIsExpanded(!isExpanded)}
          label={
            <Box direction="row" gap="small" align="center">
              <Text weight="bold" style={{ color: ui.ink }}>{blockTitle}</Text>
              <Text size="small" style={{ color: ui.muted }}>
                {isExpanded ? '▼' : '▶'}
              </Text>
            </Box>
          }
        />
        <Button
          plain
          icon={<FormClose />}
          onClick={onDelete}
          tip="Delete block"
          style={{ color: '#d9534f' }}
        />
      </Box>

      {isExpanded && (
        <Box gap="medium">
          {block.type === 'paragraph' && (
            <Box gap="medium">
              <FormField label="Content">
                <TextArea
                  value={(block as ParagraphBlock).text}
                  onChange={(e) => handleParagraphUpdate(e.target.value)}
                  placeholder="Enter paragraph text..."
                  rows={4}
                />
              </FormField>
              <FormField label="Layout">
                <Box direction="row" gap="small" wrap>
                  <Button
                    label="Block"
                    onClick={() => handleParagraphUpdate('layout', 'block')}
                    primary={(block as ParagraphBlock).layout === 'block' || !(block as ParagraphBlock).layout}
                    style={{
                      backgroundColor: ((block as ParagraphBlock).layout === 'block' || !(block as ParagraphBlock).layout) ? ui.accent : ui.line,
                      color: ((block as ParagraphBlock).layout === 'block' || !(block as ParagraphBlock).layout) ? 'white' : ui.ink,
                      border: `2px solid ${ui.accent}`,
                      borderRadius: '2px',
                      cursor: 'pointer',
                      flex: '1 1 auto',
                      minWidth: '100px',
                    }}
                  />
                  <Button
                    label="Float Left"
                    onClick={() => handleParagraphUpdate('layout', 'float-left')}
                    primary={(block as ParagraphBlock).layout === 'float-left'}
                    style={{
                      backgroundColor: (block as ParagraphBlock).layout === 'float-left' ? ui.accent : ui.line,
                      color: (block as ParagraphBlock).layout === 'float-left' ? 'white' : ui.ink,
                      border: `2px solid ${ui.accent}`,
                      borderRadius: '2px',
                      cursor: 'pointer',
                      flex: '1 1 auto',
                      minWidth: '100px',
                    }}
                  />
                  <Button
                    label="Float Right"
                    onClick={() => handleParagraphUpdate('layout', 'float-right')}
                    primary={(block as ParagraphBlock).layout === 'float-right'}
                    style={{
                      backgroundColor: (block as ParagraphBlock).layout === 'float-right' ? ui.accent : ui.line,
                      color: (block as ParagraphBlock).layout === 'float-right' ? 'white' : ui.ink,
                      border: `2px solid ${ui.accent}`,
                      borderRadius: '2px',
                      cursor: 'pointer',
                      flex: '1 1 auto',
                      minWidth: '100px',
                    }}
                  />
                </Box>
              </FormField>
              
              <FormField label="Link to Blog Image (Optional)">
                <Select
                  options={[
                    { label: 'None', value: '' },
                    ...allBlocks
                      .filter((b) => b.type === 'image')
                      .map((b, idx) => {
                        const imgBlock = b as any;
                        const imageData = availableImages[imgBlock.imageIndex];
                        return {
                          label: `Blog Image ${idx + 1}${imageData ? ' - ' + imageData.alt : ''}`,
                          value: b.id,
                        };
                      }),
                  ]}
                  value={(block as ParagraphBlock).linkedImageId || ''}
                  onChange={({ option }) => handleParagraphUpdate('linkedImageId', option?.value || undefined)}
                  valueKey={{ key: 'value', reduce: true }}
                />
              </FormField>
            </Box>
          )}

          {block.type === 'image' && (
            <Box gap="medium">
              <FormField label="Image">
                <Select
                  options={availableImages.map((img, idx) => ({
                    label: img.alt || `Image ${idx + 1}`,
                    value: idx,
                  }))}
                  value={(block as ImageBlock).imageIndex}
                  onChange={({ option }) => handleImageUpdate('imageIndex', option?.value)}
                  valueKey={{ key: 'value', reduce: true }}
                />
              </FormField>

              <FormField label="Layout">
                <Box direction="row" gap="small" wrap>
                  <Button
                    label="Left"
                    onClick={() => handleImageUpdate('layout', 'left')}
                    primary={(block as ImageBlock).layout === 'left'}
                    style={{
                      backgroundColor: (block as ImageBlock).layout === 'left' ? ui.accent : ui.line,
                      color: (block as ImageBlock).layout === 'left' ? 'white' : ui.ink,
                      border: `2px solid ${ui.accent}`,
                      borderRadius: '2px',
                      cursor: 'pointer',
                      flex: '1 1 auto',
                      minWidth: '80px',
                    }}
                  />
                  <Button
                    label="Right"
                    onClick={() => handleImageUpdate('layout', 'right')}
                    primary={(block as ImageBlock).layout === 'right'}
                    style={{
                      backgroundColor: (block as ImageBlock).layout === 'right' ? ui.accent : ui.line,
                      color: (block as ImageBlock).layout === 'right' ? 'white' : ui.ink,
                      border: `2px solid ${ui.accent}`,
                      borderRadius: '2px',
                      cursor: 'pointer',
                      flex: '1 1 auto',
                      minWidth: '80px',
                    }}
                  />
                  <Button
                    label="Center"
                    onClick={() => handleImageUpdate('layout', 'center')}
                    primary={(block as ImageBlock).layout === 'center'}
                    style={{
                      backgroundColor: (block as ImageBlock).layout === 'center' ? ui.accent : ui.line,
                      color: (block as ImageBlock).layout === 'center' ? 'white' : ui.ink,
                      border: `2px solid ${ui.accent}`,
                      borderRadius: '2px',
                      cursor: 'pointer',
                      flex: '1 1 auto',
                      minWidth: '80px',
                    }}
                  />
                  <Button
                    label="Full Width"
                    onClick={() => handleImageUpdate('layout', 'full-width')}
                    primary={(block as ImageBlock).layout === 'full-width'}
                    style={{
                      backgroundColor: (block as ImageBlock).layout === 'full-width' ? ui.accent : ui.line,
                      color: (block as ImageBlock).layout === 'full-width' ? 'white' : ui.ink,
                      border: `2px solid ${ui.accent}`,
                      borderRadius: '2px',
                      cursor: 'pointer',
                      flex: '1 1 auto',
                      minWidth: '100px',
                    }}
                  />
                </Box>
              </FormField>

              <FormField label="Size">
                <Box direction="row" gap="small" wrap>
                  <Button
                    label="Small"
                    onClick={() => handleImageUpdate('size', 'small')}
                    primary={(block as ImageBlock).size === 'small'}
                    style={{
                      backgroundColor: (block as ImageBlock).size === 'small' ? ui.accent : ui.line,
                      color: (block as ImageBlock).size === 'small' ? 'white' : ui.ink,
                      border: `2px solid ${ui.accent}`,
                      borderRadius: '2px',
                      cursor: 'pointer',
                      flex: '1 1 auto',
                      minWidth: '80px',
                    }}
                  />
                  <Button
                    label="Medium"
                    onClick={() => handleImageUpdate('size', 'medium')}
                    primary={(block as ImageBlock).size === 'medium'}
                    style={{
                      backgroundColor: (block as ImageBlock).size === 'medium' ? ui.accent : ui.line,
                      color: (block as ImageBlock).size === 'medium' ? 'white' : ui.ink,
                      border: `2px solid ${ui.accent}`,
                      borderRadius: '2px',
                      cursor: 'pointer',
                      flex: '1 1 auto',
                      minWidth: '80px',
                    }}
                  />
                  <Button
                    label="Large"
                    onClick={() => handleImageUpdate('size', 'large')}
                    primary={(block as ImageBlock).size === 'large'}
                    style={{
                      backgroundColor: (block as ImageBlock).size === 'large' ? ui.accent : ui.line,
                      color: (block as ImageBlock).size === 'large' ? 'white' : ui.ink,
                      border: `2px solid ${ui.accent}`,
                      borderRadius: '2px',
                      cursor: 'pointer',
                      flex: '1 1 auto',
                      minWidth: '80px',
                    }}
                  />
                </Box>
              </FormField>

              <FormField label="Caption (optional)">
                <input
                  type="text"
                  value={(block as ImageBlock).caption || ''}
                  onChange={(e) => handleImageUpdate('caption', e.target.value)}
                  placeholder="Add a caption..."
                  style={{
                    padding: '8px 12px',
                    border: '1px solid #ddd',
                    borderRadius: '4px',
                    fontFamily: 'inherit',
                    fontSize: 'inherit',
                  }}
                />
              </FormField>
            </Box>
          )}

          {block.type === 'quote' && (
            <Box gap="medium">
              <FormField label="Quote Text">
                <TextArea
                  value={(block as QuoteBlock).text}
                  onChange={(e) => handleQuoteUpdate('text', e.target.value)}
                  placeholder="Enter quote..."
                  rows={3}
                />
              </FormField>

              <FormField label="Attribution (optional)">
                <input
                  type="text"
                  value={(block as QuoteBlock).author || ''}
                  onChange={(e) => handleQuoteUpdate('author', e.target.value)}
                  placeholder="Who said this?"
                  style={{
                    padding: '8px 12px',
                    border: '1px solid #ddd',
                    borderRadius: '4px',
                    fontFamily: 'inherit',
                    fontSize: 'inherit',
                  }}
                />
              </FormField>
            </Box>
          )}

          {block.type === 'divider' && (
            <Box pad="medium" background="light-2" round="small">
              <Text size="small" color="text-weak">
                This block adds a visual separator. No configuration needed.
              </Text>
            </Box>
          )}

          {block.type === 'gallery' && (
            <FormField label="Select Images for Gallery">
              <Box gap="small" pad="small" border={{ color: 'light-3' }} round="small">
                {availableImages.length === 0 ? (
                  <Text size="small" color="text-weak">No images available</Text>
                ) : (
                  availableImages.map((img, idx) => (
                    <label key={idx} style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <input
                        type="checkbox"
                        checked={((block as GalleryBlock).imageIndexes || []).includes(idx)}
                        onChange={() => toggleGalleryImage(idx)}
                        style={{ width: '18px', height: '18px', cursor: 'pointer' }}
                      />
                      <Text size="small">{img.alt || `Image ${idx + 1}`}</Text>
                    </label>
                  ))
                )}
              </Box>
            </FormField>
          )}

          {block.type === 'product' && (
            <Box gap="medium">
              {availableProducts.length === 0 && (
                <Box pad="small" background="light-2" round="small">
                  <Text size="small" color="status-warning">Loading products...</Text>
                </Box>
              )}
              <FormField label="Select Product">
                <select
                  value={(block as ProductBlock).productId}
                  onChange={(e) => {
                    const selectedId = parseInt(e.target.value) || 0;
                    const selectedProduct = availableProducts.find((p) => p.id === selectedId);
                    console.log('Selected product:', selectedProduct);
                    const productBlock = block as ProductBlock;
                    const updated: ProductBlock = {
                      ...productBlock,
                      productId: selectedId,
                      productName: selectedProduct?.product_name || '',
                    };
                    onUpdate(updated);
                  }}
                  style={{
                    padding: '8px 12px',
                    border: '1px solid #ddd',
                    borderRadius: '4px',
                    fontFamily: 'inherit',
                    fontSize: 'inherit',
                    width: '100%',
                  }}
                >
                  <option value={0}>Select a product...</option>
                  {availableProducts.map((product) => (
                    <option key={product.id} value={product.id}>
                      {product.product_name}
                    </option>
                  ))}
                </select>
              </FormField>

              <FormField label="Layout">
                <Box direction="row" gap="small" wrap>
                  <Button
                    label="Card"
                    onClick={() => handleProductUpdate('layout', 'card')}
                    primary={(block as ProductBlock).layout === 'card' || !(block as ProductBlock).layout}
                    style={{
                      backgroundColor: ((block as ProductBlock).layout === 'card' || !(block as ProductBlock).layout) ? ui.accent : ui.line,
                      color: ((block as ProductBlock).layout === 'card' || !(block as ProductBlock).layout) ? 'white' : ui.ink,
                      border: `2px solid ${ui.accent}`,
                      borderRadius: '2px',
                      cursor: 'pointer',
                      flex: '1 1 auto',
                      minWidth: '100px',
                    }}
                  />
                  <Button
                    label="Inline"
                    onClick={() => handleProductUpdate('layout', 'inline')}
                    primary={(block as ProductBlock).layout === 'inline'}
                    style={{
                      backgroundColor: (block as ProductBlock).layout === 'inline' ? ui.accent : ui.line,
                      color: (block as ProductBlock).layout === 'inline' ? 'white' : ui.ink,
                      border: `2px solid ${ui.accent}`,
                      borderRadius: '2px',
                      cursor: 'pointer',
                      flex: '1 1 auto',
                      minWidth: '100px',
                    }}
                  />
                </Box>
              </FormField>
            </Box>
          )}
        </Box>
      )}
    </Box>
  );
};
