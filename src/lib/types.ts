export type Role = 'SUPER_ADMIN' | 'ADMIN' | 'OPERATOR' | 'VIEWER' | 'CAPTAIN' | 'DRIVER' | 'MOBILE';
export type DriverType = 'FORMAL' | 'CAPTAIN' | 'MOBILE';
export type ScheduleStatus = 'WORK' | 'REST' | 'SUPPORT';
export type ScheduleSource = 'DRIVER_APP' | 'MOBILE_APP' | 'MANUAL' | 'IMPORT';

export type SessionUser = {
  id: string;
  username: string | null;
  role: Role;
  active: boolean;
  mustChangePassword: boolean;
  driver: null | {
    id: string;
    code: string;
    name: string;
    type: DriverType;
    note: string | null;
  };
};
