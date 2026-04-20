<script lang="ts">
  import type { PageData } from './$types';
  import Seo from '$components/Seo.svelte';
  import PageBlocks from '$components/PageBlocks.svelte';

  let { data }: { data: PageData } = $props();
</script>

<Seo seo={data.seo} />

<section class="motion-fade-in flex flex-col gap-4 py-8">
  <h1 class="text-4xl font-semibold">{data.page.title}</h1>
  {#if data.page.summary}
    <p class="text-ink-muted max-w-prose text-lg">{data.page.summary}</p>
  {/if}
</section>

<PageBlocks blocks={data.page.blocks} />
