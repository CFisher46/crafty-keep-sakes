import express from 'express';
import { ResultSetHeader, RowDataPacket } from 'mysql2';
import { db } from '../../ts-common/database';
import { verifyAuthToken, requireRole } from '../../ts-common/middleware';
import { insertAuditEvent } from './audit-events';
import { notify } from '../../notifications/service';
import { isPaymentsEnabled } from '../../payments';
import { createPaymentForInvoice } from '../../payments/service';
import { calculateDelivery } from '../../ts-common/delivery';
import { sendOrderNotification } from '../../email/service/orderNotification';

const router = express.Router();

type BasketItemRecord = RowDataPacket & {
  id: number;
  basket_id: number;
  product_id: number;
  quantity: number;
  unit_price_snapshot: string | number;
  product_name?: string;
  image_path?: string | null;
  delivery_tier?: string | null;
};

type AuthenticatedUser = {
  id?: string | number;
  type?: string;
};

const getRequestUser = (req: express.Request): AuthenticatedUser => {
  const user = (req as express.Request & { user?: AuthenticatedUser | string }).user;

  if (!user || typeof user === 'string' || user.id === undefined) {
    throw new Error('Invalid authenticated user');
  }

  return user;
};

// Orders older than this are never flagged as new for admins (avoids flagging the whole backlog)
const NEW_ORDER_WINDOW_DAYS = 30;

const getUserId = (req: express.Request): number => {
  const user = getRequestUser(req);
  const parsed = Number(user.id);

  if (!Number.isFinite(parsed)) {
    throw new Error('Invalid authenticated user');
  }

  return parsed;
};

const isAdminUser = (req: express.Request): boolean => {
  const user = getRequestUser(req);
  return String(user.type || '').trim().toLowerCase() === 'admin';
};

const parseQuantity = (value: unknown, fieldName: string): number => {
  const parsed = Number(value ?? 1);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    throw new Error(`Invalid ${fieldName}`);
  }

  return Math.trunc(parsed);
};

const getCurrentProductPrice = async (
  connection: Awaited<ReturnType<typeof db.getConnection>>,
  productId: number
): Promise<number> => {
  const [rows] = await connection.query<RowDataPacket[]>(
    `SELECT price, on_sale, sale_percent FROM products_v2 WHERE id = ? AND is_live = 1 LIMIT 1`,
    [productId]
  );
  const product = Array.isArray(rows) ? rows[0] : undefined;

  if (!product) {
    throw new Error('Invalid product_id');
  }

  const price = Number(product.price);
  const salePercent = Number(product.sale_percent) || 0;
  const onSale = Boolean(Number(product.on_sale));
  const finalPrice = onSale ? price * (1 - salePercent / 100) : price;

  if (!Number.isFinite(finalPrice) || finalPrice < 0) {
    throw new Error('Invalid product price');
  }

  return Number(finalPrice.toFixed(2));
};

const normalizeBillingAddress = (value: unknown): Record<string, string> => {
  const source = (typeof value === 'object' && value !== null ? value : {}) as Record<string, unknown>;

  return {
    address_line1: String(source.address_line1 ?? '').trim(),
    address_line2: String(source.address_line2 ?? '').trim(),
    address_line3: String(source.address_line3 ?? '').trim(),
    town: String(source.town ?? '').trim(),
    county: String(source.county ?? '').trim(),
    postcode: String(source.postcode ?? '').trim(),
  };
};

const getProfileBillingAddress = async (
  connection: Awaited<ReturnType<typeof db.getConnection>>,
  userId: number
): Promise<Record<string, string>> => {
  const [rows] = await connection.query<RowDataPacket[]>(
    `SELECT address_line1, address_line2, address_line3, town, county, postcode
     FROM customer_profiles_v2 WHERE user_id = ? LIMIT 1`,
    [userId]
  );

  const result = Array.isArray(rows) && rows.length > 0 ? rows[0] : null;
  if (!result) {
    return normalizeBillingAddress({});
  }

  return normalizeBillingAddress({
    address_line1: result.address_line1,
    address_line2: result.address_line2,
    address_line3: result.address_line3,
    town: result.town,
    county: result.county,
    postcode: result.postcode,
  });
};

