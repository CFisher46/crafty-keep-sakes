import express from 'express';
import jwt from 'jsonwebtoken';
import type { RowDataPacket } from 'mysql2';
import { notify } from '../../notifications/service';
import { db } from '../../ts-common/database';
import { createImageUpload, getStoredImagePath } from '../../ts-common/image-storage';
import { imageFileFilter, IMAGE_UPLOAD_LIMITS } from '../../ts-common/image-upload';
import { JWT_SECRET } from '../../ts-common/jwt-secret';
import { verifyAuthToken, requireRole, getRequestUser, hasValidTokenClaims, getCurrentTokenAccount } from '../../ts-common/middleware';
import {
  convertBlocksToContent,
  normalizeBlogImageMarkers,
  isRecentPost,
  type BlogBlock,
} from './blog.utils';
import { DELETE_POST_IMAGES, INSERT_POST, INSERT_POST_IMAGE, SELECT_POST_BY_ID, SELECT_POST_ID, SELECT_POST_IMAGES, SELECT_POSTS, UPDATE_POST } from './blog/sql/posts';
import { INSERT_POST_COMMENT, SELECT_COMMENT_NOTIFICATION_DETAILS, SELECT_POST_COMMENTS } from './blog/sql/comments';
import { INSERT_REACTION, SELECT_POST_DISLIKE_COUNT, SELECT_POST_LIKE_COUNT, SELECT_USER_REACTION, UPDATE_REACTION } from './blog/sql/reactions';
import { SELECT_POST_VIEW, UPSERT_POST_VIEW } from './blog/sql/views';

const router = express.Router();

