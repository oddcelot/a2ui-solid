import solid from '@solidjs/vite-plugin';
import {defineConfig} from 'vite-plus';

export default defineConfig({
  // Start mode, client rendering: the app only renders in the browser (the basic
  // catalog's elements are browser-only), and the plugin serves the server functions.
  plugins: [solid({start: true, serverFunctions: true})],
  server: {
    // The agent reads the examples in upstream/catalogs/.
    fs: {allow: ['../..']},
  },
});
