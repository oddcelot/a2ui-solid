# a2ui-solid

A [Solid 2](https://www.solidjs.com/) renderer for [A2UI](https://a2ui.org/) (Agent-to-User Interface). This is a community package, not maintained by the A2UI project.

## Features

- **Multi-version**: renders A2UI v0.9, v0.9.1 and v1.0 surfaces from the same package.
- **Basic catalog in Solid**: all 18 basic catalog components render with Solid, from text and layout to inputs, Tabs, Modal and the media players. `@a2ui/web_core`'s custom elements, the ones the Lit, React and Angular renderers use, work too, alone or mixed in.
- **Solid components in any catalog**: a Solid catalog entry renders as a custom element that renders itself. It works inside the basic catalog's containers, and in Lit, React and Angular surfaces too.
- **Async graph**: surface loading, render errors, actions, agent function calls and Markdown go through Solid's `<Loading>`, `<Errored>`, `isPending` and actions.

## Installation

```bash
pnpm add a2ui-solid @a2ui/web_core solid-js @solidjs/web zod
```

`solid-js` and `@solidjs/web` are peer dependencies (version 2). `@a2ui/web_core` 0.17.0 or later is required. The package ships three builds:

- `solid`: uncompiled JSX, which `@solidjs/vite-plugin` and other Solid-aware bundlers pick up.
- `node`: compiled to Solid's server output, so the package loads in Node without a bundler, for example in a test runner or in server code that builds catalogs.
- `default`: compiled for the browser, for other tools.

Rendering surfaces on the server is experimental: see [Server Rendering](#server-rendering-experimental).

### Features that need a newer `@a2ui/web_core`

Two features depend on `@a2ui/web_core` changes proposed in [a2ui-project/a2ui#4500](https://github.com/a2ui-project/a2ui/issues/4500) that are not released yet:

1. `fallbacks` inside web_core's own containers, if you use web_core's basic catalog. Until the change ships, children of those containers that cannot render show nothing, as in the Lit and React renderers. With this package's basic catalog, and for the surface root and Solid components of your own, fallbacks work today.
2. `suspendOnPendingBindings`. Until the change ships, it has no effect, and props computed by asynchronous functions keep their previous result while a new one is in flight.

The package detects both at runtime, so they start working when you upgrade `@a2ui/web_core`, with no new release of this package.

## Protocol Versioning

The root export renders every supported protocol version. `a2ui-solid/v0_9` is an alias of the root export. Import the basic catalog for your protocol version:

- v1.0: `a2ui-solid/catalogs/basic/v1`
- v0.9 and v0.9.1: `a2ui-solid/v0_9/basic_catalog`

The same paths under `@a2ui/web_core` give web_core's catalog, with every component a Lit element. See [The Basic Catalog](#the-basic-catalog).

v0.8 is deprecated, and this package does not render it.

## Quick Start

```tsx
import {For} from 'solid-js';
import {render} from '@solidjs/web';
import {MessageProcessor} from '@a2ui/web_core';
import {A2uiSurface, createSurfaces} from 'a2ui-solid';
import {basicCatalog} from 'a2ui-solid/catalogs/basic/v1';

const processor = new MessageProcessor([basicCatalog], action => sendToAgent(action));

function App() {
  const surfaces = createSurfaces(processor);
  return <For each={surfaces()}>{surface => <A2uiSurface surface={surface} />}</For>;
}

render(() => <App />, document.getElementById('app')!);

// Feed agent messages to the processor as they arrive.
processor.processMessages(messages);
```

`A2uiSurface` takes a `SurfaceModel` and renders nothing until the surface's root component arrives. The app owns the `MessageProcessor` and the connection to the agent.

### Fallbacks

`fallbacks` gives views for nodes that cannot render yet, or at all. Without it, such nodes render nothing.

```tsx
<A2uiSurface
  surface={surface}
  fallbacks={{
    pending: info => <Spinner label={info.componentId} />,
    error: info => (
      <p>
        Cannot show {info.componentId}: {info.error.type}
      </p>
    ),
  }}
/>
```

- `pending` covers components that have not arrived, and the root before it arrives. It also applies inside the basic catalog's containers. List leaves such children out instead. The surface's root waits inside a Solid `<Loading>`; components below it never suspend, so streamed components show as soon as they arrive.
- `error` covers unknown component types, cycles, unresolved child references, and errors thrown while rendering (`error.type` is `'render-error'`). Each surface has its own `<Errored>` boundary: an error is reported through the surface's `onError` channel as `RENDER_ERROR` and does not stop the rest of the app.

### Skeletons

`skeletonFallbacks` shows a block skeleton in place of a surface until its root arrives:

```tsx
import {A2uiSurface, skeletonFallbacks} from 'a2ui-solid';

<A2uiSurface
  surface={surface}
  fallbacks={{...skeletonFallbacks, error: info => <MyError {...info} />}}
/>;
```

Other pending components show nothing with `skeletonFallbacks`. A component that has not arrived has only an id, so its size is unknown, and a guessed shape can overflow its container or shift the layout when the component replaces it. For a surface that builds up without jumps, have the agent send all components first and the data after: the real components are then in place, and only their values are missing.

To show a guessed skeleton for every pending component anyway, pass `A2uiSkeleton` as the `pending` fallback: `fallbacks={{pending: A2uiSkeleton}}`. `skeletonKind` then picks the shape from the component's id and from the component that holds it:

1. An id that names a shape gives that shape: `player_image` is an image, `user_avatar` an avatar, `status_icon` an icon, `submit_button` a button, `player_name` a title, `section_divider` a divider.
2. An id that names a container gives a few parts: `main_column` or `player_details` is three stacked lines, `stats_row` three blocks side by side.
3. Otherwise the surface's root is a block, a child of a Row a short inline block, and anything else a line of text.

`A2uiSkeleton` renders one skeleton as an `<a2ui-skeleton>` element; pass `kind` to choose the shape yourself. The element carries its own styles, takes its tone from the text color around it, and is hidden from assistive technology. Its shimmer stops under `prefers-reduced-motion`. Theme it with these CSS custom properties:

1. `--a2ui-skeleton-color`: the fill.
2. `--a2ui-skeleton-shine`: the moving highlight.
3. `--a2ui-skeleton-radius`: the corner radius.
4. `--a2ui-skeleton-duration`: the time of one shimmer pass.

## The Basic Catalog

`a2ui-solid/catalogs/basic/v1` and `a2ui-solid/v0_9/basic_catalog` export `basicCatalog`: web_core's basic catalog for that version, with every component rendered by Solid:

- Display: Text, Image, Icon, Divider, Video, AudioPlayer
- Layout: Row, Column, Card, List, Tabs, Modal
- Input: Button, TextField, CheckBox, ChoicePicker, Slider, DateTimeInput

The catalog keeps web_core's id, schemas, functions and theme, so agents need no change. web_core's Lit elements still work alongside: a catalog can mix the two, and they nest in each other in both directions.

Tabs and Modal keep web_core's public element properties: set `activeIndex` on an `a2ui-solid-basic-tabs` element to switch tabs, and `isOpen` on an `a2ui-solid-basic-modal` element to open or close it.

The Solid components render the same markup classes as web_core's elements, read the same `--a2ui-*` CSS custom properties, and set the same ARIA attributes. Each host element lays out like its Lit counterpart, so a surface looks the same with either catalog. They also do more:

1. Fallbacks work inside every container with released `@a2ui/web_core` versions.
2. A Text or Image bound to data that has not arrived shows a placeholder: a bar on the text's line, or a box the size of the image's variant. Nothing moves when the value arrives. The placeholders use the `--a2ui-skeleton-*` properties (see [Skeletons](#skeletons)).
3. Avatar and icon images keep their size in a Row; web_core's squeeze them into an oval.
4. A change updates only what depends on it, instead of re-rendering the element.

`withSolidBasicComponents(catalog)` does the same for a catalog you built from web_core's basic components, for example with components of your own added:

```ts
import {Catalog} from '@a2ui/web_core';
import {basicCatalog as litBasicCatalog} from '@a2ui/web_core/catalogs/basic/v1';
import {withSolidBasicComponents} from 'a2ui-solid/catalogs/basic/v1';

const catalog = withSolidBasicComponents(
  new Catalog(MY_CATALOG_ID, '1.0', [...litBasicCatalog.components.values(), MyChart]),
);
```

It replaces only web_core's own elements, so a `Text` of your own stays as it is. The copy shares the original's functions and theme.

## Defining Custom Components

### 1. Define the Component API

```ts
import {z} from 'zod';
import {CommonSchemas} from '@a2ui/web_core/v1_0';

export const RatingApi = {
  name: 'Rating',
  schema: z.object({
    value: CommonSchemas.DynamicNumber,
    label: CommonSchemas.DynamicString,
    action: CommonSchemas.Action.optional(),
  }),
};
```

### 2. Create the Solid Implementation

```tsx
import {For} from 'solid-js';
import {createComponentImplementation, createNodeAction} from 'a2ui-solid';

export const Rating = createComponentImplementation(RatingApi, ({props, accessibilityRef}) => {
  const submit = createNodeAction(() => props.action);
  return (
    <div ref={accessibilityRef} role="radiogroup" aria-label={props.label}>
      <For each={[1, 2, 3, 4, 5]}>
        {star => (
          <button
            aria-pressed={star <= props.value ? 'true' : 'false'}
            disabled={submit.running()}
            onClick={() => {
              props.setValue(star);
              void submit.run();
            }}
          >
            ★
          </button>
        )}
      </For>
    </div>
  );
});
```

`props` is reactive. Read a property where you use it, in JSX, a memo or an effect's compute function. Destructuring `props` reads the values once.

- **Resolved values**: dynamic values (`DynamicString`, `DynamicNumber`, ...) arrive as their current values.
- **Two-way binding**: a dynamic property gets a setter, so `value` comes with `setValue`, which writes the data model.
- **Actions**: `Action` properties are functions. Call them inside the event handler of the user gesture, so functions that need user activation can run. `createNodeAction` wraps one in a Solid action and reports `running()`.
- **Children**: child references arrive as tokens. `buildChild(token)` renders the child.
- **Validation**: components with `checks` get `isValid` and `validationErrors`.
- **Metadata**: `metadata` holds the component's envelope metadata. Reading it subscribes to it.
- **Asynchronous values**: a prop computed by an asynchronous function keeps its previous result (or `undefined` before the first one) while a new result is in flight, as in the other renderers. Pass `{suspendOnPendingBindings: true}` as the third argument of `createComponentImplementation` to read such props through Solid's async graph instead: the first load suspends to the nearest `<Loading>`, a later change is held until its result lands, and `isPending(() => props.total)` reports it.

Add the implementation to a catalog next to the basic catalog's components:

```ts
import {Catalog} from '@a2ui/web_core';
import {basicCatalog} from '@a2ui/web_core/catalogs/basic/v1';
import type {SolidCatalogComponent} from 'a2ui-solid';

const catalog = new Catalog<SolidCatalogComponent>(
  'https://example.com/my_catalog.json',
  '1.0',
  [...basicCatalog.components.values(), Rating],
  [...basicCatalog.functions.values()],
);
```

`A2uiSurface` turns each Solid entry into an `a2ui-solid-<name>` custom element. The element renders its view itself, whoever creates it. Below the basic catalog's containers it asks the DOM for the nearest Solid part of the page, so the app's context reaches the view and the view is disposed with the surface.

### 3. Accessibility

The host element applies the component's `@accessibility` attributes. By default it labels itself as a `role="group"`. Pass `accessibilityRef` to the element that should carry the label, description and validation state instead, such as an input, and `validationErrorsRef` to the element that shows validation errors.

### Components That Read the Node

`createNodeComponentImplementation` gives the view the `ComponentNode` itself, for components that read `node.props` with `useSignalValue` and manage their reactivity themselves. It replaces `@a2ui/react`'s `createBinderlessComponentImplementation`.

## Async Helpers

| Helper                                              | What it does                                                                                                                                                           |
| --------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `createNodeAction(() => props.action, {until?})`    | Runs an action from a gesture and reports `running()`. `until` keeps it running until the agent's reply has arrived, for example until a data model value changed.     |
| `createAgentFunction(() => call)`                   | Calls an agent function. The result is pending while the call is in flight, so `<Loading>`, `<Errored>`, `isPending` and `refresh()` work. A replaced call is aborted. |
| `createMarkdown(() => source)`                      | Renders Markdown to HTML with the app's Markdown renderer.                                                                                                             |
| `createSurfaces(processor)`                         | Lists the processor's surfaces as they are created and deleted.                                                                                                        |
| `fromA2uiSignal(signal)` / `useSignalValue(signal)` | Reads a web_core signal as a Solid accessor.                                                                                                                           |

## Markdown in `Text`

`Text` renders its Markdown with a renderer the app provides. Give `MarkdownContext` a function that returns HTML, such as the one from `@a2ui/markdown-it`, or give `MarkdownComponentContext` a Solid component:

```tsx
import {A2uiSurface, MarkdownComponentContext} from 'a2ui-solid';

const ChatMarkdown = (props: {markdown: string}) => <Markdown text={props.markdown} />;

<MarkdownComponentContext value={ChatMarkdown}>
  <A2uiSurface surface={surface} />
</MarkdownComponentContext>;
```

The component renders inside each `Text`, as part of the app's Solid tree, so it reads the app's context. When both are given, the component is used. `Text` reads one Markdown renderer for the whole page, so give the component to every `A2uiSurface` on the page or to none.

## Server Rendering (experimental)

`A2uiStreamedSurface` renders a surface on the server while the agent's messages arrive, with Solid's streaming server rendering, and the browser hydrates it. The page's shell goes out at once. Each component then streams out on its own, in any order, as soon as it has arrived and the data it is bound to has a value. Each part carries the messages processed by then, and the browser replays them into its own processor as it hydrates the part, so the surface is live afterwards.

On the server, give it the processor the messages are played into (with the surface already created), every message processed so far, and a promise that resolves when no more will arrive:

```tsx
import {A2uiSkeleton, A2uiStreamedSurface} from 'a2ui-solid';

const processed: unknown[] = [];
const processor = new MessageProcessor([basicCatalog]);
// Process each message the agent sends, and push it to `processed`.

<A2uiStreamedSurface
  processor={processor}
  transcript={() => processed}
  settled={agentDone}
  fallbacks={{pending: A2uiSkeleton}}
/>;
```

In the browser, render it in the same place with a new, empty processor with the same catalogs. Leave out `transcript` and `settled`:

```tsx
const processor = new MessageProcessor([basicCatalog], onAction);

<A2uiStreamedSurface processor={processor} fallbacks={{pending: A2uiSkeleton}} />;
```

Put the styles in the page's head, so the server's HTML is styled before any script runs:

```tsx
import {skeletonStyles} from 'a2ui-solid';
import {basicCatalogStyles} from 'a2ui-solid/catalogs/basic/v1';

<style innerHTML={basicCatalogStyles() + skeletonStyles()} />;
```

Things to know:

- It renders the processor's first surface. Use one processor per streamed surface.
- Components from other catalogs that render as Lit elements are empty in the server's HTML. They render once the browser hydrates them: web_core's Lit elements render into their light DOM and bind to their data when connected, which Lit's server rendering does not support.
- The Markdown renderer has to work on the server. `@a2ui/markdown-it` cleans its output with DOMPurify, which needs a DOM. markdown-it with raw HTML turned off escapes HTML and needs no cleaning.
- web_core's basic catalog module defines Lit elements when it loads. In Node, Lit's Node build makes that work. A runtime that resolves Lit's browser build, such as a Cloudflare Worker built with Vite, needs Lit's Node build and its `HTMLElement` shim. [`examples/ssr-stream`](../../examples/ssr-stream) shows both, in a Worker.

## Styling

The basic catalog components are styled with CSS custom properties (`--a2ui-*`) from `@a2ui/web_core`, whichever catalog you use. The Solid ones render in hosts named `a2ui-solid-basic-<name>` (for example `a2ui-solid-basic-card`), where web_core's are `a2ui-basic-text`, `a2ui-card` and so on. Their CSS is added to the document, or to the shadow root they render in, once per root. Style your own Solid components with plain CSS, CSS Modules or any approach your build supports.

`Icon` draws its icon from a font by name (`favorite`, `home`), so load one on the page, such as [Material Symbols Outlined](https://fonts.google.com/icons). Without it, the name shows as text. Choose another font with `--a2ui-icon-font-family`.

## How It Works

This section is for people who change the renderer.

### Rendering

- **Every node is a custom element.** web_core's components are Lit custom elements (`a2ui-basic-*`), as in the Lit, React and Angular renderers. `A2uiSurface` turns each Solid catalog entry into an `a2ui-solid-<name>` element (`A2uiSolidHost`) that renders its own Solid view, the way a Lit element renders itself once it gets a `node`. Solid has no virtual DOM, so it can render into an element it did not create; the renderer needs no host registry or portals, unlike `@a2ui/react`.
- **Basic components** (`src/basic/`) are Solid entries made in their element form up front: one `a2ui-solid-basic-<name>` element per component, shared by every version's entry, since a host renders the view of whatever node it gets. A host has `display: contents` by default. A basic component's host instead takes the box its Lit element has: none for Text; the flex container itself for Row, Column, TextField and ChoicePicker; a block for CheckBox, an inline block for Modal, and an inline box around the markup for the rest. The view sets the flex weight and the theme's primary colors on the host, as the Lit elements do on themselves. Copying the box matters: when the host had `display: contents`, a Column stretched an image or a button to its full width.
- **Labels.** A Solid entry's host labels itself as a group unless the view marks an element with `accessibilityRef`. Basic components set their ARIA attributes on their own elements, as web_core's do, so their hosts only get `aria-live`, `aria-hidden` and `inert`.
- **Owner requests.** A host created by a Lit container has no Solid owner. It dispatches a bubbling `context-request` event (the protocol `@lit/context` uses), and the nearest Solid ancestor answers with its owner. The host creates its root under that owner, so app context reaches the view, errors reach the surface's `<Errored>`, and the root is disposed with the surface. Without a Solid ancestor, the host renders on its own with `render()`, which also installs Solid's event handling.
- **Moves.** A host disposes its root one microtask after it leaves the document, so a Lit container that moves it within one task keeps the view and its state.
- **Fallbacks inside Lit containers.** A Lit container dispatches an `a2ui-fallback-request` event for a child it cannot render. Released `@a2ui/web_core` versions do not dispatch it yet (see above), so the event name and shape are defined in `src/nodes/fallback-element.ts`. The elements `A2uiSurface` renders answer with an `a2ui-solid-fallback` element that renders the surface's `fallbacks`.

### Reactivity

- **web_core is the source of truth.** Its signals update synchronously. `fromA2uiSignal` mirrors one into a Solid signal written from a web_core effect, with `ownedWrite: true` because the write can happen while Solid renders. A web_core change becomes visible at the next Solid flush. Solid's `from()` is not used: it delivers later values a few microtasks late, which `flush()` cannot make visible.
- **Fine-grained props.** A view's `props` object gives each prop its own memo, so a read re-runs only when that prop's value changes.
- **Async graph.** The surface root waits in `<Loading>` until it first arrives and never suspends again, so streamed components are never held back. Components below it do not suspend for pending children; `ComponentNode.state` says what to show. With `suspendOnPendingBindings`, a prop whose `ResolvedBinding.pending` is set (once `@a2ui/web_core` has it) throws `NotReadyError`, which gives the view `<Loading>`, holds and `isPending`.
- **Actions.** `createNodeAction` calls the `NodeAction` synchronously in the event handler, so the action runs with the browser's user activation (for example `openUrl`), and then hands its promise to a Solid `action()`.

### Solid 2 rules this code follows

- Never write Solid state inside a component body or computation, except through the mirror signals above.
- Never wrap a reactive read in `try`/`catch`; errors go to `<Errored>`.
- Keep web_core objects (`ComponentNode`, `SurfaceModel`, bindings) out of Solid stores.
- Ref callbacks only capture elements; cleanup belongs to the owning component.
- The renderer never calls `node.dispose()`; it disposes its `NodeResolver` and subscriptions.

### Layout rules for components and skeletons

A component keeps its shape in any container. Its size comes from the component; the container only decides where it goes. Two bugs led to this rule: a round avatar that turned oval in a Row, and skeleton lines that collapsed to a few pixels in a Column that takes its width from its content. Both looked correct alone in a full-width card.

When you write a component or a skeleton shape:

1. A fixed shape never shrinks. Give anything with a defined size (avatar, icon, button) `flex-shrink: 0`, or a flex Row squeezes it when a sibling wants more room.
2. A fluid shape carries its own width and is only capped by its container. Use `em`, `px` or the content's own size with `max-width: 100%`. Do not use percentages: a container that takes its width from its content has no width to give, and the percentage collapses.
3. A skeleton has the size of the component it stands for. The avatar skeleton is 40px because the basic catalog's avatar is 40px. If the sizes differ, the layout jumps when the component arrives.
4. Check the component where layouts break: in a Row next to text, in a Column that takes its width from its content, and at every step of a streamed surface, not only in the finished one.

When a component renders with the wrong shape:

1. Measure it in the browser and compare the drawn size with the intended size.
2. Go up to the nearest flex container or content-sized container, and find the rule that lets the size change. So far it was `flex-shrink: 1`, `max-width: 100%` or a percentage width every time.
3. Fix the component's own styles, not the page that shows the bug. A fix in the page leaves the bug in every other app.
4. Check the fix at every step of a streamed surface.

## Security

> [!IMPORTANT]
> The sample code provided is for demonstration purposes and illustrates the mechanics of A2UI. When building production applications, it is critical to treat any agent operating outside of your direct control as a potentially untrusted entity.

All operational data received from an external agent, including its messages and UI definitions, should be handled as untrusted input. Malicious agents could attempt to spoof legitimate interfaces to deceive users (phishing), inject malicious scripts via property values (XSS), or generate excessive layout complexity to degrade client performance (DoS). If your application supports optional embedded content (such as iframes or web views), additional care must be taken to prevent exposure to malicious external sites.

**Developer Responsibility**: Failure to properly validate data and strictly sandbox rendered content can introduce severe vulnerabilities. Developers are responsible for implementing appropriate security measures, such as input sanitization, Content Security Policies (CSP), and secure credential handling, to protect their systems and users.

## Development

Run these from the repository root after `pnpm install`:

```bash
pnpm build       # the package (`vp pack`) and the explorer
pnpm check       # format, lint and type check
pnpm test        # unit and conformance tests
pnpm dev         # the explorer, a gallery of the basic catalog examples
```

`vp pack` writes two builds. `dist/index.js` and `dist/v0_9/index.js` are compiled with Solid's compiler, for the `default` export condition, along with the type declarations. `dist/source/` keeps one `.jsx` module per source file with the JSX uncompiled, for the `solid` export condition.

The explorer (`explorer/`) renders every v1.0 and v0.9 basic catalog example and a demo of Solid components. It can stream the components one by one and show the fallbacks.

Tests use Vitest with jsdom and Solid's development build. Solid applies writes at its next flush, so tests call `flush()` from `solid-js` after changing state, and wait for Lit elements to update before they assert. The conformance suites and catalog examples come from the A2UI repository and live in `upstream/` (see its README). Tests for the two features above run only when the installed `@a2ui/web_core` has them.
