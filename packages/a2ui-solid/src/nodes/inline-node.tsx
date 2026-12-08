import {
  createMemo,
  type Element,
  getOwner,
  Loading,
  onCleanup,
  Show,
  untrack,
  useContext,
} from 'solid-js';
import {Dynamic, isServer} from '@solidjs/web';
import {
  type ComponentNode,
  effect,
  getValue,
  isComponentNode,
  peekValue,
  ResolvedBinding,
  type Signal,
} from '@a2ui/web_core';
import {isWebComponentImplementation} from '@a2ui/web_core/universal';
import {fromA2uiSignal} from '../reactivity/bridge';
import {type A2uiFallbacks, SurfaceRenderContext} from '../surface/context';
import {isSolidImplementation, NodeContent} from './node-content';
import {connectWebComponent, webComponentTag} from './web-component-node';

// Inline rendering: every node renders in the surface's own Solid tree, its
// host element written as markup, instead of as a custom element that renders
// itself. The server renders this way, and so does a browser that hydrates the
// server's HTML, so both build the same tree.
//
// On the server each child position waits in its own <Loading> until its
// component has arrived and the data its props are bound to has a value; Solid's
// streaming renderer sends each part's HTML as soon as it is ready, in whatever
// order that is. What a part's async value resolves to is the A2UI messages
// processed so far: Solid serializes it, and the hydrating browser applies those
// messages to its own processor before it claims the part's HTML, so its state
// matches what the server rendered at every step.

/** Reads a web_core signal: tracked (`getValue`) or not (`peekValue`). */
export type Read = <T>(signal: Signal<T>) => T;

/** What an inline part's async value carries to the browser. */
export interface MessageBatch {
  /** Every message processed when the part became ready, in order. */
  readonly messages: readonly unknown[];
}

/** Inline rendering state shared by a surface's parts. */
export interface InlineRendering {
  /**
   * Whether the surface is streamed: a final part carries the messages that
   * arrive after the last part is ready. Set on the server and in the
   * browser alike, so both render the same tree.
   */
  readonly streamed?: boolean;
  /** On the server: resolves when no more messages will arrive. */
  readonly settled?: PromiseLike<unknown>;
  /** On the server: every message processed so far, in order. */
  readonly transcript?: () => readonly unknown[];
  /** In the browser: processes the messages of `batch` it has not processed yet. */
  readonly apply: (batch: MessageBatch) => void;
  /** On the server: counts `wait` as a part still waiting, until it settles. */
  readonly track?: (wait: Promise<void>) => Promise<void>;
  /** On the server: resolves once no part is waiting (see {@link partTracker}). */
  readonly idle?: () => Promise<void>;
}

/**
 * Counts the parts still waiting on the server, so the final part can wait
 * for all of them: the parts that wait for the stream's end resolve together
 * with it, and must stream before it.
 */
export function partTracker(): {
  readonly track: (wait: Promise<void>) => Promise<void>;
  /** Resolves once no part has waited for two turns of the event loop. */
  readonly idle: () => Promise<void>;
} {
  let waiting = 0;
  const turn = () => new Promise(resolve => setTimeout(resolve));
  return {
    // Returns `wait` itself: a wrapping promise would resolve each part a
    // microtask later, which changes how the server groups parts into chunks.
    track: wait => {
      waiting++;
      const done = () => {
        waiting--;
      };
      wait.then(done, done);
      return wait;
    },
    idle: async () => {
      // Two quiet turns in a row: a part that resolves renders its children,
      // which register as parts of their own before the next turn.
      for (let quiet = 0; quiet < 2;) {
        await turn();
        quiet = waiting === 0 ? quiet + 1 : 0;
      }
    },
  };
}

/** Whether a node can render: its component arrived, and its catalog has it. */
function canRender(node: ComponentNode): boolean {
  return node.state === 'resolved' && !!node.impl && !node.disposed;
}

