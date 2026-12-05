import { defineConfig } from 'vitest/config';

// base relative : le même build fonctionne sur GitHub Pages (/abalofe/) et en local.
export default defineConfig({
  base: './',
  test: {
    include: ['tests/unit/**/*.test.ts'],
  },
});
