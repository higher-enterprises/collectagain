import { getSupabase } from '@/lib/supabase';
export const currentYear = new Date().getFullYear();
export const periods = [
 {start:1800,end:1899,title:'The roots of collecting',label:'Early collecting',image:1880,description:'Printed ephemera, coins, stamps and advertising trade cards helped establish collecting traditions during the nineteenth century.',highlights:['Coins and currency','Postage stamps','Advertising trade cards']},
 {start:1900,end:1949,title:'Mass culture and iconic classics',label:'The golden age',image:1930,description:'Mass printing, professional sports, radio and cinema brought new collectible objects to a growing audience.',highlights:['Early sports cards','Comic books','Movie memorabilia']},
 {start:1950,end:1969,title:'Icons, innovation and fandom',label:'Postwar collecting',image:1950,description:'Television, popular music and expanding consumer markets inspired new toys, cards and memorabilia.',highlights:['Sports cards','Vinyl records','Die-cast vehicles']},
 {start:1970,end:1989,title:'Toys, heroes and new franchises',label:'Pop culture expands',image:1980,description:'Licensed action figures, home video games and sports card releases connected collecting with popular entertainment.',highlights:['Action figures','Video games','Sports cards']},
 {start:1990,end:2009,title:'Trading, gaming and global brands',label:'The modern era',image:1990,description:'Trading card games, home consoles and online marketplaces expanded the reach of collecting.',highlights:['Trading card games','Video games','Comics']},
 {start:2010,end:currentYear,title:'New media, new markets',label:'The digital age',image:2020,description:'Online communities, limited editions and digital marketplaces have changed how collectors discover and exchange physical objects.',highlights:['Limited editions','Graded cards','Designer toys']}
];
export type Editorial = {year:number;description:string|null;image_url:string|null};
export type Guide = {description:string|null;image_url:string|null;highlights:string[];brands:{name:string;logo_url:string|null}[];years:Editorial[]};
export async function loadGuide(decade:number):Promise<Guide|null>{
 try { const {data,error}=await getSupabase().rpc('ca_era_editorial_guide',{p_decade:decade}); return error?null:data as Guide; } catch { return null; }
}
