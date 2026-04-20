<script lang="ts">
  import type { PageData } from './$types';
  import Seo from '$components/Seo.svelte';
  import JsonLd from '$components/JsonLd.svelte';
  import EventList from '$components/EventList.svelte';
  import ListingList from '$components/ListingList.svelte';
  import Button from '$components/Button.svelte';

  let { data }: { data: PageData } = $props();
</script>

<Seo seo={data.seo} />
<JsonLd data={data.orgSchema} />

<section class="motion-fade-in flex flex-col gap-6 py-10 md:py-16">
  <p class="text-ink-muted text-sm font-medium tracking-wide uppercase">
    {data.site.business.tagline}
  </p>
  <h1 class="text-4xl leading-tight font-semibold sm:text-5xl">
    {data.site.business.name}
  </h1>
  <p class="text-ink-muted max-w-prose text-lg">
    {data.site.business.shortDescription}
  </p>

  <div class="flex flex-wrap gap-3">
    {#if data.site.cta.primary}
      <Button href={data.site.cta.primary.href} variant="accent">
        {data.site.cta.primary.label}
      </Button>
    {/if}
    {#if data.site.cta.secondary}
      <Button href={data.site.cta.secondary.href} variant="ghost">
        {data.site.cta.secondary.label}
      </Button>
    {/if}
  </div>
</section>

{#if data.features.events && data.featuredEvents.length > 0}
  <section class="flex flex-col gap-5 py-8">
    <div class="flex items-baseline justify-between">
      <h2 class="text-2xl font-semibold">Upcoming events</h2>
      <a href="/events" class="text-sm">View all →</a>
    </div>
    <EventList events={data.featuredEvents} />
  </section>
{/if}

{#if data.features.listings && data.featuredListings.length > 0}
  <section class="flex flex-col gap-5 py-8">
    <div class="flex items-baseline justify-between">
      <h2 class="text-2xl font-semibold">Featured</h2>
      <a href="/listings" class="text-sm">Browse all →</a>
    </div>
    <ListingList listings={data.featuredListings} />
  </section>
{/if}
