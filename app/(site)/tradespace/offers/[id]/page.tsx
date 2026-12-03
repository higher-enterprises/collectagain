import TradeNegotiation from '@/components/trade-negotiation';
export default async function Page({params}:{params:Promise<{id:string}>}){return <TradeNegotiation id={(await params).id}/>;}