/**
 * Whether every prop the component binds to data has a value. Only props the
 * component sets count: web_core also resolves some props it leaves out (an
 * Image's `description`) to a binding without a value, which never gets one.
 * A template child list (`{componentId, path}`) counts too: web_core resolves
 * it to no children while its path has no value.
 */
function hasData(node: ComponentNode, read: Read): boolean {
  const authored = node.context?.componentModel.properties ?? {};
  const props = read(node.props);
  for (const [key, value] of Object.entries(props)) {
    if (!(key in authored)) continue;
    if (value instanceof ResolvedBinding && value.value === undefined) return false;
    const path = templatePath(authored[key]);
    if (path !== undefined && templateData(node, path, read) === undefined) return false;
  }
  return true;
}

/** The data path of a template child list, or `undefined` for any other value. */
function templatePath(value: unknown): string | undefined {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return undefined;
  const {componentId, path} = value as {componentId?: unknown; path?: unknown};
  return typeof componentId === 'string' && typeof path === 'string' ? path : undefined;
}

/** The value at a template's data path, read through `read`. */
function templateData(node: ComponentNode, path: string, read: Read): unknown {
  const data = node.context?.dataContext;
  return data ? read(data.dataModel.getSignal(data.resolvePath(path))) : [];
}

/**
 * The node now at the position `node` held in `parent`: the same component at
 * the same data path. A child that arrives replaces its placeholder with a new
 * node in the parent's props.
 */
export function locate(parent: ComponentNode, node: ComponentNode, read: Read): ComponentNode {
  let found: ComponentNode | undefined;
  const visit = (value: unknown): void => {
    if (found) return;
    if (isComponentNode(value)) {
      if (value.componentId === node.componentId && value.dataPath === node.dataPath) found = value;
      return;
    }
    if (value instanceof ResolvedBinding) return visit(value.value);
    if (Array.isArray(value)) return value.forEach(visit);
    if (value && typeof value === 'object' && Object.getPrototypeOf(value) === Object.prototype) {
      Object.values(value).forEach(visit);
    }
  };
  visit(read(parent.props));
  return found ?? node;
}

/**
 * Resolves once the node `find` returns can render with its data, or when
 * `settled` resolves (no more messages will come). Without `settled`,
 * resolves at once.
 */
export function whenReady(
  find: (read: Read) => ComponentNode | undefined,
  settled: PromiseLike<unknown> | undefined,
): Promise<void> {
  return new Promise(resolve => {
    let done = false;
    let stop: (() => void) | undefined;
    const finish = () => {
      if (done) return;
      done = true;
      stop?.();
      resolve();
    };
    if (!settled) return finish();
    stop = effect(() => {
      const node = find(getValue);
      if (node && canRender(node) && hasData(node, getValue)) finish();
    });
    if (done) stop();
    settled.then(finish, finish);
  });
}

/**
 * A part's value: on the server, the messages processed once the part is
 * ready; in the browser after hydration, nothing to apply (it renders the
 * state it has). While hydrating, Solid hands the browser the server's value.
 */
export function partBatch(
  inline: InlineRendering,
  ready: () => Promise<void>,
): () => MessageBatch | Promise<MessageBatch> {
  return () => {
    if (!isServer) return {messages: []};
    const wait = ready();
    return (inline.track?.(wait) ?? wait).then(() => ({
      messages: [...(inline.transcript?.() ?? [])],
    }));
  };
}

/**
 * A node whose catalog entry is a custom element (a Lit component), inline.
 * Its tag is markup, so the browser claims the server's element while
 * hydrating; the browser then hands it the node, and it renders itself. The
 * server cannot render it: web_core's Lit elements render into their light DOM
 * and bind to their data once connected, which Lit's server rendering does not
 * do. So on the server the element stays empty until the browser hydrates it.
 */
