import React, { useState } from 'react';
import {
  ContentBlock,
  ParagraphBlock,
  ImageBlock,
  QuoteBlock,
  DividerBlock,
  GalleryBlock,
  ImageLayout,
  ImageSize,
} from '../types';

interface BlockEditorProps {
  block: ContentBlock;
  onUpdate: (block: ContentBlock) => void;
  onDelete: () => void;
  availableImages: Array<{ id: string; url: string; alt: string }>;
}

export const BlockEditor: React.FC<BlockEditorProps> = ({
  block,
  onUpdate,
  onDelete,
  availableImages,
}) => {
  const [isExpanded, setIsExpanded] = useState(true);

  const handleParagraphUpdate = (content: string) => {
    const updated = { ...block, content } as ParagraphBlock;
    onUpdate(updated);
  };

  const handleImageUpdate = (field: keyof ImageBlock, value: any) => {
    const updated = { ...block, [field]: value } as ImageBlock;
    onUpdate(updated);
  };

  const handleQuoteUpdate = (field: keyof QuoteBlock, value: string) => {
    const updated = { ...block, [field]: value } as QuoteBlock;
    onUpdate(updated);
  };

  const handleGalleryUpdate = (field: keyof GalleryBlock, value: any) => {
    const updated = { ...block, [field]: value } as GalleryBlock;
    onUpdate(updated);
  };

  const toggleGalleryImage = (imageId: string) => {
    const gallery = block as GalleryBlock;
    const imageIds = gallery.imageIds || [];
    const updated = {
      ...gallery,
      imageIds: imageIds.includes(imageId)
        ? imageIds.filter(id => id !== imageId)
        : [...imageIds, imageId],
    } as GalleryBlock;
    onUpdate(updated);
  };

  return (
    <div className="border border-gray-300 rounded-lg p-4 mb-4 bg-white">
      <div className="flex justify-between items-center mb-3">
        <button
          onClick={() => setIsExpanded(!isExpanded)}
          className="flex items-center gap-2 font-semibold text-gray-700 hover:text-gray-900"
        >
          <span>{isExpanded ? '▼' : '▶'}</span>
          {block.type.charAt(0).toUpperCase() + block.type.slice(1)} Block
        </button>
        <button
          onClick={onDelete}
          className="text-red-600 hover:text-red-800 text-sm font-medium"
        >
          Delete
        </button>
      </div>

      {isExpanded && (
        <div className="space-y-4">
          {block.type === 'paragraph' && (
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Content
              </label>
              <textarea
                value={(block as ParagraphBlock).content}
                onChange={(e) => handleParagraphUpdate(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono text-sm"
                rows={4}
                placeholder="Enter paragraph text..."
              />
            </div>
          )}

          {block.type === 'image' && (
            <div className="space-y-3">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Image
                </label>
                <select
                  value={(block as ImageBlock).imageId}
                  onChange={(e) => handleImageUpdate('imageId', e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="">Select an image...</option>
                  {availableImages.map((img) => (
                    <option key={img.id} value={img.id}>
                      {img.alt || img.id}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Layout
                </label>
                <select
                  value={(block as ImageBlock).layout}
                  onChange={(e) =>
                    handleImageUpdate('layout', e.target.value as ImageLayout)
                  }
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="left">Left aligned</option>
                  <option value="right">Right aligned</option>
                  <option value="full">Full width</option>
                  <option value="center">Centered</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Size
                </label>
                <select
                  value={(block as ImageBlock).size}
                  onChange={(e) =>
                    handleImageUpdate('size', e.target.value as ImageSize)
                  }
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="small">Small</option>
                  <option value="medium">Medium</option>
                  <option value="large">Large</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Caption
                </label>
                <input
                  type="text"
                  value={(block as ImageBlock).caption || ''}
                  onChange={(e) => handleImageUpdate('caption', e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder="Add a caption..."
                />
              </div>
            </div>
          )}

          {block.type === 'quote' && (
            <div className="space-y-3">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Quote Text
                </label>
                <textarea
                  value={(block as QuoteBlock).content}
                  onChange={(e) => handleQuoteUpdate('content', e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono text-sm"
                  rows={3}
                  placeholder="Enter quote..."
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Attribution (optional)
                </label>
                <input
                  type="text"
                  value={(block as QuoteBlock).attribution || ''}
                  onChange={(e) => handleQuoteUpdate('attribution', e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder="Who said this?"
                />
              </div>
            </div>
          )}

          {block.type === 'divider' && (
            <div className="text-sm text-gray-600">
              This block adds a visual separator. No configuration needed.
            </div>
          )}

          {block.type === 'gallery' && (
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-3">
                Select Images for Gallery
              </label>
              <div className="space-y-2 max-h-48 overflow-y-auto border border-gray-200 rounded-md p-3">
                {availableImages.length === 0 ? (
                  <p className="text-gray-500 text-sm">No images available</p>
                ) : (
                  availableImages.map((img) => (
                    <label key={img.id} className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={((block as GalleryBlock).imageIds || []).includes(
                          img.id
                        )}
                        onChange={() => toggleGalleryImage(img.id)}
                        className="w-4 h-4"
                      />
                      <span className="text-sm">{img.alt || img.id}</span>
                    </label>
                  ))
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
