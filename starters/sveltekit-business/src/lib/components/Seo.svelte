<script lang="ts">
  import type { PageSeo } from '$lib/seo';
  let { seo }: { seo: PageSeo } = $props();
</script>

<svelte:head>
  <title>{seo.title}</title>
  <meta name="description" content={seo.description} />
  <link rel="canonical" href={seo.canonical.toString()} />
  {#if seo.robots}
    <meta name="robots" content={seo.robots} />
  {/if}

  <meta property="og:title" content={seo.title} />
  <meta property="og:description" content={seo.description} />
  <meta property="og:url" content={seo.canonical.toString()} />
  <meta property="og:image" content={seo.ogImage.toString()} />
  <meta property="og:type" content={seo.ogType ?? 'website'} />
  {#if seo.locale}
    <meta property="og:locale" content={seo.locale} />
  {/if}

  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content={seo.title} />
  <meta name="twitter:description" content={seo.description} />
  <meta name="twitter:image" content={seo.ogImage.toString()} />
  {#if seo.twitterHandle}
    <meta name="twitter:site" content={seo.twitterHandle} />
  {/if}
</svelte:head>
