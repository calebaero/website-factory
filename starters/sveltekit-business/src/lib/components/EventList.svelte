<script lang="ts">
  import type { Event } from '$domain/models';
  import EventCard from './EventCard.svelte';

  let {
    events,
    emptyLabel = 'No upcoming events right now — check back soon.',
    locale = 'en-US'
  }: { events: Event[]; emptyLabel?: string; locale?: string } = $props();
</script>

{#if events.length === 0}
  <p class="text-ink-muted surface-card px-5 py-6 text-sm">{emptyLabel}</p>
{:else}
  <ul class="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
    {#each events as event (event.id)}
      <li><EventCard {event} {locale} /></li>
    {/each}
  </ul>
{/if}
