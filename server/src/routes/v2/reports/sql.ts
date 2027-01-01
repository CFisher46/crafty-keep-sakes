export const selectOverviewTotals = (ordersSql: string) =>
  `SELECT COUNT(*) AS orders, COALESCE(SUM(o.grand_total), 0) AS revenue,
              COUNT(DISTINCT o.user_id) AS customers
       FROM orders_v2 o WHERE o.order_status <> 'cancelled'${ordersSql}`;

export const selectOverviewUnits = (ordersSql: string) =>
  `SELECT COALESCE(SUM(oi.quantity), 0) AS units
       FROM order_items_v2 oi JOIN orders_v2 o ON o.id = oi.order_id
       WHERE o.order_status <> 'cancelled'${ordersSql}`;

export const selectOverviewUsers = (registeredSql: string) =>
  `SELECT COUNT(*) AS new_users FROM users_v2 u WHERE 1 = 1${registeredSql}`;

export const selectOverviewSeries = (monthly: boolean, ordersSql: string) =>
  `SELECT DATE_FORMAT(o.placed_at, '${monthly ? '%Y-%m' : '%Y-%m-%d'}') AS period,
              COUNT(*) AS orders, COALESCE(SUM(o.grand_total), 0) AS revenue
       FROM orders_v2 o WHERE o.order_status <> 'cancelled'${ordersSql}
       GROUP BY period`;

export const selectOverviewTopProducts = (ordersSql: string) =>
  `SELECT oi.product_name_snapshot AS product_name, SUM(oi.quantity) AS units
       FROM order_items_v2 oi JOIN orders_v2 o ON o.id = oi.order_id
       WHERE o.order_status <> 'cancelled'${ordersSql}
       GROUP BY oi.product_name_snapshot ORDER BY units DESC, product_name ASC LIMIT 5`;

export const selectProductReport = (ordersSql: string) =>
  `SELECT p.id, p.sku, p.product_name, p.quantity AS stock,
              COALESCE(SUM(oi.quantity), 0) AS units_sold,
              COALESCE(SUM(oi.line_total), 0) AS revenue,
              COUNT(DISTINCT o.id) AS orders
       FROM products_v2 p
       LEFT JOIN (
         order_items_v2 oi
         INNER JOIN orders_v2 o ON o.id = oi.order_id AND o.order_status <> 'cancelled'${ordersSql}
       ) ON oi.product_id = p.id
       WHERE p.deleted_at IS NULL
       GROUP BY p.id, p.sku, p.product_name, p.quantity
       ORDER BY units_sold DESC, p.product_name ASC`;

export const selectUserReport = (ordersSql: string) =>
  `SELECT u.id, u.email, u.status, u.created_at, u.last_login_at,
              cp.first_name, cp.last_name,
              COALESCE((SELECT MIN(r.code) FROM user_roles_v2 ur
                        JOIN roles_v2 r ON r.id = ur.role_id
                        WHERE ur.user_id = u.id), 'customer') AS role_code,
              COUNT(DISTINCT o.id) AS orders,
              COALESCE(SUM(o.grand_total), 0) AS total_spent,
              MAX(o.placed_at) AS last_order_at
       FROM users_v2 u
       LEFT JOIN customer_profiles_v2 cp ON cp.user_id = u.id
       LEFT JOIN orders_v2 o ON o.user_id = u.id AND o.order_status <> 'cancelled'${ordersSql}
       GROUP BY u.id, u.email, u.status, u.created_at, u.last_login_at, cp.first_name, cp.last_name
       ORDER BY u.last_login_at IS NULL DESC, u.last_login_at ASC, u.email ASC`;

export const selectBlogReport = (viewsSql: string, commentsSql: string, likesSql: string) =>
  `SELECT p.id, p.title, p.created_at, cp.first_name, cp.last_name,
              (SELECT COUNT(*) FROM blog_post_views_v2 v WHERE v.post_id = p.id${viewsSql}) AS viewers,
              (SELECT COUNT(*) FROM blog_post_comments_v2 c WHERE c.post_id = p.id${commentsSql}) AS comments,
              (SELECT COUNT(*) FROM blog_post_reactions_v2 r
                 WHERE r.post_id = p.id AND r.reaction_type = 'like'${likesSql}) AS likes,
              (SELECT COUNT(*) FROM blog_post_reactions_v2 r
                 WHERE r.post_id = p.id AND r.reaction_type = 'dislike'${likesSql}) AS dislikes
       FROM blog_posts_v2 p
       LEFT JOIN customer_profiles_v2 cp ON cp.user_id = p.author_id
       ORDER BY (comments + likes + dislikes + viewers) DESC, p.created_at DESC`;
