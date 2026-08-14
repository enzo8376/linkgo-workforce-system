import { requireRoles } from '@/lib/auth';import ManagerShell from '@/components/ManagerShell';import SchedulesClient from '@/components/SchedulesClient';
export default async function Page(){const u=await requireRoles(['SUPER_ADMIN','ADMIN','OPERATOR','VIEWER']);return <ManagerShell name={u.username||'營運人員'}><SchedulesClient/></ManagerShell>}
