import React, { useState } from 'react';
import { ContentBlock, generateBlockId } from '../types';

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
          content: '',
        };
        break;
      case 'image':
        newBlock = {
          id: generateBlockId(),
          type: 'image',
          imageId: '',
          layout: 'center',
          size: 'medium',
          caption: undefined,
        };
        break;
      case 'quote':
        newBlock = {
          id: generateBlockId(),
          type: 'quote',
          content: '',
          attribution: undefined,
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
          imageIds: [],
        };
        break;
      default:
        return;
    }

    onAddBlock(newBlock);
    setIsOpen(false);
  };

  return (
    <div className="mb-4">
      {!isOpen && (
        <button
          onClick={() => setIsOpen(true)}
          className="w-full px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 font-medium transition-colors"
        >
          + Add Block
        </button>
      )}

      {isOpen && (
        <div className="bg-gray-50 border border-gray-300 rounded-lg p-4">
          <p className="text-sm font-semibold text-gray-700 mb-3">Add a block:</p>
          <div className="grid grid-cols-2 gap-2 md:grid-cols-5">
            <button
              onClick={() => addBlock('paragraph')}
              className="px-3 py-2 bg-white border border-gray-300 rounded hover:border-blue-500 hover:bg-blue-50 text-sm font-medium transition-colors"
            >
              ¶ Paragraph
            </button>
            <button
              onClick={() => addBlock('image')}
              className="px-3 py-2 bg-white border border-gray-300 rounded hover:border-blue-500 hover:bg-blue-50 text-sm font-medium transition-colors"
            >
              🖼 Image
            </button>
            <button
              onClick={() => addBlock('quote')}
              className="px-3 py-2 bg-white border border-gray-300 rounded hover:border-blue-500 hover:bg-blue-50 text-sm font-medium transition-colors"
            >
              ❝ Quote
            </button>
            <button
              onClick={() => addBlock('divider')}
              className="px-3 py-2 bg-white border border-gray-300 rounded hover:border-blue-500 hover:bg-blue-50 text-sm font-medium transition-colors"
            >
              ─ Divider
            </button>
            <button
              onClick={() => addBlock('gallery')}
              className="px-3 py-2 bg-white border border-gray-300 rounded hover:border-blue-500 hover:bg-blue-50 text-sm font-medium transition-colors"
            >
              🎨 Gallery
            </button>
          </div>
          <button
            onClick={() => setIsOpen(false)}
            className="mt-3 w-full px-3 py-2 bg-gray-200 text-gray-700 rounded hover:bg-gray-300 text-sm font-medium transition-colors"
          >
            Cancel
          </button>
        </div>
      )}
    </div>
  );
};
