'use client';
export default function LogoutButton(){async function logout(){await fetch('/api/auth/logout',{method:'POST'});location.href='/login';}return <button className="btn btn-ghost" onClick={logout}>登出</button>}
