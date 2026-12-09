import { GetAllProductsQuery, GetSpecificProductsQuery } from './product-queries';

describe('GetAllProductsQuery', () => {
  it('includes the delivery tier in list and detail results', () => {
    for (const result of [GetAllProductsQuery(), GetSpecificProductsQuery('1')]) {
      const sql = typeof result === 'string' ? result : result.sql;
      expect(sql).toContain('p.delivery_tier');
      expect(sql).toContain('fp.delivery_tier');
      expect(sql).toContain("'delivery_tier', pwi.delivery_tier");
    }
  });
  it('builds a default query with no filters ', () => {
    const result = GetAllProductsQuery();
    const sql = typeof result === 'string' ? result : result.sql;

    expect(sql).toContain('FROM products_v2 p');
    expect(sql).toContain("WHERE fp.id IS NOT NULL");
  });

  it('uses the products_v2 table', () => {
    const result = GetAllProductsQuery();
    const sql = typeof result === 'string' ? result : result.sql;

    expect(sql).toContain('FROM products_v2 p');
    expect(sql).toContain('LEFT JOIN product_categories_v2 pc');
  });

  it('filters by is_live when is_live=true', () => {
    const result = GetAllProductsQuery({ is_live: 'true' });
    const sql = typeof result === 'string' ? result : result.sql;

    expect(sql).toContain('fp.is_live = TRUE');
  });

  it('does not filter by is_live when is_live is not "true"', () => {
    const result = GetAllProductsQuery({ is_live: 'false' });
    const sql = typeof result === 'string' ? result : result.sql;

    expect(sql).not.toContain('fp.is_live = TRUE');
  });

  it('filters by product_name search term', () => {
    const result = GetAllProductsQuery({ product_name: 'Tea Set' });
    const sql = typeof result === 'string' ? result : result.sql;
    const params = typeof result === 'string' ? [] : result.params;

    expect(sql).toContain("fp.product_name LIKE ?");
    expect(params).toContain('%Tea Set%');
  });

  it('filters by search alias when product_name is absent', () => {
    const result = GetAllProductsQuery({ search: 'Mug' });
    const sql = typeof result === 'string' ? result : result.sql;
    const params = typeof result === 'string' ? [] : result.params;

    expect(sql).toContain("fp.product_name LIKE ?");
    expect(params).toContain('%Mug%');
  });

  it('escapes single quotes in search term to prevent SQL injection', () => {
    const result = GetAllProductsQuery({ product_name: "O'Brien" });
    const sql = typeof result === 'string' ? result : result.sql;
    const params = typeof result === 'string' ? [] : result.params;

    expect(params).toContain("%O'Brien%");
    expect(sql).toContain("LIKE ?");
  });

  it('filters by category for v2 source using EXISTS subquery', () => {
    const result = GetAllProductsQuery({ category: 'Mugs' });
    const sql = typeof result === 'string' ? result : result.sql;
    const params = typeof result === 'string' ? [] : result.params;

    expect(sql).toContain('EXISTS (');
    expect(sql).toContain('product_categories_v2 pcf');
    expect(sql).toContain("LOWER(cf.name) IN (?)");
    expect(params).toContain('mugs');
  });

  it('filters by on_sale=true', () => {
    const result = GetAllProductsQuery({ on_sale: 'true' });
    const sql = typeof result === 'string' ? result : result.sql;
    const params = typeof result === 'string' ? [] : result.params;

    expect(sql).toContain('fp.on_sale IN (?)');
    expect(params).toContain(1);
  });

  it('filters by on_sale=false', () => {
    const result = GetAllProductsQuery({ on_sale: 'false' });
    const sql = typeof result === 'string' ? result : result.sql;
    const params = typeof result === 'string' ? [] : result.params;

    expect(sql).toContain('fp.on_sale IN (?)');
    expect(params).toContain(0);
  });

  it('ignores invalid on_sale values', () => {
    const result = GetAllProductsQuery({ on_sale: 'maybe' });
    const sql = typeof result === 'string' ? result : result.sql;

    expect(sql).not.toContain('fp.on_sale IN');
  });

  it('filters by minimum price', () => {
    const result = GetAllProductsQuery({ price_min: '10' });
    const sql = typeof result === 'string' ? result : result.sql;
    const params = typeof result === 'string' ? [] : result.params;

    expect(sql).toContain('fp.price >= ?');
    expect(params).toContain(10);
  });

  it('filters by maximum price', () => {
    const result = GetAllProductsQuery({ price_max: '50' });
    const sql = typeof result === 'string' ? result : result.sql;
    const params = typeof result === 'string' ? [] : result.params;

    expect(sql).toContain('fp.price <= ?');
    expect(params).toContain(50);
  });

  it('ignores non-numeric price filters', () => {
    const result = GetAllProductsQuery({ price_min: 'abc' });
    const sql = typeof result === 'string' ? result : result.sql;

    expect(sql).not.toContain('fp.price >=');
  });

  it('combines multiple filters with AND', () => {
    const result = GetAllProductsQuery({
      is_live: 'true',
      product_name: 'Mug',
      price_min: '5',
      price_max: '20',
    });
    const sql = typeof result === 'string' ? result : result.sql;
    const params = typeof result === 'string' ? [] : result.params;

    expect(sql).toContain('fp.is_live = TRUE AND');
    expect(sql).toContain("fp.product_name LIKE ? AND");
    expect(sql).toContain('fp.price >= ? AND');
    expect(sql).toContain('fp.price <= ?');
    expect(params).toContain('%Mug%');
    expect(params).toContain(5);
    expect(params).toContain(20);
  });

  it('handles empty category filter gracefully', () => {
    const result = GetAllProductsQuery({ category: '' });
    const sql = typeof result === 'string' ? result : result.sql;

    expect(sql).toContain("WHERE fp.id IS NOT NULL");
  });
});
