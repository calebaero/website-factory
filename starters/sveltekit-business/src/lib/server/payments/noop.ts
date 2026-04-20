/**
 * No-op PaymentsAdapter. Injected when `features.payments = false` or when
 * Stripe is not installed / not configured. Callers receive a structured
 * "not configured" result they can surface to the user cleanly.
 */

import type { PaymentsAdapter } from '$adapters/payments';

export const noopPayments: PaymentsAdapter = {
  kind: 'noop',
  isConfigured: false,

  async createCheckoutSession() {
    return { url: null, id: null, error: 'adapter-not-configured' };
  },

  async verifyWebhook() {
    return { event: null, error: 'adapter-not-configured' };
  }
};
