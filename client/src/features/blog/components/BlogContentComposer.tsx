import React from 'react';
import { Box } from 'grommet';
import { ContentBlock, ImageBlock } from '../types';
import { BlockRenderer } from './BlockRenderer';

interface BlogContentComposerProps {
  blocks: ContentBlock[];
  images: Array<{ url: string; alt: string }>;
}

export const BlogContentComposer: React.FC<BlogContentComposerProps> = ({ blocks, images }) => {
  if (!blocks || blocks.length === 0) return null;

  return (
    <Box
      style={{
        display: 'flow-root',
      }}
    >
      {blocks.map((block) => (
        <Box key={block.id} style={{ display: 'contents' }}>
          <BlockRenderer block={block} images={images} />
        </Box>
      ))}
    </Box>
  );
};
