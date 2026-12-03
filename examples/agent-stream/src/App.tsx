import {createSignal, For, onCleanup, Show} from 'solid-js';
import {MessageProcessor} from '@a2ui/web_core';
import {basicCatalog, injectBasicCatalogStyles} from '@a2ui/web_core/catalogs/basic/v1';
import {
  A2uiSurface,
  createSurfaces,
  skeletonFallbacks,
  type SolidCatalogComponent,
} from 'a2ui-solid';
import {listExamples, runAgent, type AgentEvent, type AgentOrder} from './agent';
import './styles.css';

injectBasicCatalogStyles();

/** One line of the stream log: what arrived, and when on each side. */
interface Arrival {
  readonly index: number;
  readonly kind: string;
  readonly sentAt: number;
  readonly receivedAt: number;
}

const kindOf = (message: Record<string, unknown>) => {
  const kind = Object.keys(message).find(key => key !== 'version') ?? 'message';
  const body = message[kind] as Record<string, unknown> | undefined;
  return kind === 'updateDataModel' && typeof body?.['path'] === 'string'
    ? `${kind} ${body['path']}`
    : kind;
};

export default function App() {
  const [examples, setExamples] = createSignal<string[]>([]);
  const [selected, setSelected] = createSignal('user-profile');
  const [order, setOrder] = createSignal<AgentOrder>('components');
  const [running, setRunning] = createSignal(false);
  const [arrivals, setArrivals] = createSignal<readonly Arrival[]>([], {ownedWrite: true});
  const [error, setError] = createSignal<string | null>(null, {ownedWrite: true});
  const [processor, setProcessor] = createSignal<MessageProcessor<SolidCatalogComponent>>(
    new MessageProcessor<SolidCatalogComponent>([basicCatalog]),
  );
  listExamples().then(setExamples, (cause: unknown) => setError(String(cause)));

  let stop: (() => void) | undefined;
  onCleanup(() => stop?.());

  const run = async () => {
    stop?.();
    const next = new MessageProcessor<SolidCatalogComponent>([basicCatalog]);
    processor().dispose();
    setProcessor(() => next);
    setArrivals([]);
    setError(null);
    setRunning(true);
    let cancelled = false;
    stop = () => {
      cancelled = true;
    };
    const started = performance.now();
    try {
      const events = await runAgent(selected(), {
        order: order(),
        tokensPerSecond: 100,
        firstTokenMs: 900,
      });
      let index = 0;
      for await (const event of events as AsyncIterable<AgentEvent>) {
        if (cancelled) break;
        next.processMessages([event.message] as never);
        const arrival = {
          index: ++index,
          kind: kindOf(event.message),
          sentAt: event.sentAt,
          receivedAt: Math.round(performance.now() - started),
        };
        setArrivals(list => [...list, arrival]);
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause));
    } finally {
      setRunning(false);
    }
  };

  return (
    <main class="layout">
      <header class="controls">
        <h1>A2UI agent stream</h1>
        <label>
          Example
          <select value={selected()} onChange={event => setSelected(event.currentTarget.value)}>
            <For each={examples()}>{id => <option value={id}>{id}</option>}</For>
          </select>
        </label>
        <label>
          Order
          <select
            value={order()}
            onChange={event => setOrder(event.currentTarget.value as AgentOrder)}
          >
            <option value="components">Components one by one, then data</option>
            <option value="shell">Whole shell, then data</option>
          </select>
        </label>
        <button onClick={() => void run()} disabled={running()}>
          {running() ? 'Streaming…' : 'Run agent'}
        </button>
      </header>

      <Show when={error()}>{message => <p class="error">{message()}</p>}</Show>

      <section class="surface" aria-label="Surface">
        <Show when={processor()} keyed>
          {current => {
            // Created under this run's owner, so it is disposed with the run.
            const surfaces = createSurfaces(current);
            return (
              <For each={surfaces()}>
                {surface => <A2uiSurface surface={surface} fallbacks={skeletonFallbacks} />}
              </For>
            );
          }}
        </Show>
      </section>

      <section class="log" aria-label="Stream log">
        <h2>Messages as they arrived</h2>
        <table>
          <thead>
            <tr>
              <th>#</th>
              <th>Message</th>
              <th>Sent (server)</th>
              <th>Received (browser)</th>
            </tr>
          </thead>
          <tbody>
            <For each={arrivals()}>
              {item => (
                <tr>
                  <td>{item.index}</td>
                  <td>
                    <code>{item.kind}</code>
                  </td>
                  <td>{item.sentAt} ms</td>
                  <td>{item.receivedAt} ms</td>
                </tr>
              )}
            </For>
          </tbody>
        </table>
      </section>
    </main>
  );
}
