/**
 * Runtime helpers for the public contact form.
 *
 * The form is an HTML-first progressive-enhancement pattern:
 *   - Works without JS (POSTs to PUBLIC_CONTACT_ENDPOINT).
 *   - A tiny inline script upgrades submit to fetch+JSON and shows a result.
 *   - Honeypot and minimum-fill-time mitigate bot spam without needing a server.
 *
 * This file only exposes utilities the layout/script use; it does NOT render
 * the form. The form itself lives in src/components/ContactForm.astro.
 */

export const HONEYPOT_FIELD = 'company_website_do_not_fill';
export const TIMESTAMP_FIELD = '_started_at';
export const MIN_FILL_TIME_MS = 1800;

export interface ContactFormResult {
  ok: boolean;
  message: string;
}

/**
 * Validate the synthetic anti-spam inputs on the client before POSTing.
 * Returns null when the submission looks legitimate, or a failure reason string.
 */
export function validateSpamInputs(formData: FormData): string | null {
  const honeypot = String(formData.get(HONEYPOT_FIELD) ?? '');
  if (honeypot.trim().length > 0) return 'honeypot-triggered';

  const started = Number(formData.get(TIMESTAMP_FIELD) ?? '0');
  if (!Number.isFinite(started) || started <= 0) return 'missing-timestamp';
  const elapsed = Date.now() - started;
  if (elapsed < MIN_FILL_TIME_MS) return 'submitted-too-fast';

  return null;
}

export function endpointUrl(): string | null {
  const value = import.meta.env.PUBLIC_CONTACT_ENDPOINT;
  if (!value || typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}
