// Block-based content model for blog posts

export type BlockType = 'paragraph' | 'image' | 'quote' | 'divider' | 'gallery' | 'product';
export type ImageLayout = 'left' | 'right' | 'center' | 'full-width';
export type ImageSize = 'small' | 'medium' | 'large';

export type ParagraphLayout = 'block' | 'float-left' | 'float-right';

export interface ParagraphBlock {
  type: 'paragraph';
  id: string;
  text: string;
  layout?: ParagraphLayout;
  linkedImageId?: string;
}

export interface ImageBlock {
  type: 'image';
  id: string;
  imageIndex: number;
  layout: ImageLayout;
  size: ImageSize;
  caption?: string;
  altText?: string;
}

export interface QuoteBlock {
  type: 'quote';
  id: string;
  text: string;
  author?: string;
}

export interface DividerBlock {
  type: 'divider';
  id: string;
  style?: 'solid' | 'dashed' | 'dotted';
}

export interface GalleryBlock {
  type: 'gallery';
  id: string;
  imageIndexes: number[];
  columns?: number;
}

export interface ProductBlock {
  type: 'product';
  id: string;
  productId: number;
  productName?: string;
  layout?: 'card' | 'inline';
}

export type ContentBlock = 
  | ParagraphBlock 
  | ImageBlock 
  | QuoteBlock 
  | DividerBlock 
  | GalleryBlock
  | ProductBlock;

export interface BlogPostBlocks {
  id?: number;
  title: string;
  summary: string;
  blocks: ContentBlock[];
  author_id?: number;
  author_name?: string;
  created_at?: string;
  images: Array<{ image_url: string }>;
  comments?: any[];
  is_new?: boolean;
  reaction_counts?: {
    likes: number;
    dislikes: number;
  };
}

// Legacy format support
export interface BlogPostLegacy {
  id?: number;
  title: string;
  summary: string;
  content: string; // Raw text with [[blog-image:0:left]] markers
  author_id?: number;
  author_name?: string;
  created_at?: string;
  images: Array<{ image_url: string }>;
  comments?: any[];
  is_new?: boolean;
  reaction_counts?: {
    likes: number;
    dislikes: number;
  };
}

export type BlogPost = BlogPostBlocks | BlogPostLegacy;

// Size mapping for responsive images
export const IMAGE_SIZE_CONFIG: Record<ImageSize, Record<string, string>> = {
  small: {
    desktop: '200px',
    tablet: '150px',
    mobile: '100%',
  },
  medium: {
    desktop: '320px',
    tablet: '240px',
    mobile: '100%',
  },
  large: {
    desktop: '500px',
    tablet: '360px',
    mobile: '100%',
  },
};

// Layout configuration
export const IMAGE_LAYOUT_CONFIG: Record<ImageLayout, Record<string, any>> = {
  'left': {
    gridColumn: '1 / 2',
    textAlign: 'left',
  },
  'right': {
    gridColumn: '3 / 4',
    textAlign: 'right',
  },
  'center': {
    gridColumn: '1 / -1',
    textAlign: 'center',
    margin: '1.5rem auto',
  },
  'full-width': {
    gridColumn: '1 / -1',
    width: '100%',
    margin: '2rem 0',
  },
};

// Utility function to generate unique block IDs
export const generateBlockId = (): string => {
  return `block-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
};

// Utility function to check if a post uses the new block format
export const isBlockPost = (post: BlogPost): post is BlogPostBlocks => {
  return 'blocks' in post && Array.isArray(post.blocks);
};
