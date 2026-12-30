// Supabase Edge Function: Verify Razorpay Payment Signature (HMAC-SHA256)
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

async function hmacSha256Hex(secret: string, payload: string): Promise<string> {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(payload));
  return Array.from(new Uint8Array(sig)).map((b) => b.toString(16).padStart(2, '0')).join('');
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  try {
    const rzpKeySecret = Deno.env.get('RAZORPAY_KEY_SECRET')!;
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = await req.json();

    const expected = await hmacSha256Hex(rzpKeySecret, `${razorpay_order_id}|${razorpay_payment_id}`);
    if (expected !== razorpay_signature) {
      return new Response(JSON.stringify({ verified: false, error: 'Invalid payment signature' }), { status: 400, headers: corsHeaders });
    }

    const adminClient = createClient(supabaseUrl, serviceKey);
    const { data: payment } = await adminClient
      .from('payments')
      .update({ status: 'captured', gateway_payment_id: razorpay_payment_id })
      .eq('gateway_order_id', razorpay_order_id)
      .select('id, order_id, booking_id')
      .single();

    if (payment?.order_id) {
      await adminClient.from('orders').update({ status: 'PAID' }).eq('id', payment.order_id);
    } else if (payment?.booking_id) {
      await adminClient.from('rental_bookings').update({ status: 'CONFIRMED' }).eq('id', payment.booking_id);
    }

    return new Response(JSON.stringify({ verified: true, paymentId: payment?.id }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch {
    return new Response(JSON.stringify({ error: 'Verification error' }), { status: 500, headers: corsHeaders });
  }
});
