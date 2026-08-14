import Link from 'next/link';
import LogoutButton from './LogoutButton';
import type { ReactNode } from 'react';
const links=[['/manager','營運總覽'],['/manager/schedules','排班管理'],['/manager/drivers','配送員'],['/manager/staff','營運帳號'],['/manager/stores','門市 / 時段'],['/manager/quotas','機動名額'],['/manager/attendance','出勤管理'],['/manager/reports','報表中心'],['/manager/audit','異動紀錄'],['/manager/settings','系統設定']];
export default function ManagerShell({children,name}:{children:ReactNode,name:string}){return <div className="shell"><div className="topbar"><div className="brand">LINKGO｜營運管理系統</div><div className="top-actions"><span className="muted">{name}</span><LogoutButton/></div></div><div className="sidebar-layout"><aside className="sidebar">{links.map(([h,l])=><Link className="navlink" href={h} key={h}>{l}</Link>)}</aside><main className="container">{children}</main></div></div>}
