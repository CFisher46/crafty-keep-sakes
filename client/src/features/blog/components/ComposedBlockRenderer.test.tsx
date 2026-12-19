import { render, screen } from '@testing-library/react';
import { ResponsiveContext } from 'grommet';
import { ComposedBlockRenderer } from './ComposedBlockRenderer';
import type { ContentBlock } from '../types';

it('stacks linked images and text on mobile without overflowing their container', () => {
  const blocks: ContentBlock[] = [
    { type: 'image', id: 'image', imageIndex: 0, layout: 'right', size: 'large' },
    { type: 'paragraph', id: 'text', linkedImageId: 'image', text: 'A story' },
  ];
  render(
    <ResponsiveContext.Provider value="small">
      <ComposedBlockRenderer blocks={blocks} images={[{ url: '/example.jpg', alt: 'Example' }]} />
    </ResponsiveContext.Provider>
  );
  expect(screen.getByAltText('Example')).toHaveStyle({ maxWidth: '100%' });
  expect(screen.getByRole('group', { name: 'Illustration and related text' })).toHaveStyle({
    gridTemplateColumns: 'minmax(0, 1fr)',
  });
});
