/*
 * Copyright 2026 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *      https://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 *
 * Modified for a2ui-solid.
 */

import {
  type ComponentNode,
  isComponentNode,
  isWritable,
  type NodeProps,
  ResolvedBinding,
} from '@a2ui/web_core';

/**
 * Child nodes of one view by `node.id`, the token the conversion puts in view
 * props, in prop order.
 */
export type ChildIndex = Map<string, ComponentNode>;

/** The result of converting one node's props for a view. */
export interface ViewProps {
  readonly props: Record<string, unknown>;
  readonly children: ChildIndex;
  /** Top-level props whose asynchronous function is waiting for its result. */
  readonly pending: ReadonlySet<string>;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (!value || typeof value !== 'object') return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

function toViewValue(
  parent: ComponentNode,
  value: unknown,
  index: ChildIndex,
  positional: boolean,
): unknown {
  if (isComponentNode(value)) {
    // Inline, a child's token names its position, so a placeholder and the
    // component that replaces it share one: the position keeps its element.
    const token = positional ? `${value.componentId}@${value.dataPath}` : value.id;
    index.set(token, value);
    // A child at another data scope (a template item) carries its path.
    return value.dataPath === parent.dataPath ? token : {id: token, basePath: value.dataPath};
  }
  if (value instanceof ResolvedBinding) {
    return toViewValue(parent, value.value, index, positional);
  }
  if (Array.isArray(value)) {
    return value.map(item => toViewValue(parent, item, index, positional));
  }
  if (isPlainObject(value)) {
    return toViewObject(parent, value, index, positional);
  }
  // Rebuilding non-plain values (Map, Date, class instances) key-wise would strip their prototype.
  return value;
}

function toViewObject(
  parent: ComponentNode,
  props: Record<string, unknown>,
  index: ChildIndex,
  positional: boolean,
): Record<string, unknown> {
  const result: Record<string, unknown> = {};
  for (const [key, inner] of Object.entries(props)) {
    result[key] = toViewValue(parent, inner, index, positional);
    if (inner instanceof ResolvedBinding) {
      // A read-only binding gets a setter that does nothing, as GenericBinder gives literals.
      result[`set${key.charAt(0).toUpperCase()}${key.slice(1)}`] = isWritable(inner)
        ? inner.set
        : () => {};
    }
  }
  return result;
}

/**
 * Whether a binding's async value is still in flight.
 *
 * Published `@a2ui/web_core` releases do not have `ResolvedBinding.pending`
 * yet (proposed upstream in a2ui-project/a2ui#4500). Until they do, no binding
 * reports pending, and `suspendOnPendingBindings` has no effect.
 */
function isPendingBinding(binding: ResolvedBinding<unknown>): boolean {
  return (binding as {readonly pending?: PromiseLike<unknown>}).pending !== undefined;
}

/**
 * Converts a node's resolved props into the shape views are written against:
 * each binding becomes its value plus a `set<Prop>` setter, and each child
 * node becomes a token (`node.id`, or `{id, basePath}` for a template item)
 * that `buildChild` turns back into the child.
 */
export function toViewProps(node: ComponentNode, props: NodeProps, positional = false): ViewProps {
  const children: ChildIndex = new Map();
  const pending = new Set<string>();
  for (const [key, value] of Object.entries(props)) {
    if (value instanceof ResolvedBinding && isPendingBinding(value)) pending.add(key);
  }
  return {props: toViewObject(node, props, children, positional), children, pending};
}
