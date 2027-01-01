export const INSERT_PAYMENT_LINK = `INSERT INTO payments_v2 (invoice_id, provider, provider_ref, amount, payment_status, event_type)
     VALUES (?, ?, ?, ?, 'pending', 'payment_link_created')`;

export const SELECT_PAYMENT_LINK = `SELECT p.invoice_id, i.invoice_number, i.invoice_status, i.total_due, o.id AS order_id, o.user_id
       FROM payments_v2 p
       JOIN invoices_v2 i ON i.id = p.invoice_id
       JOIN orders_v2 o ON o.id = i.order_id
       WHERE p.provider = ? AND p.provider_ref = ? AND p.event_type = 'payment_link_created'
       LIMIT 1`;

export const SELECT_PAYMENT_EVENT = `SELECT id FROM payments_v2 WHERE provider = ? AND provider_ref = ? AND event_type = ? LIMIT 1`;

export const INSERT_PAYMENT_EVENT = `INSERT INTO payments_v2 (invoice_id, provider, provider_ref, amount, payment_status, event_type, metadata_json)
       VALUES (?, ?, ?, ?, ?, ?, ?)`;

export const MARK_INVOICE_PAID = `UPDATE invoices_v2 SET invoice_status = 'paid', updated_at = CURRENT_TIMESTAMP WHERE id = ?`;

export const MARK_ORDER_PLACED = `UPDATE orders_v2 SET order_status = 'placed', updated_at = CURRENT_TIMESTAMP WHERE id = ?`;
