type PaymentSettings = {
  ENVIRONMENT?: string;
  PAYSTACK_SECRET_KEY?: string;
  PAYSTACK_WEBHOOK_SECRET?: string;
};

// The current webhook handler verifies Paystack's x-paystack-signature
// with the matching integration secret. Never send a staging payment live.
export function studentCheckoutReady(settings: PaymentSettings) {
  const key = settings.PAYSTACK_SECRET_KEY;
  const prefix = settings.ENVIRONMENT === 'production' ? 'sk_live_' : 'sk_test_';
  return Boolean(key && key.startsWith(prefix) && key.length > prefix.length &&
    key === settings.PAYSTACK_WEBHOOK_SECRET);
}
