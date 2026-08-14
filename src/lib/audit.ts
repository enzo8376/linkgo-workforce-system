import type { PoolClient } from 'pg';

export async function writeAudit(client: PoolClient, input: {
  actorUserId?: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  before?: unknown;
  after?: unknown;
  requestId?: string | null;
  ip?: string | null;
}) {
  await client.query(`INSERT INTO audit_logs(actor_user_id,action,entity_type,entity_id,before_data,after_data,request_id,ip)
    VALUES($1,$2,$3,$4,$5::jsonb,$6::jsonb,$7,$8)`, [
      input.actorUserId || null,
      input.action,
      input.entityType,
      input.entityId || null,
      input.before === undefined ? null : JSON.stringify(input.before),
      input.after === undefined ? null : JSON.stringify(input.after),
      input.requestId || null,
      input.ip || null
    ]);
}
