import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { db } from '@/lib/db';
import { sha256 } from '@/lib/security';
import type { Role, SessionUser } from '@/lib/types';

export const SESSION_COOKIE = 'linkgo_session';

export async function getSessionUser(): Promise<SessionUser | null> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const tokenHash = sha256(token);
  const result = await db.query(`
    SELECT u.id, u.username, u.role, u.active, u.must_change_password,
           d.id AS driver_id, d.driver_code, d.name AS driver_name, d.driver_type, d.note
    FROM sessions s
    JOIN users u ON u.id=s.user_id
    LEFT JOIN drivers d ON d.user_id=u.id
    WHERE s.token_hash=$1 AND s.expires_at > now() AND u.active=true
    LIMIT 1`, [tokenHash]);
  if (!result.rowCount) return null;
  const r = result.rows[0];
  return {
    id: r.id,
    username: r.username,
    role: r.role,
    active: r.active,
    mustChangePassword: r.must_change_password,
    driver: r.driver_id ? { id: r.driver_id, code: r.driver_code, name: r.driver_name, type: r.driver_type, note: r.note } : null
  };
}

export async function requireUser() {
  const user = await getSessionUser();
  if (!user) redirect('/login');
  return user;
}

export async function requireRoles(roles: Role[]) {
  const user = await requireUser();
  if (!roles.includes(user.role)) redirect('/app');
  return user;
}

export function isManagerRole(role: Role) {
  return ['SUPER_ADMIN','ADMIN','OPERATOR','VIEWER'].includes(role);
}
