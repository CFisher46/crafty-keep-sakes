import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Box,
  Button,
  FormField,
  Text,
  TextArea,
  TextInput,
  Image,
  Layer,
} from 'grommet';
import { useSelector } from 'react-redux';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import { RootState } from '../../store';
import { buildApiUrl } from '../../api/apiPath';
import { ui } from '../../helpers/theme';
import { buttonStyles } from '../../helpers/formatting';
import ActionButton from '../landingPage/components/ActionButton';
import { BLOG_VIEWED_EVENT } from './events';
import { BlockEditor, BlockRenderer, BlockAdder } from './components';
import { ContentBlock } from './types';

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

const formatDate = (value?: string) =>
  value ? new Date(value).toLocaleDateString() : 'Recently';

const metaStyle = {
  fontSize: '11px',
  letterSpacing: '0.14em',
  textTransform: 'uppercase' as const,
  color: ui.muted,
};

type BlogContentPart =
  | { type: 'text'; value: string }
  | { type: 'image'; imageIndex: number; alignment: 'left' | 'right' };

const parseBlogContent = (content: string): BlogContentPart[] => {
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

const normalizeBlogImageMarkers = (content: string) => {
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

const getPlacedImageIndexes = (content: string) =>
  new Set(
    parseBlogContent(content)
      .filter((part): part is Extract<BlogContentPart, { type: 'image' }> => part.type === 'image')
      .map((part) => part.imageIndex)
  );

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
          flex: featured ? '1 1 320px' : '0 0 auto',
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
        style={{ flex: featured ? '1 1 320px' : '1 1 auto', width: featured ? undefined : '100%' }}
        pad={featured ? 'large' : 'medium'}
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
            fontSize: featured ? '32px' : '22px',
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
  images,
  title,
  onImageClick,
}: {
  content: string;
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

function BlogPage() {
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
  const inlineImageIndexes = getPlacedImageIndexes(selectedPost?.content ?? '');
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

          <Box background="white" pad={{ vertical: 'large', horizontal: 'large' }} gap="medium" style={{ border: `1px solid ${ui.line}`, borderRadius: '2px' }}>
            <Box gap="small">
              <Box direction="row" align="center" gap="xsmall" wrap>
                <Text style={metaStyle}>
                  By {selectedPost.author_name || 'Unknown author'} · {formatDate(selectedPost.created_at)}
                </Text>
                {isLoggedIn && selectedPost.is_new && <NewBadge />}
              </Box>
              <Text as="div" style={{ fontFamily: ui.serif, fontSize: '38px', lineHeight: 1.2, color: ui.ink }}>
                {selectedPost.title}
              </Text>
              {selectedPost.summary && (
                <Text size="large" color={ui.muted} style={{ lineHeight: 1.5 }}>{selectedPost.summary}</Text>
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
              <Box direction="row" gap="small" align="center">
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
            <Text as="h1" margin="none" style={{ fontFamily: ui.serif, fontSize: '36px', fontWeight: 400, color: ui.ink }}>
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
                  gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))',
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

export function BlogCreatePage() {
  const navigate = useNavigate();
  const isAdmin = useSelector((state: RootState) =>
    state.auth.user?.type?.toLowerCase() === 'admin'
  );
  const [postForm, setPostForm] = useState(emptyPostForm);
  const [selectedImages, setSelectedImages] = useState<File[]>([]);
  const [selectedImagePreviewUrls, setSelectedImagePreviewUrls] = useState<string[]>([]);
  const [blocks, setBlocks] = useState<ContentBlock[]>([]);
  const [useBlockEditor, setUseBlockEditor] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const contentTextareaRef = useRef<HTMLTextAreaElement>(null);
  const contentSelectionRef = useRef<{ start: number; end: number } | null>(null);

  const insertedImageIndexes = useMemo(
    () => getPlacedImageIndexes(postForm.content),
    [postForm.content]
  );
  const previewGalleryImages = selectedImages
    .map((_, index) => ({
      image_url: selectedImagePreviewUrls[index] || '',
      index,
    }))
    .filter(({ index }) => !insertedImageIndexes.has(index));

  useEffect(() => {
    const previewUrls = selectedImages.map((image) => URL.createObjectURL(image));
    setSelectedImagePreviewUrls(previewUrls);
    return () => previewUrls.forEach((url) => URL.revokeObjectURL(url));
  }, [selectedImages]);

  const insertImageAtCursor = (imageIndex: number, alignment: 'left' | 'right') => {
    if (insertedImageIndexes.has(imageIndex)) return;

    const content = postForm.content;
    const selection = contentSelectionRef.current ?? {
      start: content.length,
      end: content.length,
    };
    const start = Math.max(0, Math.min(selection.start, content.length));
    const end = Math.max(start, Math.min(selection.end, content.length));
    const before = content.slice(0, start).replace(/[ \t]+$/, '');
    const after = content.slice(end).replace(/^[ \t]+/, '');
    const prefix = before && !before.endsWith('\n') ? '\n\n' : '';
    const suffix = after && !after.startsWith('\n') ? '\n\n' : '';
    const marker = `[[blog-image:${imageIndex}:${alignment}]]`;
    const inserted = `${prefix}${marker}${suffix}`;
    const nextContent = `${before}${inserted}${after}`;
    const caret = before.length + inserted.length;

    contentSelectionRef.current = { start: caret, end: caret };
    setPostForm((current) => ({ ...current, content: nextContent }));
    window.requestAnimationFrame(() => {
      const textarea = contentTextareaRef.current;
      if (!textarea) return;
      textarea.focus();
      textarea.setSelectionRange(caret, caret);
    });
  };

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

  const handleCreatePost = async () => {
    if (!postForm.title.trim()) {
      setError('Title is required');
      return;
    }

    if (useBlockEditor && blocks.length === 0) {
      setError('Please add at least one content block');
      return;
    }

    if (!useBlockEditor && !postForm.content.trim()) {
      setError('Content is required');
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const formData = new FormData();
      formData.append('title', postForm.title.trim());
      formData.append('summary', postForm.summary.trim());
      
      if (useBlockEditor) {
        formData.append('blocks', JSON.stringify(blocks));
      } else {
        formData.append('content', postForm.content.trim());
      }
      
      selectedImages.forEach((image) => formData.append('images', image));

      const response = await fetch(buildApiUrl('blog', '/posts'), {
        method: 'POST',
        credentials: 'include',
        body: formData,
      });
      const payload = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(payload?.error || 'Unable to create blog post');
      }

      navigate('/Blog', { replace: true });
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : 'Unable to create blog post');
    } finally {
      setSubmitting(false);
    }
  };

  const availableImages = selectedImages.map((image, index) => ({
    url: selectedImagePreviewUrls[index] || '',
    alt: image.name,
  }));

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
            Create a new blog post
          </Text>
        </Box>
      </Box>

      {error && (
        <Box pad="small" background="status-error" style={{ borderRadius: '2px' }}>
          <Text color="white">{error}</Text>
        </Box>
      )}

      {/* Editor mode toggle */}
      <Box direction="row" gap="small" align="center">
        <Text size="small" color={ui.muted}>Editor mode:</Text>
        <Button
          label="Classic"
          secondary={useBlockEditor}
          onClick={() => setUseBlockEditor(false)}
          style={buttonStyles.default}
        />
        <Button
          label="Block-based (New)"
          secondary={!useBlockEditor}
          onClick={() => setUseBlockEditor(true)}
          style={buttonStyles.default}
        />
      </Box>

      {/* Two-column layout: Editor (left) | Preview (right) */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: '1fr 1fr',
          gap: '24px',
          alignItems: 'start',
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
            <FormField label="Images">
              <input
                type="file"
                multiple
                accept="image/*"
                aria-label="Blog post images"
                onChange={(event) => {
                  const nextFiles = Array.from(event.target.files || []);
                  setSelectedImages((current) => [...current, ...nextFiles]);
                  event.target.value = '';
                }}
              />
              {selectedImages.length > 0 && (
                <Box pad={{ top: 'xsmall' }} gap="xxsmall">
                  <Text size="small" weight="bold">Selected images ({selectedImages.length})</Text>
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
                      <Text size="small" color="dark-3">{image.name}</Text>
                      {!useBlockEditor && (
                        <Box direction="row" align="center" gap="xsmall">
                          {insertedImageIndexes.has(index) && (
                            <Text size="xsmall" color={ui.accent}>Already placed in body</Text>
                          )}
                          <Button
                            plain
                            label="Insert left"
                            a11yTitle={`Insert image ${index + 1} floated left`}
                            disabled={insertedImageIndexes.has(index)}
                            onClick={() => insertImageAtCursor(index, 'left')}
                          />
                          <Button
                            plain
                            label="Insert right"
                            a11yTitle={`Insert image ${index + 1} floated right`}
                            disabled={insertedImageIndexes.has(index)}
                            onClick={() => insertImageAtCursor(index, 'right')}
                          />
                        </Box>
                      )}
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
            <FormField label="Title">
              <TextInput
                value={postForm.title}
                onChange={(event) => setPostForm((current) => ({ ...current, title: event.target.value }))}
              />
            </FormField>

            <FormField label="Summary">
              <TextInput
                value={postForm.summary}
                onChange={(event) => setPostForm((current) => ({ ...current, summary: event.target.value }))}
              />
            </FormField>

            {useBlockEditor ? (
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
                    />
                  ))}
                </div>
              </div>
            ) : (
              <FormField label="Content">
                <TextArea
                  ref={contentTextareaRef}
                  aria-label="Blog post content"
                  value={postForm.content}
                  onSelect={(event) => {
                    contentSelectionRef.current = {
                      start: event.currentTarget.selectionStart,
                      end: event.currentTarget.selectionEnd,
                    };
                  }}
                  onChange={(event) => {
                    contentSelectionRef.current = {
                      start: event.currentTarget.selectionStart,
                      end: event.currentTarget.selectionEnd,
                    };
                    setPostForm((current) => ({
                      ...current,
                      content: normalizeBlogImageMarkers(event.target.value),
                    }));
                  }}
                  rows={16}
                />
                <Text size="small" color={ui.muted}>
                  Place the cursor where an image should appear, then insert it. Text will wrap around the image.
                </Text>
              </FormField>
            )}
          </Box>
        </Box>

        {/* RIGHT COLUMN: Live Preview */}
        <Box as="section" gap="xsmall" aria-label="Live blog preview" style={{ position: 'sticky', top: '20px' }}>
          <Text style={metaStyle}>Live preview</Text>
          <Box
            pad="medium"
            gap="small"
            background="white"
            style={{ border: `1px solid ${ui.line}`, borderRadius: '2px', maxHeight: '80vh', overflowY: 'auto' }}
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
            {previewGalleryImages[0]?.image_url && !useBlockEditor && (
              <Box height="small" overflow="hidden" background={ui.sand}>
                <Image
                  src={previewGalleryImages[0].image_url}
                  alt={`Preview cover ${previewGalleryImages[0].index + 1}`}
                  fit="cover"
                />
              </Box>
            )}
            {useBlockEditor ? (
              blocks.length > 0 ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                  {blocks.map((block) => (
                    <BlockRenderer
                      key={block.id}
                      block={block}
                      images={availableImages}
                    />
                  ))}
                </div>
              ) : (
                <Text size="small" color={ui.muted}>
                  Add blocks to preview the post body.
                </Text>
              )
            ) : (
              postForm.content ? (
                <BlogContentBody
                  content={postForm.content}
                  images={selectedImages.map((image, index) => ({
                    image_url: selectedImagePreviewUrls[index] || '',
                  }))}
                  title={postForm.title || 'Blog post preview'}
                />
              ) : (
                <Text size="small" color={ui.muted}>
                  Start writing to preview the post body.
                </Text>
              )
            )}
            {!useBlockEditor && previewGalleryImages.length > 1 && (
              <Box direction="row" wrap gap="xsmall" align="center">
                {previewGalleryImages.slice(1).map(({ image_url, index }) => (
                  <Box
                    key={index}
                    width="64px"
                    height="64px"
                    overflow="hidden"
                    background={ui.sand}
                  >
                    <Image
                      src={image_url}
                      alt={`Preview thumbnail ${index + 1}`}
                      fit="cover"
                    />
                  </Box>
                ))}
              </Box>
            )}
          </Box>
          {!useBlockEditor && (
            <Text size="small" color={ui.muted}>
              Images not placed in the body keep the existing cover and gallery layout.
            </Text>
          )}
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
          label={submitting ? 'Publishing...' : 'Publish blog post'}
          fixed
          disabled={submitting}
          onClick={handleCreatePost}
        />
      </Box>
    </Box>
  );
}

export default BlogPage;
