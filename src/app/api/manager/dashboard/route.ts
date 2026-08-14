import { NextRequest, NextResponse } from 'next/server';
import { getSessionUser, isManagerRole } from '@/lib/auth';
import { db } from '@/lib/db';
import { todayTaipei } from '@/lib/date';

export async function GET(req: NextRequest) {
  const user = await getSessionUser();
  if (!user || !isManagerRole(user.role)) return NextResponse.json({message:'未授權'},{status:403});
  const date = req.nextUrl.searchParams.get('date') || todayTaipei();
  const rows = await db.query(`
    SELECT sh.id AS shift_id,st.region,st.district,st.name AS store_name,sh.label,sh.arrival_time::text,
           sh.required_drivers, cd.driver_code AS captain_code, cd.name AS captain_name,
           count(sc.id) FILTER (WHERE sc.status IN ('WORK','SUPPORT'))::int AS actual
    FROM store_shifts sh
    JOIN stores st ON st.id=sh.store_id
    LEFT JOIN drivers cd ON cd.id=sh.captain_driver_id
    LEFT JOIN schedules sc ON sc.shift_id=sh.id AND sc.work_date=$1::date
    WHERE sh.active=true AND st.active=true
    GROUP BY sh.id,st.region,st.district,st.name,sh.label,sh.arrival_time,sh.required_drivers,cd.driver_code,cd.name
    ORDER BY st.region,st.district,st.name,sh.code`, [date]);
  const totals = rows.rows.reduce((a,r)=>({required:a.required+Number(r.required_drivers),actual:a.actual+Number(r.actual)}),{required:0,actual:0});
  return NextResponse.json({date, totals:{...totals,missing:Math.max(0,totals.required-totals.actual)}, rows:rows.rows.map(r=>({...r,missing:Math.max(0,Number(r.required_drivers)-Number(r.actual))}))});
}
