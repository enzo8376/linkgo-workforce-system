import { NextRequest, NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { db, withTransaction } from '@/lib/db';
import { monthBounds, todayTaipei } from '@/lib/date';
import { revisionForRows } from '@/lib/schedule';
import { getSettings } from '@/lib/settings';
import { writeAudit } from '@/lib/audit';
import { requestId } from '@/lib/security';

async function getOwnRows(driverId:string, shiftId:string, first:string, last:string) {
  const r = await db.query(`SELECT id,work_date::text,status,source,version,updated_at::text,shift_id FROM schedules
    WHERE driver_id=$1 AND shift_id=$2 AND work_date BETWEEN $3::date AND $4::date ORDER BY work_date`, [driverId,shiftId,first,last]);
  return r.rows;
}

export async function GET(req: NextRequest) {
  const user = await getSessionUser();
  if (!user?.driver || user.role !== 'MOBILE') return NextResponse.json({ message:'未授權' }, { status:403 });
  try {
    const month = req.nextUrl.searchParams.get('month') || '';
    const shiftId = req.nextUrl.searchParams.get('shiftId') || '';
    const b = monthBounds(month);
    const quotas = await db.query(`SELECT work_date::text,slots FROM mobile_quotas WHERE shift_id=$1 AND work_date BETWEEN $2::date AND $3::date`, [shiftId,b.first,b.last]);
    const counts = await db.query(`SELECT sc.work_date::text,count(*)::int AS count
      FROM schedules sc JOIN drivers d ON d.id=sc.driver_id
      WHERE sc.shift_id=$1 AND sc.work_date BETWEEN $2::date AND $3::date AND sc.status IN ('WORK','SUPPORT') AND d.driver_type='MOBILE'
      GROUP BY sc.work_date`, [shiftId,b.first,b.last]);
    const mine = await getOwnRows(user.driver.id,shiftId,b.first,b.last);
    return NextResponse.json({ quotas:quotas.rows, counts:counts.rows, mine, revision:revisionForRows(mine), daysInMonth:b.daysInMonth });
  } catch (error) { return NextResponse.json({ message:error instanceof Error?error.message:'讀取失敗' }, { status:400 }); }
}

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user?.driver || user.role !== 'MOBILE') return NextResponse.json({ message:'未授權' }, { status:403 });
  const body = await req.json();
  const month = String(body.month||'');
  const shiftId = String(body.shiftId||'');
  const expectedRevision = String(body.revision||'');
  const selected = new Set<number>((Array.isArray(body.selectedDays)?body.selectedDays:[]).map((x:unknown)=>Number(x)).filter((x:number)=>Number.isInteger(x)));
  const rid = requestId();
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || null;
  try {
    const settings = await getSettings();
    if (!settings.mobileReservationOpen) return NextResponse.json({ message:'機動預約目前尚未開放' }, { status:409 });
    const b = monthBounds(month);
    const today = todayTaipei();
    const result = await withTransaction(async client => {
      await client.query('SELECT id FROM drivers WHERE id=$1 FOR UPDATE', [user.driver!.id]);
      const beforeResult = await client.query(`SELECT id,work_date::text,status,source,version,updated_at::text,shift_id FROM schedules
        WHERE driver_id=$1 AND shift_id=$2 AND work_date BETWEEN $3::date AND $4::date ORDER BY work_date`, [user.driver!.id,shiftId,b.first,b.last]);
      const before = beforeResult.rows;
      if (revisionForRows(before)!==expectedRevision) {
        const err=new Error('預約資料已更新，請重新整理後再送出。'); (err as Error & {code?:string}).code='STALE'; throw err;
      }

      await client.query(`DELETE FROM schedules WHERE driver_id=$1 AND shift_id=$2 AND source='MOBILE_APP'
        AND work_date BETWEEN $3::date AND $4::date AND work_date > $5::date`, [user.driver!.id,shiftId,b.first,b.last,today]);

      for (const day of selected) {
        const date=`${b.year}-${String(b.month).padStart(2,'0')}-${String(day).padStart(2,'0')}`;
        if (date<=today) throw new Error(`${date} 已不可預約`);
        const quota = await client.query(`SELECT slots FROM mobile_quotas WHERE shift_id=$1 AND work_date=$2::date FOR UPDATE`, [shiftId,date]);
        if (!quota.rowCount || Number(quota.rows[0].slots)<=0) throw new Error(`${date} 該時段未開放機動名額`);
        const conflict = await client.query(`SELECT sc.id,st.name,sh.label FROM schedules sc
          LEFT JOIN store_shifts sh ON sh.id=sc.shift_id LEFT JOIN stores st ON st.id=sh.store_id
          WHERE sc.driver_id=$1 AND sc.work_date=$2::date AND sc.status IN ('WORK','SUPPORT') LIMIT 1`, [user.driver!.id,date]);
        if (conflict.rowCount) throw new Error(`${date} 已在「${conflict.rows[0].name || ''} ${conflict.rows[0].label || ''}」有安排`);
        const count = await client.query(`SELECT count(*)::int AS count FROM schedules sc JOIN drivers d ON d.id=sc.driver_id
          WHERE sc.shift_id=$1 AND sc.work_date=$2::date AND sc.status IN ('WORK','SUPPORT') AND d.driver_type='MOBILE'`, [shiftId,date]);
        if (Number(count.rows[0].count)>=Number(quota.rows[0].slots)) throw new Error(`${date} 名額剛剛已額滿，請重新整理`);
        await client.query(`INSERT INTO schedules(driver_id,shift_id,work_date,status,source,created_by,updated_by)
          VALUES($1,$2,$3::date,'WORK','MOBILE_APP',$4,$4)`, [user.driver!.id,shiftId,date,user.id]);
      }
      const afterResult = await client.query(`SELECT id,work_date::text,status,source,version,updated_at::text,shift_id FROM schedules
        WHERE driver_id=$1 AND shift_id=$2 AND work_date BETWEEN $3::date AND $4::date ORDER BY work_date`, [user.driver!.id,shiftId,b.first,b.last]);
      await writeAudit(client,{actorUserId:user.id,action:'MOBILE_MONTH_SUBMIT',entityType:'mobile_schedule_month',entityId:`${user.driver!.id}:${shiftId}:${month}`,before,after:afterResult.rows,requestId:rid,ip});
      return { revision:revisionForRows(afterResult.rows) };
    },'SERIALIZABLE');
    return NextResponse.json({success:true,...result});
  } catch(error) {
    const code=(error as Error & {code?:string}).code;
    return NextResponse.json({message:error instanceof Error?error.message:'送出失敗'},{status:code==='STALE'?409:400});
  }
}
