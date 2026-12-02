import solid from '@solidjs/vite-plugin';
import {defineConfig} from 'vitest/config';

/** Packages the compiled bundle must import, never inline. */
const EXTERNAL = [/^solid-js(\/|$)/, /^@solidjs\//, /^@a2ui\/web_core(\/|$)/, /^zod(\/|$)/];

export default defineConfig(({mode}) => ({
  plugins: [solid()],
  resolve: {
    // Tests run on Solid's development build, which reports its diagnostics.
    conditions: mode === 'test' ? ['browser', 'development'] : ['browser'],
  },
  build: {
    outDir: 'dist',
    emptyOutDir: false,
    sourcemap: true,
    lib: {
      entry: {
        'index': 'src/index.ts',
        'v0_9/index': 'src/v0_9/index.ts',
      },
      formats: ['es'],
    },
    rolldownOptions: {
      external: id => EXTERNAL.some(pattern => pattern.test(id)),
      output: {
        chunkFileNames: 'chunks/[name]-[hash].js',
      },
    },
  },
  test: {
    globals: true,
    environment: 'jsdom',
    include: ['tests/**/*.test.{ts,tsx}'],
    server: {
      deps: {
        // Compile Solid's own packages with the browser build, not the server build Node picks.
        inline: [/solid-js/, /@solidjs\//],
      },
    },
  },
}));
