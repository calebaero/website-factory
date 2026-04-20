<script lang="ts">
  import type { Event } from '$domain/models';

  let { event, locale = 'en-US' }: { event: Event; locale?: string } = $props();

  const dateFormatter = new Intl.DateTimeFormat(locale, {
    dateStyle: 'full',
    timeStyle: 'short'
  });

  const endTimeFormatter = new Intl.DateTimeFormat(locale, { timeStyle: 'short' });

  const start = $derived(new Date(event.startsAt));
  const end = $derived(event.endsAt ? new Date(event.endsAt) : null);
  const sameDay = $derived(
    end !== null &&
      start.getFullYear() === end.getFullYear() &&
      start.getMonth() === end.getMonth() &&
      start.getDate() === end.getDate()
  );
</script>

<dl class="text-ink-muted grid gap-2 text-sm sm:grid-cols-[auto_1fr] sm:gap-x-4">
  <dt class="text-ink-subtle font-medium">When</dt>
  <dd>
    <time datetime={event.startsAt}>{dateFormatter.format(start)}</time>
    {#if end && sameDay}
      – <time datetime={event.endsAt}>{endTimeFormatter.format(end)}</time>
    {:else if end}
      – <time datetime={event.endsAt}>{dateFormatter.format(end)}</time>
    {/if}
  </dd>

  {#if event.venueName || event.venueAddress}
    <dt class="text-ink-subtle font-medium">Where</dt>
    <dd>
      {#if event.venueName}<span>{event.venueName}</span>{/if}
      {#if event.venueName && event.venueAddress}<br />{/if}
      {#if event.venueAddress}<span>{event.venueAddress}</span>{/if}
    </dd>
  {/if}

  {#if event.priceLabel}
    <dt class="text-ink-subtle font-medium">Price</dt>
    <dd>{event.priceLabel}</dd>
  {/if}

  {#if event.status !== 'scheduled'}
    <dt class="text-ink-subtle font-medium">Status</dt>
    <dd class="capitalize">{event.status.replace('-', ' ')}</dd>
  {/if}
</dl>
