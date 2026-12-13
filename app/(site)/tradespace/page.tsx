import TradespaceLive from '@/components/tradespace-live';
import {parseEra} from '@/lib/eras';
export default async function Page({searchParams}:{searchParams:Promise<{era?:string;catalog?:string;give?:string;receive?:string}>}){const params=await searchParams;const era=parseEra(params.era);const catalog=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(params.catalog??'')?params.catalog:undefined;return <TradespaceLive key={catalog??era??'all'} catalog={catalog} matchGive={catalog?params.give:undefined} matchReceive={catalog?params.receive:undefined} mode="browse" era={era}/>;}
