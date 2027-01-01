import * as sql from './queries';

describe('server/src/routes/v2/basket.ts SQL', () => {
  it.each([
    ...Object.entries(sql).filter(([, value]) => typeof value === 'string'),
    ['alterInvoiceColumns', sql.alterInvoiceColumns('example')],
    ['selectAllOrders', sql.selectAllOrders(30)],
  ])('%s remains unchanged', (_name, query) => {
    expect(query).toMatchSnapshot();
  });
});
