// Supabase Edge Function: Razorpay Webhook (idempotent raw-body signature check)
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

async function hmacSha256Hex(secret: string, payload: string): Promise<string> {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(payload));
  return Array.from(new Uint8Array(sig)).map((b) => b.toString(16).padStart(2, '0')).join('');
}

Deno.serve(async (req) => {
  try {
    const rawBody = await req.text();
    const signature = req.headers.get('X-Razorpay-Signature') || '';
    const webhookSecret = Deno.env.get('RAZORPAY_WEBHOOK_SECRET')!;
    const expected = await hmacSha256Hex(webhookSecret, rawBody);

    if (expected !== signature) {
      return new Response('Invalid signature', { status: 400 });
    }

    const event = JSON.parse(rawBody);
    const eventId = req.headers.get('x-razorpay-event-id') || event.id || crypto.randomUUID();
    const adminClient = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);

    // Idempotent deduplication
    const { error: dupErr } = await adminClient.from('webhook_events').insert({
      event_id: eventId,
      type: event.event || 'unknown',
      payload_hash: await hmacSha256Hex('hash', rawBody),
    });
    if (dupErr) {
      return new Response(JSON.stringify({ status: 'already_processed' }), { status: 200 });
    }

    if (event.event === 'payment.captured') {
      const rzpOrderId = event.payload?.payment?.entity?.order_id;
      const rzpPaymentId = event.payload?.payment?.entity?.id;
      if (rzpOrderId) {
        const { data: payment } = await adminClient
          .from('payments')
          .update({ status: 'captured', gateway_payment_id: rzpPaymentId })
          .eq('gateway_order_id', rzpOrderId)
          .select('order_id, booking_id')
          .maybeSingle();

        if (payment?.order_id) {
          await adminClient.from('orders').update({ status: 'PAID' }).eq('id', payment.order_id).eq('status', 'AWAITING_PAYMENT');
        } else if (payment?.booking_id) {
          await adminClient.from('rental_bookings').update({ status: 'CONFIRMED' }).eq('id', payment.booking_id).eq('status', 'APPROVED_AWAITING_PAYMENT');
        }
      }
    }

    return new Response(JSON.stringify({ status: 'ok' }), { status: 200 });
  } catch {
    return new Response('Webhook error', { status: 500 });
  }
});
