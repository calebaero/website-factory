/**
 * PaymentsAdapter — extension point for selling tickets or listings.
 *
 * Default implementation wraps Stripe Checkout (hosted payment page). When
 * `features.payments = false` a no-op adapter is injected; routes that try
 * to create a session receive `error: 'adapter-not-configured'` and can
 * render a "Payments are not enabled" state.
 *
 * The adapter is intentionally minimal — the full Stripe API is available
 * via the Stripe SDK for anything richer (subscriptions, connect, etc).
 * These methods cover the 80% path: one-time Checkout session + webhook
 * signature verification.
 */

export type PaymentsKind = 'stripe' | 'noop' | string;

export interface CheckoutLineItem {
  /** Stripe price id, OR a price_data object serialized as JSON. */
  priceId: string;
  quantity: number;
}

export interface CreateCheckoutSessionInput {
  items: CheckoutLineItem[];
  /** Success URL. `{CHECKOUT_SESSION_ID}` is expanded by Stripe. */
  successUrl: string;
  cancelUrl: string;
  /** Optional buyer email to prefill. */
  customerEmail?: string;
  /** Opaque metadata persisted on the Checkout Session (e.g. event.id). */
  metadata?: Record<string, string>;
  /** "payment" for one-off, "subscription" for recurring. Default: payment. */
  mode?: 'payment' | 'subscription';
}

export interface CheckoutSessionResult {
  /** URL the buyer is redirected to. Null if creation failed. */
  url: string | null;
  /** Stripe session id. Null if creation failed. */
  id: string | null;
  error: string | null;
}

export interface WebhookVerificationResult {
  /** Stripe event object after signature verification. Null on failure. */
  event: unknown;
  error: string | null;
}

export interface PaymentsAdapter {
  readonly kind: PaymentsKind;
  readonly isConfigured: boolean;

  createCheckoutSession(input: CreateCheckoutSessionInput): Promise<CheckoutSessionResult>;

  /**
   * Verify the Stripe-Signature header and return the parsed event. Each
   * webhook route should call this before acting on the payload.
   */
  verifyWebhook(rawBody: string, signatureHeader: string): Promise<WebhookVerificationResult>;
}
