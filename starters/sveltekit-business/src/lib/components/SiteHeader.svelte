<script lang="ts">
  import type { SiteProfile } from '$lib/site';
  import type { FeatureFlags } from '$lib/features';
  import { featureNavFilter } from '$lib/features';

  let {
    site,
    features,
    pathname
  }: { site: SiteProfile; features: FeatureFlags; pathname: string } = $props();

  const navLinks = $derived(site.nav.primary.filter(featureNavFilter(features)));

  const isActive = (href: string): boolean => {
    if (href === '/') return pathname === '/';
    return pathname === href || pathname.startsWith(`${href}/`);
  };
</script>

<header class="border-surface-border bg-surface sticky top-0 z-30 border-b backdrop-blur">
  <div class="container-page flex h-16 items-center justify-between gap-6">
    <a href="/" class="text-ink flex items-center gap-2 font-semibold no-underline">
      <img src={site.business.logo.light} alt={site.business.logo.alt} class="h-7 w-auto" />
      <span class="text-base">{site.business.name}</span>
    </a>

    <nav aria-label="Primary" class="hidden items-center gap-6 md:flex">
      {#each navLinks as link (link.href)}
        <a
          href={link.href}
          class="text-ink-subtle hover:text-ink text-sm no-underline transition-colors"
          class:is-active={isActive(link.href)}
          aria-current={isActive(link.href) ? 'page' : undefined}
        >
          {link.label}
        </a>
      {/each}
      {#if site.cta.primary}
        <a href={site.cta.primary.href} class="button-base button-primary text-sm">
          {site.cta.primary.label}
        </a>
      {/if}
    </nav>

    <details class="md:hidden">
      <summary
        class="border-surface-border text-ink-subtle hover:text-ink flex h-9 w-9 cursor-pointer items-center justify-center rounded-md border text-lg"
        aria-label="Toggle menu"
      >
        <span aria-hidden="true">≡</span>
      </summary>
      <nav
        aria-label="Primary mobile"
        class="border-surface-border bg-surface absolute right-4 mt-2 flex w-56 flex-col gap-1 rounded-md border p-3 shadow-lg"
      >
        {#each navLinks as link (link.href)}
          <a
            href={link.href}
            class="text-ink hover:bg-surface-alt rounded px-2 py-1.5 text-sm no-underline"
            class:is-active={isActive(link.href)}
          >
            {link.label}
          </a>
        {/each}
        {#if site.cta.primary}
          <a
            href={site.cta.primary.href}
            class="button-base button-primary mt-2 w-full justify-center text-sm"
          >
            {site.cta.primary.label}
          </a>
        {/if}
      </nav>
    </details>
  </div>
</header>

<style>
  .is-active {
    color: var(--color-ink);
    font-weight: 500;
  }
</style>
