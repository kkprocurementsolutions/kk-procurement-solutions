import Stripe from "npm:stripe@18.5.0";
import {createClient} from "npm:@supabase/supabase-js@2.57.4";
const env=k=>Deno.env.get(k);
const stripe=new Stripe("sk_test_signature_only",{httpClient:Stripe.createFetchHttpClient()});
const cryptoProvider=Stripe.createSubtleCryptoProvider();
const reply=status=>new Response(null,{status});
Deno.serve(async req=>{
 const url=env("SUPABASE_URL"), secret=env("KK_PRICE_STRIPE_TEST_WEBHOOK_SECRET");
 if(req.method!=="POST"||url!=="https://wkwgaboghnoguwxjihxo.supabase.co"||!secret?.startsWith("whsec_"))return reply(404);
 let event;
 try{event=await stripe.webhooks.constructEventAsync(await req.text(),req.headers.get("stripe-signature")||"",secret,300,cryptoProvider)}catch{return reply(400)}
 if(event.livemode!==false)return reply(400);
 const db=createClient(url,env("SUPABASE_SERVICE_ROLE_KEY"),{auth:{persistSession:false}});
 const s=event.data.object;
 if(event.type==="checkout.session.completed"){
 if(s.metadata?.product!=="kk_price_review_test_v1")return reply(204);
 const id=s.client_reference_id;
 if(!id||s.metadata.request!==id||s.livemode!==false||!s.id.startsWith("cs_test_")||s.mode!=="payment"||s.currency!=="usd"||s.amount_total!==14900||s.status!=="complete"||s.payment_status!=="paid"||!s.payment_intent?.startsWith("pi_"))return reply(400);
 const match=()=>db.from("kk_price_test");
 const {data,error}=await match().update({paid_at:new Date().toISOString(),intent:s.payment_intent}).eq("id",id).eq("session_id",s.id).not("approved_at","is",null).is("paid_at",null).select("id").maybeSingle();
 if(error)return reply(503);
 if(!data){
 const prior=await match().select("paid_at").eq("id",id).eq("session_id",s.id).eq("intent",s.payment_intent).maybeSingle();
 if(!prior.data?.paid_at)return reply(503);
 }
 }
 if(event.type==="charge.refunded"&&s.livemode===false&&s.amount===14900&&s.currency==="usd"&&s.payment_intent&&Number.isInteger(s.amount_refunded)&&s.amount_refunded>0&&s.amount_refunded<=14900){
 const {error}=await db.from("kk_price_test").update({refunded:s.amount_refunded}).eq("intent",s.payment_intent).not("paid_at","is",null).lt("refunded",s.amount_refunded);
 if(error)return reply(503);
 }
 return reply(204);
});
