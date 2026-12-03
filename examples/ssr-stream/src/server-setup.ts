/**
 * Runs on the server before any other module loads. web_core's basic catalog
 * module defines its Lit elements at import, and the Worker runtime has no
 * DOM, so `class extends HTMLElement` would throw. Lit's own server shim
 * provides the base classes. `document` and `customElements` stay undefined,
 * so code that checks for a browser still finds none and nothing is defined.
 */
import {Element, HTMLElement} from '@lit-labs/ssr-dom-shim';

const scope = globalThis as Record<string, unknown>;
scope['HTMLElement'] ??= HTMLElement;
scope['Element'] ??= Element;
