import solid from '@solidjs/vite-plugin';
import {defineConfig, lazyPlugins} from 'vite-plus';

const ENTRY = {
  'index': 'src/index.ts',
  'v0_9/index': 'src/v0_9/index.ts',
  'v0_9/basic_catalog/index': 'src/v0_9/basic_catalog/index.ts',
  'catalogs/basic/v1': 'src/catalogs/basic/v1.ts',
};

export default defineConfig(({mode}) => ({
  plugins: lazyPlugins(() => [solid()]),
  resolve: {
    // Tests run on Solid's development build, which reports its diagnostics.
    conditions: mode === 'test' ? ['browser', 'development'] : ['browser'],
  },
  // `vp pack` builds the package. Dependencies and peer dependencies stay external.
  pack: [
    // The compiled build (`default` condition) and the type declarations.
    {
      entry: ENTRY,
      outDir: 'dist',
      clean: false,
      format: 'esm',
      platform: 'browser',
      sourcemap: true,
      dts: true,
      plugins: [solid()],
    },
    // The server build (`node` condition): compiled to Solid's SSR output, with
    // hydration keys, for code that runs in Node without Solid's compiler (a
    // test runner, or server rendering without the Vite plugin). The browser
    // build would call client-only APIs at import there.
    {
      entry: ENTRY,
      outDir: 'dist/server',
      clean: false,
      format: 'esm',
      platform: 'node',
      sourcemap: true,
      dts: false,
      plugins: [solid({solid: {generate: 'ssr', hydratable: true}})],
    },
    // The uncompiled build for Solid's `solid` condition: one module per source
    // file with the JSX kept, so the app's Solid compiler builds it.
    {
      entry: ['src/**/*.ts', 'src/**/*.tsx'],
      outDir: 'dist/source',
      clean: false,
      format: 'esm',
      platform: 'browser',
      unbundle: true,
      dts: false,
      outExtensions: () => ({js: '.jsx'}),
    },
  ],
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
