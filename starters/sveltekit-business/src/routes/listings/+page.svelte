<script lang="ts">
  import type { PageData } from './$types';
  import Seo from '$components/Seo.svelte';
  import ListingList from '$components/ListingList.svelte';

  let { data }: { data: PageData } = $props();
</script>

<Seo seo={data.seo} />

<section class="motion-fade-in flex flex-col gap-4 py-8">
  <h1 class="text-4xl font-semibold">Listings</h1>
  <p class="text-ink-muted max-w-prose">
    Our current offerings. Follow a listing for details and to get in touch.
  </p>
</section>

<ListingList listings={data.listings} />