const upload = createImageUpload('blog/', {
  fileFilter: imageFileFilter,
  limits: IMAGE_UPLOAD_LIMITS,
});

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
    const [postsRows] = await db.query(SELECT_POSTS);

    const posts = Array.isArray(postsRows) ? (postsRows as BlogPostRecord[]) : [];

    const viewerUserId = await getOptionalUserId(req);

    const withDetails = await Promise.all(
      posts.map(async (post) => {
        const postRecord = post as BlogPostRecord;
        const [imagesRows] = await db.query(
          SELECT_POST_IMAGES,
          [postRecord.id]
        );

        const [commentsRows] = await db.query(
          SELECT_POST_COMMENTS,
          [postRecord.id]
        );

        const [likeRows] = await db.query(
          SELECT_POST_LIKE_COUNT,
          [postRecord.id]
        );

        const [dislikeRows] = await db.query(
          SELECT_POST_DISLIKE_COUNT,
          [postRecord.id]
        );

        const [viewRow] = viewerUserId
          ? await db.query(SELECT_POST_VIEW, [postRecord.id, viewerUserId])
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

router.post('/posts', verifyAuthToken, requireRole('admin'), (req, res, next) => {
  upload.array('images')(req, res, (err) => {
    if (err) {
      console.error(`Blog image upload filter error:`, err);
      const errorMessage = err.message || 'Image upload failed';
      res.status(400).json({ error: errorMessage });
      return;
    }
    next();
  });
}, async (req, res) => {
  console.log('POST /api/v2/blog/posts');

  try {
    const payload = normalizePostPayload(req.body);
    const files = Array.isArray(req.files) ? req.files : [];

    const [insertResult] = await db.query(
      INSERT_POST,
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
            INSERT_POST_IMAGE,
            [postId, getStoredImagePath(file, 'blog/'), index + 1]
          )
        )
      );
    }

    const [postRows] = await db.query(
      SELECT_POST_BY_ID,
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

router.put('/posts/:id', verifyAuthToken, requireRole('admin'), (req, res, next) => {
  upload.array('images')(req, res, (err) => {
    if (err) {
      console.error('Blog image upload filter error:', err);
      res.status(400).json({ error: err.message || 'Image upload failed' });
      return;
    }
    next();
  });
}, async (req, res) => {
  const postId = Number(req.params.id);
  if (!Number.isSafeInteger(postId) || postId <= 0) {
    res.status(400).json({ error: 'Invalid post id' });
    return;
  }

  let payload: ReturnType<typeof normalizePostPayload>;
  let keepImageIds: number[];
  try {
    payload = normalizePostPayload(req.body);
    const parsedIds = JSON.parse(String(req.body?.keepImageIds ?? '[]')) as unknown;
    if (
      !Array.isArray(parsedIds) ||
      parsedIds.some((id) => !Number.isSafeInteger(Number(id)) || Number(id) <= 0)
    ) {
      throw new Error('Invalid image selection');
    }
    keepImageIds = parsedIds.map(Number);
    if (new Set(keepImageIds).size !== keepImageIds.length) {
      throw new Error('Invalid image selection');
    }
  } catch (error) {
    res.status(400).json({ error: error instanceof Error ? error.message : 'Invalid blog post data' });
    return;
  }

  let connection: Awaited<ReturnType<typeof db.getConnection>> | undefined;
  let inTransaction = false;
  try {
    const transactionConnection = await db.getConnection();
    connection = transactionConnection;
    await transactionConnection.beginTransaction();
    inTransaction = true;

    const [postRows] = await transactionConnection.query(SELECT_POST_ID, [postId]);
    if (!Array.isArray(postRows) || !postRows.length) {
      await transactionConnection.rollback();
      inTransaction = false;
      res.status(404).json({ error: 'Blog post not found' });
      return;
    }

    const [imageRows] = await transactionConnection.query(SELECT_POST_IMAGES, [postId]);
    const existingImages = Array.isArray(imageRows)
      ? imageRows as Array<{ id: number; image_url: string }>
      : [];
    const imageById = new Map(existingImages.map((image) => [Number(image.id), image]));
    if (keepImageIds.some((imageId) => !imageById.has(imageId))) {
      await transactionConnection.rollback();
      inTransaction = false;
      res.status(400).json({ error: 'Invalid image selection' });
      return;
    }

    await transactionConnection.query(UPDATE_POST, [
      payload.title,
      payload.summary,
      payload.content,
      payload.blocks ? JSON.stringify(payload.blocks) : null,
      postId,
    ]);
    await transactionConnection.query(DELETE_POST_IMAGES, [postId]);

    const files = Array.isArray(req.files) ? req.files : [];
    const retainedImages = keepImageIds.map((id) => imageById.get(id)!);
    const imageRecords = [
      ...retainedImages.map((image) => image.image_url),
      ...files.map((file) => getStoredImagePath(file, 'blog/')),
    ];
    for (const [index, imageUrl] of imageRecords.entries()) {
      await transactionConnection.query(INSERT_POST_IMAGE, [postId, imageUrl, index + 1]);
    }

    await transactionConnection.commit();
    inTransaction = false;
    res.status(200).json({ message: 'Blog post updated' });
  } catch (error) {
    if (connection && inTransaction) {
      await connection.rollback();
    }
    console.error('Update blog post error:', error);
    res.status(500).json({ error: 'Unable to update blog post' });
  } finally {
    connection?.release();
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
    const [postRows] = await db.query(SELECT_POST_ID, [postId]);
    if (!Array.isArray(postRows) || !postRows.length) {
      res.status(404).json({ error: 'Blog post not found' });
      return;
    }

    await db.query(
      UPSERT_POST_VIEW,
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
      INSERT_POST_COMMENT,
      [postId, Number(user?.id ?? 0), message]
    );

    const commenterId = Number(user?.id ?? 0);

    try {
      const [rows] = await db.query<RowDataPacket[]>(
        SELECT_COMMENT_NOTIFICATION_DETAILS,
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
      SELECT_USER_REACTION,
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
        UPDATE_REACTION,
        [reactionType, existing.id]
      );
    } else {
      await db.query(
        INSERT_REACTION,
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

router.post('/posts/:id/images/upload', verifyAuthToken, requireRole('admin'), (req, res, next) => {
  upload.array('images')(req, res, (err) => {
    if (err) {
      console.error(`Blog image upload filter error:`, err);
      const errorMessage = err.message || 'Image upload failed';
      res.status(400).json({ error: errorMessage });
      return;
    }
    next();
  });
}, async (req, res) => {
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
    const [existingRows] = await db.query(SELECT_POST_ID, [postId]);

    if (!Array.isArray(existingRows) || !existingRows.length) {
      res.status(404).json({ error: 'Blog post not found' });
      return;
    }

    const imageRecords = files.map((file, index) => [postId, getStoredImagePath(file, 'blog/'), index + 1]);

    await Promise.all(
      imageRecords.map(([post_id, image_url, sort_order]) =>
        db.query(
          INSERT_POST_IMAGE,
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