function InlineWebComponent(props: {readonly node: ComponentNode}): Element {
  const node = props.node;
  if (isServer) {
    const impl = node.impl;
    return isWebComponentImplementation(impl) ? <Dynamic component={impl.tagName} /> : null;
  }
  const owner = getOwner();
  const surfaceContext = useContext(SurfaceRenderContext);
  // Defined before the element is created or claimed, so it is upgraded already.
  const tagName = webComponentTag(node);
  let disconnect: (() => void) | undefined;
  onCleanup(() => disconnect?.());
  const connect = (element: HTMLElement) => {
    disconnect = connectWebComponent(element, owner, surfaceContext);
    (element as HTMLElement & {node?: ComponentNode}).node = node;
  };
  return <Dynamic component={tagName} ref={connect} />;
}

/** What a node renders as, inline. */
function InlineNodeView(props: {
  readonly node: ComponentNode;
  readonly parentType?: string;
  readonly fallbacks: A2uiFallbacks | undefined;
}): Element {
  const node = props.node;
  const info = {componentId: node.componentId, parentComponentType: props.parentType};
  if (canRender(node)) {
    if (isSolidImplementation(node.impl)) return <NodeContent node={node} />;
    return isWebComponentImplementation(node.impl) ? <InlineWebComponent node={node} /> : null;
  }
  if (node.state === 'pending') return props.fallbacks?.pending?.(info) ?? null;
  const error =
    node.state === 'unknown-type'
      ? {type: 'unknown-type', componentType: node.type}
      : {type: node.state};
  return props.fallbacks?.error?.({...info, error}) ?? null;
}

/**
 * One streamed part: waits for its messages (see the module comment), applies
 * them, then renders `children`. Render it inside the part's `<Loading>`: the
 * async value must be owned by that boundary. Created in the scope around it,
 * a value still pending while the browser hydrates holds that outer scope's
 * part, and so every part above it, until it resolves.
 */
export function InlinePart(props: {
  readonly inline: InlineRendering;
  readonly ready: () => Promise<void>;
  readonly children: () => Element;
}): Element {
  const batch = createMemo(partBatch(props.inline, props.ready));
  return (
    <Show when={batch()}>
      {received => {
        props.inline.apply(untrack(received));
        return props.children();
      }}
    </Show>
  );
}

/**
 * A child position, inline: waits in its own <Loading> (see the module
 * comment), then renders the node now at its position, and follows that
 * position in the browser after hydration.
 */
export function InlineChildNode(props: {
  readonly node: ComponentNode;
  readonly parent?: ComponentNode;
  readonly parentType?: string;
}): Element {
  const context = useContext(SurfaceRenderContext)!;
  const inline = context.inline!;
  const parent = props.parent;
  // In the browser, the position follows its parent's props.
  const parentProps =
    parent && !isServer ? fromA2uiSignal(parent.props, {holdWhileHydrating: true}) : undefined;
  const find = (read: Read): ComponentNode =>
    parent ? locate(parent, props.node, read) : props.node;
  const info = {componentId: props.node.componentId, parentComponentType: props.parentType};

  return (
    // Each position in its own element: a parent that re-renders its list of
    // children while the browser hydrates would otherwise take a sibling's
    // streamed HTML out of the page before that sibling has hydrated.
    <Dynamic component="a2ui-slot" style={{display: 'contents'}}>
      <Loading fallback={context.fallbacks?.pending?.(info)}>
        <InlinePart inline={inline} ready={() => whenReady(find, inline.settled)}>
          {() => {
            // Created after the part's messages are applied, so it starts at the
            // node the server rendered: a child that arrived after its parent
            // replaced the placeholder the parent's messages left. Subscribes
            // through the mirror, but reads web_core itself: right after a batch
            // is applied, the mirror has not caught up until the next flush.
            const current = createMemo(() => {
              parentProps?.();
              return find(peekValue);
            });
            return (
              <Show when={current()} keyed>
                {node => (
                  <InlineNodeView
                    node={node}
                    parentType={props.parentType}
                    fallbacks={context.fallbacks}
                  />
                )}
              </Show>
            );
          }}
        </InlinePart>
      </Loading>
    </Dynamic>
  );
}
