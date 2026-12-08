import {For} from 'solid-js';
import {getRequestEvent, isServer} from '@solidjs/web';
import {type Catalog, MessageProcessor} from '@a2ui/web_core';
import {basicCatalog as litBasicCatalog} from '@a2ui/web_core/catalogs/basic/v1';
import {
  A2uiSkeleton,
  A2uiStreamedSurface,
  MarkdownContext,
  type SolidCatalogComponent,
} from 'a2ui-solid';
import markdownit from 'markdown-it';
import {basicCatalog} from 'a2ui-solid/catalogs/basic/v1';
import type {StreamMode, StreamOrder} from '../../../explorer/src/streaming';
import {EXAMPLES, streamSurface} from './stream';
import './styles.css';

const ORDERS: readonly {readonly id: StreamOrder; readonly label: string}[] = [
  {id: 'shuffled-components', label: 'Shuffled components'},
  {id: 'components', label: 'Components one by one'},
  {id: 'shell', label: 'Shell first'},
  {id: 'shuffled', label: 'Shuffled data'},
  {id: 'build', label: 'Build up'},
];

// Raw HTML in the Markdown is escaped, so the output needs no sanitizer, which
// would need a DOM on the server (`@a2ui/markdown-it` uses DOMPurify).
const markdown = markdownit({html: false});
const renderMarkdown = async (text: string) => markdown.render(text);

const PACES: readonly Exclude<StreamMode, 'off'>[] = ['realistic', 'steady'];

/** The page's settings, from the URL: the same on the server and in the browser. */
function settings() {
  const url = new URL(isServer ? getRequestEvent()!.request.url : location.href);
  const example = url.searchParams.get('example') ?? 'user-profile';
  const order = (url.searchParams.get('order') ?? 'shuffled-components') as StreamOrder;
  const pace = url.searchParams.get('pace') === 'steady' ? 'steady' : 'realistic';
  // `catalog=lit` renders every component with web_core's Lit elements.
  const catalog = url.searchParams.get('catalog') === 'lit' ? 'lit' : 'solid';
  return {example: EXAMPLES.has(example) ? example : 'user-profile', order, pace, catalog} as const;
}

function link(next: Partial<ReturnType<typeof settings>>) {
  const params = new URLSearchParams({...settings(), ...next});
  return `?${params.toString()}`;
}

/**
 * The surface, rendered on the server while its messages arrive: each part
 * waits in its own <Loading> and streams out when it is ready. The browser
 * hydrates each part as it arrives, replaying the messages it carries into its
 * own processor, and is live from then on.
 */
function StreamedSurface() {
  const catalog = (
    settings().catalog === 'lit' ? litBasicCatalog : basicCatalog
  ) as Catalog<SolidCatalogComponent>;
  if (isServer) {
    const {example, order, pace} = settings();
    const seed = new URL(getRequestEvent()!.request.url).searchParams.get('seed');
    const stream = streamSurface(
      example,
      order,
      pace,
      seed === null ? undefined : Number(seed),
      catalog,
    );
    if (!stream) return <p>Unknown example.</p>;
    return (
      <A2uiStreamedSurface
        processor={stream.processor}
        transcript={stream.transcript}
        settled={stream.settled}
        fallbacks={{pending: A2uiSkeleton}}
      />
    );
  }
  const processor = new MessageProcessor<SolidCatalogComponent>([catalog], action =>
    console.info('[a2ui] action', action.name, action),
  );
  (window as {a2uiProcessor?: unknown}).a2uiProcessor = processor;
  return <A2uiStreamedSurface processor={processor} fallbacks={{pending: A2uiSkeleton}} />;
}

export default function App() {
  const current = settings();
  return (
    <main class="page">
      <header>
        <h1>A2UI surface, rendered on the server and streamed out of order</h1>
        <p>
          The server plays the example's messages into a2ui-solid with the chosen order and pace.
          Each part of the surface waits in its own Solid <code>&lt;Loading&gt;</code> until its
          component and data have arrived; Solid streams its HTML as soon as it is ready, in
          whatever order that is. The browser hydrates each part as it lands.
        </p>
        <nav>
          <label>
            Example
            <select
              onChange={event => (location.search = link({example: event.currentTarget.value}))}
            >
              <For each={[...EXAMPLES.keys()]}>
                {id => (
                  <option value={id} selected={id === current.example}>
                    {id}
                  </option>
                )}
              </For>
            </select>
          </label>
          <span class="choices">
            <For each={ORDERS}>
              {order => (
                <a
                  href={link({order: order.id})}
                  aria-current={order.id === current.order ? 'page' : undefined}
                >
                  {order.label}
                </a>
              )}
            </For>
          </span>
          <span class="choices">
            <For each={PACES}>
              {pace => (
                <a href={link({pace})} aria-current={pace === current.pace ? 'page' : undefined}>
                  {pace}
                </a>
              )}
            </For>
          </span>
        </nav>
      </header>
      <section class="surface">
        <MarkdownContext value={renderMarkdown}>
          <StreamedSurface />
        </MarkdownContext>
      </section>
    </main>
  );
}
