export const CLEAR_COMMENT_USER = 'UPDATE blog_post_comments_v2 SET user_id = NULL WHERE user_id = ?';

export const CLEAR_VIEW_USER = 'UPDATE blog_post_views_v2 SET user_id = NULL WHERE user_id = ?';

export const CLEAR_REACTION_USER = 'UPDATE blog_post_reactions_v2 SET user_id = NULL WHERE user_id = ?';

export const DELETE_VERIFICATION_TOKENS = 'DELETE FROM email_verification_tokens_v2 WHERE user_id = ?';

export const DELETE_USER = 'DELETE FROM users_v2 WHERE id = ?';
