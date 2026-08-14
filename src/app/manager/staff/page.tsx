import { requireRoles } from '@/lib/auth';import ManagerShell from '@/components/ManagerShell';import StaffClient from '@/components/StaffClient';
export default async function Page(){const u=await requireRoles(['SUPER_ADMIN','ADMIN']);return <ManagerShell name={u.username||'管理員'}><StaffClient/></ManagerShell>}
