import express from 'express';
import { ResultSetHeader } from 'mysql2';
import { db } from '../../../../ts-common/database';
import { Product } from '../../../../ts-common/product-types';
import { parseDeliveryTier } from '../../../../ts-common/delivery';
import { createProductV2Query } from '../../../../ts-common/product-queries';
import { verifyAuthToken, requireRole } from '../../../../ts-common/middleware';
import { insertAuditEvent } from '../../audit-events';
import { getActor } from '../../../../ts-common/audit-helpers';
import { findOrCreateCategories, linkCategories } from '../shared/category-helpers';
import {
  toNumber,
  toInteger,
  toBoolean,
  parseCategories,
} from '../../../../ts-common/validators';

const router = express.Router();

const normalizeProduct = (input: Partial<Product>): Product => ({
  id: String(input.id ?? '').trim(),
  category: String(input.category ?? '').trim(),
  description: String(input.description ?? '').trim(),
  price: toNumber(input.price, 'price'),
  quantity: toInteger(input.quantity, 'quantity'),
  on_sale: toBoolean(input.on_sale, 'on_sale'),
  product_name: String(input.product_name ?? '').trim(),
  is_live: toBoolean(input.is_live, 'is_live'),
  sale_percent: toNumber(input.sale_percent ?? 0, 'sale_percent'),
  delivery_tier: parseDeliveryTier(input.delivery_tier),
  images: String(input.images ?? '').trim(),
});

router.post('/', verifyAuthToken, requireRole('admin'), async (req, res) => {
  console.log('POST /api/v2/products');

  const connection = await db.getConnection();

  try {
    const product = normalizeProduct(req.body as Partial<Product>);
    const categories = parseCategories(product.category);
    const sku = product.id || `sku-${Date.now()}`;

    await connection.beginTransaction();

    const { sql, values } = createProductV2Query(product, sku);
    const [insertResult] = await connection.query<ResultSetHeader>(sql, values);

    const productId = insertResult.insertId;

    const categoryIds = await findOrCreateCategories(connection, categories);
    await linkCategories(connection, productId, categoryIds);

    const { actorUserId, actorRole } = getActor(req);

    await insertAuditEvent(connection, {
      actorUserId,
      actorRole,
      actionType: 'CREATE',
      resourceType: 'products_v2',
      resourceId: productId,
      sourceEndpoint: 'POST /api/v2/products',
      oldValuesJson: null,
      newValuesJson: {
        id: productId,
        product_name: product.product_name,
        category: product.category,
        price: product.price,
        quantity: product.quantity,
        is_live: product.is_live,
        delivery_tier: product.delivery_tier,
      },
    });

    await connection.commit();

    res.status(201).json({
      message: 'Product created',
      insertId: insertResult.insertId,
    });
  } catch (err) {
    await connection.rollback();

    if (err instanceof Error && err.message.startsWith('Invalid ')) {
      res.status(400).json({ error: err.message });
      return;
    }

    console.error('Create V2 Product Error:', err);
    res.status(500).json({ error: 'Database error' });
  } finally {
    connection.release();
  }
});

export default router;