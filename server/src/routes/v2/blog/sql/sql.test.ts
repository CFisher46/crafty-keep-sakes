import * as comments from './comments';
import * as posts from './posts';
import * as reactions from './reactions';
import * as views from './views';

describe.each([
  ['comments', comments],
  ['posts', posts],
  ['reactions', reactions],
  ['views', views],
])('%s SQL', (_domain, queries) => {
  it.each(Object.entries(queries))('%s remains unchanged', (_name, sql) => {
    expect(sql).toMatchSnapshot();
  });
});
