import { useContext, useEffect, useMemo, useState } from 'react';
import {
  Box,
  FormField,
  Text,
  TextInput,
  Image,
  Layer,
  ResponsiveContext,
} from 'grommet';
import { useSelector } from 'react-redux';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import { RootState } from '../../store';
import { buildApiUrl } from '../../api/apiPath';
import { ui } from '../../helpers/theme';
import ActionButton from '../landingPage/components/ActionButton';
import { BLOG_VIEWED_EVENT } from './events';
import { BlockEditor, BlockAdder, ComposedBlockRenderer } from './components';
import { ContentBlock, generateBlockId } from './types';
import { getPlacedImageIndexes, getPlacedImageIndexesFromBlocks, transformImagesToBlockFormat, parseBlogContent } from './imageUtils';
import { typographyStyles as blogTypography } from './components/blockStyles';

type BlogImage = {
  id?: number;
  image_url: string;
  sort_order?: number;
};

type BlogComment = {
  id?: number;
  user_name?: string;
  comment: string;
  created_at?: string;
};

type BlogPost = {
  id: number;
  title: string;
  summary: string;
  content: string;
  blocks?: string | null;
  author_name?: string;
  created_at?: string;
  images: BlogImage[];
  comments: BlogComment[];
  is_new?: boolean;
  reaction_counts: {
    likes: number;
    dislikes: number;
  };
};

type BlogProduct = {
  id: number;
  product_name: string;
  price: number;
  image_url?: string;
  on_sale: boolean;
  sale_percent: number;
};

function useBlogProducts(enabled: boolean, liveOnly: boolean) {
  const [products, setProducts] = useState<BlogProduct[]>([]);
  const [status, setStatus] = useState<'loading' | 'error' | 'ready'>('loading');

  useEffect(() => {
    if (!enabled) return;
    let active = true;
    setStatus('loading');

    const loadProducts = async () => {
      try {
        const response = await fetch(buildApiUrl('products', liveOnly ? '?is_live=true' : ''), {
          credentials: 'include',
        });
        if (!response.ok) throw new Error('Unable to load products');
        const payload = await response.json();
        const data: unknown = typeof payload.data === 'string' ? JSON.parse(payload.data) : payload.data;
        if (!Array.isArray(data)) throw new Error('Invalid product response');

        const mapped = data.map((item: unknown): BlogProduct => {
          if (!item || typeof item !== 'object') throw new Error('Invalid product');
          const product = item as Record<string, unknown>;
          const id = Number(product.id);
          const price = Number(product.price);
          const salePercent = Number(product.sale_percent ?? 0);
          if (!Number.isSafeInteger(id) || id <= 0 || !Number.isFinite(price) ||
              !Number.isFinite(salePercent) || typeof product.product_name !== 'string') {
            throw new Error('Invalid product');
          }
          const images: unknown = typeof product.images === 'string' && product.images
            ? JSON.parse(product.images)
            : product.images;
          return {
            id,
            product_name: product.product_name,
            price,
            image_url: Array.isArray(images) && typeof images[0] === 'string' ? images[0] : undefined,
            on_sale: product.on_sale === true || product.on_sale === 1 || product.on_sale === '1',
            sale_percent: salePercent,
          };
        });
        if (active) {
          setProducts(mapped);
          setStatus('ready');
        }
      } catch (error) {
        console.error('Failed to load blog products:', error);
        if (active) setStatus('error');
      }
    };

    void loadProducts();
    return () => { active = false; };
  }, [enabled, liveOnly]);

  return { products, status };
}

const formatDate = (value?: string) =>
  value ? new Date(value).toLocaleDateString() : 'Recently';

const metaStyle = blogTypography.meta;

const ALLOWED_IMAGE_TYPES: Record<string, string[]> = {
  'image/jpeg': ['.jpg', '.jpeg'],
  'image/png': ['.png'],
  'image/webp': ['.webp'],
  'image/gif': ['.gif'],
};

const BLOG_IMAGE_LIMITS = {
  fileSize: 5 * 1024 * 1024,
  files: 10,
};

function validateBlogImages(files: File[]): string {
  if (files.length > BLOG_IMAGE_LIMITS.files) {
    return `Choose no more than ${BLOG_IMAGE_LIMITS.files} images.`;
  }
  if (files.some((file) => file.size > BLOG_IMAGE_LIMITS.fileSize)) {
    return `Each image must be no larger than ${BLOG_IMAGE_LIMITS.fileSize / (1024 * 1024)} MB.`;
  }
  if (files.some((file) => {
    const extension = file.name.split('.').pop()?.toLowerCase();
    return !extension || !ALLOWED_IMAGE_TYPES[file.type]?.includes(`.${extension}`);
  })) {
    return 'Only JPG, PNG, WEBP or GIF images are allowed.';
  }
  return '';
}

