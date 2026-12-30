// Supabase Edge Function: Create Razorpay Order (Test Mode) using server-side authoritative amounts.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  try {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) return new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401, headers: corsHeaders });

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!;
    const rzpKeyId = Deno.env.get('RAZORPAY_KEY_ID')!;
    const rzpKeySecret = Deno.env.get('RAZORPAY_KEY_SECRET')!;

    const userClient = createClient(supabaseUrl, anonKey, { global: { headers: { Authorization: authHeader } } });
    const { data: { user } } = await userClient.auth.getUser();
    if (!user) return new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401, headers: corsHeaders });

    const { targetType, targetId } = await req.json();
    const adminClient = createClient(supabaseUrl, serviceKey);

    let amountPaise = 0;
    if (targetType === 'order') {
      const { data: order } = await adminClient
        .from('orders')
        .select('id, customer_id, total_paise, status')
        .eq('id', targetId)
        .single();
      if (!order || order.customer_id !== user.id || order.status !== 'AWAITING_PAYMENT') {
        return new Response(JSON.stringify({ error: 'Order not eligible for payment' }), { status: 400, headers: corsHeaders });
      }
      amountPaise = order.total_paise;
    } else if (targetType === 'rental') {
      const { data: booking } = await adminClient
        .from('rental_bookings')
        .select('id, customer_id, total_paise, status')
        .eq('id', targetId)
        .single();
      if (!booking || booking.customer_id !== user.id || booking.status !== 'APPROVED_AWAITING_PAYMENT') {
        return new Response(JSON.stringify({ error: 'Booking not eligible for payment' }), { status: 400, headers: corsHeaders });
      }
      amountPaise = booking.total_paise;
    } else {
      return new Response(JSON.stringify({ error: 'Invalid targetType' }), { status: 400, headers: corsHeaders });
    }

    const rzpRes = await fetch('https://api.razorpay.com/v1/orders', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Basic ${btoa(`${rzpKeyId}:${rzpKeySecret}`)}`,
      },
      body: JSON.stringify({ amount: amountPaise, currency: 'INR', receipt: targetId }),
    });

    const rzpOrder = await rzpRes.json();
    if (!rzpRes.ok) {
      return new Response(JSON.stringify({ error: 'Payment gateway unavailable' }), { status: 502, headers: corsHeaders });
    }

    await adminClient.from('payments').insert({
      payer_id: user.id,
      order_id: targetType === 'order' ? targetId : null,
      booking_id: targetType === 'rental' ? targetId : null,
      gateway_order_id: rzpOrder.id,
      amount_paise: amountPaise,
      currency: 'INR',
      status: 'created',
    });

    return new Response(JSON.stringify({ gatewayOrderId: rzpOrder.id, amountPaise, currency: 'INR', keyId: rzpKeyId }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch {
    return new Response(JSON.stringify({ error: 'Server error' }), { status: 500, headers: corsHeaders });
  }
});
