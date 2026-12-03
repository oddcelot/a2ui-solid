import {type ComponentNode, effect, getValue, ResolvedBinding} from '@a2ui/web_core';

/**
 * Marks a catalog entry whose view sets the label, description and
 * validation attributes on its own elements, as the basic catalog's do. Its
 * host then applies only the host-level state (`aria-live`, `aria-hidden`,
 * `inert`), instead of labelling itself as a group.
 */
export const LABELS_ITSELF = Symbol.for('a2ui.solid.labelsItself');

/** Whether a catalog entry carries {@link LABELS_ITSELF}. */
export function labelsItself(implementation: unknown): boolean {
  return (
    !!implementation && (implementation as {[LABELS_ITSELF]?: boolean})[LABELS_ITSELF] === true
  );
}

function unwrap(value: unknown): unknown {
  return value instanceof ResolvedBinding ? value.value : value;
}

/** The accessibility attributes in resolved props: v1.0's `@accessibility`, or `accessibility`. */
function accessibilityOf(props: Record<string, unknown>): Record<string, unknown> | undefined {
  for (const key of ['@accessibility', 'accessibility']) {
    const value = unwrap(props[key]);
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      return value as Record<string, unknown>;
    }
  }
  return undefined;
}

function setOrRemove(element: Element, name: string, value: string | undefined): void {
  if (value === undefined) element.removeAttribute(name);
  else if (element.getAttribute(name) !== value) element.setAttribute(name, value);
}

/**
 * Keeps `aria-live`, `aria-hidden` and `inert` on `host` in step with the
 * node's accessibility attributes, as web_core does for the basic catalog's
 * Lit elements.
 *
 * @returns A function that stops and removes the attributes.
 */
export function bindHostState(host: HTMLElement, node: ComponentNode): () => void {
  const stop = effect(() => {
    const accessibility = accessibilityOf(getValue(node.props));
    const live = unwrap(accessibility?.['live']);
    setOrRemove(host, 'aria-live', typeof live === 'string' ? live : undefined);
    const hidden = unwrap(accessibility?.['hidden']);
    setOrRemove(host, 'aria-hidden', typeof hidden === 'boolean' ? String(hidden) : undefined);
    // aria-hidden alone leaves focusable descendants in the tab order.
    host.inert = hidden === true;
    host.toggleAttribute('inert', hidden === true);
  });
  return () => {
    stop();
    host.removeAttribute('aria-live');
    host.removeAttribute('aria-hidden');
    host.inert = false;
    host.removeAttribute('inert');
  };
}
