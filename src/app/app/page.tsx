import { requireUser, isManagerRole } from '@/lib/auth';
import { redirect } from 'next/navigation';
export default async function AppHome(){const u=await requireUser();if(u.username&&u.mustChangePassword)redirect('/change-password');if(isManagerRole(u.role))redirect('/manager');if(u.role==='MOBILE')redirect('/mobile');redirect('/driver')}
