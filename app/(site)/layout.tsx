import Header from '@/components/header';
export default function SiteLayout({children}:{children:React.ReactNode}){return <><Header/><div className="site-frame">{children}</div></>}
