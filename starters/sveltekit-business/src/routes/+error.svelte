<script lang="ts">
  import { page } from '$app/stores';
</script>

<section class="motion-fade-in flex flex-col items-start gap-4 py-16">
  <p class="text-ink-muted text-sm font-medium tracking-wide uppercase">
    Error {$page.status}
  </p>
  <h1 class="text-3xl font-semibold">
    {$page.status === 404 ? "We couldn't find that page" : 'Something went wrong'}
  </h1>
  <p class="text-ink-muted max-w-prose">
    {$page.error?.message ?? 'Please try again, or head back to the homepage.'}
  </p>
  <a href="/" class="button-base button-primary">Back to home</a>
</section>
