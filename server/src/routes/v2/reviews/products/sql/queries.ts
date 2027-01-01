const qualifyingPurchase = `o.user_id = ?
         AND oi.product_id = ?
         AND o.order_status IN ('placed', 'fulfilled')
         AND i.invoice_status = 'paid'
         AND o.placed_at <= CURRENT_TIMESTAMP
         AND DATE_ADD(o.placed_at, INTERVAL 3 MONTH) >= CURRENT_TIMESTAMP`;

export const SELECT_RECENT_PAID_PURCHASE = `SELECT EXISTS (
       SELECT 1
       FROM orders_v2 o
       JOIN order_items_v2 oi ON oi.order_id = o.id
       JOIN invoices_v2 i ON i.order_id = o.id
       WHERE ${qualifyingPurchase}
     ) AS has_recent_purchase`;

export const SELECT_ADMIN_REVIEWS = `SELECT r.id, r.product_id, p.product_name, r.comment, r.submitted_at
       FROM product_reviews_v2 r
       JOIN products_v2 p ON p.id = r.product_id
       ORDER BY r.submitted_at DESC, r.id DESC`;

export const SELECT_REVIEW_FOR_DELETE = 'SELECT * FROM product_reviews_v2 WHERE id = ? FOR UPDATE';

export const DELETE_PRODUCT_REVIEW = 'DELETE FROM product_reviews_v2 WHERE id = ?';

export const SELECT_PRODUCT_REVIEWS = `SELECT id,
              match_description_rating,
              quality_rating,
              value_rating,
              COALESCE(ROUND((match_description_rating + quality_rating + value_rating) / 3, 2), star_count) AS star_count,
              comment,
              submitted_at
       FROM product_reviews_v2
       WHERE product_id = ?
       ORDER BY submitted_at DESC, id DESC`;

export const SELECT_REVIEW_ELIGIBILITY = `SELECT EXISTS (
         SELECT 1 FROM product_reviews_v2 WHERE user_id = ? AND product_id = ?
       ) AS has_review`;

export const INSERT_ELIGIBLE_REVIEW = `INSERT INTO product_reviews_v2 (
         product_id, user_id, order_id,
         match_description_rating, quality_rating, value_rating, comment
       )
       SELECT ?, ?, o.id, ?, ?, ?, ?
       FROM orders_v2 o
       JOIN order_items_v2 oi ON oi.order_id = o.id
       JOIN invoices_v2 i ON i.order_id = o.id
       WHERE ${qualifyingPurchase}
       ORDER BY o.placed_at DESC
       LIMIT 1`;
