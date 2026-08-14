import { requireUser } from '@/lib/auth';
import ChangePasswordClient from '@/components/ChangePasswordClient';
export default async function Page(){const u=await requireUser();if(!u.username)return <div className="container"><div className="card card-pad">此帳號不使用密碼登入。</div></div>;return <ChangePasswordClient username={u.username}/>}
