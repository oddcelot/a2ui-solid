/*
 * Copyright 2024 Google LLC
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
  type Component,
  createRenderEffect,
  type Element,
  For,
  onCleanup,
  Show,
  untrack,
  useContext,
} from 'solid-js';
import {Dynamic} from '@solidjs/web';
import {type ComponentNode, ResolvedBinding} from '@a2ui/web_core';
import {
  computeColorVariant,
  injectBasicCatalogStyles,
  isValidCssColor,
} from '@a2ui/web_core/catalogs/basic/v1';
import {createNodeView} from '../binding/use-node-view';
import {HostElementContext} from '../catalog/host-styles';
import {SurfaceRenderContext} from '../surface/context';
import type {NodeViewProps} from '../types';

/** A child reference in view props: a token, or a token with the data path of a template item. */
export type ChildToken = string | {readonly id: string; readonly basePath?: string};

/** What a basic catalog view receives. */
export interface BasicView {
  /** The resolved props, read where they are used. */
  readonly props: Record<string, unknown>;
  /** `accessibility.label`, or `undefined` when it is unset or empty. */
  readonly label: () => string | undefined;
  /** `accessibility.description`, or `undefined` when it is unset or empty. */
  readonly description: () => string | undefined;
  readonly node: ComponentNode;
  /** Renders a child reference from `props`. */
  readonly buildChild: (child: ChildToken) => Element;
  /** Whether a child reference stands for a node that can render. */
  readonly canRender: (child: ChildToken) => boolean;
  /**
   * Whether a prop is bound to data (a path or a function call) that has no
   * value yet. Reading it subscribes to the prop.
   */
  readonly awaitingData: (key: string) => boolean;
  /**
   * A document-unique prefix for the ids that tie the component's labels,
   * controls and error messages together: the node's id, as on web_core's
   * elements, or when rendering inline an id made from the surface, the
   * component and its data path, which the server and the browser agree on.
   */
  readonly domId: string;
  /** The host element the view renders in, when it renders in one. */
  readonly host: HTMLElement | null;
  /** Whether the component's checks failed: `isValid` is `false`. */
  readonly invalid: () => boolean;
  /** The id of the validation errors element while it shows errors, for `aria-describedby`. */
  readonly errorId: () => string | undefined;
  /** Whether a prop is a function call, as opposed to a path or a literal. */
  readonly isCall: (key: string) => boolean;
  /**
   * For a view whose host has no box (Text): the inline style of the element
   * it renders outermost, with the flex weight and the surface theme's
   * primary colors, plus `extra`.
   */
  readonly rootStyle: (extra?: Record<string, string | undefined>) => Record<string, string>;
  /**
   * For a view whose host keeps its box: adds inline styles and attributes
   * to the host, next to the weight and theme colors it always gets. Their
   * values are tracked; `undefined` leaves one out.
   */
  readonly styleHost: (compute: () => HostState) => void;
}

/** Inline styles and attributes a view sets on its host element. */
export interface HostState {
  readonly style?: Readonly<Record<string, string | undefined>>;
  readonly attributes?: Readonly<Record<string, string | undefined>>;
}

/**
 * How a component's host element lays out, as web_core's element for it:
 * `contents` takes no box (Text), `box` is an element of its own that holds
 * the component's markup, the flex weight and the theme colors.
 */
export type HostLayout = 'contents' | 'box';

/** A Solid view for one basic catalog component, and the CSS it needs. */
export interface BasicViewDefinition {
  readonly name: string;
  readonly css: string;
  readonly host: HostLayout;
  readonly view: Component<NodeViewProps>;
}

/** `values` without the entries that are `undefined`. */
function definedValues(
  values: Readonly<Record<string, string | undefined>> | undefined,
): Record<string, string> {
  const defined: Record<string, string> = {};
  for (const [key, value] of Object.entries(values ?? {})) {
    if (value !== undefined) defined[key] = value;
  }
  return defined;
}

/** Sets `next` on the host and removes what `previous` set that `next` does not. */
function applyHostState(host: HTMLElement, next: HostState, previous: HostState | undefined): void {
  for (const name of Object.keys(previous?.style ?? {})) {
    if (next.style?.[name] === undefined) host.style.removeProperty(name);
  }
  for (const [name, value] of Object.entries(next.style ?? {})) {
    if (value !== undefined) host.style.setProperty(name, value);
  }
  for (const name of Object.keys(previous?.attributes ?? {})) {
    if (next.attributes?.[name] === undefined) host.removeAttribute(name);
  }
  for (const [name, value] of Object.entries(next.attributes ?? {})) {
    if (value !== undefined && host.getAttribute(name) !== value) host.setAttribute(name, value);
  }
}