function NewBadge() {
  return (
    <Box
      pad={{ horizontal: 'xsmall', vertical: '2px' }}
      background={ui.ink}
      align="center"
      justify="center"
      style={{ borderRadius: '2px' }}
    >
      <Text size="xsmall" weight="bold" color="white" style={{ letterSpacing: '0.12em' }}>NEW</Text>
    </Box>
  );
}

function BlogTile({
  post,
  isNew,
  featured,
  onOpen,
}: {
  post: BlogPost;
  isNew: boolean;
  featured?: boolean;
  onOpen: () => void;
}) {
  const [hovered, setHovered] = useState(false);
  const isMobile = useContext(ResponsiveContext) === 'small';
  const image = post.images?.[0]?.image_url;

  return (
    <div
      role="link"
      tabIndex={0}
      onClick={onOpen}
      onKeyDown={(event) => {
        if (event.key === 'Enter') onOpen();
      }}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        gridColumn: featured ? '1 / -1' : undefined,
        display: 'flex',
        flexDirection: featured ? 'row' : 'column',
        flexWrap: featured ? 'wrap' : 'nowrap',
        background: '#fff',
        border: `1px solid ${hovered ? ui.ink : ui.line}`,
        borderRadius: '2px',
        overflow: 'hidden',
        cursor: 'pointer',
        transition: 'border-color 0.2s ease',
      }}
    >
      <div
        style={{
          flex: featured ? (isMobile ? '1 1 100%' : '1 1 320px') : '0 0 auto',
          width: featured ? undefined : '100%',
          height: featured ? undefined : '200px',
          flexShrink: 0,
          minHeight: featured ? '280px' : undefined,
          background: ui.sand,
          overflow: 'hidden',
        }}
      >
        {image ? (
          <img
            src={image}
            alt={post.title}
            style={{
              width: '100%',
              height: '100%',
              objectFit: 'cover',
              display: 'block',
              transform: hovered ? 'scale(1.04)' : 'none',
              transition: 'transform 0.5s ease',
            }}
          />
        ) : (
          <Box fill align="center" justify="center">
            <Text color={ui.muted} size="small">No Image</Text>
          </Box>
        )}
      </div>
      <Box
        flex
        style={{ flex: featured ? (isMobile ? '1 1 100%' : '1 1 320px') : '1 1 auto', width: featured ? undefined : '100%', ...(isMobile ? { minWidth: 0 } : {}) }}
        pad={featured && !isMobile ? 'large' : 'medium'}
        gap="small"
        justify={featured ? 'center' : 'start'}
      >
        <Box direction="row" align="center" gap="xsmall" wrap>
          <Text style={metaStyle}>
            {featured ? 'Latest · ' : ''}{formatDate(post.created_at)}
          </Text>
          {isNew && <NewBadge />}
        </Box>
        <Text
          as="div"
          style={{
            fontFamily: ui.serif,
            fontSize: isMobile && featured ? '1.5rem' : featured ? '32px' : '22px',
            lineHeight: 1.25,
            color: ui.ink,
          }}
        >
          {post.title}
        </Text>
        {post.summary && (
          <Text
            color={ui.muted}
            style={{
              lineHeight: 1.6,
              display: '-webkit-box',
              WebkitLineClamp: featured ? 4 : 3,
              WebkitBoxOrient: 'vertical',
              overflow: 'hidden',
            }}
          >
            {post.summary}
          </Text>
        )}
        <Text size="small" color={ui.muted}>
          By {post.author_name || 'Unknown author'}
        </Text>
        <Text size="small" color={ui.muted}>
          👍 {post.reaction_counts?.likes || 0} · 👎 {post.reaction_counts?.dislikes || 0} · 💬 {post.comments?.length || 0}
        </Text>
      </Box>
    </div>
  );
}

