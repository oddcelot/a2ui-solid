# a2ui-solid

A [Solid 2](https://www.solidjs.com/) renderer for [A2UI](https://a2ui.org/) (Agent-to-User Interface). This is a community project, not maintained by the A2UI project.

The package is in [`packages/a2ui-solid`](packages/a2ui-solid). Its README covers installation, usage and how it works.

## Repository layout

1. `packages/a2ui-solid/`: the renderer, published to npm as `a2ui-solid`.
2. `explorer/`: the playground, a gallery of the A2UI basic catalog examples rendered with `a2ui-solid`. It streams an example's messages either with timers in the browser, or from a mock agent on the server through a Solid 2 server function (`explorer/src/agent.ts`). It uses `@solidjs/vite-plugin`'s start mode: the app renders in the browser, and the plugin serves the page and the server function.
3. `upstream/`: conformance suites and catalog files copied from the A2UI repository, used by the tests and the explorer. See [`upstream/README.md`](upstream/README.md).

## Development

The repository uses [Vite+](https://viteplus.dev/) (`vp`) for building, testing, linting and formatting, and pnpm as the package manager. It uses Node 26, set in `devEngines.runtime` in `package.json`; pnpm and Vite+ download it if needed.

```bash
pnpm install
pnpm build       # build the package and the explorer (the explorer's type check needs the package's types)
pnpm check       # format, lint and type check (`pnpm check:fix` fixes what it can)
pnpm test        # unit tests, and the conformance suites against both basic catalogs
pnpm dev         # run the explorer
```

Lint and format settings live in the root `vite.config.ts`.

The logos in `explorer/public/logos/` belong to their projects: the A2UI mark from the A2UI repository (`docs/site/src/assets`), and the Solid icon from Solid's brand assets (https://www.solidjs.com/media). This is a community project, not affiliated with either.

The playground renders the basic components with Solid. Its Design menu draws the same A2UI with web_core's Lit elements instead, in a shadcn/ui style (Kobalte's accessible parts for the inputs, buttons and tabs, with shadcn/ui's neutral theme in plain CSS), with Material Web's Material 3 components in a Material color scheme, or with Web Awesome's components in one of its free themes (`explorer/src/design-systems/`). The web component libraries load when their design system is first picked.

The playground runs as a Cloudflare Worker: static assets for the page, plus the Worker for the agent's server function (`explorer/wrangler.jsonc`, `explorer/src/worker.ts`). `@cloudflare/vite-plugin` runs the Worker in Cloudflare's runtime in `pnpm dev` and `vp preview` too. To deploy, run `pnpm build`, then `pnpm --filter a2ui-solid-explorer deploy`.

## License

Apache 2.0. See [`LICENSE`](LICENSE).

Some files are copied or adapted from [a2ui-project/a2ui](https://github.com/a2ui-project/a2ui) (Apache 2.0). They keep their original copyright notice, and adapted files say so in their header.
