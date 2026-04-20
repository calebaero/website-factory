<script lang="ts">
  import type { Listing } from '$domain/models';
  let { listing }: { listing: Listing } = $props();
</script>

<article class="surface-card motion-rise flex flex-col gap-3 overflow-hidden p-0">
  {#if listing.heroImageUrl}
    <a href={`/listings/${listing.slug}`} class="block overflow-hidden" aria-hidden="true" tabindex="-1">
      <img
        src={listing.heroImageUrl}
        alt=""
        class="aspect-[4/3] w-full object-cover"
        loading="lazy"
      />
    </a>
  {/if}

  <div class="flex flex-1 flex-col gap-2 p-5">
    {#if listing.category}
      <p class="text-ink-muted text-xs font-medium tracking-wide uppercase">
        {listing.category}
      </p>
    {/if}

    <h3 class="text-xl leading-tight font-semibold">
      <a href={`/listings/${listing.slug}`}>{listing.title}</a>
    </h3>

    {#if listing.summary}
      <p class="text-ink-muted text-sm">{listing.summary}</p>
    {/if}

    <div
      class="text-ink-subtle mt-auto flex flex-wrap items-center justify-between gap-2 pt-3 text-sm"
    >
      {#if listing.priceLabel}
        <span class="text-ink font-medium">{listing.priceLabel}</span>
      {/if}
      {#if listing.location}
        <span>{listing.location}</span>
      {/if}
      {#if listing.status !== 'available'}
        <span class="text-accent text-xs capitalize">{listing.status}</span>
      {/if}
    </div>
  </div>
</article>
