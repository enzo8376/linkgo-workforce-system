import type { PoolClient } from 'pg';
import { stableRevision } from '@/lib/security';

export async function getCurrentBinding(client: PoolClient, driverId: string, onDate: string) {
  const r = await client.query(`
    SELECT b.shift_id, s.label, s.code, st.name AS store_name, st.region, st.district, s.arrival_time
    FROM driver_bindings b
    JOIN store_shifts s ON s.id=b.shift_id
    JOIN stores st ON st.id=s.store_id
    WHERE b.driver_id=$1 AND b.starts_on <= $2::date AND (b.ends_on IS NULL OR b.ends_on >= $2::date)
    ORDER BY b.starts_on DESC LIMIT 1`, [driverId, onDate]);
  return r.rows[0] || null;
}

export async function getDriverMonthRows(client: PoolClient, driverId: string, first: string, last: string) {
  const r = await client.query(`
    SELECT s.id, s.work_date::text, s.status, s.source, s.version, s.updated_at::text,
           s.shift_id, sh.label AS shift_label, st.name AS store_name
    FROM schedules s
    LEFT JOIN store_shifts sh ON sh.id=s.shift_id
    LEFT JOIN stores st ON st.id=sh.store_id
    WHERE s.driver_id=$1 AND s.work_date BETWEEN $2::date AND $3::date
    ORDER BY s.work_date`, [driverId, first, last]);
  return r.rows;
}

export function revisionForRows(rows: unknown[]) {
  return stableRevision(rows);
}
