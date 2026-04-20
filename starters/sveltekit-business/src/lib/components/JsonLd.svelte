<script lang="ts">
  /**
   * Emit a single JSON-LD <script> in <svelte:head>. Pass any object returned
   * by the helpers in `$lib/structured-data`. Null is silently ignored so
   * callers don't have to wrap every invocation in an {#if}.
   */
  let { data }: { data: Record<string, unknown> | null | undefined } = $props();
</script>

{#if data}
  <svelte:head>
    {@html `<script type="application/ld+json">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>`}
  </svelte:head>
{/if}
