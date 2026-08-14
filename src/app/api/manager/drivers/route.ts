import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { getSessionUser, isManagerRole } from '@/lib/auth';
import { db, withTransaction } from '@/lib/db';
import { normalizeDriverCode, normalizePhone, requestId } from '@/lib/security';
import { writeAudit } from '@/lib/audit';

export async function GET() {
  const user=await getSessionUser(); if(!user||!isManagerRole(user.role)) return NextResponse.json({message:'未授權'},{status:403});
  const r=await db.query(`SELECT d.id,d.driver_code,d.name,d.phone_last4,d.driver_type,d.note,d.active,
      b.shift_id,st.region,st.district,st.name AS store_name,sh.label AS shift_label
    FROM drivers d
    LEFT JOIN LATERAL (SELECT * FROM driver_bindings x WHERE x.driver_id=d.id AND x.starts_on<=CURRENT_DATE AND (x.ends_on IS NULL OR x.ends_on>=CURRENT_DATE) ORDER BY x.starts_on DESC LIMIT 1) b ON true
    LEFT JOIN store_shifts sh ON sh.id=b.shift_id LEFT JOIN stores st ON st.id=sh.store_id
    ORDER BY d.driver_code`);
  return NextResponse.json({rows:r.rows});
}

export async function POST(req:NextRequest){
  const user=await getSessionUser(); if(!user||!['SUPER_ADMIN','ADMIN','OPERATOR'].includes(user.role)) return NextResponse.json({message:'未授權'},{status:403});
  const body=await req.json(); const code=normalizeDriverCode(body.driverCode||''); const name=String(body.name||'').trim(); const phone=normalizePhone(body.phone||''); const type=String(body.driverType||'FORMAL'); const shiftId=body.shiftId?String(body.shiftId):null;
  if(!code||!name||phone.length<8||!['FORMAL','CAPTAIN','MOBILE'].includes(type)) return NextResponse.json({message:'資料不完整'},{status:400});
  try{
    const created=await withTransaction(async client=>{
      const phoneHash=await bcrypt.hash(phone,12); const role=type==='CAPTAIN'?'CAPTAIN':type==='MOBILE'?'MOBILE':'DRIVER';
      const u=await client.query(`INSERT INTO users(role,active) VALUES($1,true) RETURNING id`,[role]);
      const d=await client.query(`INSERT INTO drivers(user_id,driver_code,name,phone_hash,phone_last4,driver_type,note) VALUES($1,$2,$3,$4,$5,$6,$7) RETURNING *`,[u.rows[0].id,code,name,phoneHash,phone.slice(-4),type,String(body.note||'')||null]);
      if(shiftId&&type!=='MOBILE') await client.query(`INSERT INTO driver_bindings(driver_id,shift_id,starts_on) VALUES($1,$2,COALESCE($3::date,CURRENT_DATE))`,[d.rows[0].id,shiftId,body.startsOn||null]);
      await writeAudit(client,{actorUserId:user.id,action:'CREATE_DRIVER',entityType:'driver',entityId:d.rows[0].id,after:{code,name,type,shiftId},requestId:requestId()});
      return d.rows[0];
    });
    return NextResponse.json({success:true,row:created});
  }catch(e){return NextResponse.json({message:e instanceof Error?e.message:'建立失敗'},{status:400});}
}

export async function PATCH(req:NextRequest){
  const user=await getSessionUser(); if(!user||!['SUPER_ADMIN','ADMIN','OPERATOR'].includes(user.role)) return NextResponse.json({message:'未授權'},{status:403});
  const body=await req.json(); const id=String(body.id||''); if(!id)return NextResponse.json({message:'缺少 id'},{status:400});
  try{
    await withTransaction(async client=>{
      const before=(await client.query('SELECT driver_code,name,driver_type,note,active FROM drivers WHERE id=$1 FOR UPDATE',[id])).rows[0]; if(!before)throw new Error('找不到配送員');
      await client.query(`UPDATE drivers SET name=COALESCE($2,name),note=$3,active=COALESCE($4,active),updated_at=now() WHERE id=$1`,[id,body.name?String(body.name).trim():null,body.note===undefined?before.note:String(body.note||'')||null,body.active===undefined?null:Boolean(body.active)]);
      if(body.phone){const phone=normalizePhone(body.phone);if(phone.length<8)throw new Error('手機號碼格式錯誤');await client.query('UPDATE drivers SET phone_hash=$2,phone_last4=$3 WHERE id=$1',[id,await bcrypt.hash(phone,12),phone.slice(-4)]);}
      if(body.shiftId){await client.query('UPDATE driver_bindings SET ends_on=CURRENT_DATE-1 WHERE driver_id=$1 AND ends_on IS NULL',[id]);await client.query('INSERT INTO driver_bindings(driver_id,shift_id,starts_on) VALUES($1,$2,CURRENT_DATE)',[id,String(body.shiftId)]);}
      const after=(await client.query('SELECT driver_code,name,driver_type,note,active FROM drivers WHERE id=$1',[id])).rows[0];await writeAudit(client,{actorUserId:user.id,action:'UPDATE_DRIVER',entityType:'driver',entityId:id,before,after,requestId:requestId()});
    });return NextResponse.json({success:true});
  }catch(e){return NextResponse.json({message:e instanceof Error?e.message:'更新失敗'},{status:400});}
}
