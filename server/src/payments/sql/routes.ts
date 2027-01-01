export const SELECT_INVOICE = `SELECT i.id, i.invoice_number, i.invoice_status, i.total_due, o.user_id
     FROM invoices_v2 i
     JOIN orders_v2 o ON o.id = i.order_id
     WHERE i.id = ?
     LIMIT 1`;

export const SELECT_LATEST_PAYMENT_STATUS = `SELECT payment_status FROM payments_v2 WHERE invoice_id = ? ORDER BY id DESC LIMIT 1`;

export const SELECT_MOCK_PAYMENT_LINK = `SELECT i.total_due, o.user_id
       FROM payments_v2 p
       JOIN invoices_v2 i ON i.id = p.invoice_id
       JOIN orders_v2 o ON o.id = i.order_id
       WHERE p.provider = 'mock' AND p.provider_ref = ? AND p.event_type = 'payment_link_created'
       LIMIT 1`;
