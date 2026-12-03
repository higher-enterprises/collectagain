import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { shopifyFetch } from '@/lib/shopify';
export const dynamic = 'force-dynamic';
type Cart = {id:string;checkoutUrl:string;totalQuantity:number;lines:{nodes:{id:string;quantity:number;merchandise:{title:string;product:{title:string};image:{url:string}|null};cost:{totalAmount:{amount:string;currencyCode:string}}}[]}};
const fields = `id checkoutUrl totalQuantity lines(first:100) { nodes { id quantity merchandise { ... on ProductVariant { title product { title } image { url } } } cost { totalAmount { amount currencyCode } } } }`;
export async function GET() {
    try { const id=(await cookies()).get('ca_cart')?.value; if(!id)return NextResponse.json({cart:null}); const data=await shopifyFetch<{cart:Cart|null}>(`query Cart($id:ID!) { cart(id:$id) { ${fields} } }`,{id});return NextResponse.json(data); } catch {return NextResponse.json({error:'Unable to load shopping bag.'},{status:502});}
}
export async function POST(request:Request) {
    try {
        const {variantId,quantity}=await request.json();
        if(typeof variantId!=='string'||!variantId.startsWith('gid://shopify/ProductVariant/')||!Number.isInteger(quantity)||quantity<1||quantity>99)return NextResponse.json({error:'Invalid item or quantity.'},{status:400});
        const jar=await cookies(); const id=jar.get('ca_cart')?.value;
        const lines=[{merchandiseId:variantId,quantity}];
        type Result={cart:Cart|null;userErrors:{message:string}[]};
        let result:Result;
        const selection=`cart { ${fields} } userErrors { message }`;
        if(id){const existing=await shopifyFetch<{cart:{id:string}|null}>(`query Existing($id:ID!) { cart(id:$id) { id } }`,{id});if(existing.cart){result=(await shopifyFetch<{cartLinesAdd:Result}>(`mutation Add($id:ID!,$lines:[CartLineInput!]!) { cartLinesAdd(cartId:$id,lines:$lines) { ${selection} } }`,{id,lines})).cartLinesAdd;}else{result=(await shopifyFetch<{cartCreate:Result}>(`mutation Create($input:CartInput!) { cartCreate(input:$input) { ${selection} } }`,{input:{lines}})).cartCreate;}}else{result=(await shopifyFetch<{cartCreate:Result}>(`mutation Create($input:CartInput!) { cartCreate(input:$input) { ${selection} } }`,{input:{lines}})).cartCreate;}
        if(!result.cart||result.userErrors.length)return NextResponse.json({error:result.userErrors.map(e=>e.message).join('; ')||'Unable to add item.'},{status:400});
        jar.set('ca_cart',result.cart.id,{httpOnly:true,sameSite:'lax',secure:process.env.NODE_ENV==='production',path:'/',maxAge:60*60*24*14});
        return NextResponse.json({totalQuantity:result.cart.totalQuantity});
    }catch(error){console.error('[Cart]',error);return NextResponse.json({error:'Unable to add item to shopping bag.'},{status:502});}
}
