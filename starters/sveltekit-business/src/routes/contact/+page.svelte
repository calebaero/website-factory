<script lang="ts">
  import type { PageData } from './$types';
  import Seo from '$components/Seo.svelte';
  import InquiryForm from '$components/InquiryForm.svelte';

  let { data }: { data: PageData } = $props();
</script>

<Seo seo={data.seo} />

<section class="motion-fade-in flex flex-col gap-6 py-8">
  <header class="flex flex-col gap-3">
    <h1 class="text-4xl font-semibold">Contact us</h1>
    <p class="text-ink-muted max-w-prose text-lg">
      Send a note and we’ll reply within a couple of business days. Prefer email? Write to
      <a href={`mailto:${data.site.contact.email}`}>{data.site.contact.email}</a>.
    </p>
  </header>

  <div class="max-w-xl">
    <InquiryForm />
  </div>
</section>
