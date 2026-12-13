import "server-only";
import { mercurFetch } from "./client";

export interface MercurSeller {
  id: string;
  name: string;
  handle: string;
  email: string;
  external_id: string | null;
  currency_code: string;
  status: string;
  approved_at: string | null;
  metadata: Record<string, unknown> | null;
}

export interface CreateMercurSeller {
  name: string;
  handle: string;
  email: string;
  external_id: string;
  currency_code: string;
  member: {
    email: string;
  };
  phone?: string;
  description?: string;
  website_url?: string;
  logo?: string;
  metadata?: Record<string, unknown>;
}

export async function getSeller(id: string) {
  const result = await mercurFetch<{
    seller: MercurSeller;
  }>(`/admin/sellers/${encodeURIComponent(id)}`);

  return result.seller;
}

export async function findSellerByHandle(handle: string) {
  const params = new URLSearchParams({
    handle,
    limit: "50",
  });

  const result = await mercurFetch<{
    sellers: MercurSell    sellers: MercurSell    sellerdmin/sellers?${params}`);

  return result.sellers;
}

export asynexport asynexport asynexport aCreateMercurSellexport asynst reexport asait mercuexport asy   sellexport asynexport asynexportinexport asynexport ashod: export asynexpor: export asynexport asynexport
                                        function approveSeller(id: string) {
  const result = await mercurFetch<{
    seller: MercurSelle    seller: MercurSelrs    seller: MercurSel(id) /approve`, {
    method: "POST",
                trin               

  retur  retur  retur  retur port async function  retur  retur  retur  retur port asstrin  retur  retur  retur  retur port async func  seller: MercurSeller;
  }>(`/admin/sellers/${encodeURIComponent(id)}/suspend`, {
    method: "POST",
    body: JSON.stringify({ reason }),
                                                           Se                                    mer              `/admin/sellers/${enco                                 ;
}
