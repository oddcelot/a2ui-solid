import {
  createEffect,
  createMemo,
  type Element,
  Errored,
  Loading,
  NotReadyError,
  onCleanup,
  onSettled,
  Show,
  untrack,
  useContext,
} from 'solid-js';
import {
  type ComponentNode,
  type MessageProcessor,
  NodeResolver,
  peekValue,
  type SurfaceModel,
} from '@a2ui/web_core';
import {setMarkdownRenderer} from '@a2ui/web_core/universal';
import {isServer} from '@solidjs/web';
import {prepareCatalogs} from '../catalog/prepare-catalogs';
import {MarkdownComponentContext, useMarkdownRenderer} from '../markdown/context';
import {registerMarkdownHostRenderer} from '../markdown/hosts';
import {ChildNode} from '../nodes/child-node';
import {
  InlineChildNode,
  InlinePart,
  type InlineRendering,
  partBatch,
  partTracker,
  whenReady,
} from '../nodes/inline-node';
import {fromA2uiSignal} from '../reactivity/bridge';
import type {SolidCatalogComponent} from '../types';
import {type A2uiFallbacks, SurfaceRenderContext} from './context';

/** Props of {@link A2uiSurface}. */
export interface A2uiSurfaceProps {
  /** The surface to render, from a `MessageProcessor`. */
  readonly surface: SurfaceModel<SolidCatalogComponent>;
  /** Optional views for nodes that cannot render yet, or at all. */
  readonly fallbacks?: A2uiFallbacks;
}

/**
 * Renders one A2UI surface.
 *
 * The surface renders nothing (or `fallbacks.pending`) until its root
 * component arrives. An error thrown while rendering is reported through the
 * surface's `onError` channel and renders `fallbacks.error`, or nothing,
 * without stopping the rest of the app.
 */
export function A2uiSurface(props: A2uiSurfaceProps): Element {
  const markdown = useMarkdownRenderer();
  const hasMarkdownComponent = useContext(MarkdownComponentContext) !== null;
  // web_core's basic catalog reads its Markdown renderer from a module-level
  // slot. A Markdown component takes precedence: its renderer returns hosts
  // that render the component. A surface with neither leaves the slot alone,
  // so a renderer the app registered itself stays in effect.
  onSettled(() => {
    if (hasMarkdownComponent) return registerMarkdownHostRenderer();
    if (markdown) setMarkdownRenderer(markdown);
    return undefined;
  });

  return (
    <Show when={props.surface} keyed>
      {surface => (
        <SurfaceContent
          surface={surface}
          fallbacks={props.fallbacks}
          // On the server, a snapshot of the surface as it is.
          inline={isServer ? {apply: () => {}} : undefined}
        />
      )}
    </Show>
  );
}

function SurfaceContent(props: {
  readonly surface: SurfaceModel<SolidCatalogComponent>;
  readonly fallbacks: A2uiFallbacks | undefined;
  readonly inline: InlineRendering | undefined;
}): Element {
  const surface = props.surface;
  const inline = props.inline;
  prepareCatalogs(surface);
  const onCreated = surface.componentsModel.onCreated.subscribe(() => prepareCatalogs(surface));
  const resolver = new NodeResolver(surface, surface.defaultCatalog);
  onCleanup(() => {
    onCreated.unsubscribe();
    resolver.dispose();
  });

  const context: SurfaceRenderContext = {
    surface,
    get fallbacks() {
      return props.fallbacks;
    },
    inline,
  };

  return (
    <SurfaceRenderContext value={context}>
      <Errored
        fallback={(error, reset) => (
          <SurfaceError
            surface={surface}
            fallbacks={props.fallbacks}
            error={error()}
            reset={reset}
          />
        )}
      >
        <Loading fallback={props.fallbacks?.pending?.({componentId: surface.rootId})}>
          {inline ? (
            <InlineRoot resolver={resolver} inline={inline} />
          ) : (
            <SurfaceRoot surface={surface} resolver={resolver} />
          )}
        </Loading>
        {inline?.streamed ? <FinalBatch inline={inline} /> : null}
      </Errored>
    </SurfaceRenderContext>
  );
}

/**
 * The surface's root node, through the Solid async graph: pending until the
 * root first arrives, so the `<Loading>` above shows the pending fallback.
 * After that, the root is never pending again, so a streamed update is never
 * held back.
 *
 * Solid hosts that Lit elements create below find this part of the Solid
 * tree through the elements `WebComponentNode` renders, which answer owner
 * requests.
 */
