<script lang="ts">
  import type { PageData } from './$types';
  import Seo from '$components/Seo.svelte';
  import JsonLd from '$components/JsonLd.svelte';
  import EventMeta from '$components/EventMeta.svelte';
  import Button from '$components/Button.svelte';
  import InquiryForm from '$components/InquiryForm.svelte';

  let { data }: { data: PageData } = $props();
  const { event, site, features } = $derived(data);
</script>

<Seo seo={data.seo} />
<JsonLd data={data.schema} />
<JsonLd data={data.breadcrumb} />

<nav aria-label="Breadcrumb" class="text-ink-muted py-4 text-sm">
  <a href="/events">← All events</a>
</nav>

<article class="motion-fade-in flex flex-col gap-6">
  {#if event.heroImageUrl}
    <img
      src={event.heroImageUrl}
      alt=""
      class="aspect-[16/9] w-full rounded-xl object-cover"
    />
  {/if}

  <header class="flex flex-col gap-3">
    <h1 class="text-4xl font-semibold">{event.title}</h1>
    {#if event.summary}
      <p class="text-ink-muted max-w-prose text-lg">{event.summary}</p>
    {/if}
  </header>

  <EventMeta {event} locale={site.seo.locale} />

  {#if event.ticketUrl}
    <div>
      <Button href={event.ticketUrl} variant="accent" rel="noopener noreferrer" target="_blank">
        {event.priceLabel ? `Get tickets · ${event.priceLabel}` : 'Get tickets'}
      </Button>
    </div>
  {/if}

  {#if event.description}
    <div class="prose-page max-w-prose">
      {#each event.description.split(/\n{2,}/) as paragraph, i (i)}
        <p>{paragraph}</p>
      {/each}
    </div>
  {/if}

  {#if features.inquiries}
    <section class="mt-8 flex flex-col gap-4">
      <h2 class="text-2xl font-semibold">Questions about this event?</h2>
      <InquiryForm
        source="event"
        sourceId={event.id}
        defaultSubject={`Question about ${event.title}`}
      />
    </section>
  {/if}
</article>