const ensureInvoiceBillingColumns = async (
  connection: Awaited<ReturnType<typeof db.getConnection>>
): Promise<void> => {
  // TODO: Remove after all prod databases confirmed to have invoice address columns (DDL in transaction can implicitly commit)
  const [columns] = await connection.query<RowDataPacket[]>(`SHOW COLUMNS FROM invoices_v2`);
  const existing = new Set((Array.isArray(columns) ? columns : []).map((column) => column.Field));

  const missingColumns = [
    ['billing_address_line1', 'VARCHAR(255) NULL'],
    ['billing_address_line2', 'VARCHAR(255) NULL'],
    ['billing_address_line3', 'VARCHAR(255) NULL'],
    ['billing_town', 'VARCHAR(120) NULL'],
    ['billing_county', 'VARCHAR(120) NULL'],
    ['billing_postcode', 'VARCHAR(20) NULL'],
  ].filter(([columnName]) => !existing.has(columnName));

  if (missingColumns.length === 0) {
    return;
  }

  const addClauses = missingColumns.map(([columnName, definition]) => `ADD COLUMN ${columnName} ${definition}`).join(', ');
  await connection.query(`ALTER TABLE invoices_v2 ${addClauses}`);
};

const toCurrency = (amount: number): number => Number(amount.toFixed(2));

const ensureActiveBasket = async (
  connection: Awaited<ReturnType<typeof db.getConnection>>,
  userId: number
): Promise<number> => {
  const [basketRows] = await connection.query<RowDataPacket[]>(
    `SELECT id FROM baskets_v2 WHERE user_id = ? AND status = 'active' ORDER BY id DESC LIMIT 1`,
    [userId]
  );

  if (Array.isArray(basketRows) && basketRows.length > 0) {
    return Number(basketRows[0].id);
  }

  const [result] = await connection.query<ResultSetHeader>(
    `INSERT INTO baskets_v2 (user_id, status) VALUES (?, 'active')`,
    [userId]
  );

  return result.insertId;
};

const readBasketItems = async (
  connection: Awaited<ReturnType<typeof db.getConnection>>,
  basketId: number
): Promise<BasketItemRecord[]> => {
  const [rows] = await connection.query<RowDataPacket[]>(
    `SELECT bi.id, bi.basket_id, bi.product_id, bi.quantity, bi.unit_price_snapshot,
            p.product_name, p.delivery_tier,
            (SELECT pi.image_path FROM product_images_v2 pi
             WHERE pi.product_id = bi.product_id
             ORDER BY pi.is_primary DESC, pi.sort_order ASC, pi.id ASC LIMIT 1) AS image_path
     FROM basket_items_v2 bi
     LEFT JOIN products_v2 p ON p.id = bi.product_id
     WHERE bi.basket_id = ?
     ORDER BY bi.id ASC`,
    [basketId]
  );

  return (Array.isArray(rows) ? rows : []) as BasketItemRecord[];
};

const mapBasketItem = (item: BasketItemRecord) => ({
  id: Number(item.id),
  basket_id: Number(item.basket_id),
  product_id: Number(item.product_id),
  quantity: Number(item.quantity),
  product_name: item.product_name ?? `Product ${item.product_id}`,
  image_path: item.image_path ?? null,
  delivery_tier: item.delivery_tier ?? null,
  unit_price: Number(item.unit_price_snapshot),
  line_total: toCurrency(Number(item.quantity) * Number(item.unit_price_snapshot)),
});

router.get('/', verifyAuthToken, async (req, res) => {
  console.log('GET /api/v2/basket');

  const connection = await db.getConnection();

  try {
    const userId = getUserId(req);
    const basketId = await ensureActiveBasket(connection, userId);
    const items = await readBasketItems(connection, basketId);

    res.json({
      basket_id: basketId,
      user_id: userId,
      status: 'active',
      items: items.map(mapBasketItem),
      total_items: items.reduce((sum, item) => sum + Number(item.quantity), 0),
    });
  } catch (err) {
    console.error('Get V2 Basket Error:', err);
    if (err instanceof Error && err.message.includes('Invalid authenticated user')) {
      res.status(401).json({ error: 'Not authenticated' });
      return;
    }

    res.status(500).json({ error: 'Database error' });
  } finally {
    connection.release();
  }
});

