import {
  SELECT_RECENT_PAID_PURCHASE,
  SELECT_ADMIN_REVIEWS,
  SELECT_REVIEW_FOR_DELETE,
  DELETE_PRODUCT_REVIEW,
  SELECT_PRODUCT_REVIEWS,
  SELECT_REVIEW_ELIGIBILITY,
  INSERT_ELIGIBLE_REVIEW,
} from './sql/queries';
import express from 'express';
import { ResultSetHeader, RowDataPacket } from 'mysql2';
import { db } from '../../../../ts-common/database';
import { getRequestUser, requireRole, verifyAuthToken } from '../../../../ts-common/middleware';
import { insertAuditEvent } from '../../audit-events';
import { getActor, toDateOnly } from '../shared/helpers';

const router = express.Router();
const MAX_COMMENT_LENGTH = 250;
const parseId = (value: unknown): string | null =>
  typeof value === 'string' && /^[1-9]\d{0,19}$/.test(value) ? value : null;

const getUserId = (req: express.Request): string | null => {
  const user = getRequestUser(req);
  return user && (typeof user.id === 'number' || typeof user.id === 'string')
    ? parseId(String(user.id))
    : null;
};

const hasRecentPaidPurchase = async (userId: string, productId: string): Promise<boolean> => {
  const [rows] = await db.query<RowDataPacket[]>(
    SELECT_RECENT_PAID_PURCHASE,
    [userId, productId]
  );
  return Number(rows[0]?.has_recent_purchase) === 1;
};

router.get('/admin/reviews', verifyAuthToken, requireRole('admin'), async (_req, res) => {
  try {
    const [rows] = await db.query<RowDataPacket[]>(
      SELECT_ADMIN_REVIEWS
    );
    res.json({
      data: rows.map((row) => ({
        id: String(row.id),
        product_id: String(row.product_id),
        product_name: String(row.product_name),
        comment: String(row.comment),
        submit_date: toDateOnly(row.submitted_at as Date | string),
      })),
    });
  } catch (err) {
    console.error('List Product Reviews For Admin Error:', err);
    res.status(500).json({ error: 'Database error' });
  }
});

router.delete('/admin/reviews/:reviewId', verifyAuthToken, requireRole('admin'), async (req, res) => {
  const reviewId = parseId(req.params.reviewId);
  if (!reviewId) {
    res.status(400).json({ error: 'Invalid review id' });
    return;
  }

  try {
    const connection = await db.getConnection();
    try {
      await connection.beginTransaction();
      const [rows] = await connection.query<RowDataPacket[]>(
        SELECT_REVIEW_FOR_DELETE,
        [reviewId]
      );
      if (!rows[0]) {
        await connection.rollback();
        res.status(404).json({ error: 'Review not found' });
        return;
      }
      await connection.query(DELETE_PRODUCT_REVIEW, [reviewId]);
      await insertAuditEvent(connection, {
        ...getActor(req),
        actionType: 'DELETE',
        resourceType: 'product_reviews_v2',
        resourceId: reviewId,
        sourceEndpoint: `DELETE /api/v2/reviews/products/admin/reviews/${reviewId}`,
        oldValuesJson: rows[0],
        newValuesJson: null,
      });
      await connection.commit();
      res.json({ message: 'Product review deleted', id: reviewId });
    } catch (err) {
      await connection.rollback();
      throw err;
    } finally {
      connection.release();
    }
  } catch (err) {
    console.error('Delete Product Review Error:', err);
    res.status(500).json({ error: 'Database error' });
  }
});

