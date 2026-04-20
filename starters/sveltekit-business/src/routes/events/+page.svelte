<script lang="ts">
  import type { PageData } from './$types';
  import Seo from '$components/Seo.svelte';
  import EventList from '$components/EventList.svelte';

  let { data }: { data: PageData } = $props();
</script>

<Seo seo={data.seo} />

<section class="motion-fade-in flex flex-col gap-4 py-8">
  <h1 class="text-4xl font-semibold">Upcoming events</h1>
  <p class="text-ink-muted max-w-prose">
    Browse what’s coming up. Tickets and RSVPs link through to each event page.
  </p>
</section>

<EventList events={data.events} />
