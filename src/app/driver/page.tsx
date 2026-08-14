import { requireRoles } from '@/lib/auth';
import DriverScheduleClient from '@/components/DriverScheduleClient';
export default async function DriverPage(){await requireRoles(['DRIVER','CAPTAIN']);return <DriverScheduleClient/>}
