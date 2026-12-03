/*
 * Copyright 2026 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *      https://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 *
 * Modified for a2ui-solid.
 */

import solid from '@solidjs/vite-plugin';
import {defineConfig, lazyPlugins} from 'vite-plus';

export default defineConfig({
  plugins: lazyPlugins(() => [
    // Start mode with client rendering: the app renders in the browser, and the
    // plugin serves the page shell and the agent's server function (./src/agent.ts).
    solid({start: {app: './src/root.tsx'}, serverFunctions: true}),
  ]),
  server: {
    // The examples live in upstream/catalogs/, copied from the A2UI repository.
    fs: {allow: ['..']},
  },
});
