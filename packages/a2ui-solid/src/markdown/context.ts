import {type Component, createContext, useContext} from 'solid-js';
import type {MarkdownRenderer} from '@a2ui/web_core';

/**
 * The function that renders Markdown to HTML for the basic catalog's `Text`,
 * such as `renderMarkdown` from `@a2ui/markdown-it`.
 *
 * ```tsx
 * <MarkdownContext value={renderMarkdown}>
 *   <A2uiSurface surface={surface} />
 * </MarkdownContext>
 * ```
 */
export const MarkdownContext = createContext<MarkdownRenderer | null>(null);

/** Returns the Markdown renderer from {@link MarkdownContext}, or `null`. */
export function useMarkdownRenderer(): MarkdownRenderer | null {
  return useContext(MarkdownContext);
}

/** What the component in {@link MarkdownComponentContext} receives. */
export interface MarkdownComponentProps {
  /** The Markdown to render. */
  readonly markdown: string;
}

/**
 * A Solid component that renders the Markdown of the basic catalog's `Text`,
 * in place of the HTML-returning function {@link MarkdownContext} takes.
 *
 * The component renders inside the app's Solid tree, below the `A2uiSurface`
 * that shows the `Text`, so it reads the app's context. When both contexts are
 * given, this one is used. `Text` reads one Markdown renderer for the whole
 * page, so give the component to every `A2uiSurface` on the page or to none.
 */
export const MarkdownComponentContext = createContext<Component<MarkdownComponentProps> | null>(
  null,
);
