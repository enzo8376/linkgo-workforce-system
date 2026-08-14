import { NextRequest, NextResponse } from 'next/server';
import { getSessionUser, isManagerRole } from '@/lib/auth';
import { db } from '@/lib/db';
import { monthBounds } from '@/lib/date';

export async function GET(req:NextRequest){
  const u=await getSessionUser();if(!u||!isManagerRole(u.role))return NextResponse.json({message:'未授權'},{status:403});
  try{
    const month=req.nextUrl.searchParams.get('month')||'';const b=monthBounds(month);
    const shifts=await db.query(`SELECT sh.id,st.region,st.district,st.name AS store_name,sh.label,sh.required_drivers FROM store_shifts sh JOIN stores st ON st.id=sh.store_id WHERE sh.active=true AND st.active=true ORDER BY st.region,st.district,st.name,sh.code`);
    const counts=await db.query(`SELECT shift_id,extract(day from work_date)::int AS day,count(*)::int AS count FROM schedules WHERE work_date BETWEEN $1::date AND $2::date AND status IN ('WORK','SUPPORT') GROUP BY shift_id,work_date`,[b.first,b.last]);
    const map=new Map<string,Record<number,number>>();for(const r of counts.rows){if(!map.has(r.shift_id))map.set(r.shift_id,{});map.get(r.shift_id)![Number(r.day)]=Number(r.count);}
    return NextResponse.json({month,daysInMonth:b.daysInMonth,rows:shifts.rows.map(s=>({...s,days:map.get(s.id)||{}}))});
  }catch(e){return NextResponse.json({message:e instanceof Error?e.message:'讀取失敗'},{status:400});}
}
