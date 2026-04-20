/**
 * Stripe-backed PaymentsAdapter.
 *
 * Dynamically imports the `stripe` package so the starter builds even when
 * Stripe isn't installed (it's an optional dependency). The factory checks
 * that import succeeds AND STRIPE_SECRET_KEY is present before returning a
 * configured adapter; otherwise callers fall back to the no-op.
 */

import type {
  PaymentsAdapter,
  CreateCheckoutSessionInput,
  CheckoutSessionResult,
  WebhookVerificationResult
} from '$adapters/payments';

export interface StripeAdapterDeps {
  secretKey: string;
  webhookSecret: string | undefined;
  /** Stripe API version to pin against. Update deliberately. */
  apiVersion?: string;
}

/**
 * Build a Stripe adapter. Returns null when the `stripe` package can't be
 * imported (opt-dep not installed) so the factory can fall back cleanly.
 */
export async function createStripeAdapter(
  deps: StripeAdapterDeps
): Promise<PaymentsAdapter | null> {
  let StripeModule: typeof import('stripe');
  try {
    StripeModule = await import('stripe');
  } catch {
    return null;
  }

  const Stripe = StripeModule.default ?? StripeModule;
  const client = new Stripe(deps.secretKey, {
    apiVersion: (deps.apiVersion ?? '2024-06-20') as never
  });

  return {
    kind: 'stripe',
    isConfigured: true,

    async createCheckoutSession(
      input: CreateCheckoutSessionInput
    ): Promise<CheckoutSessionResult> {
      try {
        const session = await client.checkout.sessions.create({
          mode: input.mode ?? 'payment',
          line_items: input.items.map((i) => ({
            price: i.priceId,
            quantity: i.quantity
          })),
          success_url: input.successUrl,
          cancel_url: input.cancelUrl,
          customer_email: input.customerEmail,
          metadata: input.metadata
        });
        return { url: session.url ?? null, id: session.id, error: null };
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'stripe-error';
        return { url: null, id: null, error: msg };
      }
    },

    async verifyWebhook(
      rawBody: string,
      signatureHeader: string
    ): Promise<WebhookVerificationResult> {
      if (!deps.webhookSecret) {
        return { event: null, error: 'webhook-secret-missing' };
      }
      try {
        const event = client.webhooks.constructEvent(
          rawBody,
          signatureHeader,
          deps.webhookSecret
        );
        return { event, error: null };
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'invalid-signature';
        return { event: null, error: msg };
      }
    }
  };
}
