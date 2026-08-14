import { requireRoles } from '@/lib/auth';import ManagerShell from '@/components/ManagerShell';import SettingsClient from '@/components/SettingsClient';
export default async function Page(){const u=await requireRoles(['SUPER_ADMIN','ADMIN']);return <ManagerShell name={u.username||'管理員'}><SettingsClient/></ManagerShell>}
