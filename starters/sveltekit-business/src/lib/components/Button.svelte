<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { HTMLAnchorAttributes, HTMLButtonAttributes } from 'svelte/elements';

  type Variant = 'primary' | 'accent' | 'ghost';
  type Size = 'sm' | 'md' | 'lg';

  type BaseProps = {
    variant?: Variant;
    size?: Size;
    children?: Snippet;
  };

  type AnchorProps = BaseProps & HTMLAnchorAttributes & { href: string };
  type ButtonProps = BaseProps & HTMLButtonAttributes & { href?: undefined };

  let props: AnchorProps | ButtonProps = $props();

  const variantClass = $derived(
    props.variant === 'accent'
      ? 'button-accent'
      : props.variant === 'ghost'
        ? 'button-ghost'
        : 'button-primary'
  );

  const sizeClass = $derived(
    props.size === 'sm'
      ? 'px-3 py-1.5 text-sm'
      : props.size === 'lg'
        ? 'px-6 py-3 text-base'
        : 'px-4 py-2 text-sm'
  );
</script>

{#if 'href' in props && props.href}
  <a
    {...props as HTMLAnchorAttributes}
    class={`button-base ${variantClass} ${sizeClass} ${props.class ?? ''}`}
  >
    {@render props.children?.()}
  </a>
{:else}
  <button
    {...props as HTMLButtonAttributes}
    class={`button-base ${variantClass} ${sizeClass} ${props.class ?? ''}`}
  >
    {@render props.children?.()}
  </button>
{/if}
