import { NextRequest, NextResponse } from 'next/server';
import { getSessionUser, isManagerRole } from '@/lib/auth';
import { db, withTransaction } from '@/lib/db';
import { writeAudit } from '@/lib/audit';
import { requestId } from '@/lib/security';

export async function GET(){const u=await getSessionUser();if(!u||!isManagerRole(u.role))return NextResponse.json({message:'未授權'},{status:403});const r=await db.query(`SELECT st.id AS store_id,st.region,st.district,st.name AS store_name,st.active AS store_active,
 sh.id AS shift_id,sh.code,sh.label,sh.arrival_time::text,sh.required_drivers,sh.active AS shift_active,cd.driver_code AS captain_code,cd.name AS captain_name
 FROM stores st LEFT JOIN store_shifts sh ON sh.store_id=st.id LEFT JOIN drivers cd ON cd.id=sh.captain_driver_id ORDER BY st.region,st.district,st.name,sh.code`);return NextResponse.json({rows:r.rows});}

export async function POST(req:NextRequest){const u=await getSessionUser();if(!u||!['SUPER_ADMIN','ADMIN','OPERATOR'].includes(u.role))return NextResponse.json({message:'未授權'},{status:403});const b=await req.json();try{const result=await withTransaction(async c=>{let storeId=String(b.storeId||'');if(!storeId){const region=String(b.region||'').trim(),district=String(b.district||'').trim(),name=String(b.storeName||'').trim();if(!region||!district||!name)throw new Error('縣市、行政區、門市名稱不可空白');const s=await c.query(`INSERT INTO stores(region,district,name) VALUES($1,$2,$3) ON CONFLICT(region,district,name) DO UPDATE SET active=true,updated_at=now() RETURNING id`,[region,district,name]);storeId=s.rows[0].id;}
 const code=String(b.code||'DEFAULT').trim().toUpperCase(),label=String(b.label||'一般時段').trim();const sh=await c.query(`INSERT INTO store_shifts(store_id,code,label,arrival_time,required_drivers,captain_driver_id) VALUES($1,$2,$3,NULLIF($4,'')::time,$5,NULLIF($6,'')::uuid)
 ON CONFLICT(store_id,code) DO UPDATE SET label=EXCLUDED.label,arrival_time=EXCLUDED.arrival_time,required_drivers=EXCLUDED.required_drivers,captain_driver_id=EXCLUDED.captain_driver_id,active=true,updated_at=now() RETURNING *`,[storeId,code,label,String(b.arrivalTime||''),Number(b.requiredDrivers||0),String(b.captainDriverId||'')]);await writeAudit(c,{actorUserId:u.id,action:'UPSERT_STORE_SHIFT',entityType:'store_shift',entityId:sh.rows[0].id,after:b,requestId:requestId()});return sh.rows[0];});return NextResponse.json({success:true,row:result});}catch(e){return NextResponse.json({message:e instanceof Error?e.message:'儲存失敗'},{status:400});}}