function SurfaceRoot(props: {
  readonly surface: SurfaceModel<SolidCatalogComponent>;
  readonly resolver: NodeResolver<SolidCatalogComponent>;
}): Element {
  const root = fromA2uiSignal(props.resolver.rootNode);
  let arrived = false;
  const readyRoot = createMemo((): ComponentNode | undefined => {
    const node = root();
    if (!arrived && (!node || node.state === 'pending')) {
      throw new NotReadyError(props.resolver.rootNode);
    }
    arrived = true;
    return node;
  });

  return <Show when={readyRoot()}>{node => <ChildNode node={node()} />}</Show>;
}

/**
 * The surface's root, inline: waits (inside the surface's <Loading>) until
 * the root can render with its data, then renders its position.
 */
function InlineRoot(props: {
  readonly resolver: NodeResolver<SolidCatalogComponent>;
  readonly inline: InlineRendering;
}): Element {
  const rootNode = props.resolver.rootNode;
  const batch = createMemo(
    partBatch(props.inline, () =>
      whenReady(read => read(rootNode) ?? undefined, props.inline.settled),
    ),
  );
  return (
    <Show when={batch()}>
      {received => {
        props.inline.apply(untrack(received));
        const root = peekValue(rootNode);
        // An element between the surface's boundary and the root's: without
        // one, a hydrating browser that meets the root's boundary after its
        // HTML has streamed in takes that HTML out of the page, and puts it
        // back only when hydration ends, holding every part below until then.
        return root ? (
          <div style={{display: 'contents'}}>
            <InlineChildNode node={root} />
          </div>
        ) : null;
      }}
    </Show>
  );
}

/**
 * The messages that arrived after the last part became ready (later data
 * updates, say): resolves when the stream is over, so the hydrating browser
 * ends with the server's final state.
 */
function FinalBatch(props: {readonly inline: InlineRendering}): Element {
  // Not tracked itself; streams after every other part has.
  const inline = {...props.inline, track: undefined};
  return (
    <Loading fallback={null}>
      <InlinePart
        inline={inline}
        ready={async () => {
          await props.inline.settled;
          await props.inline.idle?.();
        }}
      >
        {() => null}
      </InlinePart>
    </Loading>
  );
}

/** Props of {@link A2uiStreamedSurface}. */
export interface A2uiStreamedSurfaceProps {
  /**
   * On the server: the processor the agent's messages are being played into,
   * with the surface already created. In the browser: a new, empty processor
   * with the same catalogs, which the server's messages are replayed into.
   */
  readonly processor: MessageProcessor<SolidCatalogComponent>;
  /** On the server: every message processed so far, in order. */
  readonly transcript?: () => readonly unknown[];
  /** On the server: resolves when no more messages will arrive. */
  readonly settled?: PromiseLike<unknown>;
  /** Optional views for nodes that cannot render yet, or at all. */
  readonly fallbacks?: A2uiFallbacks;
}

/**
 * Experimental: renders the processor's surface on the server while its
 * messages arrive, and hydrates it in the browser.
 *
 * On the server, each part of the surface waits in its own `<Loading>` until
 * its component and the data it is bound to have arrived; streaming SSR sends
 * each part's HTML as soon as it is ready, in whatever order that is. Each
 * part carries the messages processed by then, and the browser replays them
 * into its own processor as it hydrates the part, so it takes over with the
 * same state and stays live.
 */
export function A2uiStreamedSurface(props: A2uiStreamedSurfaceProps): Element {
  let applied = 0;
  const parts = isServer ? partTracker() : undefined;
  const inline: InlineRendering = {
    streamed: true,
    track: parts?.track,
    idle: parts?.idle,
    settled: isServer ? props.settled : undefined,
    transcript: isServer ? props.transcript : undefined,
    apply: batch => {
      if (isServer || batch.messages.length <= applied) return;
      props.processor.processMessages(batch.messages.slice(applied) as never);
      applied = batch.messages.length;
    },
  };
  // The messages up to the surface's creation: on the server, those processed so far.
  // In its own <Loading>, like every part (see InlinePart).
  return (
    <Loading fallback={null}>
      <InlinePart inline={inline} ready={() => Promise.resolve()}>
        {() => {
          const surface = props.processor.model.surfacesMap.values().next().value;
          return surface ? (
            <SurfaceContent surface={surface} fallbacks={props.fallbacks} inline={inline} />
          ) : null;
        }}
      </InlinePart>
    </Loading>
  );
}

function SurfaceError(props: {
  readonly surface: SurfaceModel<SolidCatalogComponent>;
  readonly fallbacks: A2uiFallbacks | undefined;
  readonly error: unknown;
  readonly reset: () => void;
}): Element {
  createEffect(
    () => props.error,
    error => {
      const message = error instanceof Error ? error.message : String(error);
      void props.surface.dispatchError({code: 'RENDER_ERROR', message});
    },
  );
  return (
    props.fallbacks?.error?.({
      componentId: props.surface.rootId,
      error: {type: 'render-error', cause: props.error},
    }) ?? null
  );
}
