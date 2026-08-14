import { NextRequest, NextResponse } from 'next/server';
import { getSessionUser, isManagerRole } from '@/lib/auth';
import { db } from '@/lib/db';
import { monthBounds, todayTaipei } from '@/lib/date';

export async function GET(req:NextRequest){
  const u=await getSessionUser();if(!u||!isManagerRole(u.role))return NextResponse.json({message:'未授權'},{status:403});
  try{
    const month=req.nextUrl.searchParams.get('month')||'';const b=monthBounds(month);const today=todayTaipei();
    const r=await db.query(`WITH days AS (
      SELECT d.id AS driver_id,d.driver_code,d.name,sc.work_date,sc.status AS planned_status,sc.shift_id AS planned_shift,
             ps.name AS planned_store,psh.label AS planned_label,
             ar.actual_shift_id,ar.raw_store_name,asr.name AS actual_store,ash.label AS actual_label
      FROM schedules sc JOIN drivers d ON d.id=sc.driver_id
      LEFT JOIN store_shifts psh ON psh.id=sc.shift_id LEFT JOIN stores ps ON ps.id=psh.store_id
      LEFT JOIN LATERAL (SELECT * FROM attendance_records a WHERE a.driver_id=sc.driver_id AND a.work_date=sc.work_date ORDER BY a.updated_at DESC LIMIT 1) ar ON true
      LEFT JOIN store_shifts ash ON ash.id=ar.actual_shift_id LEFT JOIN stores asr ON asr.id=ash.store_id
      WHERE sc.work_date BETWEEN $1::date AND $2::date
      UNION ALL
      SELECT d.id,d.driver_code,d.name,ar.work_date,NULL,NULL,NULL,NULL,ar.actual_shift_id,ar.raw_store_name,asr.name,ash.label
      FROM attendance_records ar JOIN drivers d ON d.id=ar.driver_id
      LEFT JOIN store_shifts ash ON ash.id=ar.actual_shift_id LEFT JOIN stores asr ON asr.id=ash.store_id
      WHERE ar.work_date BETWEEN $1::date AND $2::date AND NOT EXISTS (SELECT 1 FROM schedules s WHERE s.driver_id=ar.driver_id AND s.work_date=ar.work_date)
    ) SELECT * FROM days ORDER BY work_date,driver_code`,[b.first,b.last]);
    const rows=r.rows.map(x=>{const actual=Boolean(x.actual_shift_id||x.raw_store_name);let final='';let note='';if(actual){if(x.planned_status==='REST'){final='休假上線';note='排休但實際有出勤';}else if(!x.planned_status){final='無預約實到';note='沒有排班紀錄';}else if(x.planned_shift&&x.actual_shift_id&&x.planned_shift!==x.actual_shift_id){final='支援';note='實際執行不同門市/時段';}else final='實到';}else{if(String(x.work_date)>today)final='未開始';else if(x.planned_status==='REST')final='休息';else if(x.planned_status) {final='未到';note='排班未出勤';}}
      return {...x,final_status:final,note};});return NextResponse.json({rows});
  }catch(e){return NextResponse.json({message:e instanceof Error?e.message:'讀取失敗'},{status:400});}
}
