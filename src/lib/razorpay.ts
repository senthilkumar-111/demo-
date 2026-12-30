import { isSupabaseConfigured, supabase } from './supabase';

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => { open: () => void };
  }
}

export function loadRazorpayScript(): Promise<boolean> {
  if (typeof window === 'undefined') return Promise.resolve(false);
  if (window.Razorpay) return Promise.resolve(true);

  return new Promise((resolve) => {
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export interface RazorpayInitResult {
  gatewayOrderId: string;
  amountPaise: number;
  currency: string;
  keyId: string;
}

export async function startRazorpayTestPayment(params: {
  targetType: 'order' | 'rental';
  targetId: string;
  onSuccess: () => void;
  onFailure: (message: string) => void;
}): Promise<void> {
  if (!isSupabaseConfigured) {
    params.onFailure('Supabase is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.');
    return;
  }

  const { data, error } = await supabase.functions.invoke('create-razorpay-order', {
    body: { targetType: params.targetType, targetId: params.targetId },
  });

  if (error || !data?.gatewayOrderId) {
    params.onFailure('Could not start Razorpay test payment. Ensure Edge Functions and test keys are deployed.');
    return;
  }

  const loaded = await loadRazorpayScript();
  if (!loaded || !window.Razorpay) {
    params.onFailure('Could not load Razorpay checkout script. Check your internet connection.');
    return;
  }

  const orderInfo = data as RazorpayInitResult;
  const rzp = new window.Razorpay({
    key: orderInfo.keyId,
    amount: orderInfo.amountPaise,
    currency: orderInfo.currency,
    name: 'AgriMart (Test Mode)',
    description: `${params.targetType === 'rental' ? 'Equipment Rental' : 'Order'} Payment`,
    order_id: orderInfo.gatewayOrderId,
    handler: async (response: {
      razorpay_order_id: string;
      razorpay_payment_id: string;
      razorpay_signature: string;
    }) => {
      const { data: verifyData, error: verifyErr } = await supabase.functions.invoke('verify-razorpay-payment', {
        body: response,
      });
      if (verifyErr || !verifyData?.verified) {
        params.onFailure('Payment signature verification failed. Contact support if money was debited.');
        return;
      }
      params.onSuccess();
    },
    modal: {
      ondismiss: () => {
        params.onFailure('Payment window closed before completion. You can retry within 30 minutes.');
      },
    },
  });

  rzp.open();
}
