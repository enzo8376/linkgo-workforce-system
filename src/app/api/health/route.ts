import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
export async function GET(){try{await db.query('select 1');return NextResponse.json({ok:true,service:'linkgo-workforce-v5',database:'ok'});}catch{return NextResponse.json({ok:false,database:'error'},{status:503});}}
