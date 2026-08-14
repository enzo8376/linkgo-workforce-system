import { requireRoles } from '@/lib/auth';
import MobileScheduleClient from '@/components/MobileScheduleClient';
export default async function MobilePage(){await requireRoles(['MOBILE']);return <MobileScheduleClient/>}
