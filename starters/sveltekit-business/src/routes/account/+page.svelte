<script lang="ts">
  import type { PageData } from './$types';
  import Seo from '$components/Seo.svelte';

  let { data }: { data: PageData } = $props();
</script>

<Seo seo={data.seo} />

<section class="motion-fade-in flex flex-col gap-4 py-8">
  <h1 class="text-3xl font-semibold">Your account</h1>
  <p class="text-ink-muted">
    Signed in as <strong>{data.user?.email}</strong>.
  </p>

  <form method="POST" action="?/signout" class="mt-4">
    <button class="button-base button-ghost">Sign out</button>
  </form>
</section>
