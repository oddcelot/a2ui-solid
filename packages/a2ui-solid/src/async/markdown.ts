import {type Accessor, createMemo} from 'solid-js';
import type {MarkdownRenderer} from '@a2ui/web_core';
import {getMarkdownRenderer} from '@a2ui/web_core/universal';
import {useMarkdownRenderer} from '../markdown/context';

/**
 * Renders Markdown to HTML through the Solid async graph, for Solid views
 * that show Markdown.
 *
 * The renderer comes from `MarkdownContext`, or from the one registered with
 * web_core. The accessor is pending while a render is in flight, and a newer
 * source replaces an older render that has not finished. Returns `undefined`
 * when there is no source or no renderer.
 */
export function createMarkdown(
  source: Accessor<string | undefined>,
  renderer: MarkdownRenderer | null = useMarkdownRenderer(),
): Accessor<string | undefined> {
  return createMemo(async () => {
    const markdown = source();
    const render = renderer ?? getMarkdownRenderer();
    if (markdown === undefined || !render) return undefined;
    return render(markdown);
  });
}
