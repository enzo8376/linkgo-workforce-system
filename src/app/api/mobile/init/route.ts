import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { db } from '@/lib/db';

export async function GET() {
  const user = await getSessionUser();
  if (!user?.driver || user.role !== 'MOBILE') return NextResponse.json({ message:'未授權' }, { status:403 });
  const shifts = await db.query(`SELECT sh.id,sh.code,sh.label,sh.arrival_time::text,sh.required_drivers,
      st.id AS store_id,st.region,st.district,st.name AS store_name
    FROM store_shifts sh JOIN stores st ON st.id=sh.store_id
    WHERE sh.active=true AND st.active=true
    ORDER BY st.region,st.district,st.name,sh.code`);
  const active = await db.query(`SELECT sc.work_date::text,sc.shift_id,st.region,st.district,st.name AS store_name,sh.label
    FROM schedules sc JOIN store_shifts sh ON sh.id=sc.shift_id JOIN stores st ON st.id=sh.store_id
    WHERE sc.driver_id=$1 AND sc.source='MOBILE_APP' AND sc.status IN ('WORK','SUPPORT') AND sc.work_date >= CURRENT_DATE
    ORDER BY sc.work_date`, [user.driver.id]);
  return NextResponse.json({ profile:user.driver, shifts:shifts.rows, active:active.rows });
}
