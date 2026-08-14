import { NextRequest, NextResponse } from 'next/server';
import { getSessionUser, isManagerRole } from '@/lib/auth';
import { db } from '@/lib/db';
export async function GET(req:NextRequest){const u=await getSessionUser();if(!u||!isManagerRole(u.role))return NextResponse.json({message:'未授權'},{status:403});const limit=Math.min(500,Math.max(1,Number(req.nextUrl.searchParams.get('limit')||100)));const r=await db.query(`SELECT a.id,a.action,a.entity_type,a.entity_id,a.before_data,a.after_data,a.request_id,a.ip,a.created_at::text,u.username,d.driver_code,d.name AS driver_name FROM audit_logs a LEFT JOIN users u ON u.id=a.actor_user_id LEFT JOIN drivers d ON d.user_id=u.id ORDER BY a.created_at DESC LIMIT $1`,[limit]);return NextResponse.json({rows:r.rows});}
