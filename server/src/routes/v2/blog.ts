import express from 'express';
import jwt from 'jsonwebtoken';
import type { RowDataPacket } from 'mysql2';
import { notify } from '../../notifications/service';
import { db } from '../../ts-common/database';
import { createImageUpload, getStoredImagePath } from '../../ts-common/image-storage';
import { imageFileFilter, IMAGE_UPLOAD_LIMITS } from '../../ts-common/image-upload';
import { JWT_SECRET } from '../../ts-common/jwt-secret';
import { verifyAuthToken, requireRole, getRequestUser, hasValidTokenClaims, getCurrentTokenAccount } from '../../ts-common/middleware';

const router = express.Router();

const upload = createImageUpload('blog/', {
  fileFilter: imageFileFilter,
  limits: IMAGE_UPLOAD_LIMITS,
});

type BlogBlock = {
  type: string;
  text?: string;
  author?: string;
  caption?: string;
  name?: string;
  [key: string]: unknown;
};

type BlogPostPayload = {
  title?: unknown;
  summary?: unknown;
  content?: unknown;
  blocks?: unknown;
};

type BlogPostRecord = {
  id: number;
  title: string;
  summary: string;
  content: string;
  blocks?: string | null;
  author_id?: number;
  created_at?: string;
};

type CountRow = {
  count?: number | string;
};

type InsertResult = {
  insertId?: number;
};

const getOptionalUserId = async (req: express.Request): Promise<number | null> => {
  const token = req.cookies?.auth_token;

  if (!token) {
    return null;
  }

  let decoded: string | jwt.JwtPayload;
  try {
    decoded = jwt.verify(token, JWT_SECRET);
  } catch {
    return null;
  }
  if (!hasValidTokenClaims(decoded)) return null;
  const account = await getCurrentTokenAccount(decoded);
  if (account.error) return null;
  const userId = Number(decoded.id);
  return Number.isSafeInteger(userId) ? userId : null;
};

