import { NextRequest, NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { withTransaction } from '@/lib/db';
import { normalizeDriverCode, requestId } from '@/lib/security';
import { writeAudit } from '@/lib/audit';

function parseCsv(text:string){
  const lines=text.replace(/^\uFEFF/,'').split(/\r?\n/).filter(Boolean);if(!lines.length)return [];
  const split=(line:string)=>{const out:string[]=[];let cur='',q=false;for(let i=0;i<line.length;i++){const ch=line[i];if(ch==='"'){if(q&&line[i+1]==='"'){cur+='"';i++;}else q=!q;}else if(ch===','&&!q){out.push(cur.trim());cur='';}else cur+=ch;}out.push(cur.trim());return out;};
  const headers=split(lines[0]).map(x=>x.trim().toLowerCase());
  return lines.slice(1).map(line=>{const vals=split(line);const o:Record<string,string>={};headers.forEach((h,i)=>o[h]=vals[i]||'');return o;});
}

export async function POST(req:NextRequest){
  const u=await getSessionUser();if(!u||!['SUPER_ADMIN','ADMIN','OPERATOR'].includes(u.role))return NextResponse.json({message:'未授權'},{status:403});
  const b=await req.json();const csv=String(b.csv||'');const source=String(b.source||'MANUAL_IMPORT');if(!csv)return NextResponse.json({message:'請貼上 CSV 內容'},{status:400});
  try{let inserted=0,skipped=0;const rows=parseCsv(csv);await withTransaction(async c=>{for(const row of rows){const date=row.date||row.work_date||row['出勤日期'];const code=normalizeDriverCode(row.driver_code||row['人員編號']||'');const storeName=row.store_name||row['門市']||row['執行門市']||'';const shiftLabel=row.shift_label||row['時段']||'';if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!code){skipped++;continue;}const d=await c.query('SELECT id FROM drivers WHERE driver_code=$1',[code]);if(!d.rowCount){skipped++;continue;}let shiftId=null;if(storeName){const s=await c.query(`SELECT sh.id FROM store_shifts sh JOIN stores st ON st.id=sh.store_id WHERE st.name=$1 AND ($2='' OR sh.label=$2) ORDER BY CASE WHEN sh.label=$2 THEN 0 ELSE 1 END LIMIT 1`,[storeName,shiftLabel]);shiftId=s.rows[0]?.id||null;}await c.query(`INSERT INTO attendance_records(driver_id,work_date,actual_shift_id,raw_store_name,source,payload)
      VALUES($1,$2::date,$3,$4,$5,$6::jsonb) ON CONFLICT(driver_id,work_date,source) DO UPDATE SET actual_shift_id=EXCLUDED.actual_shift_id,raw_store_name=EXCLUDED.raw_store_name,payload=EXCLUDED.payload,updated_at=now()`,[d.rows[0].id,date,shiftId,storeName||null,source,JSON.stringify(row)]);inserted++;}
    await writeAudit(c,{actorUserId:u.id,action:'IMPORT_ATTENDANCE_CSV',entityType:'attendance_batch',entityId:requestId(),after:{inserted,skipped,source}});});return NextResponse.json({success:true,inserted,skipped});}catch(e){return NextResponse.json({message:e instanceof Error?e.message:'匯入失敗'},{status:400});}
}
