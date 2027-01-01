import * as sql from './queries';

describe('server/src/routes/v2/reviews/products/handler.ts SQL', () => {
  it.each([
    ...Object.entries(sql).filter(([, value]) => typeof value === 'string'),
  ])('%s remains unchanged', (_name, query) => {
    expect(query).toMatchSnapshot();
  });
});
