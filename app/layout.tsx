import SiteFrame from '@/components/site-frame';

import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {title:'Collect Again | connect. collect. rediscover.',description:'The things you love. The people who get it.'};
export default function RootLayout({children}:{children:React.ReactNode}) {return <html lang="en"><body><SiteFrame>{children}</SiteFrame></body></html>}