router.get('/:productId/reviews', async (req, res) => {
  const productId = parseId(req.params.productId);
  if (!productId) {
    res.status(400).json({ error: 'Invalid product id' });
    return;
  }

  try {
    const [rows] = await db.query<RowDataPacket[]>(
      SELECT_PRODUCT_REVIEWS,
      [productId]
    );
    res.json({
      data: rows.map((row) => {
        const hasCategoryRatings =
          row.match_description_rating != null && row.quality_rating != null && row.value_rating != null;
        return {
          id: Number(row.id),
          reviewer_name: 'Verified purchaser',
          star_count: Number(row.star_count),
          match_description_rating: hasCategoryRatings ? Number(row.match_description_rating) : null,
          quality_rating: hasCategoryRatings ? Number(row.quality_rating) : null,
          value_rating: hasCategoryRatings ? Number(row.value_rating) : null,
          comment: String(row.comment),
          submit_date: toDateOnly(row.submitted_at as Date | string),
        };
      }),
    });
  } catch (err) {
    console.error('List Product Reviews Error:', err);
    res.status(500).json({ error: 'Database error' });
  }
});

router.get('/:productId/eligibility', verifyAuthToken, async (req, res) => {
  const productId = parseId(req.params.productId);
  const userId = getUserId(req);
  if (!productId) {
    res.status(400).json({ error: 'Invalid product id' });
    return;
  }
  if (!userId) {
    res.status(401).json({ error: 'Not authenticated' });
    return;
  }

  try {
    const hasRecentPurchase = await hasRecentPaidPurchase(userId, productId);
    const [rows] = await db.query<RowDataPacket[]>(
      SELECT_REVIEW_ELIGIBILITY,
      [userId, productId]
    );
    const hasReview = Number(rows[0]?.has_review) === 1;
    res.json({
      has_recent_purchase: hasRecentPurchase,
      has_review: hasReview,
      eligible: hasRecentPurchase && !hasReview,
    });
  } catch (err) {
    console.error('Check Product Review Eligibility Error:', err);
    res.status(500).json({ error: 'Database error' });
  }
});

router.post('/:productId/reviews', verifyAuthToken, async (req, res) => {
  const productId = parseId(req.params.productId);
  const userId = getUserId(req);
  const ratings = {
    match_description_rating: Number(req.body?.match_description_rating),
    quality_rating: Number(req.body?.quality_rating),
    value_rating: Number(req.body?.value_rating),
  };
  const comment = typeof req.body?.comment === 'string' ? req.body.comment.trim() : '';

  if (!productId) {
    res.status(400).json({ error: 'Invalid product id' });
    return;
  }
  if (!userId) {
    res.status(401).json({ error: 'Not authenticated' });
    return;
  }
  for (const [field, rating] of Object.entries(ratings)) {
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      res.status(400).json({ error: `Invalid ${field}: it must be a whole number from 1 to 5` });
      return;
    }
  }
  if (!comment || comment.length > MAX_COMMENT_LENGTH) {
    res.status(400).json({ error: `Invalid comment: it must be 1 to ${MAX_COMMENT_LENGTH} characters` });
    return;
  }

  try {
    const [result] = await db.query<ResultSetHeader>(
      INSERT_ELIGIBLE_REVIEW,
      [
        productId,
        userId,
        ratings.match_description_rating,
        ratings.quality_rating,
        ratings.value_rating,
        comment,
        userId,
        productId,
      ]
    );

    if (result.affectedRows === 1) {
      res.status(201).json({ message: 'Product review created', id: result.insertId });
      return;
    }

    const [reviewRows] = await db.query<RowDataPacket[]>(
      SELECT_REVIEW_ELIGIBILITY,
      [userId, productId]
    );
    if (Number(reviewRows[0]?.has_review) === 1) {
      res.status(409).json({ error: 'You have already reviewed this product' });
      return;
    }

    if (!(await hasRecentPaidPurchase(userId, productId))) {
      res.status(403).json({ error: 'A paid purchase within the last three calendar months is required' });
      return;
    }
    res.status(409).json({ error: 'Review could not be submitted. Please try again.' });
  } catch (err) {
    if (typeof err === 'object' && err !== null && 'code' in err && err.code === 'ER_DUP_ENTRY') {
      res.status(409).json({ error: 'You have already reviewed this product' });
      return;
    }
    console.error('Create Product Review Error:', err);
    res.status(500).json({ error: 'Database error' });
  }
});

export default router;
