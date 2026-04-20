import adapter from '@sveltejs/adapter-auto';
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';

/** @type {import('@sveltejs/kit').Config} */
const config = {
  preprocess: vitePreprocess(),
  kit: {
    adapter: adapter(),
    alias: {
      $adapters: 'src/lib/server/adapters',
      $data: 'src/lib/server/data',
      $domain: 'src/lib/domain',
      $components: 'src/lib/components',
      $styles: 'src/lib/styles'
    },
    csrf: {
      checkOrigin: true
    }
  }
};

export default config;
