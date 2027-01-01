import { db } from '../../ts-common/database';
import { INSERT_AUDIT_EVENT } from './audit/sql';

export type AuditEventAction =
  | 'CREATE'
  | 'UPDATE'
  | 'DELETE'
  | 'READ'
  | 'LOGIN'
  | 'LOGOUT';

export type AuditEventPayload = {
  actorUserId?: number | string | null;
  actorRole?: string | null;
  actionType: AuditEventAction;
  resourceType: string;
  resourceId?: number | string | null;
  sourceEndpoint?: string | null;
  oldValuesJson?: Record<string, unknown> | null;
  newValuesJson?: Record<string, unknown> | null;
};

const serializeJson = (value: Record<string, unknown> | null | undefined) => {
  if (value === undefined || value === null) {
    return null;
  }

  return JSON.stringify(value);
};

type QueryRunner = {
  query: (
    sql: string,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    values?: any
  ) => Promise<unknown> | unknown;
};

export async function insertAuditEvent(
  connection: QueryRunner | null,
  payload: AuditEventPayload
) {
  const target = connection ?? db;
  const queryResult = (await target.query(
    INSERT_AUDIT_EVENT,
    [
      payload.actorUserId ?? null,
      payload.actorRole ?? null,
      payload.actionType,
      payload.resourceType,
      payload.resourceId ?? null,
      payload.sourceEndpoint ?? null,
      serializeJson(payload.oldValuesJson),
      serializeJson(payload.newValuesJson),
    ]
  )) as unknown[];

  const result = Array.isArray(queryResult) ? queryResult[0] : queryResult;
  const insertResult = (result ?? {}) as { insertId?: number | string };
  return insertResult.insertId;
}
