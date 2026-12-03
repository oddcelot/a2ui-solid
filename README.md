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
pnpm test        # unit and conformance tests
pnpm dev         # run the explorer
```

Lint and format settings live in the root `vite.config.ts`.

`patches/` holds a pnpm patch for `@a2ui/web_core` 0.17.0, used only inside this repository (the published package depends on stock `web_core`). It adds three changes that are not released upstream:

1. The fallback request from [a2ui-project/a2ui#4500](https://github.com/a2ui-project/a2ui/issues/4500), so skeletons show inside basic catalog containers.
2. Avatar and icon images keep their size in a Row, instead of shrinking into an oval.
3. Text and Image show a placeholder while the data they are bound to has not arrived. This is a trial for the playground's "Shell first" stream order and is not proposed upstream yet.

Remove each part once a `web_core` release includes it.

The playground is deployed at https://a2ui-solid-playground.oddcelot.workers.dev. That deployment serves static files only and predates the server source. Deploying the current playground needs a Worker that also runs the server function; that is not set up yet. Locally, `pnpm dev` runs both, and `pnpm build` writes the static client to `explorer/dist/client` and the server to `explorer/dist/server`.

## License

Apache 2.0. See [`LICENSE`](LICENSE).

Some files are copied or adapted from [a2ui-project/a2ui](https://github.com/a2ui-project/a2ui) (Apache 2.0). They keep their original copyright notice, and adapted files say so in their header.
