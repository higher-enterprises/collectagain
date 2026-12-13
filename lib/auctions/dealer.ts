import 'server-only';
import {ebay} from './ebay';
import type {ProEbaySettings} from '@/lib/pro-commerce';

export function dealerAuctionReference(slug:string){
 return `pro-${slug.slice(0,50)}`;
}

export function getDealerAuctions(settings:ProEbaySettings,slug:string,page=1){
 return ebay.search({q:'',category:'',min:'',max:'',hours:'',condition:'',country:'',free:false,sort:'ending',
   page,seller:settings.seller_username??undefined,sellerCategoryId:settings.category_id,affiliateReference:dealerAuctionReference(slug)});
}
