<script lang="ts">
  import type { PageData } from './$types';
  import Seo from '$components/Seo.svelte';
  import JsonLd from '$components/JsonLd.svelte';
  import InquiryForm from '$components/InquiryForm.svelte';

  let { data }: { data: PageData } = $props();
  const { listing, features } = $derived(data);
</script>

<Seo seo={data.seo} />
<JsonLd data={data.schema} />
<JsonLd data={data.breadcrumb} />

<nav aria-label="Breadcrumb" class="text-ink-muted py-4 text-sm">
  <a href="/listings">← All listings</a>
</nav>

<article class="motion-fade-in flex flex-col gap-6">
  {#if listing.heroImageUrl}
    <img src={listing.heroImageUrl} alt="" class="aspect-[4/3] w-full rounded-xl object-cover" />
  {/if}

  <header class="flex flex-col gap-3">
    {#if listing.category}
      <p class="text-ink-muted text-sm font-medium tracking-wide uppercase">
        {listing.category}
      </p>
    {/if}
    <h1 class="text-4xl font-semibold">{listing.title}</h1>
    {#if listing.summary}
      <p class="text-ink-muted max-w-prose text-lg">{listing.summary}</p>
    {/if}
  </header>

  <dl class="text-ink-muted grid gap-2 text-sm sm:grid-cols-[auto_1fr] sm:gap-x-4">
    {#if listing.priceLabel}
      <dt class="text-ink-subtle font-medium">Price</dt>
      <dd>{listing.priceLabel}</dd>
    {/if}
    {#if listing.location}
      <dt class="text-ink-subtle font-medium">Location</dt>
      <dd>{listing.location}</dd>
    {/if}
    {#if listing.status !== 'available'}
      <dt class="text-ink-subtle font-medium">Status</dt>
      <dd class="capitalize">{listing.status}</dd>
    {/if}
  </dl>

  {#if listing.description}
    <div class="prose-page max-w-prose">
      {#each listing.description.split(/\n{2,}/) as paragraph, i (i)}
        <p>{paragraph}</p>
      {/each}
    </div>
  {/if}

  {#if listing.gallery && listing.gallery.length > 0}
    <ul class="grid gap-3 sm:grid-cols-2">
      {#each listing.gallery as src (src)}
        <li><img {src} alt="" class="w-full rounded-lg" loading="lazy" /></li>
      {/each}
    </ul>
  {/if}

  {#if features.inquiries}
    <section class="mt-8 flex flex-col gap-4">
      <h2 class="text-2xl font-semibold">Ask about this listing</h2>
      <InquiryForm
        source="listing"
        sourceId={listing.id}
        defaultSubject={`Inquiry about ${listing.title}`}
      />
    </section>
  {/if}
</article>
