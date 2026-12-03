# Spike: server-rendered A2UI surfaces with out-of-order streaming

This spike renders an A2UI surface on the server with Solid's streaming SSR, while the agent's messages are still arriving, and hydrates it in the browser. It runs as a Cloudflare Worker, like the playground.

```bash
pnpm --filter a2ui-solid-ssr-stream dev   # prints the local URL; add -- --port 5190 to pick one
```

The page plays one of the v1.0 examples into a `MessageProcessor` on the server, with the playground's stream orders and pacing (`?example=user-profile&order=shuffled-components&pace=steady`).

## How it works

`A2uiStreamedSurface` (experimental, in `a2ui-solid`) renders the surface inline: every node is part of the surface's Solid tree, with its host element written as markup, instead of a custom element that renders itself. The server and the hydrating browser render the same tree.

On the server, each child position waits in its own `<Loading>` until its component has arrived and the data its props are bound to has a value. Solid's streaming renderer sends the page shell at once and each part's HTML as soon as that part is ready, in whatever order that is. The components' CSS (`basicCatalogStyles()`, `skeletonStyles()`) is in the page's head, so the HTML is styled as it arrives.

Each part's async value is the list of A2UI messages processed when it became ready. Solid serializes it with the part. While hydrating, the browser replays those messages into its own processor before it claims the part's HTML, so its state matches what the server rendered, and the surface is live afterwards.

## What works

- **Server rendering in the Worker.** web_core's basic catalog module defines Lit elements at import. Two settings in this app make it load in workerd: `src/server-setup.ts` installs Lit's server DOM shim (`HTMLElement`, `Element`), and `vite.config.ts` resolves Lit to its Node build on the server.
- **Out-of-order streaming.** With `order=shell` and `pace=steady`, the shell goes out at about 30 ms, the structure at about 0.4 s, then each value as its data arrives (one part every ~350 ms). With `order=shuffled-components`, nothing renders until the root component arrives, then containers stream with skeletons for children that have not arrived, which fill in later.
- **Hydration when components arrive together** (`order=shell`): the browser hydrates every part with no hydration key misses and no unclaimed nodes, ends with the complete surface, and the rest of the page is interactive.

## What does not work yet

- **Hydration when children arrive after their parent** (`components`, `shuffled-components`, `build`): parts nested in an already-hydrated part are not taken over. The final page keeps skeletons, or shows placeholders where the server sent values. The server's HTML is correct; the hand-over is not. Removing the final message batch (`FinalBatch`) makes it worse (nothing after the root hydrates), so the cause is in how nested streamed boundaries hydrate, not in that boundary. Next step: a minimal Solid 2 reproduction of nested `<Loading>` parts whose async values resolve after their parent has hydrated.
- **The browser takes over parts late.** Even with `order=shell`, the browser swaps most parts in around the end of the stream, although the server sent them earlier.
- **While hydrating, Solid mirrors of web_core state hold their writes** (`fromA2uiSignal(..., {holdWhileHydrating: true})`) and catch up when hydration ends. Writing during hydration started a transition that held every part until the stream ended.
- **Template lists** whose data arrives after the List itself render empty on the server; the browser fills them in after hydration.
- **Markdown in Text** renders as plain text on the server.
- **Lit components** of other catalogs render as empty tags on the server.
