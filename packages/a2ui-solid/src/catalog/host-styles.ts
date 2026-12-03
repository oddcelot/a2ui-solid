import {createContext} from 'solid-js';

/**
 * Marks a catalog entry with CSS its view needs. Its host adopts the CSS into
 * the root it is connected in (the document, or a shadow root), once per
 * root, as web_core's light-DOM Lit elements do.
 */
export const HOST_STYLES = Symbol.for('a2ui.solid.hostStyles');

/**
 * Marks a catalog entry whose host element keeps its own box, instead of
 * `display: contents`. Its view styles the host, as web_core's basic catalog
 * elements style themselves.
 */
export const HOST_BOX = Symbol.for('a2ui.solid.hostBox');

/** Whether a catalog entry carries {@link HOST_BOX}. */
export function hasHostBox(implementation: unknown): boolean {
  return !!implementation && (implementation as {[HOST_BOX]?: boolean})[HOST_BOX] === true;
}

/** The host element a node's view renders in, for views that style their host. */
export const HostElementContext = createContext<HTMLElement | null>(null);

/** The CSS a catalog entry carries under {@link HOST_STYLES}, if any. */
export function hostStylesOf(implementation: unknown): string | undefined {
  return implementation ? (implementation as {[HOST_STYLES]?: string})[HOST_STYLES] : undefined;
}

interface Adopted {
  sheet?: CSSStyleSheet;
  readonly roots: WeakSet<Document | ShadowRoot>;
}

const adopted = new Map<string, Adopted>();

function constructSheet(css: string): CSSStyleSheet | undefined {
  try {
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(css);
    return sheet;
  } catch {
    // No constructable style sheets (older browsers, jsdom): a <style> element is used instead.
    return undefined;
  }
}

/** Adopts `css` into the document or shadow root that `element` is connected in. */
export function adoptStyles(element: Element, css: string): void {
  if (typeof document === 'undefined' || !element.isConnected) return;
  const node = element.getRootNode();
  const root =
    typeof ShadowRoot !== 'undefined' && node instanceof ShadowRoot ? node : element.ownerDocument;
  let entry = adopted.get(css);
  if (!entry) {
    entry = {sheet: constructSheet(css), roots: new WeakSet()};
    adopted.set(css, entry);
  }
  if (entry.roots.has(root)) return;
  entry.roots.add(root);
  if (entry.sheet && Array.isArray(root.adoptedStyleSheets)) {
    root.adoptedStyleSheets = [...root.adoptedStyleSheets, entry.sheet];
    return;
  }
  const style = element.ownerDocument.createElement('style');
  style.textContent = css;
  (root instanceof ShadowRoot ? root : root.head).append(style);
}
