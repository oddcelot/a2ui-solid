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
  createEffect,
  createMemo,
  createSignal,
  type Element,
  Match,
  Show,
  Switch,
  useContext,
} from 'solid-js';
import {Dynamic} from '@solidjs/web';
import type {MarkdownRenderer} from '@a2ui/web_core';
import {getMarkdownRenderer} from '@a2ui/web_core/universal';
import {MarkdownComponentContext, useMarkdownRenderer} from '../markdown/context';
import {SurfaceRenderContext} from '../surface/context';
import {defineBasicView, stringProp} from './basic-view';
import {TEXT_STYLES} from './styles';

const HEADINGS = new Set(['h1', 'h2', 'h3', 'h4', 'h5']);

/** A placeholder bar on the text's line, for a value whose data has not arrived. */
function PendingBar(props: {readonly short: boolean}): Element {
  return (
    <>
      <span
        class="a2ui-pending"
        style={props.short ? {'--a2ui-pending-text-width': '3.5em'} : undefined}
        aria-hidden="true"
      />
      {'​'}
    </>
  );
}

/**
 * Renders Markdown as the basic catalog does: through the app's Markdown
 * component when there is one, else through a Markdown renderer (the
 * `MarkdownContext` one, or the one registered with web_core), showing the
 * plain text until the HTML arrives.
 */
function Markdown(props: {readonly text: string; readonly fallback: Element}): Element {
  const MarkdownComponent = useContext(MarkdownComponentContext);
  if (MarkdownComponent) return <MarkdownComponent markdown={props.text} />;

  const renderer = useMarkdownRenderer();
  if (useContext(SurfaceRenderContext)?.inline) {
    return <InlineMarkdown text={props.text} renderer={renderer} fallback={props.fallback} />;
  }
  const [rendered, setRendered] = createSignal<{readonly text: string; readonly html: string}>();
  let latest = 0;
  createEffect(
    () => props.text,
    text => {
      const render = renderer ?? getMarkdownRenderer();
      if (!render) return;
      // Only the newest request may land: an older one can finish later.
      const request = ++latest;
      Promise.resolve(render(text))
        .then(html => {
          if (request === latest) setRendered({text, html});
        })
        .catch(error => console.error('[a2ui-solid] Error rendering markdown:', error));
    },
  );
  return (
    <Show when={rendered()?.text === props.text} fallback={props.fallback}>
      <span style={{display: 'contents'}} innerHTML={rendered()!.html} />
    </Show>
  );
}

/**
 * {@link Markdown} when rendering inline: the HTML is an async value, so the
 * server waits for it inside the part's `<Loading>` and the browser hydrates
 * the HTML the server rendered.
 */
function InlineMarkdown(props: {
  readonly text: string;
  readonly renderer: MarkdownRenderer | null;
  readonly fallback: Element;
}): Element {
  const html = createMemo(async () => {
    const render = props.renderer ?? getMarkdownRenderer();
    return render ? render(props.text) : undefined;
  });
  return (
    <Show when={html() !== undefined} fallback={props.fallback}>
      <span style={{display: 'contents'}} innerHTML={html()} />
    </Show>
  );
}

export const Text = defineBasicView('Text', TEXT_STYLES, 'contents', view => {
  const {props} = view;
  const variant = () => stringProp(props['variant']) || 'body';
  const text = () => {
    const value = props['text'];
    return typeof value === 'string' ? value : String((value as number | undefined) ?? '');
  };
  const pending = createMemo(() => view.awaitingData('text'));
  const {label, description} = view;
  const content = () => (pending() ? <PendingBar short={view.isCall('text')} /> : text());

  return (
    <Switch>
      <Match when={HEADINGS.has(variant())}>
        <span class={`a2ui-text a2ui-text-${variant()}`} style={view.rootStyle()}>
          <Dynamic component={variant()} aria-label={label()} aria-description={description()}>
            {content()}
          </Dynamic>
        </span>
      </Match>
      <Match when={variant() === 'caption'}>
        <span
          class="a2ui-text a2ui-text-caption"
          style={view.rootStyle()}
          role={label() !== undefined ? 'note' : undefined}
          aria-label={label()}
          aria-description={description()}
        >
          <em>{content()}</em>
        </span>
      </Match>
      <Match when={true}>
        <span
          class={`a2ui-text a2ui-text-${variant()}`}
          style={view.rootStyle()}
          role={label() !== undefined ? 'note' : undefined}
          aria-label={label()}
          aria-description={description()}
        >
          <Show
            when={!pending()}
            fallback={
              <p>
                <PendingBar short={view.isCall('text')} />
              </p>
            }
          >
            <Markdown text={text()} fallback={<span class="no-markdown-renderer">{text()}</span>} />
          </Show>
        </span>
      </Match>
    </Switch>
  );
});
