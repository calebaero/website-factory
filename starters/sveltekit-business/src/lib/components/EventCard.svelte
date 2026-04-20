<script lang="ts">
  import type { Event } from '$domain/models';

  let { event, locale = 'en-US' }: { event: Event; locale?: string } = $props();

  const dateFormatter = new Intl.DateTimeFormat(locale, {
    weekday: 'short',
    month: 'short',
    day: 'numeric'
  });
  const timeFormatter = new Intl.DateTimeFormat(locale, { timeStyle: 'short' });

  const start = $derived(new Date(event.startsAt));
</script>

<article class="surface-card motion-rise flex flex-col gap-3 p-5">
  {#if event.heroImageUrl}
    <a href={`/events/${event.slug}`} class="block overflow-hidden rounded-lg" aria-hidden="true" tabindex="-1">
      <img
        src={event.heroImageUrl}
        alt=""
        class="aspect-[16/9] w-full object-cover"
        loading="lazy"
      />
    </a>
  {/if}

  <p class="text-ink-muted text-xs font-medium tracking-wide uppercase">
    <time datetime={event.startsAt}>
      {dateFormatter.format(start)} · {timeFormatter.format(start)}
    </time>
    {#if event.status !== 'scheduled'}
      <span class="text-accent ml-2 capitalize">{event.status.replace('-', ' ')}</span>
    {/if}
  </p>

  <h3 class="text-xl leading-tight font-semibold">
    <a href={`/events/${event.slug}`}>{event.title}</a>
  </h3>

  {#if event.summary}
    <p class="text-ink-muted text-sm">{event.summary}</p>
  {/if}

  <div class="text-ink-subtle mt-auto flex flex-wrap gap-x-4 gap-y-1 pt-2 text-xs">
    {#if event.venueName}
      <span>{event.venueName}</span>
    {/if}
    {#if event.priceLabel}
      <span class="font-medium">{event.priceLabel}</span>
    {/if}
  </div>
</article>
