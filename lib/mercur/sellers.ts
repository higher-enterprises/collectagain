import 'server-only';
import {mercurFetch} from './client';
export type Seller={id:string;name:string;handle:string;external_id:string|null;status:string;approved_at:string|null};
export async function findSellerByHandle(handle:string){
 const r=await mercurFetch<{sellers:Seller[]}>(`/admin/sellers?${new URLSearchParams({handle,limit:'50'})}`);return r.sellers;
}
export async function getSeller(id:string){return (await mercurFetch<{seller:Seller}>(`/admin/sellers/${encodeURIComponent(id)}`)).seller;}
export async function createSeller(data:{name:string;handle:string;email:string;external_id:string;currency_code:string;member:{email:string}}){return (await mercurFetch<{seller:Seller}>('/admin/sellers',{method:'POST',body:JSON.stringify(data)})).seller;}
export async function approveSeller(id:string){return (await mercurFetch<{seller:Seller}>(`/admin/sellers/${encodeURIComponent(id)}/approve`,{method:'POST',body:'{}'})).seller;}
export async function getSellerProducts(id:string){return mercurFetch<{products:{id:string;title:string;status:string}[];count:number}>(`/admin/sellers/${encodeURIComponent(id)}/products?limit=50`);}
