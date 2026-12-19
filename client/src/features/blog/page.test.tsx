import { act, render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { Provider } from 'react-redux';
import { configureStore, combineReducers } from '@reduxjs/toolkit';
import BlogPage, { BlogCreatePage, BlogEditPage } from './page';
import authReducer from '../../store/auth/authSlice';

const mockNavigate = jest.fn();
let mockPostId: string | undefined;
const originalCreateObjectURL = URL.createObjectURL;
const originalRevokeObjectURL = URL.revokeObjectURL;

jest.mock(
  'react-router-dom',
  () => ({
    Navigate: ({ to }: { to: string }) =>
      require('react').createElement('div', { 'data-testid': 'redirect', 'data-to': to }),
    useNavigate: () => mockNavigate,
    useParams: () => ({ id: mockPostId }),
  }),
  { virtual: true }
);

const rootReducer = combineReducers({ auth: authReducer });

const buildStore = (preloadedState?: any) =>
  configureStore({ reducer: rootReducer, preloadedState });

const samplePost = {
  id: 1,
  title: 'First Post',
  summary: 'A summary',
  content: 'Full content',
  author_name: 'Admin',
  created_at: '2026-08-01T10:00:00Z',
  images: [],
  comments: [],
  reaction_counts: { likes: 2, dislikes: 0 },
};

const recentPost = {
  ...samplePost,
  id: 2,
  title: 'Latest Post',
  created_at: new Date(Date.now() - 1000 * 60 * 60 * 24).toISOString(),
};

describe('BlogPage', () => {
  beforeEach(() => {
    mockNavigate.mockClear();
    Object.defineProperty(URL, 'createObjectURL', {
      configurable: true,
      value: jest.fn(() => 'blob:blog-preview'),
    });
    Object.defineProperty(URL, 'revokeObjectURL', {
      configurable: true,
      value: jest.fn(),
    });
  });

  afterEach(() => {
    mockPostId = undefined;
    jest.clearAllMocks();
    // Grommet leaves its animated portal clone mounted after test cleanup.
    // eslint-disable-next-line testing-library/no-node-access
    document.getElementById('layerClone')?.replaceChildren();
    document.body.style.overflow = '';
  });

  afterAll(() => {
    Object.defineProperty(URL, 'createObjectURL', {
      configurable: true,
      value: originalCreateObjectURL,
    });
    Object.defineProperty(URL, 'revokeObjectURL', {
      configurable: true,
      value: originalRevokeObjectURL,
    });
  });

  it('shows a loading message while fetching posts', () => {
    global.fetch = jest.fn(() => new Promise(() => {})) as unknown as typeof fetch;

    const store = buildStore({ auth: { isLoggedIn: false, user: null } });

    render(
      <Provider store={store}>
        <BlogPage />
      </Provider>
    );

    expect(screen.getByText('Loading blog posts...')).toBeInTheDocument();
  });

  it('shows "No blog posts yet." when there are no posts', async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ data: [] }),
    }) as unknown as typeof fetch;

    const store = buildStore({ auth: { isLoggedIn: false, user: null } });

    render(
      <Provider store={store}>
        <BlogPage />
      </Provider>
    );

    await waitFor(() => {
      expect(screen.getByText('No blog posts yet.')).toBeInTheDocument();
    });
  });

  it('renders a tile for each blog post', async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ data: [samplePost] }),
    }) as unknown as typeof fetch;

    const store = buildStore({ auth: { isLoggedIn: false, user: null } });

    render(
      <Provider store={store}>
        <BlogPage />
      </Provider>
    );

    await waitFor(() => {
      expect(screen.getByText('First Post')).toBeInTheDocument();
    });

  });

  it('renders inline images with text wrapping and leaves other images in the legacy gallery', async () => {
    mockPostId = '1';
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        data: [{
          ...samplePost,
          content: 'Before [[blog-image:0:left]] after',
          images: [
            { id: 1, image_url: '/inline.png', sort_order: 1 },
            { id: 2, image_url: '/gallery.png', sort_order: 2 },
          ],
        }],
      }),
    }) as unknown as typeof fetch;

    const store = buildStore({ auth: { isLoggedIn: false, user: null } });

    render(
      <Provider store={store}>
        <BlogPage />
      </Provider>
    );

    expect(await screen.findByAltText('First Post, inline illustration 1')).toHaveStyle({ gridColumn: '1 / 2' });
    expect(screen.getByAltText('First Post image 2')).toBeInTheDocument();
    expect(screen.queryByText('[[blog-image:0:left]]')).not.toBeInTheDocument();
  });

  it('keeps images from older posts in the existing image layout', async () => {
    mockPostId = '1';
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        data: [{
          ...samplePost,
          images: [
            { id: 1, image_url: '/first.png', sort_order: 1 },
            { id: 2, image_url: '/second.png', sort_order: 2 },
          ],
        }],
      }),
    }) as unknown as typeof fetch;

    const store = buildStore({ auth: { isLoggedIn: false, user: null } });

    render(
      <Provider store={store}>
        <BlogPage />
      </Provider>
    );

    expect(await screen.findByAltText('First Post image 1')).toBeInTheDocument();
    expect(screen.getByAltText('First Post image 2')).toBeInTheDocument();
  });

  it('shows a NEW badge to logged-in users for unviewed posts', async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ data: [{ ...recentPost, is_new: true }] }),
    }) as unknown as typeof fetch;

    const store = buildStore({
      auth: { isLoggedIn: true, user: { id: '1', type: 'customer' } },
    });

    render(
      <Provider store={store}>
        <BlogPage />
      </Provider>
    );

    await waitFor(() => {
      expect(screen.getByText('NEW')).toBeInTheDocument();
    });
  });

  it('never shows a NEW badge to guests', async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ data: [{ ...recentPost, is_new: true }] }),
    }) as unknown as typeof fetch;

    const store = buildStore({ auth: { isLoggedIn: false, user: null } });

    render(
      <Provider store={store}>
        <BlogPage />
      </Provider>
    );

    await waitFor(() => {
      expect(screen.getByText('Latest Post')).toBeInTheDocument();
    });

    expect(screen.queryByText('NEW')).not.toBeInTheDocument();
  });

  it('hides the "Create blog post" button for non-admin users', async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ data: [] }),
    }) as unknown as typeof fetch;

    const store = buildStore({
      auth: { isLoggedIn: true, user: { id: '1', type: 'customer' } },
    });

    render(
      <Provider store={store}>
        <BlogPage />
      </Provider>
    );

    await waitFor(() => {
      expect(screen.getByText('No blog posts yet.')).toBeInTheDocument();
    });

    expect(screen.queryByText('Create blog post')).not.toBeInTheDocument();
  });

  it('shows the "Create blog post" button for admins and opens the create route', async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ data: [] }),
    }) as unknown as typeof fetch;

    const store = buildStore({
      auth: { isLoggedIn: true, user: { id: '1', type: 'admin' } },
    });

    render(
      <Provider store={store}>
        <BlogPage />
      </Provider>
    );

    await waitFor(() => {
      expect(screen.getByText('Create blog post')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByText('Create blog post'));

    expect(mockNavigate).toHaveBeenCalledWith('/Blog/create');
  });

  it('lets admins open the editor for an existing post', async () => {
    mockPostId = '1';
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ data: [samplePost] }),
    }) as unknown as typeof fetch;

    const store = buildStore({
      auth: { isLoggedIn: true, user: { id: '1', type: 'admin' } },
    });

    render(
      <Provider store={store}>
        <BlogPage />
      </Provider>
    );

    fireEvent.click(await screen.findByText('Edit blog post'));
    expect(mockNavigate).toHaveBeenCalledWith('/Blog/1/edit');
  });

  it('redirects non-admin users away from the create route', () => {
    const store = buildStore({
      auth: { isLoggedIn: true, user: { id: '1', type: 'customer' } },
    });

    render(
      <Provider store={store}>
        <BlogCreatePage />
      </Provider>
    );

    expect(screen.getByTestId('redirect')).toHaveAttribute('data-to', '/Blog');
  });

  it('shows a validation error when submitting an empty post form', async () => {
    const store = buildStore({
      auth: { isLoggedIn: true, user: { id: '1', type: 'admin' } },
    });

    render(
      <Provider store={store}>
        <BlogCreatePage />
      </Provider>
    );

    fireEvent.click(screen.getByText('Publish blog post'));

    await waitFor(() => {
      expect(screen.getByText('Title is required')).toBeInTheDocument();
    });
  });

  it('loads an existing post, allows removing an image, and submits edits', async () => {
    mockPostId = '1';
    const post = {
      ...samplePost,
      blocks: JSON.stringify([{ type: 'paragraph', id: 'p1', text: 'Original paragraph' }]),
      images: [{ id: 21, image_url: '/images/blog/broken.png' }],
    };
    let updateRequest: RequestInit | undefined;
    global.fetch = jest.fn().mockImplementation((url, options) => {
      if (options?.method === 'PUT') {
        updateRequest = options;
        return Promise.resolve({ ok: true, json: async () => ({ message: 'Blog post updated' }) });
      }
      return Promise.resolve({
        ok: true,
        json: async () => ({ data: String(url).includes('/products') ? [] : [post] }),
      });
    }) as unknown as typeof fetch;

    const store = buildStore({
      auth: { isLoggedIn: true, user: { id: '1', type: 'admin' } },
    });

    render(
      <Provider store={store}>
        <BlogEditPage />
      </Provider>
    );

    expect(await screen.findByDisplayValue('First Post')).toBeInTheDocument();
    expect(screen.getByDisplayValue('Original paragraph')).toBeInTheDocument();
    fireEvent.click(screen.getByText('Remove image'));
    fireEvent.click(screen.getByText('Save changes'));

    await waitFor(() => {
      expect(updateRequest?.method).toBe('PUT');
    });
    expect((updateRequest?.body as FormData).get('keepImageIds')).toBe('[]');
    expect(mockNavigate).toHaveBeenCalledWith('/Blog/1', { replace: true });
  });

});
