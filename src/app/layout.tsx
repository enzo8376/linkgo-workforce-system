import type { Metadata, Viewport } from 'next';
import './globals.css';
import PwaRegister from '@/components/PwaRegister';
export const metadata:Metadata={title:'LINKGO 上線安排系統',description:'LINKGO 配送人員上線安排暨營運管理系統',manifest:'/manifest.webmanifest',icons:{icon:'/icons/icon-192.png',apple:'/icons/icon-192.png'}};
export const viewport:Viewport={width:'device-width',initialScale:1,maximumScale:1,viewportFit:'cover',themeColor:'#4169e1'};
export default function RootLayout({children}:{children:React.ReactNode}){return <html lang="zh-Hant"><body><PwaRegister/>{children}</body></html>}
