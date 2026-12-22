export interface RazorpayCheckoutInput {
  keyId: string;
  orderId: string;
  amountPaise: number;
  currency: string;
  eventTitle: string;
  description: string;
  prefill?: {
    name?: string;
    email?: string;
  };
}

export interface RazorpayPaymentResult {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}

export function openRazorpayCheckout(input: RazorpayCheckoutInput): Promise<RazorpayPaymentResult> {
  return new Promise((resolve, reject) => {
    if (!window.Razorpay) {
      reject(new Error('Razorpay checkout script failed to load. Check your internet connection.'));
      return;
    }

    let settled = false;

    const rzp = new window.Razorpay({
      key: input.keyId,
      amount: input.amountPaise,
      currency: input.currency,
      name: 'EventPulse',
      description: `${input.eventTitle} — ${input.description}`,
      order_id: input.orderId,
      prefill: input.prefill,
      theme: {
        color: '#4f46e5',
      },
      handler: (response) => {
        settled = true;
        resolve(response);
      },
      modal: {
        ondismiss: () => {
          if (!settled) {
            reject(new Error('PAYMENT_CANCELLED'));
          }
        },
      },
    });

    rzp.on('payment.failed', (resp) => {
      if (!settled) {
        settled = true;
        reject(new Error(resp.error?.description || 'Payment failed'));
      }
    });

    rzp.open();
  });
}
