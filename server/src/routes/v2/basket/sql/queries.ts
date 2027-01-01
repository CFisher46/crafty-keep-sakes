export const SELECT_LIVE_PRODUCT_PRICE = `SELECT price, on_sale, sale_percent FROM products_v2 WHERE id = ? AND is_live = 1 LIMIT 1`;

export const SELECT_BILLING_ADDRESS = `SELECT address_line1, address_line2, address_line3, town, county, postcode
     FROM customer_profiles_v2 WHERE user_id = ? LIMIT 1`;

export const SHOW_INVOICE_COLUMNS = `SHOW COLUMNS FROM invoices_v2`;

export const alterInvoiceColumns = (value: string) => `ALTER TABLE invoices_v2 ${value}`;

export const SELECT_ACTIVE_BASKET = `SELECT id FROM baskets_v2 WHERE user_id = ? AND status = 'active' ORDER BY id DESC LIMIT 1`;

export const INSERT_ACTIVE_BASKET = `INSERT INTO baskets_v2 (user_id, status) VALUES (?, 'active')`;

export const SELECT_BASKET_ITEMS = `SELECT bi.id, bi.basket_id, bi.product_id, bi.quantity, bi.unit_price_snapshot,
            p.product_name, p.delivery_tier,
            (SELECT pi.image_path FROM product_images_v2 pi
             WHERE pi.product_id = bi.product_id
             ORDER BY pi.is_primary DESC, pi.sort_order ASC, pi.id ASC LIMIT 1) AS image_path
     FROM basket_items_v2 bi
     LEFT JOIN products_v2 p ON p.id = bi.product_id
     WHERE bi.basket_id = ?
     ORDER BY bi.id ASC`;

export const SELECT_CUSTOMER_ORDERS = `SELECT o.id, o.user_id, o.order_status, o.subtotal, o.discount_total, o.tax_total, o.grand_total, o.placed_at,
              i.id AS invoice_id, i.invoice_number, i.tracking_info, i.updated_at AS invoice_updated_at,
              (i.id IS NOT NULL AND i.updated_at > i.created_at
                AND (v.viewed_at IS NULL OR v.viewed_at < i.updated_at)) AS has_changes
       FROM orders_v2 o
       LEFT JOIN invoices_v2 i ON i.order_id = o.id
       LEFT JOIN invoice_views_v2 v ON v.invoice_id = i.id AND v.user_id = ?
       WHERE o.user_id = ? ORDER BY o.placed_at DESC`;

export const selectAllOrders = (value: number) => `SELECT o.id, o.user_id, o.order_status, o.grand_total, o.placed_at,
              i.id AS invoice_id, i.invoice_number, i.invoice_status, i.tracking_info,
              i.updated_at AS invoice_updated_at, u.email AS customer_email, cp.first_name, cp.last_name,
              (i.id IS NOT NULL AND v.viewed_at IS NULL
                AND i.created_at >= (NOW() - INTERVAL ${value} DAY)) AS has_changes
       FROM orders_v2 o
       LEFT JOIN invoices_v2 i ON i.order_id = o.id
       LEFT JOIN invoice_views_v2 v ON v.invoice_id = i.id AND v.user_id = ?
       LEFT JOIN users_v2 u ON u.id = o.user_id
       LEFT JOIN customer_profiles_v2 cp ON cp.user_id = o.user_id
       ORDER BY o.placed_at DESC`;

export const SELECT_CUSTOMER_ORDER = `SELECT id, user_id, order_status, subtotal, discount_total, tax_total, grand_total, placed_at
       FROM orders_v2 WHERE id = ? LIMIT 1`;

export const SELECT_INVOICE_DETAILS = `SELECT i.id, i.order_id, i.invoice_number, i.invoice_status, i.total_due, i.issued_at,
              i.billing_address_line1, i.billing_address_line2, i.billing_address_line3,
              i.billing_town, i.billing_county, i.billing_postcode,i.tracking_info, o.user_id,
              ii.id AS invoice_item_id, ii.description, ii.quantity, ii.unit_price, ii.line_total
       FROM invoices_v2 i
       LEFT JOIN orders_v2 o ON o.id = i.order_id
       LEFT JOIN invoice_items_v2 ii ON ii.invoice_id = i.id
       WHERE i.id = ?
       ORDER BY ii.id ASC`;

