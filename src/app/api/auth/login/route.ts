import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { db } from '@/lib/db';
import { createSessionToken, normalizeDriverCode, normalizePhone, sha256 } from '@/lib/security';
import { SESSION_COOKIE } from '@/lib/auth';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const mode = body.mode === 'staff' ? 'staff' : 'driver';
    let userId: string | null = null;

    if (mode === 'staff') {
      const username = String(body.username || '').trim().toLowerCase();
      const password = String(body.password || '');
      if (!username || !password) return NextResponse.json({ success:false, message:'請輸入帳號與密碼' }, { status:400 });
      const r = await db.query(`SELECT id,password_hash,active,role FROM users WHERE lower(username)=lower($1) LIMIT 1`, [username]);
      if (!r.rowCount || !r.rows[0].active || !r.rows[0].password_hash || !(await bcrypt.compare(password, r.rows[0].password_hash))) {
        return NextResponse.json({ success:false, message:'帳號或密碼錯誤' }, { status:401 });
      }
      userId = r.rows[0].id;
    } else {
      const driverCode = normalizeDriverCode(String(body.driverCode || ''));
      const phone = normalizePhone(String(body.phone || ''));
      if (!driverCode || phone.length < 8) return NextResponse.json({ success:false, message:'請輸入配送員編號與手機號碼' }, { status:400 });
      const r = await db.query(`SELECT u.id,d.phone_hash,u.active,d.active AS driver_active
        FROM drivers d JOIN users u ON u.id=d.user_id WHERE d.driver_code=$1 LIMIT 1`, [driverCode]);
      if (!r.rowCount || !r.rows[0].active || !r.rows[0].driver_active || !(await bcrypt.compare(phone, r.rows[0].phone_hash))) {
        return NextResponse.json({ success:false, message:'編號或手機號碼不符' }, { status:401 });
      }
      userId = r.rows[0].id;
    }

    const token = createSessionToken();
    const tokenHash = sha256(token);
    await db.query(`INSERT INTO sessions(token_hash,user_id,expires_at) VALUES($1,$2,now()+interval '30 days')`, [tokenHash, userId]);
    const res = NextResponse.json({ success:true });
    res.cookies.set(SESSION_COOKIE, token, {
      httpOnly:true,
      sameSite:'lax',
      secure: process.env.NODE_ENV === 'production',
      path:'/',
      maxAge: 60*60*24*30
    });
    return res;
  } catch (error) {
    console.error(error);
    return NextResponse.json({ success:false, message:'登入服務暫時無法使用' }, { status:500 });
  }
}
