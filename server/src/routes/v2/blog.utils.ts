export type BlogBlock = {
  type: string;
  text?: string;
  author?: string;
  caption?: string;
  name?: string;
  [key: string]: unknown;
};

export const convertBlocksToContent = (blocks: unknown): string => {
  if (!Array.isArray(blocks)) {
    return '';
  }

  return blocks
    .map((block: BlogBlock) => {
      if (!block || typeof block !== 'object') return '';

      switch (block.type) {
        case 'paragraph':
          return block.text || '';
        case 'quote':
          return `"${block.text}"${block.author ? ` - ${block.author}` : ''}`;
        case 'image':
          return `[Image: ${block.caption || 'No caption'}]`;
        case 'gallery':
          return '[Gallery]';
        case 'product':
          return `[Product: ${block.productName || 'Unknown'}]`;
        case 'divider':
          return '---';
        default:
          return '';
      }
    })
    .filter((text) => text.trim())
    .join('\n\n');
};

export const normalizeBlogImageMarkers = (content: string) => {
  const placedImageIndexes = new Set<number>();

  return content.replace(
    /\[\[blog-image:(\d+):(left|right)\]\]/g,
    (marker, imageIndex: string) => {
      const index = Number(imageIndex);
      if (placedImageIndexes.has(index)) return '';
      placedImageIndexes.add(index);
      return marker;
    }
  );
};

export const isRecentPost = (createdAt?: string | null) => {
  if (!createdAt) {
    return false;
  }

  const timestamp = Date.parse(createdAt);
  if (Number.isNaN(timestamp)) {
    return false;
  }

  return Date.now() - timestamp <= 1000 * 60 * 60 * 24 * 7;
};
