import { requireRoles } from '@/lib/auth';import ManagerShell from '@/components/ManagerShell';import ManagerDashboardClient from '@/components/ManagerDashboardClient';
export default async function Page(){const u=await requireRoles(['SUPER_ADMIN','ADMIN','OPERATOR','VIEWER']);return <ManagerShell name={u.username||'營運人員'}><ManagerDashboardClient/></ManagerShell>}
