/**
 * Stripe webhook endpoint. Verifies the signature via the payments adapter
 * then logs the event type — add real handling (e.g. update order state)
 * below. Returns 204 on success so Stripe retries only on 5xx.
 *
 * Gated by `features.payments`. When the feature flag is off or Stripe
 * isn't configured, the endpoint 404s so there's no public attack surface.
 */

import { error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = async ({ request, locals }) => {
  if (!locals.features.payments) throw error(404);
  if (!locals.adapters.payments.isConfigured) throw error(404);

  const signature = request.headers.get('stripe-signature');
  if (!signature) throw error(400, 'Missing signature');

  const raw = await request.text();
  const { event, error: verifyError } = await locals.adapters.payments.verifyWebhook(
    raw,
    signature
  );

  if (verifyError || !event) {
    throw error(400, `Webhook verification failed: ${verifyError ?? 'unknown'}`);
  }

  const ev = event as { type: string; id: string };
  // TODO: branch on `ev.type` and act:
  //   - checkout.session.completed → fulfill order, send receipt, etc.
  //   - payment_intent.payment_failed → notify user
  //   - customer.subscription.updated → sync local subscription row
  console.info('[stripe] webhook received:', ev.type, ev.id);

  return new Response(null, { status: 204 });
};