router.get('/orders', verifyAuthToken, async (req, res) => {
  console.log('GET /api/v2/basket/orders');

  const connection = await db.getConnection();

  try {
    const userId = getUserId(req);
    const [rows] = await connection.query<RowDataPacket[]>(
      `SELECT o.id, o.user_id, o.order_status, o.subtotal, o.discount_total, o.tax_total, o.grand_total, o.placed_at,
              i.id AS invoice_id, i.invoice_number, i.tracking_info, i.updated_at AS invoice_updated_at,
              (i.id IS NOT NULL AND i.updated_at > i.created_at
                AND (v.viewed_at IS NULL OR v.viewed_at < i.updated_at)) AS has_changes
       FROM orders_v2 o
       LEFT JOIN invoices_v2 i ON i.order_id = o.id
       LEFT JOIN invoice_views_v2 v ON v.invoice_id = i.id AND v.user_id = ?
       WHERE o.user_id = ? ORDER BY o.placed_at DESC`,
      [userId, userId]
    );

    res.json(
      (Array.isArray(rows) ? rows : []).map((row) => ({
        id: Number(row.id),
        user_id: Number(row.user_id),
        order_status: row.order_status,
        grand_total: Number(Number(row.grand_total || 0).toFixed(2)),
        invoice_id: row.invoice_id !== undefined && row.invoice_id !== null ? Number(row.invoice_id) : null,
        invoice_number: row.invoice_number || null,
        tracking_info: row.tracking_info || null,
        has_changes: Boolean(Number(row.has_changes)),
        invoice_updated_at: row.invoice_updated_at,
        placed_at: row.placed_at,
      }))
    );
  } catch (err) {
    console.error('List V2 Customer Orders Error:', err);
    if (err instanceof Error && err.message.includes('Invalid authenticated user')) {
      res.status(401).json({ error: 'Not authenticated' });
      return;
    }

    res.status(500).json({ error: 'Database error' });
  } finally {
    connection.release();
  }
});

router.get('/orders/all', verifyAuthToken, requireRole('admin'), async (req, res) => {
  console.log('GET /api/v2/basket/orders/all');

  const connection = await db.getConnection();

  try {
    const adminId = getUserId(req);
    const [rows] = await connection.query<RowDataPacket[]>(
      `SELECT o.id, o.user_id, o.order_status, o.grand_total, o.placed_at,
              i.id AS invoice_id, i.invoice_number, i.invoice_status, i.tracking_info,
              i.updated_at AS invoice_updated_at, u.email AS customer_email, cp.first_name, cp.last_name,
              (i.id IS NOT NULL AND v.viewed_at IS NULL
                AND i.created_at >= (NOW() - INTERVAL ${NEW_ORDER_WINDOW_DAYS} DAY)) AS has_changes
       FROM orders_v2 o
       LEFT JOIN invoices_v2 i ON i.order_id = o.id
       LEFT JOIN invoice_views_v2 v ON v.invoice_id = i.id AND v.user_id = ?
       LEFT JOIN users_v2 u ON u.id = o.user_id
       LEFT JOIN customer_profiles_v2 cp ON cp.user_id = o.user_id
       ORDER BY o.placed_at DESC`,
      [adminId]
    );

    res.json(
      (Array.isArray(rows) ? rows : []).map((row) => ({
        id: Number(row.id),
        user_id: Number(row.user_id),
        order_status: row.order_status,
        grand_total: Number(Number(row.grand_total || 0).toFixed(2)),
        invoice_id: row.invoice_id !== undefined && row.invoice_id !== null ? Number(row.invoice_id) : null,
        invoice_number: row.invoice_number || null,
        tracking_info: row.tracking_info || null,
        has_changes: Boolean(Number(row.has_changes)),
        invoice_updated_at: row.invoice_updated_at,
        invoice_status: row.invoice_status || null,
        customer_name: [row.first_name, row.last_name].filter(Boolean).join(' ') || null,
        customer_email: row.customer_email || null,
        placed_at: row.placed_at,
      }))
    );
  } catch (err) {
    console.error('List V2 All Orders Error:', err);
    res.status(500).json({ error: 'Database error' });
  } finally {
    connection.release();
  }
});

