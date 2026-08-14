import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { db } from '@/lib/db';
import { SESSION_COOKIE } from '@/lib/auth';
import { sha256 } from '@/lib/security';

export async function POST() {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (token) await db.query('DELETE FROM sessions WHERE token_hash=$1', [sha256(token)]).catch(()=>{});
  const res = NextResponse.json({ success:true });
  res.cookies.set(SESSION_COOKIE, '', { path:'/', maxAge:0 });
  return res;
}
