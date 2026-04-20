<script lang="ts">
  import '../app.css';
  import { page } from '$app/stores';
  import type { Snippet } from 'svelte';
  import type { LayoutData } from './$types';
  import SiteHeader from '$components/SiteHeader.svelte';
  import SiteFooter from '$components/SiteFooter.svelte';

  let { data, children }: { data: LayoutData; children?: Snippet } = $props();
</script>

<a href="#main" class="skip-link">Skip to content</a>

<SiteHeader site={data.site} features={data.features} pathname={$page.url.pathname} />

<main id="main" class="container-page flex-1 py-10">
  {@render children?.()}
</main>

<SiteFooter site={data.site} features={data.features} />
