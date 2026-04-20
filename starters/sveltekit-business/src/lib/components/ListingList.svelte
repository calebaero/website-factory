<script lang="ts">
  import type { Listing } from '$domain/models';
  import ListingCard from './ListingCard.svelte';

  let {
    listings,
    emptyLabel = 'No listings are available right now.'
  }: { listings: Listing[]; emptyLabel?: string } = $props();
</script>

{#if listings.length === 0}
  <p class="text-ink-muted surface-card px-5 py-6 text-sm">{emptyLabel}</p>
{:else}
  <ul class="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
    {#each listings as listing (listing.id)}
      <li><ListingCard {listing} /></li>
    {/each}
  </ul>
{/if}
