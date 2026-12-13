import Link from 'next/link';
import { notFound } from 'next/navigation';
import { UsersRound, ArrowLeftRight, Store, Wallet, ArrowRight } from 'lucide-react';
import s from './coming-soon.module.css';
const sections = {
 community: {name:'Community', title:'The people who get it.', description:'Share your collection, discover the stories behind other collections, and connect with people who love what you love.', icon:UsersRound, words:['Connect','Share','Discover']},
 tradespace: {name:'Tradespace', title:'Your next great trade awaits.', description:'Find fellow collectors, build your want lists and discover new opportunities to trade the things you love.', icon:ArrowLeftRight, words:['Find','Trade','Complete']},
 marketplace: {name:'Marketplace', title:"Find what you’ve been missing.", description:'Discover collectibles across generations, explore independent dealers and find the next piece of your collection.', icon:Store, words:['Browse','Discover','Collect']},
 wallet: {name:'Wallet', title:'Make collecting simpler.', description:'We’re building a dedicated place to manage your Collect Again wallet as our collecting ecosystem grows.', icon:Wallet, words:['Organize','Manage','Collect']},
};
export default async function ComingSoon({params}:{params:Promise<{section:string}>}) {
 const {section}=await params;
 if (!Object.prototype.hasOwnProperty.call(sections,section)) notFound();
 const item=sections[section as keyof typeof sections]; const Icon=item.icon;
 return <main className={s.root}><Link className={s.back} href="/">← Discover</Link><section className={s.hero}><div className={s.copy}><span className={s.eyebrow}>{item.name} / Coming soon</span><h1>{item.title}</h1><p>{item.description}</p><p className={s.note}>In the meantime, there’s plenty to discover.</p><div className={s.actions}><Link className={s.primary} href="/">Explore Collect Again <ArrowRight size={16}/></Link><Link className={s.secondary} href="/newsroom">Visit the Newsroom</Link></div></div><div className={s.art} aria-hidden="true"><div className={s.orbit}/><div className={s.tile}><Icon strokeWidth={1.15}/></div><div className={s.smallTile}><Icon strokeWidth={1.5}/></div><div className={s.words}>{item.words.map(w=><span key={w}>{w}</span>)}</div></div></section><div className={s.bottom}><span>Rediscover. Collect. Connect.</span><Link href="/auctions">Explore auctions →</Link><Link href="/pros">Find dealers and shops →</Link></div></main>;
}