const isRecentPost = (createdAt?: string | null) => {
  if (!createdAt) {
    return false;
  }

  const timestamp = Date.parse(createdAt);
  if (Number.isNaN(timestamp)) {
    return false;
  }

  return Date.now() - timestamp <= 1000 * 60 * 60 * 24 * 7;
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

const convertBlocksToContent = (blocks: unknown): string => {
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

const normalizePostPayload = (body: BlogPostPayload | undefined) => {
  const title = String(body?.title ?? '').trim();
  const summary = String(body?.summary ?? '').trim();

  // Handle both new block-based format and legacy content format
  let content = '';
  let blocks: BlogBlock[] | null = null;
  
  if (body?.blocks) {
    // New block-based format - blocks come as JSON string from FormData
    try {
      let parsedBlocks = body.blocks;
      if (typeof parsedBlocks === 'string') {
        parsedBlocks = JSON.parse(parsedBlocks);
      }
      blocks = Array.isArray(parsedBlocks) ? (parsedBlocks as BlogBlock[]) : null;
      content = convertBlocksToContent(blocks || []);
    } catch (error) {
      console.error('Failed to parse blocks:', error);
      content = '';
    }
  } else {
    // Legacy format
    content = String(body?.content ?? '').trim();
    content = normalizeBlogImageMarkers(content);
  }

  if (!title || !content) {
    throw new Error('Title and content are required');
  }

  const textContent = content
    .replace(/\[\[blog-image:\d+:(?:left|right)\]\]/g, '')
    .replace(/\s+/g, ' ')
    .trim();

  return {
    title,
    summary: summary || textContent.slice(0, 180) || title,
    content,
    blocks,
  };
};

router.get('/posts', async (req, res) => {
  try {
    const [postsRows] = await db.query(
      `SELECT
        bp.id,
        bp.title,
        bp.summary,
        bp.content,
        bp.blocks,
        bp.author_id,
        TRIM(CONCAT(COALESCE(cp.first_name, ''), ' ', COALESCE(cp.last_name, ''))) AS author_name,
        bp.created_at
      FROM blog_posts_v2 bp
      LEFT JOIN customer_profiles_v2 cp ON cp.user_id = bp.author_id
      ORDER BY bp.created_at DESC`
    );

    const posts = Array.isArray(postsRows) ? (postsRows as BlogPostRecord[]) : [];

    const viewerUserId = await getOptionalUserId(req);

    const withDetails = await Promise.all(
      posts.map(async (post) => {
        const postRecord = post as BlogPostRecord;
        const [imagesRows] = await db.query(
          'SELECT id, image_url, sort_order FROM blog_post_images_v2 WHERE post_id = ? ORDER BY sort_order ASC, id ASC',
          [postRecord.id]
        );

        const [commentsRows] = await db.query(
          `SELECT
            bc.id,
            bc.user_id,
            CASE
              WHEN bc.user_id IS NULL THEN 'Former user'
              ELSE TRIM(CONCAT(COALESCE(cp.first_name, ''), ' ', COALESCE(cp.last_name, '')))
            END AS user_name,
            bc.comment,
            bc.created_at
          FROM blog_post_comments_v2 bc
          LEFT JOIN customer_profiles_v2 cp ON cp.user_id = bc.user_id
          WHERE bc.post_id = ?
          ORDER BY bc.created_at DESC`,
          [postRecord.id]
        );

        const [likeRows] = await db.query(
          'SELECT COUNT(*) AS count FROM blog_post_reactions_v2 WHERE post_id = ? AND reaction_type = ' + "'like'",
          [postRecord.id]
        );

        const [dislikeRows] = await db.query(
          'SELECT COUNT(*) AS count FROM blog_post_reactions_v2 WHERE post_id = ? AND reaction_type = ' + "'dislike'",
          [postRecord.id]
        );

        const [viewRow] = viewerUserId
          ? await db.query('SELECT id FROM blog_post_views_v2 WHERE post_id = ? AND user_id = ? LIMIT 1', [postRecord.id, viewerUserId])
          : [[], null];

        const likeCount = Number((Array.isArray(likeRows) ? (likeRows[0] as CountRow | undefined) : undefined)?.count ?? 0);
        const dislikeCount = Number((Array.isArray(dislikeRows) ? (dislikeRows[0] as CountRow | undefined) : undefined)?.count ?? 0);
        const hasViewed = viewerUserId && Array.isArray(viewRow) && viewRow.length > 0;

        return {
          ...postRecord,
          blocks: postRecord.blocks ? (typeof postRecord.blocks === 'string' ? postRecord.blocks : JSON.stringify(postRecord.blocks)) : null,
          images: Array.isArray(imagesRows) ? imagesRows : [],
          comments: Array.isArray(commentsRows) ? commentsRows : [],
          reaction_counts: {
            likes: likeCount,
            dislikes: dislikeCount,
          },
          is_new: Boolean(viewerUserId) && isRecentPost(postRecord.created_at) && !hasViewed,
        };
      })
    );

    res.json({ data: withDetails });
  } catch (error) {
    console.error('Blog posts read error:', error);
    res.status(500).json({ error: 'Database error' });
  }
});

router.post('/posts', verifyAuthToken, requireRole('admin'), upload.array('images'), async (req, res) => {
  console.log('POST /api/v2/blog/posts');

  try {
    const payload = normalizePostPayload(req.body);
    const files = Array.isArray(req.files) ? req.files : [];

    const [insertResult] = await db.query(
      'INSERT INTO blog_posts_v2 (title, summary, content, blocks, author_id) VALUES (?, ?, ?, ?, ?)',
      [payload.title, payload.summary, payload.content, payload.blocks ? JSON.stringify(payload.blocks) : null, Number(getRequestUser(req)?.id ?? 0)]
    );

    const postId = (insertResult as InsertResult | undefined)?.insertId ?? 0;

    if (postId) {
      await notify('blog_post_published', {
        postId,
        postTitle: payload.title,
        authorId: Number(getRequestUser(req)?.id ?? 0),
      });
    }

    if (files.length) {
      await Promise.all(
        files.map((file, index) =>
          db.query(
            'INSERT INTO blog_post_images_v2 (post_id, image_url, sort_order) VALUES (?, ?, ?)',
            [postId, getStoredImagePath(file, 'blog/'), index + 1]
          )
        )
      );
    }

    const [postRows] = await db.query(
      'SELECT id, title, summary, content, blocks, author_id, created_at FROM blog_posts_v2 WHERE id = ?',
      [postId]
    );

    const post = Array.isArray(postRows) && postRows.length ? (postRows[0] as BlogPostRecord | undefined) : null;
    const responsePost = {
      ...(post ?? {}),
      id: post?.id ?? postId,
      title: post?.title ?? payload.title,
      summary: post?.summary ?? payload.summary,
      content: post?.content ?? payload.content,
      blocks: payload.blocks ? (typeof payload.blocks === 'string' ? payload.blocks : JSON.stringify(payload.blocks)) : null,
      author_id: post?.author_id ?? Number(getRequestUser(req)?.id ?? 0),
      created_at: post?.created_at ?? new Date().toISOString(),
      images: files.map((file, index) => ({
        id: null,
        image_url: getStoredImagePath(file, 'blog/'),
        sort_order: index + 1,
      })),
    };

    res.status(201).json({
      message: 'Blog post created',
      post: responsePost,
    });
  } catch (error) {
    console.error('Create blog post error:', error);
    res.status(400).json({ error: error instanceof Error ? error.message : 'Unable to create blog post' });
  }
});

router.post('/posts/:id/views', verifyAuthToken, async (req, res) => {
  const postId = Number(req.params.id);
  const user = getRequestUser(req);
  const userId = Number(user?.id ?? 0);

  if (!Number.isFinite(postId) || postId <= 0) {
    res.status(400).json({ error: 'Invalid post id' });
    return;
  }

  if (!userId) {
    res.status(401).json({ error: 'User not authenticated' });
    return;
  }

  try {
    const [postRows] = await db.query('SELECT id FROM blog_posts_v2 WHERE id = ?', [postId]);
    if (!Array.isArray(postRows) || !postRows.length) {
      res.status(404).json({ error: 'Blog post not found' });
      return;
    }

    await db.query(
      'INSERT INTO blog_post_views_v2 (post_id, user_id) VALUES (?, ?) ON DUPLICATE KEY UPDATE viewed_at = CURRENT_TIMESTAMP',
      [postId, userId]
    );

    res.status(201).json({ message: 'Post view recorded' });
  } catch (error) {
    console.error('Blog post view error:', error);
    res.status(500).json({ error: 'Database error' });
  }
});

router.post('/posts/:id/comments', verifyAuthToken, async (req, res) => {
  const postId = Number(req.params.id);
  const user = getRequestUser(req);
  const message = String(req.body?.message ?? '').trim();

  if (!Number.isFinite(postId) || postId <= 0) {
    res.status(400).json({ error: 'Invalid post id' });
    return;
  }

  if (!message) {
    res.status(400).json({ error: 'Comment message is required' });
    return;
  }

  try {
    const [insertResult] = await db.query(
      'INSERT INTO blog_post_comments_v2 (post_id, user_id, comment) VALUES (?, ?, ?)',
      [postId, Number(user?.id ?? 0), message]
    );

    const commenterId = Number(user?.id ?? 0);

    try {
      const [rows] = await db.query<RowDataPacket[]>(
        `SELECT bp.title, bp.author_id,
                (SELECT TRIM(CONCAT(COALESCE(cp.first_name, ''), ' ', COALESCE(cp.last_name, '')))
                 FROM customer_profiles_v2 cp WHERE cp.user_id = ?) AS commenter_name
         FROM blog_posts_v2 bp WHERE bp.id = ?`,
        [commenterId, postId]
      );
      const post = rows[0];
      if (post) {
        await notify('blog_comment_added', {
          postId,
          postTitle: String(post.title),
          authorId: Number(post.author_id),
          commenterId,
          commenterName: String(post.commenter_name ?? ''),
          comment: message,
        });
      }
    } catch (notifyError) {
      console.error('Blog comment notification error:', notifyError);
    }

    res.status(201).json({
      message: 'Comment added',
      comment: {
        id: (insertResult as InsertResult | undefined)?.insertId,
        post_id: postId,
        user_id: Number(user?.id ?? 0),
        comment: message,
      },
    });
  } catch (error) {
    console.error('Add blog comment error:', error);
    res.status(500).json({ error: 'Database error' });
  }
});

router.post('/posts/:id/reactions', verifyAuthToken, async (req, res) => {
  const postId = Number(req.params.id);
  const user = getRequestUser(req);
  const reactionType = String(req.body?.type ?? '').toLowerCase();

  if (!Number.isFinite(postId) || postId <= 0) {
    res.status(400).json({ error: 'Invalid post id' });
    return;
  }

  if (!['like', 'dislike'].includes(reactionType)) {
    res.status(400).json({ error: 'Reaction type must be like or dislike' });
    return;
  }

  try {
    const [existingRows] = await db.query(
      'SELECT id, reaction_type FROM blog_post_reactions_v2 WHERE post_id = ? AND user_id = ?',
      [postId, Number(user?.id ?? 0)]
    );

    type ExistingReactionRow = { id?: number; reaction_type?: string };
    const existingRowsList = Array.isArray(existingRows) ? (existingRows as ExistingReactionRow[]) : [];
    const existing = existingRowsList[0] ?? null;

    if (existing && existing.reaction_type === reactionType) {
      res.status(200).json({
        message: 'Reaction recorded',
        reaction: { post_id: postId, user_id: Number(user?.id ?? 0), type: reactionType },
      });
      return;
    }

    if (existing) {
      await db.query(
        'UPDATE blog_post_reactions_v2 SET reaction_type = ? WHERE id = ?',
        [reactionType, existing.id]
      );
    } else {
      await db.query(
        'INSERT INTO blog_post_reactions_v2 (post_id, user_id, reaction_type) VALUES (?, ?, ?)',
        [postId, Number(user?.id ?? 0), reactionType]
      );
    }

    res.status(201).json({
      message: 'Reaction recorded',
      reaction: { post_id: postId, user_id: Number(user?.id ?? 0), type: reactionType },
    });
  } catch (error) {
    console.error('Blog reaction error:', error);
    res.status(500).json({ error: 'Database error' });
  }
});

router.post('/posts/:id/images/upload', verifyAuthToken, requireRole('admin'), upload.array('images'), async (req, res) => {
  const postId = Number(req.params.id);
  const files = Array.isArray(req.files) ? req.files : [];

  if (!Number.isFinite(postId) || postId <= 0) {
    res.status(400).json({ error: 'Invalid post id' });
    return;
  }

  if (!files.length) {
    res.status(400).json({ error: 'No images were uploaded' });
    return;
  }

  try {
    const [existingRows] = await db.query('SELECT id FROM blog_posts_v2 WHERE id = ?', [postId]);

    if (!Array.isArray(existingRows) || !existingRows.length) {
      res.status(404).json({ error: 'Blog post not found' });
      return;
    }

    const imageRecords = files.map((file, index) => [postId, getStoredImagePath(file, 'blog/'), index + 1]);

    await Promise.all(
      imageRecords.map(([post_id, image_url, sort_order]) =>
        db.query(
          'INSERT INTO blog_post_images_v2 (post_id, image_url, sort_order) VALUES (?, ?, ?)',
          [post_id, image_url, sort_order]
        )
      )
    );

    res.status(201).json({
      message: 'Images added to blog post',
      images: imageRecords.map(([post_id, image_url, sort_order]) => ({
        post_id,
        image_url,
        sort_order,
      })),
    });
  } catch (error) {
    console.error('Blog image upload error:', error);
    res.status(500).json({ error: 'Failed to upload blog images' });
  }
});

export default router;
