export const SELECT_PRODUCT_BEFORE_UPDATE = `SELECT id, product_name, description, price, quantity, on_sale, is_live, sale_percent, delivery_tier
       FROM products_v2
       WHERE id = ?
       LIMIT 1`;