function BlogContentBody({
  content,
  blocks,
  images,
  title,
  onImageClick,
}: {
  content: string;
  blocks?: string | null;
  images: Array<{ image_url: string }>;
  title: string;
  onImageClick?: (imageUrl: string) => void;
}) {
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 768 : false
  );

  useEffect(() => {
    const handleResize = () => {
      setIsMobile(window.innerWidth < 768);
    };

    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Parse blocks if available, otherwise fall back to legacy content parsing
  let parsedBlocks: ContentBlock[] | null = null;
  if (blocks) {
    try {
      parsedBlocks = JSON.parse(blocks) as ContentBlock[];
    } catch (error) {
      console.error('Failed to parse blocks:', error);
      parsedBlocks = null;
    }
  }

  const { products, status: productsStatus } = useBlogProducts(
    Boolean(parsedBlocks?.some((block) => block.type === 'product')),
    true
  );

  // If we have blocks, render using ComposedBlockRenderer
  if (parsedBlocks && parsedBlocks.length > 0) {
    const transformedImages = transformImagesToBlockFormat(images);
    
    console.log('Rendering blog with blocks:', { blockCount: parsedBlocks.length, imageCount: transformedImages.length });
    
    return (
      <div style={{ lineHeight: 1.8, color: ui.ink }}>
        <ComposedBlockRenderer blocks={parsedBlocks} images={transformedImages} products={products} productsStatus={productsStatus} />
      </div>
    );
  }

  return (
    <div
      style={{
        display: isMobile ? 'block' : 'grid',
        gridTemplateColumns: isMobile ? undefined : '1fr 320px 1fr',
        gap: isMobile ? '1rem' : '1.5rem 1rem',
        lineHeight: 1.8,
        whiteSpace: 'pre-wrap',
        color: ui.ink,
      }}
    >
      {parseBlogContent(content).map((part, partIndex) => {
        if (part.type === 'text') {
          return (
            <span
              key={`text-${partIndex}`}
              style={{
                gridColumn: isMobile ? undefined : '1 / -1',
              }}
            >
              {part.value}
            </span>
          );
        }

        const image = images[part.imageIndex];
        if (!image?.image_url) {
          return <span key={`image-missing-${partIndex}`}>[Image {part.imageIndex + 1}]</span>;
        }

        const isLeft = part.alignment === 'left';

        return (
          <img
            key={`image-${partIndex}`}
            src={image.image_url}
            alt={`${title}, inline illustration ${part.imageIndex + 1}`}
            onClick={onImageClick ? () => onImageClick(image.image_url) : undefined}
            style={{
              gridColumn: isMobile ? undefined : (isLeft ? '1 / 2' : '3 / 4'),
              gridRow: isMobile ? undefined : 'auto / span 3',
              width: isMobile ? '100%' : '100%',
              maxWidth: isMobile ? '100%' : '320px',
              height: 'auto',
              borderRadius: '4px',
              alignSelf: 'start',
              cursor: onImageClick ? 'pointer' : undefined,
              margin: isMobile ? '1rem 0' : '0',
              display: 'block',
            }}
          />
        );
      })}
    </div>
  );
}

const emptyPostForm = {
  title: '',
  summary: '',
  content: '',
};

const legacyContentToBlocks = (content: string): ContentBlock[] => {
  const blocks: ContentBlock[] = [];
  const markerPattern = /\[\[blog-image:(\d+):(left|right)\]\]/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = markerPattern.exec(content)) !== null) {
    const text = content.slice(lastIndex, match.index).trim();
    if (text) blocks.push({ type: 'paragraph', id: generateBlockId(), text });
    blocks.push({
      type: 'image',
      id: generateBlockId(),
      imageIndex: Number(match[1]),
      layout: match[2] as 'left' | 'right',
      size: 'medium',
    });
    lastIndex = markerPattern.lastIndex;
  }

  const remainingText = content.slice(lastIndex).trim();
  if (remainingText || blocks.length === 0) {
    blocks.push({ type: 'paragraph', id: generateBlockId(), text: remainingText || content });
  }
  return blocks;
};

const removeImageFromBlocks = (currentBlocks: ContentBlock[], removedIndex: number): ContentBlock[] =>
  currentBlocks.reduce<ContentBlock[]>((result, block) => {
    if (block.type === 'image') {
      if (block.imageIndex !== removedIndex) {
        result.push({
          ...block,
          imageIndex: block.imageIndex > removedIndex ? block.imageIndex - 1 : block.imageIndex,
        });
      }
      return result;
    }
    if (block.type === 'gallery') {
      result.push({
        ...block,
        imageIndexes: block.imageIndexes
          .filter((index) => index !== removedIndex)
          .map((index) => index > removedIndex ? index - 1 : index),
      });
      return result;
    }
    result.push(block);
    return result;
  }, []);

