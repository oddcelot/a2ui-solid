import {createSignal} from 'solid-js';
import {createHighlighter, type RegisteredHighlighter} from '@pierre/highlights/core';
import json from '@pierre/highlights/langs/json';
import pierreDark from '@pierre/highlights/themes/pierre-dark';

const decoder = new TextDecoder();

// Set once the WebAssembly highlighter is ready; until then code shows as plain text.
const [highlighter, setHighlighter] = createSignal<RegisteredHighlighter | null>(null);

createHighlighter({langs: [json], themes: [pierreDark]}).then(
  ready => void setHighlighter(() => ready),
  (error: unknown) => console.error('Could not load the syntax highlighter', error),
);

const escapeHtml = (text: string): string =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/**
 * Returns `code` as highlighted HTML: the contents of the `<code>` element,
 * without the `<pre>` and its theme background, so the playground's own
 * surfaces show behind it. Reactive: it re-runs once the highlighter loads.
 */
export function highlightJson(code: string): string {
  const ready = highlighter();
  if (!ready) return escapeHtml(code);
  const html = decoder.decode(ready.codeToHtml(code, {lang: 'json', theme: pierreDark}));
  return html.replace(/^<pre[^>]*><code[^>]*>/, '').replace(/<\/code><\/pre>\s*$/, '');
}
