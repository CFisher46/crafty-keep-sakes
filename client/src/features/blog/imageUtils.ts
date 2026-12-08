import { ContentBlock } from './types';

type BlogContentPart =
  | { type: 'text'; value: string }
  | { type: 'image'; imageIndex: number; alignment: 'left' | 'right' };

export const parseBlogContent = (content: string): BlogContentPart[] => {
  const parts: BlogContentPart[] = [];
  const markerPattern = /\[\[blog-image:(\d+):(left|right)\]\]/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = markerPattern.exec(content)) !== null) {
    if (match.index > lastIndex) {
      parts.push({ type: 'text', value: content.slice(lastIndex, match.index) });
    }
    parts.push({
      type: 'image',
      imageIndex: Number(match[1]),
      alignment: match[2] === 'left' ? 'left' : 'right',
    });
    lastIndex = markerPattern.lastIndex;
  }

  if (lastIndex < content.length || parts.length === 0) {
    parts.push({ type: 'text', value: content.slice(lastIndex) });
  }

  return parts;
};

export const getPlacedImageIndexes = (content: string): Set<number> =>
  new Set(
    parseBlogContent(content)
      .filter((part): part is Extract<BlogContentPart, { type: 'image' }> => part.type === 'image')
      .map((part) => part.imageIndex)
  );

export const getPlacedImageIndexesFromBlocks = (blocksJson: string | null | undefined): Set<number> => {
  if (!blocksJson) return new Set();
  
  try {
    const blocks = JSON.parse(blocksJson) as ContentBlock[];
    const indexes = new Set<number>();
    
    blocks.forEach(block => {
      if (block.type === 'image') {
        indexes.add((block as any).imageIndex);
      } else if (block.type === 'gallery') {
        ((block as any).imageIndexes || []).forEach((idx: number) => indexes.add(idx));
      }
    });
    
    return indexes;
  } catch {
    return new Set();
  }
};

export const transformImagesToBlockFormat = (images: Array<{ image_url: string }>) =>
  images.map((img) => ({
    url: img.image_url,
    alt: 'Blog image',
  }));