function BlogPage() {
  const isMobile = useContext(ResponsiveContext) === 'small';
  const navigate = useNavigate();
  const { id } = useParams();
  const isLoggedIn = useSelector((state: RootState) => state.auth.isLoggedIn);
  const user = useSelector((state: RootState) => state.auth.user);
  const isAdmin = user?.type?.toLowerCase() === 'admin';

  const [posts, setPosts] = useState<BlogPost[]>([]);
  const [loading, setLoading] = useState(false);
  const [commentDrafts, setCommentDrafts] = useState<Record<number, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [enlargedImage, setEnlargedImage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const selectedPostId = id ? Number(id) : null;
  const selectedPost = useMemo(
    () => posts.find((post) => post.id === selectedPostId) ?? null,
    [posts, selectedPostId]
  );
  const inlineImageIndexes = selectedPost?.blocks
    ? getPlacedImageIndexesFromBlocks(selectedPost.blocks)
    : getPlacedImageIndexes(selectedPost?.content ?? '');
  const bottomImages = selectedPost
    ? selectedPost.images
        .map((image, index) => ({ image, index }))
        .filter(({ index }) => !inlineImageIndexes.has(index))
    : [];

  const loadPosts = async () => {
    setLoading(true);
    setError(null);

    try {
      const response = await fetch(buildApiUrl('blog', '/posts'), {
        credentials: 'include',
      });

      if (!response.ok) {
        throw new Error('Failed to load blog posts');
      }

      const data = await response.json();
      setPosts(Array.isArray(data.data) ? data.data : []);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Unable to load blog posts');
    } finally {
      setLoading(false);
    }
  };

  const markPostViewed = async (postId: number) => {
    if (!isLoggedIn) {
      return;
    }

    try {
      const response = await fetch(buildApiUrl('blog', `/posts/${postId}/views`), {
        method: 'POST',
        credentials: 'include',
      });

      if (!response.ok) {
        return;
      }

      window.dispatchEvent(new Event(BLOG_VIEWED_EVENT));

      setPosts((currentPosts) =>
        currentPosts.map((post) =>
          post.id === postId
            ? {
                ...post,
                is_new: false,
              }
            : post
        )
      );
    } catch {
      // No-op: a failed view registration should not block the post from rendering.
    }
  };

  useEffect(() => {
    loadPosts();
  }, []);

  useEffect(() => {
    if (!selectedPost || !isLoggedIn || !selectedPost.is_new) {
      return;
    }

    void markPostViewed(selectedPost.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedPost, isLoggedIn]);

  const handleCommentSubmit = async (postId: number) => {
    const draft = (commentDrafts[postId] || '').trim();
    if (!draft) {
      setError('Comment cannot be empty');
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const response = await fetch(buildApiUrl('blog', `/posts/${postId}/comments`), {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: draft }),
      });

      const payload = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(payload?.error || 'Unable to add comment');
      }

      setCommentDrafts((current) => ({ ...current, [postId]: '' }));
      await loadPosts();
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : 'Unable to add comment');
    } finally {
      setSubmitting(false);
    }
  };

  const handleReaction = async (postId: number, type: 'like' | 'dislike') => {
    if (!isLoggedIn) {
      setError('Please sign in to react to posts');
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const response = await fetch(buildApiUrl('blog', `/posts/${postId}/reactions`), {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type }),
      });

      const payload = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(payload?.error || 'Unable to record reaction');
      }

      await loadPosts();
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : 'Unable to record reaction');
    } finally {
      setSubmitting(false);
    }
  };

  const pageTitle = useMemo(() => (isAdmin ? 'Blog admin' : 'Blog'), [isAdmin]);
  const openImageModal = (imageUrl: string) => setEnlargedImage(imageUrl);
  return (
    <Box pad="xsmall" gap="medium">
      {enlargedImage && (
        <Layer
          onEsc={() => setEnlargedImage(null)}
          onClickOutside={() => setEnlargedImage(null)}
          position="center"
          full={false}
        >
          <Box
            pad="small"
            align="center"
            gap="small"
            style={{
              maxWidth: '700px',
              maxHeight: '80vh',
              width: 'min(700px, 80vw)',
              overflow: 'auto',
              background: '#fff',
            }}
          >
            <Box alignSelf="end">
              <ActionButton label="Close" secondary fixed onClick={() => setEnlargedImage(null)} />
            </Box>
            <Image
              src={enlargedImage}
              alt="Enlarged blog post"
              fit="contain"
              style={{
                display: 'block',
                width: '100%',
                maxWidth: '680px',
                maxHeight: '75vh',
                height: 'auto',
                objectFit: 'contain',
              }}
            />
          </Box>
        </Layer>
      )}

      {selectedPostId && selectedPost ? (
        <Box gap="medium" width={{ max: '820px' }} alignSelf="center" fill="horizontal">
          <Box alignSelf="start">
            <ActionButton label="Back to all blogs" secondary fixed onClick={() => navigate('/Blog')} />
          </Box>

          <Box background="white" pad={isMobile ? 'medium' : { vertical: 'large', horizontal: 'large' }} gap="medium" style={{ border: `1px solid ${ui.line}`, borderRadius: '2px' }}>
            <Box gap="small">
              <Box direction="row" align="center" gap="xsmall" wrap>
                <Text style={metaStyle}>
                  By {selectedPost.author_name || 'Unknown author'} · {formatDate(selectedPost.created_at)}
                </Text>
                {isLoggedIn && selectedPost.is_new && <NewBadge />}
              </Box>
              {isAdmin && (
                <Box alignSelf="start">
                  <ActionButton
                    label="Edit blog post"
                    secondary
                    fixed
                    onClick={() => navigate(`/Blog/${selectedPost.id}/edit`)}
                  />
                </Box>
              )}
              <Text as="div" style={{ fontFamily: ui.serif, fontSize: isMobile ? '1.75rem' : '38px', lineHeight: 1.2, color: ui.ink }}>
                {selectedPost.title}
              </Text>
              {selectedPost.summary && (
                <Text size="large" color={ui.muted} style={{ lineHeight: 1.5, ...(isMobile ? { fontSize: '1rem' } : {}) }}>{selectedPost.summary}</Text>
              )}
            </Box>

            {bottomImages.length > 0 && (
              <Box
                height="medium"
                overflow="hidden"
                background={ui.sand}
                onClick={() => openImageModal(bottomImages[0].image.image_url)}
                style={{ cursor: 'pointer', borderRadius: '2px' }}
              >
                <Image
                  src={bottomImages[0].image.image_url}
                  alt={`${selectedPost.title} image ${bottomImages[0].index + 1}`}
                  fit="cover"
                />
              </Box>
            )}

            <BlogContentBody
              content={selectedPost.content}
              blocks={selectedPost.blocks}
              images={selectedPost.images}
              title={selectedPost.title}
              onImageClick={openImageModal}
            />

            {bottomImages.length > 1 && (
              <Box direction="row" wrap gap="xsmall" align="center">
                {bottomImages.slice(1).map(({ image, index }) => (
                  <Box
                    key={`${image.image_url}-${index}`}
                    width="96px"
                    height="96px"
                    overflow="hidden"
                    onClick={() => openImageModal(image.image_url)}
                    style={{ cursor: 'pointer', border: `1px solid ${ui.line}`, borderRadius: '2px', flex: '0 0 auto' }}
                  >
                    <Image
                      src={image.image_url}
                      alt={`${selectedPost.title} image ${index + 1}`}
                      fit="cover"
                      style={{ width: '100%', height: '100%', display: 'block' }}
                    />
                  </Box>
                ))}
              </Box>
            )}

            <Box direction="row" gap="small" align="center" style={{ borderTop: `1px solid ${ui.line}` }} pad={{ top: 'medium' }}>
              <ActionButton
                label={`Like (${selectedPost.reaction_counts?.likes || 0})`}
                secondary
                fixed
                onClick={() => handleReaction(selectedPost.id, 'like')}
                disabled={!isLoggedIn || submitting}
              />
              <ActionButton
                label={`Dislike (${selectedPost.reaction_counts?.dislikes || 0})`}
                secondary
                fixed
                onClick={() => handleReaction(selectedPost.id, 'dislike')}
                disabled={!isLoggedIn || submitting}
              />
            </Box>

            <Box gap="small">
              <Text as="div" style={{ fontFamily: ui.serif, fontSize: '22px', color: ui.ink }}>Comments</Text>
              {selectedPost.comments?.length ? (
                selectedPost.comments.map((comment, index) => (
                  <Box key={`${comment.id ?? index}`} pad="small" background={ui.page} gap="xsmall" style={{ border: `1px solid ${ui.line}`, borderRadius: '2px' }}>
                    <Box direction="row" justify="between" align="center" gap="small">
                      <Text size="small" weight="bold">{comment.user_name || 'User'}</Text>
                      <Text size="xsmall" color={ui.muted}>
                        {comment.created_at ? new Date(comment.created_at).toLocaleString() : 'Just now'}
                      </Text>
                    </Box>
                    <Text size="small">{comment.comment}</Text>
                  </Box>
                ))
              ) : (
                <Text size="small" color={ui.muted}>No comments yet.</Text>
              )}
            </Box>

            {isLoggedIn ? (
              <Box direction={isMobile ? "column" : "row"} gap="small" align={isMobile ? "stretch" : "center"}>
                <TextInput
                  placeholder="Add a comment"
                  value={commentDrafts[selectedPost.id] || ''}
                  onChange={(event) =>
                    setCommentDrafts((current) => ({
                      ...current,
                      [selectedPost.id]: event.target.value,
                    }))
                  }
                />
                <ActionButton
                  label="Post comment"
                  fixed
                  onClick={() => handleCommentSubmit(selectedPost.id)}
                  disabled={submitting}
                />
              </Box>
            ) : (
              <Text size="small" color={ui.muted}>Sign in to comment and react on this post.</Text>
            )}
          </Box>
        </Box>
      ) : (
        <Box gap="medium">
          <Box gap="xxsmall">
            <Text style={metaStyle}>The journal</Text>
            <Text as="h1" margin="none" style={{ fontFamily: ui.serif, fontSize: 'var(--mobile-page-title-size, 36px)', fontWeight: 400, color: ui.ink }}>
              {pageTitle}
            </Text>
          </Box>

          {error && (
            <Box pad="small" background="status-error" style={{ borderRadius: '2px' }}>
              <Text color="white">{error}</Text>
            </Box>
          )}

          {isAdmin && (
            <Box align="start">
              <ActionButton label="Create blog post" fixed onClick={() => navigate('/Blog/create')} />
            </Box>
          )}

          {loading ? (
            <Text>Loading blog posts...</Text>
          ) : (
            posts.length === 0 ? (
              <Text color={ui.muted}>No blog posts yet.</Text>
            ) : (
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: isMobile ? 'minmax(0, 1fr)' : 'repeat(auto-fill, minmax(300px, 1fr))',
                  gap: '24px',
                }}
              >
                {posts.map((post, index) => (
                  <BlogTile
                    key={post.id}
                    post={post}
                    featured={index === 0}
                    isNew={isLoggedIn && Boolean(post.is_new)}
                    onOpen={() => navigate(`/Blog/${post.id}`)}
                  />
                ))}
              </div>
            )
          )}
        </Box>
      )}
    </Box>
  );
}

