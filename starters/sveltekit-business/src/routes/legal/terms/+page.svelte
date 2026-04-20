<script lang="ts">
  import type { PageData } from './$types';
  import Seo from '$components/Seo.svelte';
  import Prose from '$components/Prose.svelte';

  let { data }: { data: PageData } = $props();
</script>

<Seo seo={data.seo} />

<section class="motion-fade-in flex flex-col gap-4 py-8">
  <h1 class="text-4xl font-semibold">Terms of Service</h1>
  <p class="text-ink-muted max-w-prose text-lg">
    Replace this page with terms of service that match [REPLACE_WITH_LEGAL_NAME]'s offering. The scaffolded copy is a placeholder, not legal advice.
  </p>
</section>

<Prose>
  <h2>What this placeholder covers</h2>
  <p>
    The starter kit ships a terms placeholder at <code>/legal/terms</code> so the footer link resolves and crawlers see a real page. Before launching to production, replace the contents of this route with terms reviewed by counsel.
  </p>

  <h2>Using this site</h2>
  <p>
    By using [REPLACE_WITH_BUSINESS_NAME]'s website you agree to use it in good faith and not attempt to disrupt service, scrape bulk content, or circumvent access controls.
  </p>

  <h2>Intellectual property</h2>
  <p>
    Unless otherwise marked, site content, brand assets, and layout are the property of [REPLACE_WITH_LEGAL_NAME]. Third-party trademarks belong to their respective owners.
  </p>

  <h2>Payments</h2>
  <p>
    If payments are enabled, transactions are processed by Stripe and are subject to Stripe's terms in addition to these.
  </p>

  <h2>Limitation of liability</h2>
  <p>
    Content on this site is provided "as is" without warranty. To the extent permitted by law, [REPLACE_WITH_LEGAL_NAME] disclaims liability for indirect or consequential damages arising from use of the site.
  </p>

  <h2>Contact</h2>
  <p>
    Questions about these terms go to [REPLACE_WITH_EMAIL].
  </p>
</Prose>