export const UPSERT_INVOICE_VIEW = `INSERT INTO invoice_views_v2 (invoice_id, user_id) VALUES (?, ?)
         ON DUPLICATE KEY UPDATE viewed_at = CURRENT_TIMESTAMP`;

export const SELECT_INVOICE_FOR_UPDATE = `SELECT i.order_id, i.invoice_status, i.tracking_info, i.invoice_number, o.user_id
       FROM invoices_v2 i
       JOIN orders_v2 o ON o.id = i.order_id
       WHERE i.id = ?
       LIMIT 1`;

export const UPDATE_INVOICE_STATUS = `UPDATE invoices_v2
         SET invoice_status = ?, updated_at = CURRENT_TIMESTAMP
         WHERE id = ?`;

export const UPDATE_ORDER_STATUS = `UPDATE orders_v2
         SET order_status = ?, updated_at = CURRENT_TIMESTAMP
         WHERE id = ?`;

export const UPDATE_INVOICE_TRACKING = `UPDATE invoices_v2
         SET tracking_info = ?, updated_at = CURRENT_TIMESTAMP
         WHERE id = ?`;

export const SELECT_BASKET_ITEM = `SELECT id, quantity, unit_price_snapshot FROM basket_items_v2 WHERE basket_id = ? AND product_id = ? LIMIT 1`;

export const UPDATE_BASKET_ITEM_PRICE = `UPDATE basket_items_v2 SET quantity = ?, unit_price_snapshot = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`;

export const INSERT_BASKET_ITEM = `INSERT INTO basket_items_v2 (basket_id, product_id, quantity, unit_price_snapshot)
       VALUES (?, ?, ?, ?)`;

export const UPDATE_BASKET_ITEM_QUANTITY = `UPDATE basket_items_v2 SET quantity = ?, updated_at = CURRENT_TIMESTAMP WHERE basket_id = ? AND product_id = ?`;

export const DELETE_BASKET_ITEM = `DELETE FROM basket_items_v2 WHERE basket_id = ? AND product_id = ?`;

export const INSERT_ORDER = `INSERT INTO orders_v2 (user_id, basket_id, subtotal, discount_total, tax_total, grand_total, order_status)
       VALUES (?, ?, ?, 0.00, ?, ?, ?)`;

export const INSERT_ORDER_ITEM = `INSERT INTO order_items_v2 (order_id, product_id, product_name_snapshot, unit_price_snapshot, quantity, line_total)
         VALUES (?, ?, ?, ?, ?, ?)`;

export const INSERT_INVOICE = `INSERT INTO invoices_v2 (
        order_id, invoice_number, invoice_status, due_at, total_due,
        billing_address_line1, billing_address_line2, billing_address_line3,
        billing_town, billing_county, billing_postcode
      ) VALUES (?, ?, 'unpaid', DATE_ADD(CURRENT_TIMESTAMP, INTERVAL 14 DAY), ?, ?, ?, ?, ?, ?, ?)`;

export const INSERT_INVOICE_ITEM = `INSERT INTO invoice_items_v2 (invoice_id, order_item_id, description, quantity, unit_price, line_total)
         VALUES (?, NULL, ?, ?, ?, ?)`;

export const INSERT_INVOICE_DELIVERY_ITEM = `INSERT INTO invoice_items_v2 (invoice_id, order_item_id, description, quantity, unit_price, line_total)
       VALUES (?, NULL, 'Delivery', 1, ?, ?)`;

export const MARK_BASKET_CHECKED_OUT = `UPDATE baskets_v2 SET status = 'checked_out', updated_at = CURRENT_TIMESTAMP WHERE id = ?`;
