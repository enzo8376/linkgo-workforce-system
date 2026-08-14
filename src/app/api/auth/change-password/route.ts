import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { getSessionUser } from '@/lib/auth';
import { db, withTransaction } from '@/lib/db';
import { writeAudit } from '@/lib/audit';

export async function POST(req:NextRequest){
  const u=await getSessionUser();if(!u||!u.username)return NextResponse.json({message:'此帳號不使用密碼登入'},{status:403});
  const b=await req.json();const current=String(b.currentPassword||''),next=String(b.newPassword||'');if(next.length<12)return NextResponse.json({message:'新密碼至少 12 碼'},{status:400});
  const r=await db.query('SELECT password_hash FROM users WHERE id=$1',[u.id]);if(!r.rowCount||!r.rows[0].password_hash||!(await bcrypt.compare(current,r.rows[0].password_hash)))return NextResponse.json({message:'目前密碼錯誤'},{status:400});
  await withTransaction(async c=>{await c.query('UPDATE users SET password_hash=$2,must_change_password=false,updated_at=now() WHERE id=$1',[u.id,await bcrypt.hash(next,12)]);await c.query('DELETE FROM sessions WHERE user_id=$1',[u.id]);await writeAudit(c,{actorUserId:u.id,action:'CHANGE_PASSWORD',entityType:'user',entityId:u.id});});
  return NextResponse.json({success:true,message:'密碼已更新，請重新登入'});
}
