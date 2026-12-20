export const SELECT_POSTS = `SELECT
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
      ORDER BY bp.created_at DESC`;

export const SELECT_POST_IMAGES = 'SELECT id, image_url, sort_order FROM blog_post_images_v2 WHERE post_id = ? ORDER BY sort_order ASC, id ASC';
export const INSERT_POST = 'INSERT INTO blog_posts_v2 (title, summary, content, blocks, author_id) VALUES (?, ?, ?, ?, ?)';
export const UPDATE_POST = 'UPDATE blog_posts_v2 SET title = ?, summary = ?, content = ?, blocks = ? WHERE id = ?';
export const INSERT_POST_IMAGE = 'INSERT INTO blog_post_images_v2 (post_id, image_url, sort_order) VALUES (?, ?, ?)';
export const DELETE_POST_IMAGES = 'DELETE FROM blog_post_images_v2 WHERE post_id = ?';
export const SELECT_POST_BY_ID = 'SELECT id, title, summary, content, blocks, author_id, created_at FROM blog_posts_v2 WHERE id = ?';
export const SELECT_POST_ID = 'SELECT id FROM blog_posts_v2 WHERE id = ?';
