export const SELECT_POST_VIEW = 'SELECT id FROM blog_post_views_v2 WHERE post_id = ? AND user_id = ? LIMIT 1';
export const UPSERT_POST_VIEW = 'INSERT INTO blog_post_views_v2 (post_id, user_id) VALUES (?, ?) ON DUPLICATE KEY UPDATE viewed_at = CURRENT_TIMESTAMP';
