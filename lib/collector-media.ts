import { getSupabase } from '@/lib/supabase';

async function authHeaders(): Promise<Record<string,string>> {
    const {data:{session}} = await getSupabase().auth.getSession();
    return session ? {Authorization:`Bearer ${session.access_token}`} : {};
}
export async function resolveCollectorMedia(path: string): Promise<string> {
    if (!path.startsWith('cloudinary:')) {
        const {data} = await getSupabase().storage.from('collector-media').createSignedUrl(path,3600);
        return data?.signedUrl ?? '';
    }
    const response = await fetch(`/api/collector-media?id=${encodeURIComponent(path.slice(11))}`,{headers:await authHeaders(),cache:'no-store'});
    if (!response.ok) return '';
    return URL.createObjectURL(await response.blob());
}
export async function uploadCollectorMedia(file: File | null): Promise<string|null> {
    if (!file || !file.size) return null;
    if (file.size > 4*1024*1024 || !['image/jpeg','image/png','image/webp'].includes(file.type)) throw new Error('Choose a JPG, PNG or WebP image up to 4 MB.');
    const body = new FormData(); body.append('file',file);
    const response = await fetch('/api/collector-media',{method:'POST',headers:await authHeaders(),body});
    const result = await response.json();
    if (!response.ok) throw new Error(result.error ?? 'Upload failed.');
    return result.path;
}
