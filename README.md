# a2ui-solid

A [Solid 2](https://www.solidjs.com/) renderer for [A2UI](https://a2ui.org/) (Agent-to-User Interface). This is a community project, not maintained by the A2UI project.

The package is in [`packages/a2ui-solid`](packages/a2ui-solid). Its README covers installation, usage and how it works.

## Repository layout

1. `packages/a2ui-solid/`: the renderer, published to npm as `a2ui-solid`.
2. `explorer/`: a gallery of the A2UI basic catalog examples rendered with `a2ui-solid`.
3. `upstream/`: conformance suites and catalog files copied from the A2UI repository, used by the tests and the explorer. See [`upstream/README.md`](upstream/README.md).

## Development

Requires Node 22.12 or later and pnpm.

```bash
pnpm install
pnpm test        # unit and conformance tests
pnpm typecheck
pnpm lint
pnpm build
pnpm dev         # run the explorer
```

## License

Apache 2.0. See [`LICENSE`](LICENSE).

Some files are copied or adapted from [a2ui-project/a2ui](https://github.com/a2ui-project/a2ui) (Apache 2.0). They keep their original copyright notice, and adapted files say so in their header.
