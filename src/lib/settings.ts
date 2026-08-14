import { db } from '@/lib/db';

export async function getSettings() {
  const r = await db.query('SELECT key,value FROM system_settings');
  const map: Record<string, unknown> = {};
  for (const row of r.rows) map[row.key] = row.value;
  return {
    driverSchedulingOpen: map.driver_scheduling_open !== false,
    mobileReservationOpen: map.mobile_reservation_open !== false,
    driverLockDays: Number(map.driver_lock_days ?? 7),
    nextMonthOpenDay: Number(map.next_month_open_day ?? 20)
  };
}
