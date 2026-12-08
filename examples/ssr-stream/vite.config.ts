import {createRequire} from 'node:module';
import {cloudflare} from '@cloudflare/vite-plugin';
import solid from '@solidjs/vite-plugin';
import {defineConfig, lazyPlugins, type Plugin} from 'vite-plus';

const LIT_PACKAGES = /^(lit|lit-html|lit-element|@lit\/reactive-element|@lit\/context)(\/|$)/;

/**
 * On the server, resolves Lit to its Node build. web_core's basic catalog
 * module defines Lit elements at import; Lit's browser build reads `document`
 * at import, while its Node build runs without a DOM. The Worker environment
 * would otherwise pick the browser build.
 */
function litNodeBuild(): Plugin {
  return {
    name: 'lit-node-build',
    enforce: 'pre',
    applyToEnvironment: environment => environment.name === 'ssr',
    resolveId(id, importer) {
      if (!importer || !LIT_PACKAGES.test(id)) return null;
      // Node's resolver applies the `node` export condition.
      return createRequire(importer).resolve(id);
    },
  };
}

export default defineConfig({
  plugins: lazyPlugins(() => [
    litNodeBuild(),
    // SSR start mode: the server streams the rendered page, the browser hydrates it.
    solid({start: {app: './src/root.tsx', serverSetup: './src/server-setup.ts'}, ssr: true}),
    // Solid's server environment runs as a Cloudflare Worker, in dev too.
    cloudflare({viteEnvironment: {name: 'ssr'}}),
  ]),
  environments: {
    ssr: {
      // Not pre-bundled on the server, so litNodeBuild() resolves the Lit they import.
      optimizeDeps: {
        exclude: [
          '@a2ui/web_core',
          'lit',
          'lit-html',
          'lit-element',
          '@lit/reactive-element',
          '@lit/context',
        ],
        // web_core's CommonJS dependencies still need converting.
        include: ['@a2ui/web_core > validate-color'],
      },
    },
  },
  server: {
    // The example messages live in upstream/catalogs/.
    fs: {allow: ['../..']},
  },
});
