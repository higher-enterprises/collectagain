import { createClient } from '@supabase/supabase-js';
import { createHash, randomUUID } from 'node:crypto';
import { NextResponse } from 'next/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
const headers = { 'Cache-Control': 'private, no-store' };
function config() {
    const cloud = process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME;
    const key = process.env.CLOUDINARY_API_KEY;
    const secret = process.env.CLOUDINARY_API_SECRET;
    if (!cloud || !key || !secret) throw new Error('Cloudinary is not configured.');
    return { base: `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloud)}/image`, key, secret };
}
function sign(params: Record<string,string>, secret: string) {
    return createHash('sha1').update(Object.keys(params).sort().map(k => `${k}=${params[k]}`).join('&') + secret).digest('hex');
}
function db(request: Request) {
    const token = request.headers.get('authorization')?.replace(/^Bearer /i, '');
    const client = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
        auth: { persistSession: false, autoRefreshToken: false },
        global: { headers: token ? { Authorization: `Bearer ${token}` } : {} },
    });
    return { client, token };
}
function fail(message: string, status: number) { return NextResponse.json({ error: message }, { status, headers }); }
export async function POST(request: Request) {
    try {
        const { client, token } = db(request);
        if (!token) return fail('Sign in to upload.', 401);
        const { data: { user }, error } = await client.auth.getUser(token);
        if (error || !user) return fail('Sign in to upload.', 401);
        const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
        if (!serviceKey) return fail('Media database is not configured.', 503);
        const cfg = config();
        const form = await request.formData();
        const file = form.get('file');
        if (!(file instanceof File) || !file.size || file.size > 4 * 1024 * 1024 || !['image/jpeg','image/png','image/webp'].includes(file.type)) return fail('Choose a JPG, PNG or WebP image up to 4 MB.', 400);
        const bytes = new Uint8Array(await file.arrayBuffer());
        const valid = file.type === 'image/jpeg' ? bytes[0]===255 && bytes[1]===216 && bytes[2]===255 : file.type === 'image/png' ? bytes.slice(0,8).join(',')==='137,80,78,71,13,10,26,10' : Buffer.from(bytes.slice(0,4)).toString()==='RIFF' && Buffer.from(bytes.slice(8,12)).toString()==='WEBP';
        if (!valid) return fail('Invalid image file.',400);
        const id = randomUUID();
        const params = { public_id: `collectagain/${user.id}/${id}`, timestamp: String(Math.floor(Date.now()/1000)), type: 'authenticated', overwrite: 'false', allowed_formats: 'jpg,jpeg,png,webp' };
        const body = new FormData();
        Object.entries(params).forEach(([k,v])=>body.append(k,v));
        body.append('file',file); body.append('api_key',cfg.key); body.append('signature',sign(params,cfg.secret));
        const response = await fetch(`${cfg.base}/upload`,{method:'POST',body,cache:'no-store'});
        if (!response.ok) return fail('Cloudinary rejected the upload.',502);
        const asset = await response.json();
        const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!,serviceKey,{auth:{persistSession:false,autoRefreshToken:false}});
        const result = await admin.from('collector_media_assets').insert({id,owner_id:user.id,public_id:asset.public_id,format:asset.format,bytes:asset.bytes,width:asset.width,height:asset.height});
        if(result.error) {
            const p = {public_id:params.public_id,timestamp:String(Math.floor(Date.now()/1000)),type:'authenticated'};
            await fetch(`${cfg.base}/destroy`,{method:'POST',body:new URLSearchParams({...p,api_key:cfg.key,signature:sign(p,cfg.secret)})}).catch(()=>{});
            return fail('Unable to record uploaded image.',500);
        }
        return NextResponse.json({path:`cloudinary:${id}`},{headers});
    } catch { return fail('Media upload unavailable. Check server configuration.',503); }
}
export async function GET(request: Request) {
    try {
        const id = new URL(request.url).searchParams.get('id');
        if (!id || !/^[0-9a-f-]{36}$/i.test(id)) return fail('Invalid image.',400);
        const {client} = db(request);
        const {data,error} = await client.from('collector_media_assets').select('public_id,format,resource_type').eq('id',id).maybeSingle();
        if(error || !data || data.resource_type!=='image') return fail('Image not found.',404);
        const cfg=config();
        const params={public_id:data.public_id,format:data.format,type:'authenticated',timestamp:String(Math.floor(Date.now()/1000))};
        const url=`${cfg.base}/download?${new URLSearchParams({...params,api_key:cfg.key,signature:sign(params,cfg.secret)})}`;
        const response=await fetch(url,{cache:'no-store'});
        if(!response.ok || !response.body) return fail('Image unavailable.',502);
        const mime: Record<string,string>={jpg:'image/jpeg',jpeg:'image/jpeg',png:'image/png',webp:'image/webp'};
        return new Response(response.body,{headers:{...headers,'Content-Type':mime[data.format]??'application/octet-stream','X-Content-Type-Options':'nosniff'}});
    } catch { return fail('Media unavailable.',503); }
}
