import React from 'react';
import { ContentBlock, ParagraphBlock, ImageBlock, QuoteBlock, GalleryBlock, ImageSize, ImageLayout } from '../types';

interface BlockRendererProps {
  block: ContentBlock;
  images: Array<{ id: string; url: string; alt: string }>;
}

const getSizeClasses = (size: ImageSize): { width: string; height: string } => {
  const sizeMap: Record<ImageSize, { width: string; height: string }> = {
    small: { width: 'max-w-xs', height: 'h-auto' },
    medium: { width: 'max-w-md', height: 'h-auto' },
    large: { width: 'max-w-2xl', height: 'h-auto' },
  };
  return sizeMap[size];
};

const getLayoutClasses = (layout: ImageLayout): string => {
  const layoutMap: Record<ImageLayout, string> = {
    left: 'float-left mr-4 mb-4',
    right: 'float-right ml-4 mb-4',
    full: 'w-full mb-4',
    center: 'mx-auto mb-4',
  };
  return layoutMap[layout];
};

export const BlockRenderer: React.FC<BlockRendererProps> = ({ block, images }) => {
  if (block.type === 'paragraph') {
    return (
      <p className="text-gray-800 leading-relaxed mb-4">
        {(block as ParagraphBlock).content}
      </p>
    );
  }

  if (block.type === 'image') {
    const imageBlock = block as ImageBlock;
    const image = images.find((img) => img.id === imageBlock.imageId);

    if (!image) return null;

    const sizeClasses = getSizeClasses(imageBlock.size);
    const layoutClasses = getLayoutClasses(imageBlock.layout);

    return (
      <figure className={`${layoutClasses} ${sizeClasses.width}`}>
        <img
          src={image.url}
          alt={image.alt}
          className={`${sizeClasses.width} ${sizeClasses.height} rounded-lg`}
        />
        {imageBlock.caption && (
          <figcaption className="text-sm text-gray-600 italic mt-2">
            {imageBlock.caption}
          </figcaption>
        )}
      </figure>
    );
  }

  if (block.type === 'quote') {
    const quoteBlock = block as QuoteBlock;
    return (
      <blockquote className="border-l-4 border-blue-500 pl-4 py-2 my-4 bg-gray-50 italic text-gray-700">
        <p className="mb-2">"{quoteBlock.content}"</p>
        {quoteBlock.attribution && (
          <p className="text-sm text-gray-600">— {quoteBlock.attribution}</p>
        )}
      </blockquote>
    );
  }

  if (block.type === 'divider') {
    return <hr className="my-6 border-gray-300" />;
  }

  if (block.type === 'gallery') {
    const galleryBlock = block as GalleryBlock;
    const galleryImages = images.filter((img) =>
      galleryBlock.imageIds.includes(img.id)
    );

    if (galleryImages.length === 0) return null;

    return (
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 my-6">
        {galleryImages.map((img) => (
          <div key={img.id} className="rounded-lg overflow-hidden">
            <img
              src={img.url}
              alt={img.alt}
              className="w-full h-48 object-cover hover:opacity-90 transition-opacity"
            />
          </div>
        ))}
      </div>
    );
  }

  return null;
};
