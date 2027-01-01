export const selectNotifications = (unreadOnly: boolean) =>
  `SELECT id, type, title, body, link, data_json, read_at, created_at
       FROM notifications_v2
       WHERE user_id = ? ${unreadOnly ? 'AND read_at IS NULL' : ''}
       ORDER BY created_at DESC, id DESC
       LIMIT ? OFFSET ?`;

export const SELECT_UNREAD_COUNT = 'SELECT COUNT(*) AS unread FROM notifications_v2 WHERE user_id = ? AND read_at IS NULL';
export const MARK_ALL_READ = 'UPDATE notifications_v2 SET read_at = CURRENT_TIMESTAMP WHERE user_id = ? AND read_at IS NULL';
export const MARK_NOTIFICATION_READ = `UPDATE notifications_v2
       SET read_at = COALESCE(read_at, CURRENT_TIMESTAMP)
       WHERE id = ? AND user_id = ?`;

export const SELECT_ACTIVE_ADMIN_IDS = `SELECT DISTINCT ur.user_id
     FROM user_roles_v2 ur
     JOIN roles_v2 r ON r.id = ur.role_id
     JOIN users_v2 u ON u.id = ur.user_id
     WHERE r.code = 'admin' AND u.status = 'active'`;

export const SELECT_BLOG_AUDIENCE_IDS = `SELECT DISTINCT u.id AS user_id
     FROM users_v2 u
     WHERE u.status = 'active' AND u.id <> ? AND (
       u.id IN (SELECT user_id FROM blog_post_views_v2)
       OR u.id IN (SELECT user_id FROM blog_post_comments_v2)
     )`;

export const INSERT_NOTIFICATION = `INSERT INTO notifications_v2 (user_id, type, title, body, link, data_json)
       VALUES (?, ?, ?, ?, ?, ?)`;
