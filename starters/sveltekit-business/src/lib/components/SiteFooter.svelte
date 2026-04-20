<script lang="ts">
  import type { SiteProfile } from '$lib/site';
  import type { FeatureFlags } from '$lib/features';
  import { socialLinks, formattedAddress } from '$lib/site';
  import { featureNavFilter } from '$lib/features';

  let { site, features }: { site: SiteProfile; features: FeatureFlags } = $props();

  const year = new Date().getFullYear();
  const filter = featureNavFilter(features);
  const columns = $derived(
    site.nav.footer.columns.map((col) => ({
      ...col,
      links: col.links.filter(filter)
    }))
  );
  const socials = $derived(socialLinks(site));
</script>

<footer class="border-surface-border bg-surface-alt mt-16 border-t">
  <div class="container-page py-12">
    <div class="grid gap-8 md:grid-cols-4">
      <div>
        <p class="text-ink font-semibold">{site.business.name}</p>
        <p class="text-ink-muted mt-2 text-sm">{site.business.shortDescription}</p>
        <address class="text-ink-muted mt-4 text-sm not-italic">
          {formattedAddress(site)}
        </address>
        {#if site.contact.email}
          <p class="mt-2 text-sm">
            <a href={`mailto:${site.contact.email}`}>{site.contact.email}</a>
          </p>
        {/if}
        {#if site.contact.phone}
          <p class="text-sm">
            <a href={`tel:${site.contact.phone.replace(/[^0-9+]/g, '')}`}>{site.contact.phone}</a>
          </p>
        {/if}
      </div>

      {#each columns as column (column.heading)}
        <div>
          <p class="text-ink text-sm font-semibold tracking-wide uppercase">{column.heading}</p>
          <ul class="mt-3 space-y-2 text-sm">
            {#each column.links as link (link.href)}
              <li>
                <a
                  href={link.href}
                  rel={link.external ? 'noopener noreferrer' : undefined}
                  target={link.external ? '_blank' : undefined}
                >
                  {link.label}
                </a>
              </li>
            {/each}
          </ul>
        </div>
      {/each}
    </div>

    {#if socials.length > 0}
      <ul class="mt-10 flex flex-wrap gap-4">
        {#each socials as s (s.platform)}
          <li>
            <a
              href={s.url}
              class="text-ink-muted hover:text-ink text-sm"
              rel="noopener noreferrer"
              target="_blank"
            >
              {s.platform}
            </a>
          </li>
        {/each}
      </ul>
    {/if}

    <p class="text-ink-muted mt-10 text-xs">
      © {year} {site.business.legalName ?? site.business.name}. All rights reserved.
    </p>
  </div>
</footer>
