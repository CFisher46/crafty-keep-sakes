export const SELECT_POST_LIKE_COUNT = "SELECT COUNT(*) AS count FROM blog_post_reactions_v2 WHERE post_id = ? AND reaction_type = 'like'";
export const SELECT_POST_DISLIKE_COUNT = "SELECT COUNT(*) AS count FROM blog_post_reactions_v2 WHERE post_id = ? AND reaction_type = 'dislike'";
export const SELECT_USER_REACTION = 'SELECT id, reaction_type FROM blog_post_reactions_v2 WHERE post_id = ? AND user_id = ?';
export const UPDATE_REACTION = 'UPDATE blog_post_reactions_v2 SET reaction_type = ? WHERE id = ?';
export const INSERT_REACTION = 'INSERT INTO blog_post_reactions_v2 (post_id, user_id, reaction_type) VALUES (?, ?, ?)';
