import { manualPreview } from "@/src/procurement/manual-preview";

export async function GET(_request: Request, context: {params: Promise<{orderId:string,revision:string}>}) {
  const {orderId, revision} = await context.params;
  const {pdf} = await manualPreview(orderId, revision);
  return new Response(new Uint8Array(pdf), {headers:{
    "Cache-Control":"private, no-store", "Content-Type":"application/pdf",
    "Content-Disposition":"inline", "X-Content-Type-Options":"nosniff",
    "Content-Security-Policy":"frame-ancestors 'self'",
  }});
}
