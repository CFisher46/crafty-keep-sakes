import React, { useState } from 'react';
import { Box, Button, Text } from 'grommet';
import { ContentBlock, generateBlockId } from '../types';
import { buttonStyles } from '../../../helpers/formatting';
import { ui } from '../../../helpers/theme';

interface BlockAdderProps {
  onAddBlock: (block: ContentBlock) => void;
}

export const BlockAdder: React.FC<BlockAdderProps> = ({ onAddBlock }) => {
  const [isOpen, setIsOpen] = useState(false);

  const addBlock = (type: ContentBlock['type']) => {
    let newBlock: ContentBlock;

    switch (type) {
      case 'paragraph':
        newBlock = {
          id: generateBlockId(),
          type: 'paragraph',
          text: '',
        };
        break;
      case 'image':
        newBlock = {
          id: generateBlockId(),
          type: 'image',
          imageIndex: 0,
          layout: 'center',
          size: 'medium',
          caption: undefined,
        };
        break;
      case 'quote':
        newBlock = {
          id: generateBlockId(),
          type: 'quote',
          text: '',
          author: undefined,
        };
        break;
      case 'divider':
        newBlock = {
          id: generateBlockId(),
          type: 'divider',
        };
        break;
      case 'gallery':
        newBlock = {
          id: generateBlockId(),
          type: 'gallery',
          imageIndexes: [],
        };
        break;
      case 'product':
        newBlock = {
          id: generateBlockId(),
          type: 'product',
          productId: 0,
          productName: '',
          layout: 'card',
        };
        break;
      default:
        return;
    }

    onAddBlock(newBlock);
    setIsOpen(false);
  };

  const blockButtons = [
    { type: 'paragraph' as const, label: 'Paragraph', icon: '¶' },
    { type: 'image' as const, label: 'Image', icon: '🖼' },
    { type: 'product' as const, label: 'Product', icon: '🛍' },
    { type: 'quote' as const, label: 'Quote', icon: '❝' },
    { type: 'divider' as const, label: 'Divider', icon: '─' },
    { type: 'gallery' as const, label: 'Gallery', icon: '🎨' },
  ];

  return (
    <Box margin={{ bottom: 'medium' }}>
      {!isOpen && (
        <Box width="100%">
          <Button
            label="+ Add Content Block"
            onClick={() => setIsOpen(true)}
            style={buttonStyles.default}
          />
        </Box>
      )}

      {isOpen && (
        <Box
          border={{ color: ui.line, side: 'all' }}
          pad="medium"
          style={{ borderRadius: '2px', backgroundColor: ui.sand }}
        >
          <Text weight="bold" margin={{ bottom: 'small' }} style={{ color: ui.ink }}>
            Select a block type:
          </Text>
          <Box direction="row" wrap gap="small" margin={{ bottom: 'medium' }}>
            {blockButtons.map(({ type, label, icon }) => (
              <Button
                key={type}
                label={`${icon} ${label}`}
                onClick={() => addBlock(type)}
                plain
              />
            ))}
          </Box>
          <Button
            label="Cancel"
            onClick={() => setIsOpen(false)}
            plain
          />
        </Box>
      )}
    </Box>
  );
};
