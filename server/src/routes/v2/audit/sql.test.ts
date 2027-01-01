import { auditFilterFields, INSERT_AUDIT_EVENT, selectAuditCount, selectAuditFilterOptions, selectAuditRows } from './sql';

describe('audit SQL', () => {
  it.each([
    ...auditFilterFields.map((field) => [`filter ${field}`, selectAuditFilterOptions(field)]),
    ['unfiltered count', selectAuditCount('')],
    ['filtered count', selectAuditCount('WHERE actor_role = ?')],
    ['unfiltered rows', selectAuditRows('')],
    ['filtered rows', selectAuditRows('WHERE actor_role = ?')],
    ['insert event', INSERT_AUDIT_EVENT],
  ])('%s remains unchanged', (_name, query) => {
    expect(query.split('\n')).toMatchSnapshot();
  });
});
