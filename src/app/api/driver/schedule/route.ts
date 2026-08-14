import { NextRequest, NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { db, withTransaction } from '@/lib/db';
import { addDays, monthBounds, todayTaipei } from '@/lib/date';
import { getCurrentBinding, getDriverMonthRows, revisionForRows } from '@/lib/schedule';
import { getSettings } from '@/lib/settings';
import { writeAudit } from '@/lib/audit';
import { requestId } from '@/lib/security';

export async function GET(req: NextRequest) {
  const user = await getSessionUser();
  if (!user?.driver || !['DRIVER','CAPTAIN'].includes(user.role)) return NextResponse.json({ message:'未授權' }, { status:403 });
  try {
    const month = req.nextUrl.searchParams.get('month') || '';
    const bounds = monthBounds(month);
    const client = await db.connect();
    try {
      const rows = await getDriverMonthRows(client, user.driver.id, bounds.first, bounds.last);
      const binding = await getCurrentBinding(client, user.driver.id, bounds.first);
      const settings = await getSettings();
      return NextResponse.json({
        profile: user.driver,
        binding,
        rows,
        workDays: rows.filter(r=>r.status==='WORK' || r.status==='SUPPORT').map(r=>Number(String(r.work_date).slice(8,10))),
        revision: revisionForRows(rows),
        lockDays: settings.driverLockDays,
        schedulingOpen: settings.driverSchedulingOpen
      });
    } finally { client.release(); }
  } catch (error) {
    return NextResponse.json({ message: error instanceof Error ? error.message : '讀取失敗' }, { status:400 });
  }
}

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user?.driver || !['DRIVER','CAPTAIN'].includes(user.role)) return NextResponse.json({ message:'未授權' }, { status:403 });
  const body = await req.json();
  const month = String(body.month || '');
  const expectedRevision = String(body.revision || '');
  const selectedDays = new Set<number>((Array.isArray(body.workDays) ? body.workDays : []).map((x:unknown)=>Number(x)).filter((x:number)=>Number.isInteger(x)));
  const rid = requestId();
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || null;

  try {
    const settings = await getSettings();
    if (!settings.driverSchedulingOpen) return NextResponse.json({ message:'正式司機上線安排目前尚未開放' }, { status:409 });
    const bounds = monthBounds(month);
    const today = todayTaipei();
    const lockUntil = addDays(today, settings.driverLockDays);

    const result = await withTransaction(async client => {
      await client.query('SELECT id FROM drivers WHERE id=$1 FOR UPDATE', [user.driver!.id]);
      const beforeRows = await getDriverMonthRows(client, user.driver!.id, bounds.first, bounds.last);
      if (revisionForRows(beforeRows) !== expectedRevision) {
        const err = new Error('畫面資料已被更新，請重新整理後再送出。');
        (err as Error & { code?: string }).code = 'STALE';
        throw err;
      }
      const binding = await getCurrentBinding(client, user.driver!.id, bounds.last);
      if (!binding) throw new Error('目前未綁定門市時段，請聯繫營運人員。');

      for (let day=1; day<=bounds.daysInMonth; day++) {
        const date = `${bounds.year}-${String(bounds.month).padStart(2,'0')}-${String(day).padStart(2,'0')}`;
        if (date <= lockUntil) continue;
        const existing = beforeRows.find(r=>String(r.work_date)===date);
        if (existing && existing.source !== 'DRIVER_APP') continue;
        const status = selectedDays.has(day) ? 'WORK' : 'REST';
        await client.query(`INSERT INTO schedules(driver_id,shift_id,work_date,status,source,created_by,updated_by)
          VALUES($1,$2,$3::date,$4,'DRIVER_APP',$5,$5)
          ON CONFLICT(driver_id,work_date) DO UPDATE SET
            shift_id=EXCLUDED.shift_id,status=EXCLUDED.status,source='DRIVER_APP',version=schedules.version+1,
            updated_by=EXCLUDED.updated_by,updated_at=now()`, [user.driver!.id, binding.shift_id, date, status, user.id]);
      }

      // 鎖定區間內的 DriverApp 資料只同步最新綁定時段，不改變上線/休息選擇。
      await client.query(`UPDATE schedules SET shift_id=$1,version=version+1,updated_by=$2,updated_at=now()
        WHERE driver_id=$3 AND source='DRIVER_APP' AND work_date BETWEEN $4::date AND $5::date`, [binding.shift_id, user.id, user.driver!.id, today, lockUntil]);

      const afterRows = await getDriverMonthRows(client, user.driver!.id, bounds.first, bounds.last);
      await writeAudit(client, { actorUserId:user.id, action:'DRIVER_MONTH_SUBMIT', entityType:'driver_schedule_month', entityId:`${user.driver!.id}:${month}`, before:beforeRows, after:afterRows, requestId:rid, ip });
      return { revision: revisionForRows(afterRows), rows: afterRows };
    }, 'SERIALIZABLE');

    return NextResponse.json({ success:true, ...result });
  } catch (error) {
    const code = (error as Error & { code?: string }).code;
    return NextResponse.json({ message:error instanceof Error ? error.message : '送出失敗' }, { status:code==='STALE' ? 409 : 400 });
  }
}
