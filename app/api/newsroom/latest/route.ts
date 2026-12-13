import {news} from '@/lib/news/queries';
export const dynamic='force-dynamic';
export async function GET(){try{return Response.json(await news({limit:6}),{headers:{'Cache-Control':'no-store'}})}catch{return Response.json({error:'News temporarily unavailable'},{status:503,headers:{'Cache-Control':'no-store'}})}}
