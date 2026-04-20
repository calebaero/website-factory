<script lang="ts">
  import type { PageBlock } from '$domain/models';
  import Button from './Button.svelte';
  import Prose from './Prose.svelte';

  let { blocks }: { blocks: PageBlock[] } = $props();

  /**
   * Minimal markdown → HTML for prose blocks. Intentionally narrow: we only
   * render paragraphs separated by blank lines and escape angle brackets to
   * avoid accidental HTML injection from untrusted CMS input. Richer content
   * should flow through a dedicated markdown pipeline (e.g. markdown-it) set
   * up at scaffold time.
   */
  function renderProse(markdown: string): string {
    const escaped = markdown.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    return escaped
      .split(/\n{2,}/)
      .map((para) => `<p>${para.replace(/\n/g, '<br />')}</p>`)
      .join('\n');
  }
</script>

<div class="flex flex-col gap-10">
  {#each blocks as block, i (i)}
    {#if block.kind === 'prose'}
      <Prose>
        {@html renderProse(block.markdown)}
      </Prose>
    {:else if block.kind === 'cta'}
      <div class="surface-card flex flex-col gap-3 p-6 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 class="text-xl font-semibold">{block.heading}</h2>
          {#if block.body}<p class="text-ink-muted mt-1 text-sm">{block.body}</p>{/if}
        </div>
        <Button href={block.href} variant="accent">{block.label}</Button>
      </div>
    {:else if block.kind === 'image'}
      <figure class="flex flex-col gap-2">
        <img src={block.src} alt={block.alt} class="w-full rounded-xl" loading="lazy" />
        {#if block.caption}
          <figcaption class="text-ink-muted text-sm">{block.caption}</figcaption>
        {/if}
      </figure>
    {:else if block.kind === 'faq'}
      <div class="flex flex-col gap-3">
        {#each block.items as item, idx (idx)}
          <details class="surface-card p-5">
            <summary class="text-ink cursor-pointer font-semibold">{item.question}</summary>
            <p class="text-ink-muted mt-3 text-sm">{item.answer}</p>
          </details>
        {/each}
      </div>
    {/if}
  {/each}
</div>
