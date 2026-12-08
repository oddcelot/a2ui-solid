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
- **Parts show up as they stream.** With client JS, each part appears within about 30 ms of when it appears with JS turned off, for the same stream (`seed`). The browser does not wait for the end of the stream.
- **Across the examples:** all 43 v1.0 examples hydrate with no key misses and no unclaimed nodes, in every stream order (`pace=realistic`) and in the seeded shuffles tried.

## What it took

Each of these was a hydration failure. The fixes are in the package, in `src/nodes/inline-node.tsx`, `src/surface/a2ui-surface.tsx` and `src/binding/use-node-view.ts`:

1. **Pick the node after the replay.** A part looks up the node at its position only after it has applied its messages. Before that, a child that arrived after its parent was still the parent's placeholder, so the browser rendered a skeleton where the server had rendered the component.
2. **Wait only for data the component binds.** web_core resolves some props a component leaves out (an Image's `description`) to a binding without a value. Waiting for those made such parts wait for the end of the stream.
3. **The same tree on both sides.** The final message batch is rendered in the browser too (it was server-only).
4. **Every async value inside its own `<Loading>`.** A part's value is created inside the boundary that shows it (`InlinePart`), not in the scope around it.
5. **An element between the surface's boundary and the root's.** Without one, a hydrating browser that met the root's boundary after the root's HTML had streamed in took that HTML out of the page. It put the HTML back only when hydration ended, which held every part below until the end of the stream. The root position now sits in a `display: contents` element.
6. **The final batch streams last.** Parts that wait for the end of the stream (an input whose data never arrives) resolve together with the final batch. If the final batch streamed first, hydration ended and the browser rendered those parts itself. The server counts the parts still waiting, and the final batch waits for them.
7. **Every child position in its own element.** A container renders its children as a list. When one child's part hydrated, the container re-rendered that list while a sibling's part had not hydrated yet, and its empty slot took the sibling's streamed HTML out of the page. Each position now sits in an `a2ui-slot` element (`display: contents`), so the list holds stable elements and each part's HTML stays inside its own.
8. **Per-prop memos take no hydration id.** A view's props are memos made on first read. The server's compiled output and the browser's read props in a different order, so the memos took different ids, and the keys of elements made after them differed (a CheckBox's host). They are `transparent` now and take no id.

While hydrating, Solid mirrors of web_core state hold their writes (`fromA2uiSignal(..., {holdWhileHydrating: true})`) and catch up when hydration ends.

A plain Solid 2 app with nested `<Loading>` parts streams and hydrates correctly in all the shapes tried (nested, resolving together, siblings, siblings in a `<For>`, with the same wrappers). Points 4, 5 and 7 come from interactions specific to this tree, not from a Solid bug reproduced on its own.

## What does not work yet

- **Hydration has depended on timing details.** Resolving every part one microtask later once broke hydration in most examples. Fixes 7 and 8 removed the causes found so far, but run the sweep over all examples after changes to inline rendering.
- **Element ids differ.** web_core numbers nodes per process, so ids such as `a2ui-n1635-input` (used by `<label for>`) differ between the server's HTML and the browser's nodes. Hydration keeps the server's ids on elements it takes over.
- **Template lists** whose data arrives after the List itself render empty on the server; the browser fills them in after hydration.
- **Markdown in Text** renders as plain text on the server.
- **Lit components** of other catalogs render as empty tags on the server.
- **The skeleton** is created by script in the browser rather than taken over from the server's markup, so the browser replaces each server skeleton while hydrating.
