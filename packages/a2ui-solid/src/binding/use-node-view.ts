import {
  type Accessor,
  createMemo,
  type Element,
  getOwner,
  NotReadyError,
  runWithOwner,
  untrack,
  useContext,
} from 'solid-js';
import type {A2uiMetadata, ComponentNode, NodeProps} from '@a2ui/web_core';
import {UnresolvedChildReference} from '../nodes/child-node';
import {fromA2uiSignal, fromA2uiSignalLazily} from '../reactivity/bridge';
import {SurfaceRenderContext} from '../surface/context';
import type {NodeBuildChild, SolidA2uiComponentProps} from '../types';
import {hostRefsOf} from './host-refs';
import {toViewProps, type ViewProps} from './view-props';

/** Options of the views built here. */
export interface NodeViewOptions {
  /**
   * Whether reading a prop whose asynchronous function is waiting for its
   * result suspends, as an async Solid read does, instead of returning the
   * previous result (or `undefined` before the first one).
   */
  readonly suspendOnPendingBindings?: boolean;
}

/**
 * Wraps the latest converted props in an object whose property reads are
 * tracked, so a view reads `props.label` where it uses it.
 *
 * Each prop gets its own memo, made on its first read under the view's owner,
 * so a read re-runs only when that prop's value changes.
 *
 * With `suspend`, reading a prop whose result is in flight suspends, as an
 * async Solid read does: the nearest `<Loading>` shows its fallback on the
 * first load, a later change is held until the result lands, and `isPending`
 * reports it.
 */
function reactiveProps(view: Accessor<ViewProps>, suspend = false): Record<string, unknown> {
  const owner = getOwner();
  const memos = new Map<string, Accessor<unknown>>();
  const read = (key: string): unknown => {
    let memo = memos.get(key);
    if (!memo) {
      // Transparent: the memo takes no hydration id. Memos made on first read
      // are made in read order, which differs between the server's and the
      // browser's compiled output, so numbered ones would shift the keys of
      // the elements after them.
      memo = runWithOwner(owner, () =>
        createMemo(
          () => {
            const current = view();
            if (suspend && current.pending.has(key)) throw new NotReadyError(key);
            return current.props[key];
          },
          {transparent: true},
        ),
      );
      memos.set(key, memo);
    }
    return memo();
  };
  return new Proxy({} as Record<string, unknown>, {
    get: (_target, key) => (typeof key === 'string' ? read(key) : undefined),
    has: (_target, key) => typeof key === 'string' && key in view().props,
    ownKeys: () => Reflect.ownKeys(view().props),
    getOwnPropertyDescriptor: (_target, key) =>
      typeof key === 'string' && key in view().props
        ? {enumerable: true, configurable: true, value: read(key)}
        : undefined,
  });
}

/**
 * Returns the resolved props of `node` as a reactive object: bindings
 * unwrapped into values plus `set<Prop>` setters, child nodes as tokens.
 *
 * Read properties where they are used, in JSX, a memo or an effect's compute
 * function. Destructuring reads them once.
 */
export function useNodeProps<T extends Record<string, unknown> = Record<string, unknown>>(
  node: ComponentNode,
): T {
  const props = fromA2uiSignal(node.props);
  return reactiveProps(createMemo(() => toViewProps(node, props()))) as T;
}

/** What {@link createNodeView} returns: the view's props, plus lookups for built-in views. */
export interface NodeView {
  readonly view: SolidA2uiComponentProps<Record<string, unknown>>;
  /** The node's props as web_core resolved them, bindings not unwrapped. */
  readonly rawProps: Accessor<NodeProps>;
  /** The child node a token (or component id and data path) in `props` stands for. */
  readonly childNode: (id: string, basePath?: string) => ComponentNode | undefined;
}

/**
 * Builds what `createComponentImplementation` render functions receive.
 *
 * `buildChild` accepts the tokens found in `props` (and raw component ids,
 * for views that read ids elsewhere) and renders the matching child node.
 */
export function useNodeView(
  node: ComponentNode,
  buildChild: NodeBuildChild,
  options: NodeViewOptions = {},
): SolidA2uiComponentProps<Record<string, unknown>> {
  return createNodeView(node, buildChild, options).view;
}

/** {@link useNodeView}, with the raw props and child lookup the built-in views use. */
export function createNodeView(
  node: ComponentNode,
  buildChild: NodeBuildChild,
  options: NodeViewOptions = {},
): NodeView {
  const renderContext = useContext(SurfaceRenderContext);
  const surface = renderContext?.surface;
  const positional = !!renderContext?.inline;
  const resolved = fromA2uiSignal(node.props, {holdWhileHydrating: positional});
  const view = createMemo(() => toViewProps(node, resolved(), positional));
  const metadata = fromA2uiSignalLazily(node.metadata);
  const refs = hostRefsOf(node);

  const childNode = (id: string, basePath?: string): ComponentNode | undefined => {
    const children = view().children;
    const byToken = children.get(id);
    if (byToken) return byToken;
    const requested = basePath ?? node.dataPath;
    return [...children.values()].find(
      child => child.componentId === id && child.dataPath === requested,
    );
  };

  // Untracked: a view calls this in JSX (`<li>{buildChild(id)}</li>`), where a
  // tracked lookup would rebuild the child on every change to the parent's props.
  // What it renders depends only on the reference the caller passes in.
  const buildChildById = (id: string, basePath?: string): Element =>
    untrack(() => buildChildNow(id, basePath));

  const buildChildNow = (id: string, basePath?: string): Element => {
    const children = view().children;
    const byToken = children.get(id);
    if (byToken) return buildChild(byToken, basePath);

    const requested = basePath ?? node.dataPath;
    const instances = [...children.values()].filter(child => child.componentId === id);
    const match = instances.find(child => child.dataPath === requested);
    if (match) return buildChild(match, basePath);

    // An instance at another data path means the reference is fine and the
    // requested path is not one the payload created.
    const elsewhere = [...new Set(instances.map(child => child.dataPath))];
    if (elsewhere.length > 0) {
      return UnresolvedChildReference({
        surface,
        id,
        requestedPath: requested,
        detail:
          `instances exist at ${elsewhere.join(', ')}. Instances are created only at ` +
          'the data paths the payload implies; buildChild selects among them.',
        parentType: node.type,
      });
    }
    return buildChild(id, basePath);
  };

  return {
    view: {
      props: reactiveProps(view, options.suspendOnPendingBindings),
      buildChild: buildChildById,
      get metadata(): A2uiMetadata | undefined {
        return metadata();
      },
      accessibilityRef: refs.accessibilityRef,
      validationErrorsRef: refs.validationErrorsRef,
    },
    rawProps: resolved,
    childNode,
  };
}
