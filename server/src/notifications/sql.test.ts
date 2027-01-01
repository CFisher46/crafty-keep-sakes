import * as sql from './sql';

describe('notification SQL', () => {
  it.each([
    ['all notifications', sql.selectNotifications(false)],
    ['unread notifications', sql.selectNotifications(true)],
    ...Object.entries(sql).flatMap(([name, value]) => typeof value === 'string' ? [[name, value]] : []),
  ])('%s remains unchanged', (_name, query) => {
    expect(query.split('\n')).toMatchSnapshot();
  });
});