function idOf(child: ChildToken): string {
  return typeof child === 'string' ? child : child.id;
}

function basePathOf(child: ChildToken): string | undefined {
  return typeof child === 'string' ? undefined : child.basePath;
}

/**
 * The surface theme's primary color and its variants, as web_core's basic
 * catalog elements set them on themselves.
 */
function themeStyle(node: ComponentNode): Record<string, string> {
  const color = node.context?.theme?.['primaryColor'];
  if (typeof color !== 'string' || !isValidCssColor(color)) return {};
  return {
    '--a2ui-color-primary': color,
    '--a2ui-color-primary-light': computeColorVariant('light', {colorVar: '--a2ui-color-primary'}),
    '--a2ui-color-primary-dark': computeColorVariant('dark', {colorVar: '--a2ui-color-primary'}),
    '--a2ui-color-primary-hover': computeColorVariant('hover', {
      darkVar: '--a2ui-color-primary-dark',
      lightVar: '--a2ui-color-primary-light',
    }),
  };
}

function isAuthoredBinding(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

/**
 * An id prefix for a node rendered inline, the same on the server and in the
 * browser: web_core numbers its nodes per process, so `node.id` differs. Made
 * from the surface id, the component id and the data path (which tells
 * template instances apart), like ChoicePicker's radio group names.
 */
function inlineDomId(node: ComponentNode): string {
  const surfaceId = node.context?.dataContext.surface?.id ?? 'default';
  return `a2ui-${surfaceId}-${node.componentId}-${node.dataPath}`.replace(/[^A-Za-z0-9_-]/g, '_');
}

/** Defines the Solid view of a basic catalog component. */
export function defineBasicView(
  name: string,
  css: string,
  host: HostLayout,
  render: (view: BasicView) => Element,
): BasicViewDefinition {
  const view: Component<NodeViewProps> = viewProps => {
    const node = viewProps.node;
    const hostElement = useContext(HostElementContext);
    const inlineRendering = !!useContext(SurfaceRenderContext)?.inline;
    let hostState: (() => HostState) | undefined;
    // The theme's variables (`--a2ui-spacing-m` and so on), as the Lit elements inject them.
    injectBasicCatalogStyles();
    const {view: nodeView, rawProps, childNode} = createNodeView(node, viewProps.buildChild);
    const theme = themeStyle(node);
    const authored = (key: string): unknown => node.context?.componentModel.properties[key];
    const props = nodeView.props;
    const weightStyle = (): Record<string, string> => {
      const weight = props['weight'];
      return typeof weight === 'number' || typeof weight === 'string' ? {flex: String(weight)} : {};
    };
    const accessibility = (): Record<string, unknown> | undefined => {
      const value = props['accessibility'];
      return value && typeof value === 'object' ? (value as Record<string, unknown>) : undefined;
    };

    const domId = inlineRendering ? inlineDomId(node) : node.id;
    const content = render({
      props,
      domId,
      host: hostElement,
      invalid: () => props['isValid'] === false,
      errorId: () => (validationErrors(props).length > 0 ? `${domId}-error` : undefined),
      label: () => attribute(accessibility()?.['label']),
      description: () => attribute(accessibility()?.['description']),
      node,
      buildChild: child => nodeView.buildChild(idOf(child), basePathOf(child)),
      canRender: child => {
        // Inline, every position renders and waits for its child itself.
        if (inlineRendering) return true;
        const found = childNode(idOf(child), basePathOf(child));
        return !!found && found.state === 'resolved' && !!found.impl && !found.disposed;
      },
      awaitingData: key => {
        const raw = rawProps()[key];
        const value = raw instanceof ResolvedBinding ? raw.value : raw;
        return (value === undefined || value === '') && isAuthoredBinding(authored(key));
      },
      isCall: key => {
        const value = authored(key);
        return isAuthoredBinding(value) && ('call' in value || '@call' in value);
      },
      rootStyle: (extra = {}) => {
        const style: Record<string, string> =
          host === 'contents' ? {...theme, ...weightStyle()} : {};
        for (const [key, value] of Object.entries(extra)) {
          if (value !== undefined) style[key] = value;
        }
        return style;
      },
      styleHost: compute => {
        hostState = compute;
      },
    });

    // What web_core's basic catalog elements set on themselves.
    const state = (): HostState => {
      if (host === 'contents') return {style: {display: 'contents'}};
      const extra = hostState?.();
      return {style: {...theme, ...weightStyle(), ...extra?.style}, attributes: extra?.attributes};
    };
    if (hostElement) {
      if (host === 'box') {
        createRenderEffect(state, (next, previous) => applyHostState(hostElement, next, previous));
      }
      return content;
    }
    // No host element (server rendering): the view writes its host into the markup.
    return (
      <Dynamic
        component={`a2ui-solid-basic-${name.toLowerCase()}`}
        style={definedValues(state().style)}
        {...definedValues(state().attributes)}
      >
        {content}
      </Dynamic>
    );
  };
  return {name, css, host, view};
}

/** The key of a child reference, stable while it stands for the same node. */
function childKey(child: ChildToken): string {
  return typeof child === 'string' ? child : `${child.basePath ?? ''}/${child.id}`;
}

/**
 * Renders a list of child references, each through `renderItem`. A child
 * keeps its element while its reference stays the same; a child that
 * arrives later gets a new reference, so it replaces its placeholder.
 */
export function Children(props: {
  readonly each: readonly ChildToken[];
  readonly children: (child: ChildToken) => Element;
}): Element {
  return (
    <For each={props.each} keyed={childKey}>
      {/* A row's key pins its node, so the row reads its reference once. */}
      {child => props.children(untrack(child))}
    </For>
  );
}

/**
 * Gives the host a property backed by view state, as web_core's elements
 * have (`activeIndex` on Tabs, `isOpen` on Modal), until the view is disposed.
 */
export function hostProperty<T>(
  host: HTMLElement | null,
  name: string,
  get: () => T,
  set: (value: T) => void,
): void {
  if (!host) return;
  Object.defineProperty(host, name, {configurable: true, get, set});
  onCleanup(() => {
    delete (host as unknown as Record<string, unknown>)[name];
  });
}

/** The validation messages to show: those of a failed check, or none. */
function validationErrors(props: Record<string, unknown>): readonly string[] {
  const errors = props['validationErrors'];
  return props['isValid'] === false && Array.isArray(errors) ? (errors as string[]) : [];
}

/** The validation messages of a failed check, as web_core's inputs show them. */
export function ValidationErrors(props: {readonly view: BasicView}): Element {
  return (
    <Show when={validationErrors(props.view.props).length > 0}>
      <div id={`${props.view.domId}-error`} class="a2ui-validation-errors">
        <For each={validationErrors(props.view.props)}>
          {message => <div class="a2ui-error-message">{message}</div>}
        </For>
      </div>
    </Show>
  );
}

/** Values of the basic catalog's `justify` prop as CSS. */
export const JUSTIFY_MAP: Record<string, string> = {
  start: 'flex-start',
  center: 'center',
  end: 'flex-end',
  spaceBetween: 'space-between',
  spaceAround: 'space-around',
  spaceEvenly: 'space-evenly',
  stretch: 'stretch',
};

/** Values of the basic catalog's `align` prop as CSS. */
export const ALIGN_MAP: Record<string, string> = {
  start: 'flex-start',
  center: 'center',
  end: 'flex-end',
  stretch: 'stretch',
  baseline: 'baseline',
};

/** Whether a value would produce an attribute or a visible label. */
export function hasValue(value: unknown): boolean {
  return value !== undefined && value !== null && value !== '';
}

/** An accessibility value as an attribute, or `undefined` to leave it out. */
function attribute(value: unknown): string | undefined {
  return hasValue(value) ? String(value as string | number | boolean) : undefined;
}

/** A prop as text: a string as is, a number or boolean written out, anything else empty. */
export function textOf(value: unknown): string {
  if (typeof value === 'string') return value;
  return typeof value === 'number' || typeof value === 'boolean' ? String(value) : '';
}

/** A string prop, or `undefined` when it is not a string. */
export function stringProp(value: unknown): string | undefined {
  return typeof value === 'string' ? value : undefined;
}

/** The child references in a `children` prop: an array of them, or nothing. */
export function childList(value: unknown): readonly ChildToken[] {
  return Array.isArray(value) ? (value as ChildToken[]) : [];
}
