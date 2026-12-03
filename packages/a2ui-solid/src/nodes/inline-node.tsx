import {createMemo, type Element, Loading, Show, untrack, useContext} from 'solid-js';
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
  /** On the server: resolves when no more messages will arrive. */
  readonly settled?: PromiseLike<unknown>;
  /** On the server: every message processed so far, in order. */
  readonly transcript?: () => readonly unknown[];
  /** In the browser: processes the messages of `batch` it has not processed yet. */
  readonly apply: (batch: MessageBatch) => void;
}

/** Whether a node can render: its component arrived, and its catalog has it. */
function canRender(node: ComponentNode): boolean {
  return node.state === 'resolved' && !!node.impl && !node.disposed;
}

/** Whether every prop bound to data has a value. */
function hasData(node: ComponentNode, read: Read): boolean {
  return Object.values(read(node.props)).every(
    value => !(value instanceof ResolvedBinding) || value.value !== undefined,
  );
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
  return () =>
    isServer
      ? ready().then(() => ({messages: [...(inline.transcript?.() ?? [])]}))
      : {messages: []};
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
    // A Lit element renders itself in the browser; inline, its tag is left empty.
    const impl = node.impl;
    return isWebComponentImplementation(impl) ? <Dynamic component={impl.tagName} /> : null;
  }
  if (node.state === 'pending') return props.fallbacks?.pending?.(info) ?? null;
  const error =
    node.state === 'unknown-type'
      ? {type: 'unknown-type', componentType: node.type}
      : {type: node.state};
  return props.fallbacks?.error?.({...info, error}) ?? null;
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
  const batch = createMemo(partBatch(inline, () => whenReady(find, inline.settled)));
  // Subscribes through the mirror, but reads web_core itself: right after a
  // batch is applied, the mirror has not caught up until the next flush.
  const current = createMemo(() => {
    parentProps?.();
    return find(peekValue);
  });
  const info = {componentId: props.node.componentId, parentComponentType: props.parentType};

  return (
    <Loading fallback={context.fallbacks?.pending?.(info)}>
      <Show when={batch()}>
        {received => {
          inline.apply(untrack(received));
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
      </Show>
    </Loading>
  );
}
