export const auditFilterFields = [
  'actor_user_id',
  'actor_role',
  'action_type',
  'resource_type',
  'source_endpoint',
] as const;

export const selectAuditFilterOptions = (field: (typeof auditFilterFields)[number]) =>
  `SELECT DISTINCT ${field} AS value
           FROM audit_events_v2
           WHERE ${field} IS NOT NULL
           ORDER BY ${field}`;

export const selectAuditCount = (whereSql: string) =>
  `SELECT COUNT(*) AS total_count FROM audit_events_v2 ${whereSql}`;

export const selectAuditRows = (whereSql: string) => `SELECT
       id,
       actor_user_id,
       actor_role,
       action_type,
       resource_type,
       resource_id,
       source_endpoint,
       old_values_json,
       new_values_json,
       created_at
     FROM audit_events_v2
     ${whereSql}
     ORDER BY created_at DESC
     LIMIT ? OFFSET ?`;

export const INSERT_AUDIT_EVENT = `INSERT INTO audit_events_v2 (
      actor_user_id,
      actor_role,
      action_type,
      resource_type,
      resource_id,
      source_endpoint,
      old_values_json,
      new_values_json,
      created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, NOW())`;
