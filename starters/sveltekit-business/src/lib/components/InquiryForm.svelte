<script lang="ts">
  import { HONEYPOT_FIELD, TIMESTAMP_FIELD, type InquiryResult } from '$lib/forms';
  import Button from './Button.svelte';

  /**
   * Progressively enhanced inquiry form. Works without JS — POSTs to the
   * SvelteKit form action at `/contact`. When JS is available, submit is
   * intercepted and sent as JSON to the same action, so the user stays on
   * the page and sees an inline success/error message.
   */

  type Props = {
    action?: string;
    /** Tag for where the inquiry originated (e.g. "event", "listing"). */
    source?: string;
    sourceId?: string;
    /** Prefill the subject field (e.g. with the event title). */
    defaultSubject?: string;
    submitLabel?: string;
    successMessage?: string;
  };

  let {
    action = '/contact',
    source,
    sourceId,
    defaultSubject,
    submitLabel = 'Send message',
    successMessage = 'Thanks — we received your message and will be in touch.'
  }: Props = $props();

  let state = $state<'idle' | 'submitting' | 'ok' | 'error'>('idle');
  let errorMessage = $state<string>('');
  let startedAt = $state<number>(0);

  $effect(() => {
    startedAt = Date.now();
  });

  async function onSubmit(event: SubmitEvent) {
    // Let no-JS submit fall through if JS is unavailable — this handler only
    // runs when JS is loaded, in which case we hijack the submit.
    event.preventDefault();
    const form = event.target as HTMLFormElement;
    const data = new FormData(form);

    state = 'submitting';
    errorMessage = '';

    try {
      const res = await fetch(form.action, {
        method: 'POST',
        body: data,
        headers: { accept: 'application/json' }
      });
      const payload = (await res.json().catch(() => null)) as InquiryResult | null;

      if (payload?.ok) {
        state = 'ok';
        form.reset();
        startedAt = Date.now();
      } else {
        state = 'error';
        errorMessage = payload?.message ?? 'Something went wrong. Please try again.';
      }
    } catch {
      state = 'error';
      errorMessage = 'Network error — please try again in a moment.';
    }
  }
</script>

<form
  method="POST"
  {action}
  class="flex flex-col gap-4"
  novalidate
  aria-describedby="inquiry-form-status"
  onsubmit={onSubmit}
>
  <!-- Spam traps — honeypot visually hidden, timestamp filled on mount. -->
  <input
    type="text"
    name={HONEYPOT_FIELD}
    tabindex="-1"
    autocomplete="off"
    aria-hidden="true"
    class="visually-hidden"
  />
  <input type="hidden" name={TIMESTAMP_FIELD} value={startedAt} />

  {#if source}<input type="hidden" name="source" value={source} />{/if}
  {#if sourceId}<input type="hidden" name="sourceId" value={sourceId} />{/if}

  <label class="flex flex-col gap-1 text-sm">
    <span class="text-ink font-medium">Name</span>
    <input type="text" name="name" required maxlength="120" class="field-base" />
  </label>

  <label class="flex flex-col gap-1 text-sm">
    <span class="text-ink font-medium">Email</span>
    <input type="email" name="email" required maxlength="254" class="field-base" />
  </label>

  <label class="flex flex-col gap-1 text-sm">
    <span class="text-ink font-medium">Phone <span class="text-ink-muted">(optional)</span></span>
    <input type="tel" name="phone" maxlength="40" class="field-base" />
  </label>

  <label class="flex flex-col gap-1 text-sm">
    <span class="text-ink font-medium">Subject</span>
    <input
      type="text"
      name="subject"
      maxlength="160"
      class="field-base"
      value={defaultSubject ?? ''}
    />
  </label>

  <label class="flex flex-col gap-1 text-sm">
    <span class="text-ink font-medium">Message</span>
    <textarea
      name="message"
      required
      minlength="10"
      maxlength="4000"
      rows="6"
      class="field-base resize-y"
    ></textarea>
  </label>

  <div class="flex items-center gap-4">
    <Button type="submit" disabled={state === 'submitting'}>
      {state === 'submitting' ? 'Sending…' : submitLabel}
    </Button>

    <p id="inquiry-form-status" role="status" class="text-sm" aria-live="polite">
      {#if state === 'ok'}
        <span class="text-ink font-medium">{successMessage}</span>
      {:else if state === 'error'}
        <span class="text-accent">{errorMessage}</span>
      {/if}
    </p>
  </div>
</form>
