import { NextRequest, NextResponse } from 'next/server';
import { getSessionUser, isManagerRole } from '@/lib/auth';
import { db, withTransaction } from '@/lib/db';
import { writeAudit } from '@/lib/audit';
import { requestId } from '@/lib/security';

export async function GET(req:NextRequest){
  const u=await getSessionUser();if(!u||!isManagerRole(u.role))return NextResponse.json({message:'未授權'},{status:403});
  const date=req.nextUrl.searchParams.get('date')||'';const shiftId=req.nextUrl.searchParams.get('shiftId')||'';
  const params:unknown[]=[];const where:string[]=[];
  if(date){params.push(date);where.push(`sc.work_date=$${params.length}::date`);} if(shiftId){params.push(shiftId);where.push(`sc.shift_id=$${params.length}`);}
  const r=await db.query(`SELECT sc.id,sc.work_date::text,sc.status,sc.source,sc.version,d.id AS driver_id,d.driver_code,d.name,d.driver_type,
      sh.id AS shift_id,sh.label,st.region,st.district,st.name AS store_name
    FROM schedules sc JOIN drivers d ON d.id=sc.driver_id LEFT JOIN store_shifts sh ON sh.id=sc.shift_id LEFT JOIN stores st ON st.id=sh.store_id
    ${where.length?'WHERE '+where.join(' AND '):''} ORDER BY sc.work_date,d.driver_code`,params);
  return NextResponse.json({rows:r.rows});
}

export async function POST(req:NextRequest){
  const u=await getSessionUser();if(!u||!['SUPER_ADMIN','ADMIN','OPERATOR'].includes(u.role))return NextResponse.json({message:'未授權'},{status:403});
  const b=await req.json();const driverId=String(b.driverId||''),shiftId=b.shiftId?String(b.shiftId):null,date=String(b.date||''),status=String(b.status||'WORK');
  if(!driverId||!/^\d{4}-\d{2}-\d{2}$/.test(date)||!['WORK','REST','SUPPORT'].includes(status))return NextResponse.json({message:'資料格式錯誤'},{status:400});
  try{const row=await withTransaction(async c=>{await c.query('SELECT id FROM drivers WHERE id=$1 FOR UPDATE',[driverId]);const before=(await c.query('SELECT * FROM schedules WHERE driver_id=$1 AND work_date=$2::date FOR UPDATE',[driverId,date])).rows[0]||null;const r=await c.query(`INSERT INTO schedules(driver_id,shift_id,work_date,status,source,created_by,updated_by)
      VALUES($1,$2,$3::date,$4,'MANUAL',$5,$5)
      ON CONFLICT(driver_id,work_date) DO UPDATE SET shift_id=EXCLUDED.shift_id,status=EXCLUDED.status,source='MANUAL',version=schedules.version+1,updated_by=EXCLUDED.updated_by,updated_at=now() RETURNING *`,[driverId,shiftId,date,status,u.id]);await writeAudit(c,{actorUserId:u.id,action:'MANAGER_UPSERT_SCHEDULE',entityType:'schedule',entityId:r.rows[0].id,before,after:r.rows[0],requestId:requestId()});return r.rows[0];},'SERIALIZABLE');return NextResponse.json({success:true,row});}catch(e){return NextResponse.json({message:e instanceof Error?e.message:'儲存失敗'},{status:400});}
}

export async function DELETE(req:NextRequest){
  const u=await getSessionUser();if(!u||!['SUPER_ADMIN','ADMIN','OPERATOR'].includes(u.role))return NextResponse.json({message:'未授權'},{status:403});
  const id=req.nextUrl.searchParams.get('id')||'';if(!id)return NextResponse.json({message:'缺少 id'},{status:400});
  try{await withTransaction(async c=>{const before=(await c.query('SELECT * FROM schedules WHERE id=$1 FOR UPDATE',[id])).rows[0];if(!before)throw new Error('找不到排班');await c.query('DELETE FROM schedules WHERE id=$1',[id]);await writeAudit(c,{actorUserId:u.id,action:'MANAGER_DELETE_SCHEDULE',entityType:'schedule',entityId:id,before,after:null,requestId:requestId()});});return NextResponse.json({success:true});}catch(e){return NextResponse.json({message:e instanceof Error?e.message:'刪除失敗'},{status:400});}
}
