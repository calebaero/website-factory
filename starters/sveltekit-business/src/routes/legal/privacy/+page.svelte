<script lang="ts">
  import type { PageData } from './$types';
  import Seo from '$components/Seo.svelte';
  import Prose from '$components/Prose.svelte';

  let { data }: { data: PageData } = $props();
</script>

<Seo seo={data.seo} />

<section class="motion-fade-in flex flex-col gap-4 py-8">
  <h1 class="text-4xl font-semibold">Privacy Policy</h1>
  <p class="text-ink-muted max-w-prose text-lg">
    Replace this page with a privacy policy that matches [REPLACE_WITH_LEGAL_NAME]'s data-collection practices. The scaffolded copy is a placeholder, not legal advice.
  </p>
</section>

<Prose>
  <h2>What this placeholder covers</h2>
  <p>
    The starter kit ships a privacy placeholder at <code>/legal/privacy</code> so the footer link resolves and crawlers see a real page. Before launching to production, replace the contents of this route with a policy reviewed by counsel.
  </p>

  <h2>Information a typical small-business site collects</h2>
  <ul>
    <li>Contact form submissions — stored in the <code>inquiries</code> table and optionally emailed to [REPLACE_WITH_EMAIL].</li>
    <li>Server access logs, typically retained by the hosting platform.</li>
    <li>Anonymous, privacy-first analytics (only if <code>PUBLIC_ANALYTICS_SRC</code> is configured).</li>
  </ul>

  <h2>Retention &amp; requests</h2>
  <p>
    Inquiries are retained for the period defined in your record-retention policy. Visitors can request access to or deletion of their data by writing to [REPLACE_WITH_EMAIL].
  </p>

  <h2>Third-party services</h2>
  <p>
    If you enable payments, Stripe processes card data on their own infrastructure — see their privacy notice. If you enable authentication, Supabase stores the minimum required identity claims.
  </p>

  <h2>Questions</h2>
  <p>
    Contact [REPLACE_WITH_BUSINESS_NAME] at [REPLACE_WITH_EMAIL] with any privacy questions.
  </p>
</Prose>
