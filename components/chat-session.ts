'use client';
import {StreamChat} from 'stream-chat';
import {getSupabase} from '@/lib/supabase';
export async function chatRequest(target?:string){const {data:{session}}=await getSupabase().auth.getSession();if(!session)throw Error('Sign in to use messaging.');const r=await fetch('/api/chat-token',{method:'POST',headers:{Authorization:`Bearer ${session.access_token}`,'Content-Type':'application/json'},body:JSON.stringify({target})});const d=await r.json();if(!r.ok)throw Error(d.error);return d;}
// One shared connection, serialized across auth changes and React mounts.
let client:StreamChat|undefined;let queue:Promise<unknown>=Promise.resolve();let refs=0;
export function acquireChat():Promise<StreamChat>{refs++;const task=queue.catch(()=>{}).then(async()=>{const d=await chatRequest();if(client && client.userID===d.user.id)return client;if(client)await client.disconnectUser();const connected=StreamChat.getInstance(d.key);await connected.connectUser(d.user,async()=> (await chatRequest()).token);client=connected;return connected;});queue=task;return task;}
export function releaseChat(){refs=Math.max(0,refs-1);queue=queue.catch(()=>{}).then(async()=>{if(!refs&&client){await client.disconnectUser();client=undefined;}});}