function BlogPostForm({ postId }: { postId?: number }) {
  const navigate = useNavigate();
  const isAdmin = useSelector((state: RootState) =>
    state.auth.user?.type?.toLowerCase() === 'admin'
  );
  const [postForm, setPostForm] = useState(emptyPostForm);
  const [existingImages, setExistingImages] = useState<BlogImage[]>([]);
  const [selectedImages, setSelectedImages] = useState<File[]>([]);
  const [imageError, setImageError] = useState<string | null>(null);
  const [blocks, setBlocks] = useState<ContentBlock[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loadingPost, setLoadingPost] = useState(Boolean(postId));
  const { products: availableProducts, status: productsStatus } = useBlogProducts(isAdmin, false);

  const selectedImagePreviews = useMemo(
    () => selectedImages.map((image) => ({ url: URL.createObjectURL(image), alt: image.name })),
    [selectedImages]
  );

  useEffect(() => () => {
    selectedImagePreviews.forEach(({ url }) => URL.revokeObjectURL(url));
  }, [selectedImagePreviews]);

  useEffect(() => {
    if (!postId) return;
    let active = true;
    const loadPost = async () => {
      try {
        const response = await fetch(buildApiUrl('blog', '/posts'), { credentials: 'include' });
        const payload = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(payload?.error || 'Unable to load blog post');
        const post = (Array.isArray(payload.data) ? payload.data : [])
          .find((item: BlogPost) => item.id === postId) as BlogPost | undefined;
        if (!post) throw new Error('Blog post not found');

        let parsedBlocks: ContentBlock[] | null = null;
        if (post.blocks) {
          try {
            const value = typeof post.blocks === 'string' ? JSON.parse(post.blocks) : post.blocks;
            if (Array.isArray(value)) parsedBlocks = value;
          } catch {
            parsedBlocks = null;
          }
        }

        if (!active) return;
        setPostForm({ title: post.title, summary: post.summary, content: post.content });
        setExistingImages(post.images || []);
        setBlocks(parsedBlocks || legacyContentToBlocks(post.content || ''));
      } catch (loadError) {
        if (active) setError(loadError instanceof Error ? loadError.message : 'Unable to load blog post');
      } finally {
        if (active) setLoadingPost(false);
      }
    };
    void loadPost();
    return () => { active = false; };
  }, [postId]);

  const handleAddBlock = (newBlock: ContentBlock) => {
    setBlocks((current) => [...current, newBlock]);
  };

  const handleUpdateBlock = (blockId: string, updatedBlock: ContentBlock) => {
    setBlocks((current) =>
      current.map((block) => (block.id === blockId ? updatedBlock : block))
    );
  };

  const handleDeleteBlock = (blockId: string) => {
    setBlocks((current) => current.filter((block) => block.id !== blockId));
  };

  const handleRemoveImage = (imageIndex: number) => {
    if (imageIndex < existingImages.length) {
      setExistingImages((current) => current.filter((_, index) => index !== imageIndex));
    } else {
      const selectedIndex = imageIndex - existingImages.length;
      setSelectedImages((current) => current.filter((_, index) => index !== selectedIndex));
      setImageError(null);
    }
    setBlocks((current) => removeImageFromBlocks(current, imageIndex));
  };

  const handleSavePost = async () => {
    if (!postForm.title.trim()) {
      setError('Title is required');
      return;
    }

    if (blocks.length === 0) {
      setError('Please add at least one content block');
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const formData = new FormData();
      formData.append('title', postForm.title.trim());
      formData.append('summary', postForm.summary.trim());
      formData.append('blocks', JSON.stringify(blocks));
      if (postId) {
        formData.append('keepImageIds', JSON.stringify(existingImages.map((image) => Number(image.id))));
      }
      selectedImages.forEach((image) => formData.append('images', image));

      const response = await fetch(buildApiUrl('blog', postId ? `/posts/${postId}` : '/posts'), {
        method: postId ? 'PUT' : 'POST',
        credentials: 'include',
        body: formData,
      });
      const payload = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(payload?.error || (postId ? 'Unable to update blog post' : 'Unable to create blog post'));
      }

      navigate(postId ? `/Blog/${postId}` : '/Blog', { replace: true });
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : 'Unable to save blog post');
    } finally {
      setSubmitting(false);
    }
  };

  const availableImages = [
    ...existingImages.map((image, index) => ({ url: image.image_url, alt: `Existing image ${index + 1}` })),
    ...selectedImagePreviews,
  ];

  if (!isAdmin) {
    return <Navigate to="/Blog" replace />;
  }

  return (
    <Box
      gap="medium"
      width={{ max: '1600px' }}
      alignSelf="center"
      fill="horizontal"
    >
      <Box gap="small">
        <Box alignSelf="start">
          <ActionButton
            label="Back to all blogs"
            secondary
            fixed
            onClick={() => navigate('/Blog')}
          />
        </Box>
        <Box gap="xxsmall">
          <Text style={metaStyle}>The journal</Text>
          <Text as="h1" margin="none" style={{ fontFamily: ui.serif, fontSize: '36px', fontWeight: 400, color: ui.ink }}>
            {postId ? 'Edit blog post' : 'Create a new blog post'}
          </Text>
        </Box>
      </Box>

      {error && (
        <Box pad="small" background="status-error" style={{ borderRadius: '2px' }}>
          <Text color="white">{error}</Text>
        </Box>
      )}
      {productsStatus === 'error' && (
        <Text role="alert" color="status-critical">Unable to load products for the editor.</Text>
      )}
      {loadingPost && <Text>Loading blog post...</Text>}

      {/* Two-column layout: Editor (left) | Preview (right) */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: '1fr 1fr',
          gap: '24px',
          alignItems: 'start',
          position: 'relative',
        }}
      >
        {/* LEFT COLUMN: Editor */}
        <Box gap="medium">
          {/* Image Manager Section */}
          <Box
            as="section"
            aria-label="Image browser"
            pad="medium"
            gap="small"
            background="white"
            style={{ border: `1px solid ${ui.line}`, borderRadius: '2px' }}
          >
            <Text style={metaStyle}>Image browser</Text>
            <FormField label="Images" labelProps={{ style: { fontSize: '11px', letterSpacing: '0.14em', textTransform: 'uppercase', color: ui.muted } }}>
              <input
                type="file"
                multiple
                accept="image/*"
                aria-label="Blog post images"
                aria-describedby={imageError ? 'blog-image-error' : undefined}
                aria-invalid={Boolean(imageError)}
                onChange={(event) => {
                  const nextFiles = Array.from(event.target.files || []);
                  setImageError(null);
                  
                  // Validate new files
                  const validationError = validateBlogImages([...selectedImages, ...nextFiles]);
                  if (validationError) {
                    setImageError(validationError);
                    event.target.value = '';
                    return;
                  }
                  
                  setSelectedImages((current) => [...current, ...nextFiles]);
                  event.target.value = '';
                }}
              />
              {imageError && (
                <Text id="blog-image-error" role="alert" color="status-critical" size="small">
                  {imageError}
                </Text>
              )}
              {existingImages.length > 0 && (
                <Box pad={{ top: 'xsmall' }} gap="xxsmall">
                  <Text size="small" weight="bold" style={{ color: ui.ink }}>Current images ({existingImages.length})</Text>
                  {existingImages.map((image, index) => (
                    <Box
                      key={image.id ?? image.image_url}
                      direction="row"
                      align="center"
                      justify="between"
                      gap="small"
                      pad={{ vertical: 'xsmall' }}
                      style={{ borderBottom: `1px solid ${ui.line}` }}
                    >
                      <Box direction="row" align="center" gap="small">
                        <img src={image.image_url} alt={`Blog post artwork ${index + 1}`} style={{ width: 48, height: 48, objectFit: 'cover' }} />
                        <Text size="small" style={{ color: ui.muted }}>{image.image_url}</Text>
                      </Box>
                      <button type="button" onClick={() => handleRemoveImage(index)}>
                        Remove image
                      </button>
                    </Box>
                  ))}
                </Box>
              )}
              {selectedImages.length > 0 && (
                <Box pad={{ top: 'xsmall' }} gap="xxsmall">
                  <Text size="small" weight="bold" style={{ color: ui.ink }}>Selected images ({selectedImages.length})</Text>
                  {selectedImages.map((image, index) => (
                    <Box
                      key={`${image.name}-${index}`}
                      direction="row"
                      wrap
                      align="center"
                      justify="between"
                      gap="xsmall"
                      pad={{ vertical: 'xsmall' }}
                      style={{ borderBottom: `1px solid ${ui.line}` }}
                    >
                      <Text size="small" style={{ color: ui.muted }}>{image.name}</Text>
                      <button
                        type="button"
                        onClick={() => handleRemoveImage(existingImages.length + index)}
                        style={{
                          background: 'none',
                          border: 'none',
                          cursor: 'pointer',
                          color: ui.muted,
                          fontSize: '14px',
                          padding: '0 4px',
                        }}
                        aria-label={`Remove ${image.name}`}
                      >
                        ✕
                      </button>
                    </Box>
                  ))}
                </Box>
              )}
            </FormField>
          </Box>

          {/* Post Content Section */}
          <Box
            as="section"
            aria-label="Post content"
            pad="medium"
            gap="small"
            background="white"
            style={{ border: `1px solid ${ui.line}`, borderRadius: '2px' }}
          >
            <FormField label="Title" labelProps={{ style: { fontSize: '11px', letterSpacing: '0.14em', textTransform: 'uppercase', color: ui.muted } }}>
              <TextInput
                value={postForm.title}
                onChange={(event) => setPostForm((current) => ({ ...current, title: event.target.value }))}
              />
            </FormField>

            <FormField label="Summary" labelProps={{ style: { fontSize: '11px', letterSpacing: '0.14em', textTransform: 'uppercase', color: ui.muted } }}>
              <TextInput
                value={postForm.summary}
                onChange={(event) => setPostForm((current) => ({ ...current, summary: event.target.value }))}
              />
            </FormField>

            <div>
              <Text style={metaStyle} margin={{ bottom: 'small' }}>Content Blocks</Text>
              <BlockAdder onAddBlock={handleAddBlock} />
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {blocks.map((block) => (
                  <BlockEditor
                    key={block.id}
                    block={block}
                    onUpdate={(updatedBlock) => handleUpdateBlock(block.id, updatedBlock)}
                    onDelete={() => handleDeleteBlock(block.id)}
                    availableImages={availableImages}
                    allBlocks={blocks}
                    availableProducts={availableProducts}
                  />
                ))}
              </div>
            </div>
          </Box>
        </Box>

        {/* RIGHT COLUMN: Live Preview */}
        <Box as="section" gap="xsmall" aria-label="Live blog preview" style={{ position: 'sticky', top: '219px', zIndex: 101, alignSelf: 'start' }}>
          <Text style={metaStyle}>Live preview</Text>
          <Box
            pad="medium"
            gap="small"
            background="white"
            style={{ border: `1px solid ${ui.line}`, borderRadius: '2px', maxHeight: 'calc(100vh - 300px)', overflowY: 'auto', boxShadow: '0 2px 8px rgba(0,0,0,0.1)' }}
          >
            <Text
              as="h2"
              margin="none"
              style={{ fontFamily: ui.serif, fontSize: '28px', fontWeight: 400, color: ui.ink }}
            >
              {postForm.title || 'Post title'}
            </Text>
            {postForm.summary && (
              <Text color={ui.muted} style={{ lineHeight: 1.5 }}>
                {postForm.summary}
              </Text>
            )}
            {blocks.length > 0 ? (
              <ComposedBlockRenderer
                blocks={blocks}
                images={availableImages}
                products={availableProducts}
                productsStatus={productsStatus}
              />
            ) : (
              <Text size="small" color={ui.muted}>
                Add blocks to preview the post body.
              </Text>
            )}
          </Box>
        </Box>
      </div>

      <Box direction="row" gap="small" justify="end">
        <ActionButton
          label="Cancel"
          secondary
          fixed
          onClick={() => navigate('/Blog')}
        />
        <ActionButton
          label={submitting ? (postId ? 'Saving...' : 'Publishing...') : (postId ? 'Save changes' : 'Publish blog post')}
          fixed
          disabled={submitting || loadingPost}
          onClick={handleSavePost}
        />
      </Box>
    </Box>
  );
}

export function BlogCreatePage() {
  return <BlogPostForm />;
}

export function BlogEditPage() {
  const { id } = useParams();
  const postId = Number(id);
  if (!Number.isSafeInteger(postId) || postId <= 0) return <Navigate to="/Blog" replace />;
  return <BlogPostForm postId={postId} />;
}

export default BlogPage;