router.get('/orders/:id', verifyAuthToken, async (req, res) => {
  console.log(`GET /api/v2/basket/orders/${req.params.id}`);

  const connection = await db.getConnection();

  try {
    const userId = getUserId(req);
    const isAdmin = isAdminUser(req);
    const orderId = Number(req.params.id);

    const [rows] = await connection.query<RowDataPacket[]>(
      `SELECT id, user_id, order_status, subtotal, discount_total, tax_total, grand_total, placed_at
       FROM orders_v2 WHERE id = ? LIMIT 1`,
      [orderId]
    );

    const order = Array.isArray(rows) && rows.length > 0 ? rows[0] : null;
    if (!order) {
      res.status(404).json({ error: 'Order not found' });
      return;
    }

    if (!isAdmin && Number(order.user_id) !== userId) {
      res.status(403).json({ error: 'Forbidden' });
      return;
    }

    res.json({
      id: Number(order.id),
      user_id: Number(order.user_id),
      order_status: order.order_status,
      grand_total: Number(Number(order.grand_total || 0).toFixed(2)),
      placed_at: order.placed_at,
    });
  } catch (err) {
    console.error('Get V2 Order Error:', err);
    if (err instanceof Error && err.message.includes('Invalid authenticated user')) {
      res.status(401).json({ error: 'Not authenticated' });
      return;
    }

    res.status(500).json({ error: 'Database error' });
  } finally {
    connection.release();
  }
});

router.get('/invoices/:id', verifyAuthToken, async (req, res) => {
  console.log(`GET /api/v2/basket/invoices/${req.params.id}`);

  const connection = await db.getConnection();

  try {
    const userId = getUserId(req);
    const isAdmin = isAdminUser(req);
    const invoiceId = Number(req.params.id);

    const [rows] = await connection.query<RowDataPacket[]>(
      `SELECT i.id, i.order_id, i.invoice_number, i.invoice_status, i.total_due, i.issued_at,
              i.billing_address_line1, i.billing_address_line2, i.billing_address_line3,
              i.billing_town, i.billing_county, i.billing_postcode,i.tracking_info, o.user_id,
              ii.id AS invoice_item_id, ii.description, ii.quantity, ii.unit_price, ii.line_total
       FROM invoices_v2 i
       LEFT JOIN orders_v2 o ON o.id = i.order_id
       LEFT JOIN invoice_items_v2 ii ON ii.invoice_id = i.id
       WHERE i.id = ?
       ORDER BY ii.id ASC`,
      [invoiceId]
    );

    const invoice = Array.isArray(rows) && rows.length > 0 ? rows[0] : null;
    if (!invoice) {
      res.status(404).json({ error: 'Invoice not found' });
      return;
    }

    if (!isAdmin && Number(invoice.user_id) !== userId) {
      res.status(403).json({ error: 'Forbidden' });
      return;
    }

    try {
      await connection.query(
        `INSERT INTO invoice_views_v2 (invoice_id, user_id) VALUES (?, ?)
         ON DUPLICATE KEY UPDATE viewed_at = CURRENT_TIMESTAMP`,
        [invoiceId, userId]
      );
    } catch (viewError) {
      console.error('Record invoice view error:', viewError);
    }

    const items = (Array.isArray(rows) ? rows : []).map((row) => ({
      id: row.invoice_item_id !== undefined && row.invoice_item_id !== null ? Number(row.invoice_item_id) : null,
      description: row.description,
      quantity: Number(row.quantity || 0),
      unit_price: Number(Number(row.unit_price || 0).toFixed(2)),
      line_total: Number(Number(row.line_total || 0).toFixed(2)),
    })).filter((item) => item.id !== null);

    res.json({
      id: Number(invoice.id),
      order_id: Number(invoice.order_id),
      invoice_number: invoice.invoice_number,
      invoice_status: invoice.invoice_status,
      total_due: Number(Number(invoice.total_due || 0).toFixed(2)),
      issued_at: invoice.issued_at,
      user_id: Number(invoice.user_id),
      delivery_address: {
        address_line1: invoice.billing_address_line1 || '',
        address_line2: invoice.billing_address_line2 || '',
        address_line3: invoice.billing_address_line3 || '',
        town: invoice.billing_town || '',
        county: invoice.billing_county || '',
        postcode: invoice.billing_postcode || '',
      },
      tracking_info: invoice.tracking_info || '',
      items,
    });
  } catch (err) {
    console.error('Get V2 Invoice Error:', err);
    if (err instanceof Error && err.message.includes('Invalid authenticated user')) {
      res.status(401).json({ error: 'Not authenticated' });
      return;
    }

    res.status(500).json({ error: 'Database error' });
  } finally {
    connection.release();
  }
});


