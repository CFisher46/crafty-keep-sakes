export const SELECT_POST_COMMENTS = `SELECT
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
          ORDER BY bc.created_at DESC`;

export const INSERT_POST_COMMENT = 'INSERT INTO blog_post_comments_v2 (post_id, user_id, comment) VALUES (?, ?, ?)';

export const SELECT_COMMENT_NOTIFICATION_DETAILS = `SELECT bp.title, bp.author_id,
                (SELECT TRIM(CONCAT(COALESCE(cp.first_name, ''), ' ', COALESCE(cp.last_name, '')))
                 FROM customer_profiles_v2 cp WHERE cp.user_id = ?) AS commenter_name
         FROM blog_posts_v2 bp WHERE bp.id = ?`;
