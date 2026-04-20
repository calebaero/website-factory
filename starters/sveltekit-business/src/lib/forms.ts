/**
 * Shared anti-spam helpers for the inquiry form. The form works without JS
 * (POSTs to a SvelteKit form action); a tiny inline script upgrades submit
 * to fetch+JSON on the client. Honeypot + minimum-fill-time mitigate bots.
 */

export const HONEYPOT_FIELD = 'company_website_do_not_fill';
export const TIMESTAMP_FIELD = '_started_at';
export const MIN_FILL_TIME_MS = 1800;

export interface InquiryResult {
  ok: boolean;
  message: string;
  /** Present when ok=false; machine-readable failure reason. */
  reason?:
    | 'honeypot-triggered'
    | 'submitted-too-fast'
    | 'missing-timestamp'
    | 'validation-error'
    | 'adapter-not-configured'
    | 'adapter-error';
}

/**
 * Validate spam-detector fields. Returns null when legit or a reason string.
 * Call this in the form action before validating the rest of the payload.
 */
export function validateSpamInputs(formData: FormData): InquiryResult['reason'] | null {
  const honeypot = String(formData.get(HONEYPOT_FIELD) ?? '');
  if (honeypot.trim().length > 0) return 'honeypot-triggered';

  const started = Number(formData.get(TIMESTAMP_FIELD) ?? '0');
  if (!Number.isFinite(started) || started <= 0) return 'missing-timestamp';
  const elapsed = Date.now() - started;
  if (elapsed < MIN_FILL_TIME_MS) return 'submitted-too-fast';

  return null;
}
