import * as sql from './sql';

describe('report SQL', () => {
  it.each([
    ['overview totals', sql.selectOverviewTotals(' AND o.placed_at >= ?')],
    ['overview units', sql.selectOverviewUnits(' AND o.placed_at >= ?')],
    ['overview users', sql.selectOverviewUsers(' AND u.created_at >= ?')],
    ['overview daily series', sql.selectOverviewSeries(false, ' AND o.placed_at >= ?')],
    ['overview monthly series', sql.selectOverviewSeries(true, '')],
    ['overview top products', sql.selectOverviewTopProducts(' AND o.placed_at >= ?')],
    ['product report', sql.selectProductReport(' AND o.placed_at >= ?')],
    ['user report', sql.selectUserReport(' AND o.placed_at >= ?')],
    ['blog report', sql.selectBlogReport(' AND v.viewed_at >= ?', ' AND c.created_at >= ?', ' AND r.created_at >= ?')],
  ])('%s remains unchanged', (_name, query) => {
    expect(query).toMatchSnapshot();
  });
});
