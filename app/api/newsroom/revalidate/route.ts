import {revalidateTag} from 'next/cache';
export async function POST(req:Request){const secret=process.env.NEWS_REVALIDATE_SECRET;if(!secret||req.headers.get('authorization')!==`Bearer ${secret}`)return new Response('Unauthorized',{status:401});revalidateTag('newsroom');return Response.json({ok:true})}
