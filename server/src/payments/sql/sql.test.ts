import * as routes from './routes';
import * as service from './service';

describe.each([
  ['routes', routes],
  ['service', service],
])('%s SQL', (_domain, queries) => {
  it.each(Object.entries(queries))('%s remains unchanged', (_name, sql) => {
    expect(sql).toMatchSnapshot();
  });
});