router.put('/invoices/:id', verifyAuthToken, requireRole('admin'), async (req, res) => {
  console.log(`PUT /api/v2/basket/invoices/${req.params.id}`);

  const connection = await db.getConnection();

  try {
    const invoiceId = Number(req.params.id);

    const status = req.body.invoice_status !== undefined
      ? String(req.body.invoice_status).trim()
      : null;

    const trackingInfo = req.body.tracking_info !== undefined
      ? String(req.body.tracking_info).trim()
      : null;

    const allowedStatuses = new Set(['unpaid', 'paid', 'void']);

    const orderStatusMap: Record<string, string> = {
      unpaid: 'placed',
      paid: 'fulfilled',
      void: 'cancelled',
    };

    // Get the current invoice details
    const [invoiceRows] = await connection.query<RowDataPacket[]>(
      `SELECT i.order_id, i.invoice_status, i.tracking_info, i.invoice_number, o.user_id
       FROM invoices_v2 i
       JOIN orders_v2 o ON o.id = i.order_id
       WHERE i.id = ?
       LIMIT 1`,
      [invoiceId]
    );

    const invoice = Array.isArray(invoiceRows) && invoiceRows.length > 0
      ? invoiceRows[0]
      : null;

    if (!invoice) {
      res.status(404).json({ error: 'Invoice not found' });
      return;
    }

    const orderId = Number(invoice.order_id);
    const currentStatus = String(invoice.invoice_status);

    // Determine whether the status actually needs to change
    const statusChanged =
      status !== null && status !== currentStatus;

    // Only validate status if one was supplied
    if (status !== null && !allowedStatuses.has(status)) {
      res.status(400).json({ error: 'Invalid invoice_status' });
      return;
    }

    // Update invoice/order status only if the status has actually changed
    if (statusChanged) {
      await connection.query(
        `UPDATE invoices_v2
         SET invoice_status = ?, updated_at = CURRENT_TIMESTAMP
         WHERE id = ?`,
        [status, invoiceId]
      );

      await connection.query(
        `UPDATE orders_v2
         SET order_status = ?, updated_at = CURRENT_TIMESTAMP
         WHERE id = ?`,
        [orderStatusMap[status!], orderId]
      );
    }

    // Update tracking information if it was supplied
    if (trackingInfo !== null) {
      await connection.query(
        `UPDATE invoices_v2
         SET tracking_info = ?, updated_at = CURRENT_TIMESTAMP
         WHERE id = ?`,
        [trackingInfo, invoiceId]
      );
    }

    const actorUser = getRequestUser(req);

    const actorUserId =
      actorUser && typeof actorUser === 'object' && 'id' in actorUser
        ? Number(actorUser.id)
        : null;

    const actorRole =
      actorUser && typeof actorUser === 'object' && 'type' in actorUser
        ? String(actorUser.type)
        : null;

    await insertAuditEvent(connection, {
      actorUserId,
      actorRole,
      actionType: 'UPDATE',
      resourceType: 'invoices_v2',
      resourceId: invoiceId,
      sourceEndpoint: `PUT /api/v2/basket/invoices/${invoiceId}`,
      oldValuesJson: {
        invoice_status: currentStatus,
        tracking_info: invoice.tracking_info,
      },
      newValuesJson: {
        invoice_id: invoiceId,
        order_id: orderId,
        invoice_status: statusChanged ? status : currentStatus,
        order_status: statusChanged
          ? orderStatusMap[status!]
          : undefined,
        tracking_info: trackingInfo !== null
          ? trackingInfo
          : invoice.tracking_info,
      },
    });

    const customerId = Number(invoice.user_id);
    const invoiceNumber = String(invoice.invoice_number ?? '');

    if (statusChanged && status === 'paid') {
      await notify('order_payment_received', { orderId, invoiceId, invoiceNumber });
    }

    if (Number.isFinite(customerId)) {
      if (statusChanged) {
        await notify('invoice_status_changed', {
          userId: customerId,
          orderId,
          invoiceId,
          invoiceNumber,
          status: status as 'unpaid' | 'paid' | 'void',
        });
      }

      if (trackingInfo && trackingInfo !== String(invoice.tracking_info ?? '')) {
        await notify('tracking_added', {
          userId: customerId,
          orderId,
          invoiceId,
          invoiceNumber,
          trackingInfo,
        });
      }
    }

    res.json({
      message: 'Invoice updated',
      affectedRows: 1,
      statusChanged,
      trackingUpdated: trackingInfo !== null,
    });
  } catch (err) {
    console.error('Update V2 Invoice Error:', err);
    res.status(500).json({ error: 'Database error' });
  } finally {
    connection.release();
  }
});



