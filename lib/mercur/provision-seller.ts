import 'server-only';
import {getCommerceConfiguration,updateCommerceConfiguration} from './configuration';
import {provisionSellerLocation,type FulfillmentAddress} from './provision-location';
export async function provisionSellerCommerce(listingId:string,businessName:string,address:FulfillmentAddress){
 const existing=await getCommerceConfiguration(listingId);
 if(existing.state!=='connected') throw Error('Seller activation required');
 const complete=(c:typeof existing)=>Boolean(c.sales_channel_id&&c.shipping_profile_id&&c.stock_location_id&&c.fulfillment_set_id&&c.service_zone_id&&c.fulfillment_provider_id);
 if(existing.commerce_ready&&complete(existing)) return existing;
 try {
  const result=await provisionSellerLocation(listingId,businessName,address);
  if(!complete(result)) throw Error('Infrastructure provisioning incomplete');
  return await updateCommerceConfiguration(listingId,existing.seller_id,{commerce_ready:true,provisioning_error:null,provisioned_at:new Date().toISOString()});
 } catch(error){
  await updateCommerceConfiguration(listingId,existing.seller_id,{commerce_ready:false,provisioning_error:'Commerce infrastructure provisioning failed'}).catch(()=>{});
  throw error;
 }
}
