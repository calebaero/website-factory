<script lang="ts">
  import type { ActionData, PageData } from './$types';
  import Seo from '$components/Seo.svelte';

  let { data, form }: { data: PageData; form: ActionData } = $props();
</script>

<Seo seo={data.seo} />

<section class="motion-fade-in mx-auto flex max-w-md flex-col gap-4 py-8">
  <h1 class="text-3xl font-semibold">Sign in</h1>
  <p class="text-ink-muted">
    Enter your email and we’ll send a magic link. No password required.
  </p>

  {#if form && 'sent' in form && form.sent}
    <div class="surface-card p-4 text-sm">
      We sent a sign-in link to <strong>{form.email}</strong>. Click it from the same browser to finish signing in.
    </div>
  {:else}
    <form method="POST" class="flex flex-col gap-4">
      <label class="flex flex-col gap-1 text-sm">
        <span class="text-ink font-medium">Email</span>
        <input type="email" name="email" required maxlength="254" class="field-base" />
      </label>

      {#if form && 'error' in form && form.error}
        <p class="text-accent text-sm">{form.error}</p>
      {/if}

      <button type="submit" class="button-base button-primary">Send magic link</button>
    </form>
  {/if}
</section>
