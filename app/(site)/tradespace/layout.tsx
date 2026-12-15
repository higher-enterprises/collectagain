"use client";
import {usePathname} from 'next/navigation';
import SectionShell from '@/components/section-shell';
export default function Layout({children}:{children:React.ReactNode}){const path=usePathname();if(path==='/tradespace')return <div className="ca-trademat-wide">{children}</div>;return <SectionShell title="Tradespace" compactNav navigation={[{label:'Browse Trademats',href:'/tradespace'},{label:'Trade Exchange',href:'/tradespace/exchange'},{label:'Trade Offers',href:'/tradespace/offers'},{label:'Trade History',href:'/tradespace/history'}]} options={[]} placeholder="Search collectors and collectibles...">{children}</SectionShell>}