router.post('/items', verifyAuthToken, async (req, res) => {
  console.log('POST /api/v2/basket/items');

  const connection = await db.getConnection();

  try {
    const userId = getUserId(req);
    const productId = Number(req.body.product_id);
    if (!Number.isFinite(productId) || productId <= 0) {
      throw new Error('Invalid product_id');
    }

    const quantity = parseQuantity(req.body.quantity ?? 1, 'quantity');
    const unitPrice = await getCurrentProductPrice(connection, productId);

    const basketId = await ensureActiveBasket(connection, userId);
    const [existingRows] = await connection.query<RowDataPacket[]>(
      `SELECT id, quantity, unit_price_snapshot FROM basket_items_v2 WHERE basket_id = ? AND product_id = ? LIMIT 1`,
      [basketId, productId]
    );

    if (Array.isArray(existingRows) && existingRows.length > 0) {
      const existingItem = existingRows[0];
      const nextQuantity = Number(existingItem.quantity) + quantity;

      await connection.query(
        `UPDATE basket_items_v2 SET quantity = ?, unit_price_snapshot = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
        [nextQuantity, unitPrice, existingItem.id]
      );

      res.status(200).json({
        message: 'Basket item updated',
        basket_id: basketId,
        product_id: productId,
        quantity: nextQuantity,
      });
      return;
    }

    const [insertResult] = await connection.query<ResultSetHeader>(
      `INSERT INTO basket_items_v2 (basket_id, product_id, quantity, unit_price_snapshot)
       VALUES (?, ?, ?, ?)`,
      [basketId, productId, quantity, unitPrice]
    );

    res.status(201).json({
      message: 'Basket item added',
      basket_id: basketId,
      id: insertResult.insertId,
      product_id: productId,
      quantity,
      unit_price: unitPrice,
    });
  } catch (err) {
    console.error('Add V2 Basket Item Error:', err);
    if (err instanceof Error && err.message.includes('Invalid authenticated user')) {
      res.status(401).json({ error: 'Not authenticated' });
      return;
    }

    if (err instanceof Error && err.message.startsWith('Invalid ')) {
      res.status(400).json({ error: err.message });
      return;
    }

    res.status(500).json({ error: 'Database error' });
  } finally {
    connection.release();
  }
});

router.put('/items/:productId', verifyAuthToken, async (req, res) => {
  console.log(`PUT /api/v2/basket/items/${req.params.productId}`);

  const connection = await db.getConnection();

  try {
    const userId = getUserId(req);
    const basketId = await ensureActiveBasket(connection, userId);
    const productId = Number(req.params.productId);
    const quantity = parseQuantity(req.body.quantity ?? 0, 'quantity');

    if (quantity <= 0) {
      await connection.query(
        `DELETE FROM basket_items_v2 WHERE basket_id = ? AND product_id = ?`,
        [basketId, productId]
      );

      res.status(200).json({ message: 'Basket item removed', basket_id: basketId, product_id: productId });
      return;
    }

    await connection.query(
      `UPDATE basket_items_v2 SET quantity = ?, updated_at = CURRENT_TIMESTAMP WHERE basket_id = ? AND product_id = ?`,
      [quantity, basketId, productId]
    );

    res.status(200).json({
      message: 'Basket item updated',
      basket_id: basketId,
      product_id: productId,
      quantity,
    });
  } catch (err) {
    console.error('Update V2 Basket Item Error:', err);
    if (err instanceof Error && err.message.includes('Invalid authenticated user')) {
      res.status(401).json({ error: 'Not authenticated' });
      return;
    }

    if (err instanceof Error && err.message.startsWith('Invalid ')) {
      res.status(400).json({ error: err.message });
      return;
    }

    res.status(500).json({ error: 'Database error' });
  } finally {
    connection.release();
  }
});

router.delete('/items/:productId', verifyAuthToken, async (req, res) => {
  console.log(`DELETE /api/v2/basket/items/${req.params.productId}`);

  const connection = await db.getConnection();

  try {
    const userId = getUserId(req);
    const basketId = await ensureActiveBasket(connection, userId);
    const productId = Number(req.params.productId);

    const [result] = await connection.query<ResultSetHeader>(
      `DELETE FROM basket_items_v2 WHERE basket_id = ? AND product_id = ?`,
      [basketId, productId]
    );

    res.status(200).json({
      message: 'Basket item removed',
      basket_id: basketId,
      product_id: productId,
      affectedRows: result.affectedRows,
    });
  } catch (err) {
    console.error('Remove V2 Basket Item Error:', err);
    if (err instanceof Error && err.message.includes('Invalid authenticated user')) {
      res.status(401).json({ error: 'Not authenticated' });
      return;
    }

    res.status(500).json({ error: 'Database error' });
  } finally {
    connection.release();
  }
});

router.post('/checkout', verifyAuthToken, async (req, res) => {
  console.log('POST /api/v2/basket/checkout');

  const connection = await db.getConnection();

  try {
    const userId = getUserId(req);
    await connection.beginTransaction();

    const basketId = await ensureActiveBasket(connection, userId);
    const items = await readBasketItems(connection, basketId);

    if (items.length === 0) {
      throw new Error('Basket is empty');
    }

    const suppliedDeliveryAddress = normalizeBillingAddress(
      req.body?.delivery_address ?? req.body?.billing_address ?? null
    );
    const resolvedDeliveryAddress = Object.values(suppliedDeliveryAddress).some(Boolean)
      ? suppliedDeliveryAddress
      : await getProfileBillingAddress(connection, userId);

    if (
      !resolvedDeliveryAddress.address_line1 ||
      !resolvedDeliveryAddress.town ||
      !resolvedDeliveryAddress.postcode
    ) {
      throw new Error('Delivery address is incomplete');
    }

    const deliveryFee = calculateDelivery(items);
    if (deliveryFee === null) {
      throw new Error('Delivery unavailable');
    }
    if (req.body?.expected_delivery_fee !== deliveryFee) {
      throw new Error('Delivery price changed');
    }

    await ensureInvoiceBillingColumns(connection);

    const subtotal = items.reduce(
      (sum, item) => sum + Number(item.quantity) * Number(item.unit_price_snapshot),
      0
    );
    const taxTotal = toCurrency(subtotal * 0); //set Tax to Zero
    const grandTotal = toCurrency(subtotal + taxTotal + deliveryFee);
    // With payments on, the order stays pending until the payment is confirmed
    const paymentsEnabled = isPaymentsEnabled();

    const [orderResult] = await connection.query<ResultSetHeader>(
      `INSERT INTO orders_v2 (user_id, basket_id, subtotal, discount_total, tax_total, grand_total, order_status)
       VALUES (?, ?, ?, 0.00, ?, ?, ?)`,
      [userId, basketId, toCurrency(subtotal), taxTotal, grandTotal, paymentsEnabled ? 'pending' : 'placed']
    );

    const orderId = orderResult.insertId;
    const invoiceNumber = `INV-${Date.now()}-${orderId}`;

    for (const item of items) {
      const lineTotal = toCurrency(Number(item.quantity) * Number(item.unit_price_snapshot));
      await connection.query(
        `INSERT INTO order_items_v2 (order_id, product_id, product_name_snapshot, unit_price_snapshot, quantity, line_total)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [
          orderId,
          item.product_id,
          item.product_name ?? `Product ${item.product_id}`,
          item.unit_price_snapshot,
          item.quantity,
          lineTotal,
        ]
      );
    }

    const [invoiceResult] = await connection.query<ResultSetHeader>(
      `INSERT INTO invoices_v2 (
        order_id, invoice_number, invoice_status, due_at, total_due,
        billing_address_line1, billing_address_line2, billing_address_line3,
        billing_town, billing_county, billing_postcode
      ) VALUES (?, ?, 'unpaid', DATE_ADD(CURRENT_TIMESTAMP, INTERVAL 14 DAY), ?, ?, ?, ?, ?, ?, ?)`,
      [
        orderId,
        invoiceNumber,
        grandTotal,
        resolvedDeliveryAddress.address_line1,
        resolvedDeliveryAddress.address_line2,
        resolvedDeliveryAddress.address_line3,
        resolvedDeliveryAddress.town,
        resolvedDeliveryAddress.county,
        resolvedDeliveryAddress.postcode,
      ]
    );

    const invoiceId = invoiceResult.insertId;

    for (const item of items) {
      const unitPrice = Number(item.unit_price_snapshot);
      const lineTotal = toCurrency(Number(item.quantity) * unitPrice);
      await connection.query(
        `INSERT INTO invoice_items_v2 (invoice_id, order_item_id, description, quantity, unit_price, line_total)
         VALUES (?, NULL, ?, ?, ?, ?)`,
        [
          invoiceId,
          item.product_name ?? `Product ${item.product_id}`,
          item.quantity,
          unitPrice,
          lineTotal,
        ]
      );
    }

    await connection.query(
      `INSERT INTO invoice_items_v2 (invoice_id, order_item_id, description, quantity, unit_price, line_total)
       VALUES (?, NULL, 'Delivery', 1, ?, ?)`,
      [invoiceId, deliveryFee, deliveryFee]
    );

    await connection.query(
      `UPDATE baskets_v2 SET status = 'checked_out', updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
      [basketId]
    );

    const actorUser = getRequestUser(req);
    const actorUserId =
      actorUser && typeof actorUser === 'object' && 'id' in actorUser
        ? Number(actorUser.id)
        : null;
    const actorRole =
      actorUser && typeof actorUser === 'object' && 'type' in actorUser
        ? String(actorUser.type)
        : null;

    await insertAuditEvent(connection, {
      actorUserId,
      actorRole,
      actionType: 'CREATE',
      resourceType: 'orders_v2',
      resourceId: orderId,
      sourceEndpoint: 'POST /api/v2/basket/checkout',
      oldValuesJson: null,
      newValuesJson: {
        order_id: orderId,
        basket_id: basketId,
        user_id: userId,
        invoice_id: invoiceId,
        invoice_number: invoiceNumber,
        total_due: grandTotal,
        delivery_fee: deliveryFee,
        order_status: paymentsEnabled ? 'pending' : 'placed',
        delivery_address: resolvedDeliveryAddress,
      },
    });

    await connection.commit();

    await notify('order_placed', {
      orderId,
      invoiceId,
      invoiceNumber,
      totalDue: grandTotal,
    });

    try {
      await sendOrderNotification({
        orderId,
        invoiceId,
        invoiceNumber,
        totalDue: grandTotal,
        items: items.map((item) => ({
          name: item.product_name ?? `Product ${item.product_id}`,
          quantity: Number(item.quantity),
        })),
      });
    } catch {
      console.error(`Order notification email failed for order ${orderId}`);
    }

    let paymentUrl: string | null = null;
    let paymentError = false;

    if (paymentsEnabled) {
      try {
        paymentUrl = await createPaymentForInvoice({ invoiceId, invoiceNumber, amount: grandTotal });
      } catch (paymentErr) {
        // The order and invoice exist, so the customer can retry payment from their invoice
        console.error('Create Payment Link Error:', paymentErr);
        paymentError = true;
      }
    }

    res.status(201).json({
      message: 'Checkout complete',
      payment_url: paymentUrl,
      payment_error: paymentError,
      basket_id: basketId,
      order_id: orderId,
      invoice_id: invoiceId,
      invoice_number: invoiceNumber,
      total_due: grandTotal,
      delivery_address: resolvedDeliveryAddress,
    });
  } catch (err) {
    await connection.rollback();

    console.error('V2 Basket Checkout Error:', err);

    if (err instanceof Error && err.message.includes('Invalid authenticated user')) {
      res.status(401).json({ error: 'Not authenticated' });
      return;
    }

    if (err instanceof Error && err.message === 'Basket is empty') {
      res.status(400).json({ error: 'Basket is empty' });
      return;
    }

    if (err instanceof Error && err.message === 'Delivery address is incomplete') {
      res.status(400).json({
        error: 'A delivery address with address line 1, town, and postcode is required',
      });
      return;
    }

    if (err instanceof Error && err.message === 'Delivery unavailable') {
      res.status(400).json({ error: 'Delivery is unavailable for one or more items. Please contact us for help.' });
      return;
    }

    if (err instanceof Error && err.message === 'Delivery price changed') {
      res.status(409).json({ error: 'Delivery charges have changed. Please refresh your basket and review the total before checking out.' });
      return;
    }

    res.status(500).json({ error: 'Database error' });
  } finally {
    connection.release();
  }
});

export default router;
