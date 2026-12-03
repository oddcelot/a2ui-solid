# Spike: server-rendered A2UI surfaces with out-of-order streaming

This spike renders an A2UI surface on the server with Solid's streaming SSR, while the agent's messages are still arriving, and hydrates it in the browser. It runs as a Cloudflare Worker, like the playground.

```bash
pnpm --filter a2ui-solid-ssr-stream dev   # prints the local URL; add -- --port 5190 to pick one
```

The page plays one of the v1.0 examples into a `MessageProcessor` on the server, with the playground's stream orders and pacing (`?example=user-profile&order=shuffled-components&pace=steady`). Add `&seed=7` to replay the same shuffled order.

## How it works

`A2uiStreamedSurface` (experimental, in `a2ui-solid`) renders the surface inline: every node is part of the surface's Solid tree, with its host element written as markup, instead of a custom element that renders itself. The server and the hydrating browser render the same tree.

On the server, each child position waits in its own `<Loading>` until its component has arrived and the data its props are bound to has a value. Solid's streaming renderer sends the page shell at once and each part's HTML as soon as that part is ready, in whatever order that is. The components' CSS (`basicCatalogStyles()`, `skeletonStyles()`) is in the page's head, so the HTML is styled as it arrives.

Each part's async value is the list of A2UI messages processed when it became ready. Solid serializes it with the part. While hydrating, the browser replays those messages into its own processor before it claims the part's HTML, so its state matches what the server rendered, and the surface is live afterwards.

## What works

- **Server rendering in the Worker.** web_core's basic catalog module defines Lit elements at import. Two settings in this app make it load in workerd: `src/server-setup.ts` installs Lit's server DOM shim (`HTMLElement`, `Element`), and `vite.config.ts` resolves Lit to its Node build on the server.
- **Out-of-order streaming.** With `order=shell` and `pace=steady`, the shell goes out at about 30 ms, the structure at about 0.4 s, then each value as its data arrives (one part every ~350 ms). With `order=shuffled-components`, nothing renders until the root component arrives, then containers stream with skeletons for children that have not arrived, which fill in later.
- **Hydration in every stream order.** For `user-profile`, all four orders (`shell`, `components`, `shuffled-components`, `build`) hydrate every part with no hydration key misses and no unclaimed nodes, and end with the complete surface. Afterwards the surface is live: a data update reaches the DOM and a button fires its action.
- **Parts show up as they stream.** With client JS, each part appears within about 20 ms of when it appears with JS turned off. The browser does not wait for the end of the stream.
- **Across the examples:** with `order=shuffled-components` and `pace=realistic`, 37 of the 43 v1.0 examples hydrate with no key misses. All 43 end complete and hydrated.

## What it took

Each of these was a hydration failure, and the fix is in `src/nodes/inline-node.tsx` or `src/surface/a2ui-surface.tsx` in the package:

1. **Pick the node after the replay.** A part looks up the node at its position only after it has applied its messages. Before that, a child that arrived after its parent was still the parent's placeholder, so the browser rendered a skeleton where the server had rendered the component.
2. **Wait only for data the component binds.** web_core resolves some props a component leaves out (an Image's `description`) to a binding without a value. Waiting for those made such parts wait for the end of the stream.
3. **The same tree on both sides.** The final message batch is rendered in the browser too (it was server-only).
4. **Every async value inside its own `<Loading>`.** A part's value is created inside the boundary that shows it (`InlinePart`), not in the scope around it.
5. **An element between the surface's boundary and the root's.** Without one, a hydrating browser that met the root's boundary after the root's HTML had streamed in took that HTML out of the page. It put the HTML back only when hydration ended, which held every part below until the end of the stream. The root position now sits in a `display: contents` element.
6. **The final batch streams last.** Parts that wait for the end of the stream (an input whose data never arrives) resolve together with the final batch. If the final batch streamed first, hydration ended and the browser rendered those parts itself. The server counts the parts still waiting, and the final batch waits for them.

While hydrating, Solid mirrors of web_core state hold their writes (`fromA2uiSignal(..., {holdWhileHydrating: true})`) and catch up when hydration ends.

A plain Solid 2 app with nested `<Loading>` parts streams and hydrates correctly in all the shapes tried (nested, resolving together, siblings, with the same wrappers). Points 4 and 5 come from interactions specific to this tree, not from a Solid bug reproduced on its own.

## What does not work yet

Tracked in [#1](https://github.com/oddcelot/a2ui-solid/issues/1).

- **Six examples still have key misses** in some parts with `order=shuffled-components`: `scaffold-complex-layout` (always the second of two TextFields that become ready at the end of the stream), `calendar-day`, `advanced-form-validator`, `live-invitation-builder`, `task-card` and `step-counter`. The page still ends complete and live, but the browser rebuilds those parts instead of taking over the server's HTML.
- **Hydration depends on how the server groups parts into chunks.** Resolving every part one microtask later broke hydration in most examples. Treat this as fragile.
- **Element ids differ.** web_core numbers nodes per process, so ids such as `a2ui-n1635-input` (used by `<label for>`) differ between the server's HTML and the browser's nodes. Hydration keeps the server's ids on elements it takes over.
- **Template lists** whose data arrives after the List itself render empty on the server; the browser fills them in after hydration.
- **Markdown in Text** renders as plain text on the server.
- **Lit components** of other catalogs render as empty tags on the server.
- **The skeleton** is created by script in the browser rather than taken over from the server's markup, so the browser replaces each server skeleton while hydrating.
