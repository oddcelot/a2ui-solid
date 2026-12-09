import {
  type Accessor,
  createEffect,
  createMemo,
  createSignal,
  For,
  onCleanup,
  onSettled,
  Show,
} from 'solid-js';
import type {JSX} from '@solidjs/web';
import {mcpCatalog} from '@a2ui/catalog-mcp';
import {renderMarkdown} from '@a2ui/markdown-it';
import {
  A2uiSurface,
  type A2uiFallbacks,
  createSurfaces,
  fromA2uiSignal,
  MarkdownContext,
  skeletonFallbacks,
  type SolidCatalogComponent,
} from 'a2ui-solid';
import {compareSemVer, MessageProcessor, type SurfaceModel} from '@a2ui/web_core';
import styles from './app.module.css';
import {Sidebar} from './sidebar';
import {CodeEditor, CodeView, cx, Icon, Menu, OptionGroup, Switch} from './ui';
import {type BasicRenderer, CATALOGS, DESIGN_LOADERS} from './demo-catalog';
import {
  WEB_AWESOME_THEMES,
  type WebAwesomeTheme,
  webAwesomeClasses,
} from './design-systems/webawesome';
import {EXAMPLES, type Example, findExample, readLocation, type SpecVersion} from './examples';
import {streamFromAgent} from './agent';
import {handleMcpToolAction, observeMcpApps} from './mcp';
import {
  messageDelay,
  orderMessages,
  type StreamMode,
  type StreamOrder,
  type StreamSource,
} from './streaming';

type Message = Record<string, unknown>;

/** An entry of the action log: an action the surface dispatched, or an error. */
interface LogEntry {
  readonly id: number;
  /** HH:mm:ss.SSS of when it happened. */
  readonly time: string;
  /** The action name, or 'Error'. */
  readonly type: string;
  readonly detail: unknown;
  readonly error: boolean;
}

const STREAM_MODES: readonly {
  readonly id: StreamMode;
  readonly label: string;
  readonly title: string;
}[] = [
  {id: 'off', label: 'Off', title: 'Send all messages at once'},
  {id: 'steady', label: 'Steady', title: 'Send one message every 350 ms'},
  {
    id: 'realistic',
    label: 'Realistic',
    title:
      'Time each message by its size, at about 100 tokens per second, after a short wait for the first one',
  },
];

/** A stream order, or all of them side by side. */
type OrderChoice = StreamOrder | 'compare';

const STREAM_ORDERS: readonly {
  readonly id: StreamOrder;
  readonly label: string;
  readonly title: string;
}[] = [
  {
    id: 'shell',
    label: 'Shell first',
    title: 'All components in one message, then the data one field at a time',
  },
  {
    id: 'components',
    label: 'Components one by one',
    title: 'The components one message each, then the data one field at a time',
  },
  {
    id: 'shuffled',
    label: 'Shuffled data',
    title:
      'Shell first, with the data fields in a random order, to show that order does not matter',
  },
  {
    id: 'shuffled-components',
    label: 'Shuffled components',
    title:
      'The components one message each in a random order, children before their parents too, then the data',
  },
  {
    id: 'build',
    label: 'Build up',
    title: 'The data first, then the components one message each',
  },
];

const ORDER_CHOICES: readonly {
  readonly id: OrderChoice;
  readonly label: string;
  readonly title: string;
}[] = [
  ...STREAM_ORDERS,
  {
    id: 'compare',
    label: 'Side by side',
    title: 'Every order at once, next to each other, at the same pace and from the same source',
  },
];

const STREAM_SOURCES: readonly {
  readonly id: StreamSource;
  readonly label: string;
  readonly title: string;
}[] = [
  {
    id: 'browser',
    label: 'Browser',
    title: 'Play the messages with timers in the browser; you can also step through them',
  },
  {
    id: 'server',
    label: 'Server',
    title: 'Stream the messages from the mock agent on the server, through a Solid server function',
  },
];

const BASIC_RENDERERS: readonly {
  readonly id: BasicRenderer;
  readonly label: string;
  readonly title: string;
}[] = [
  {
    id: 'solid',
    label: 'Basic catalog',
    title: "a2ui-solid's Solid components for every basic component",
  },
  {
    id: 'lit',
    label: 'Basic catalog (Lit)',
    title: "web_core's Lit elements for every basic component, as in the other renderers",
  },
  {
    id: 'shadcn',
    label: 'shadcn/ui style',
    title: "The same catalog drawn with Kobalte's accessible parts in shadcn/ui's neutral look",
  },
  {
    id: 'material',
    label: 'Material 3',
    title: "The same catalog drawn with Material Web's components in a Material dark color scheme",
  },
  {
    id: 'webawesome',
    label: 'Web Awesome',
    title: "The same catalog drawn with Web Awesome's components, in one of its free themes",
  },
];

const DEFAULT_PRIMARY_COLOR = '#1177ee';

// Before the root arrives, a block skeleton stands in for the surface; other pending
// components show nothing (see skeletonFallbacks). Broken components show a short error.
const fallbacks: A2uiFallbacks = {
  ...skeletonFallbacks,
  error: info => (
    <div class="fallback fallback--error" role="note">
      <span class="material-symbols-outlined" aria-hidden="true">
        error
      </span>
      <span>
        {info.componentId}: {info.error.type}
        {info.error.componentType ? ` (${info.error.componentType})` : ''}
      </span>
    </div>
  ),
};

function formatTime(date: Date): string {
  const pad = (n: number, len = 2) => String(n).padStart(len, '0');
  return `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}.${pad(date.getMilliseconds(), 3)}`;
}

const errorText = (error: unknown): string =>
  error instanceof Error ? error.message : String(error);

/**
 * Sets `theme.primaryColor` on the `createSurface` messages of protocol
 * versions before 1.0, which take the color from the surface theme.
 */
function applyPrimaryColor(messages: readonly Message[], primaryColor: string): Message[] {
  if (!primaryColor) return [...messages];
  return messages.map(message => {
    const create = message['createSurface'];
    if (
      typeof message['version'] !== 'string' ||
      compareSemVer(message['version'], '1.0') >= 0 ||
      !create ||
      typeof create !== 'object'
    ) {
      return message;
    }
    const surface = create as Message;
    const theme = surface['theme'] && typeof surface['theme'] === 'object' ? surface['theme'] : {};
    return {...message, createSurface: {...surface, theme: {...theme, primaryColor}}};
  });
}

/** An expression error from a function whose input had no value (`received: undefined`). */
function isMissingInputError(error: {readonly code: string; readonly message: string}): boolean {
  return error.code === 'EXPRESSION_ERROR' && /"received":\s*"undefined"/.test(error.message);
}

/** What one session of the processor plays. A new object starts a new session. */
interface SessionConfig {
  readonly example: Example;
  readonly messages: readonly Message[];
  readonly stream: StreamMode;
  readonly source: StreamSource;
  readonly autoplay: boolean;
  readonly renderer: BasicRenderer;
}

/** A processor playing a session's messages, and what the inspector shows of it. */
interface Run {
  readonly messages: readonly Message[];
  readonly surfaces: Accessor<readonly SurfaceModel<SolidCatalogComponent>[]>;
  readonly sent: Accessor<number>;
  readonly log: Accessor<readonly LogEntry[]>;
  readonly clearLog: () => void;
  /** Sends the next `count` messages. */
  readonly send: (count: number) => void;
  /** Starts streaming, if the session streams; returns a cleanup. */
  readonly start: () => (() => void) | undefined;
}

/**
 * Creates a run; call it in an owner, which disposes the processor.
 *
 * Without streaming, autoplay sends every message before the run's signals
 * exist, so the first frame of a new example is complete: nothing writes a
 * signal after the flush that created the run.
 */
function createRun(config: SessionConfig): Run {
  const {messages, stream, source, autoplay, renderer} = config;
  let nextLogId = 0;
  let cursor = 0;
  // Entries logged before the log signal exists, then the signal's setter.
  const logSink: {
    initial: LogEntry[];
    write?: (update: (entries: readonly LogEntry[]) => readonly LogEntry[]) => void;
  } = {initial: []};
  const addLog = (type: string, detail: unknown, error = false): void => {
    const entry = {id: nextLogId++, time: formatTime(new Date()), type, detail, error};
    if (logSink.write) logSink.write(entries => [entry, ...entries]);
    else logSink.initial.unshift(entry);
  };

  const processor: MessageProcessor<SolidCatalogComponent> =
    new MessageProcessor<SolidCatalogComponent>(
      [...CATALOGS[renderer], mcpCatalog as never],
      action => {
        addLog(action.name || 'Action', action);
        handleMcpToolAction(action, processor as never).catch((error: unknown) =>
          addLog('Error', errorText(error), true),
        );
      },
    );
  const surfaceErrors = processor.onSurfaceCreated(surface =>
    surface.onError.subscribe(error => {
      const detail = {code: error.code, message: error.message};
      // A function called before its input's data has arrived fails validation.
      // While messages are still to come, that is expected: log it, not as an error.
      if (cursor < messages.length && isMissingInputError(error)) {
        addLog('Waiting for data', detail);
      } else {
        addLog('Error', detail, true);
      }
    }),
  );
  onCleanup(() => {
    surfaceErrors.unsubscribe();
    processor.dispose();
  });

  const processOne = (message: Message) => {
    try {
      processor.processMessages([structuredClone(message)] as never);
    } catch (error) {
      addLog('Error', errorText(error), true);
    }
  };
  const process = (count: number) => {
    const batch = messages.slice(cursor, cursor + count);
    for (const message of batch) processOne(message);
    cursor += batch.length;
  };
  if (autoplay && stream === 'off') process(messages.length);

  // Written from processor, timer and event callbacks, which can run while Solid renders.
  const [log, writeLog] = createSignal<readonly LogEntry[]>(logSink.initial, {
    ownedWrite: true,
  });
  const [sent, setSent] = createSignal(cursor, {ownedWrite: true});
  logSink.write = update => void writeLog(update);
  const surfaces = createSurfaces(processor);

  const send = (count: number) => {
    process(count);
    setSent(cursor);
  };

  const start = () => {
    if (!autoplay || stream === 'off') return undefined;
    if (source === 'server') return streamFromServer();
    // Browser: each message after its delay, from the shared pacing.
    let timer: ReturnType<typeof setTimeout>;
    const scheduleNext = () => {
      const next = messages[cursor];
      if (!next) return;
      timer = setTimeout(
        () => {
          send(1);
          scheduleNext();
        },
        messageDelay(next, cursor, stream),
      );
    };
    scheduleNext();
    return () => clearTimeout(timer);
  };

  // Server: the agent streams the messages back; each is processed as it arrives.
  const streamFromServer = () => {
    let iterator: AsyncIterator<Message> | undefined;
    let stopped = false;
    void (async () => {
      try {
        const stream_ = await streamFromAgent([...messages], stream);
        if (stopped) return;
        iterator = (stream_ as AsyncIterable<Message>)[Symbol.asyncIterator]();
        for (;;) {
          const next = await iterator.next();
          if (stopped || next.done) break;
          processOne(next.value);
          cursor++;
          setSent(cursor);
        }
      } catch (error) {
        if (!stopped) addLog('Error', `Agent stream failed: ${errorText(error)}`, true);
      }
    })();
    // Stopping closes the stream, which ends the request and stops the agent.
    return () => {
      stopped = true;
      void iterator?.return?.();
    };
  };

  return {
    messages,
    surfaces,
    sent,
    log,
    clearLog: () => void writeLog([]),
    send,
    start,
  };
}

/**
 * A value kept in localStorage, for layout preferences. `preferred` (from the
 * URL) wins over the stored value, and is stored.
 */
function createStored<T>(
  key: string,
  fallback: T,
  parse: (text: string) => T | undefined,
  preferred?: T,
): [Accessor<T>, (value: T) => void] {
  let initial = fallback;
  try {
    if (preferred !== undefined) {
      initial = preferred;
      localStorage.setItem(key, String(preferred));
    } else {
      const text = localStorage.getItem(key);
      if (text !== null) initial = parse(text) ?? fallback;
    }
  } catch {
    // Storage can be unavailable; the value still works for this page.
  }
  // Boxed: Solid reads a function passed to createSignal as a computation.
  const [box, setBox] = createSignal({value: initial});
  const store = (next: T) => {
    setBox({value: next});
    try {
      localStorage.setItem(key, String(next));
    } catch {
      // See above.
    }
  };
  return [() => box().value, store];
}

const parseFlag = (text: string) => text === 'true';

type PanelTab = 'surface' | 'data' | 'messages' | 'actions';
const PANEL_TABS: readonly PanelTab[] = ['surface', 'data', 'messages', 'actions'];
const PANEL_MIN_HEIGHT = 140;

/** The kind of an A2UI message: its key besides `version`, such as `createSurface`. */
const messageKind = (message: Message): string =>
  Object.keys(message).find(key => key !== 'version') ?? 'message';

function ErrorMessage(props: {readonly message: string}) {
  return (
    <p class={styles.errorMessage} role="alert">
      <Icon name="error" />
      <span>{props.message}</span>
    </p>
  );
}

/**
 * The settings a link can carry besides the version and the example, with
 * their defaults: `?design=webawesome&theme=shoelace&pace=steady&order=shuffled&source=server`.
 */
const URL_DEFAULTS = {pace: 'off', order: 'shell', source: 'browser'} as const;

/** A URL parameter's value, if it is one of `options`. */
function urlChoice<T extends string>(
  name: string,
  options: readonly {readonly id: T}[],
): T | undefined {
  const value = new URLSearchParams(location.search).get(name);
  return options.find(option => option.id === value)?.id;
}

export function App() {
  const initial = readLocation();
  const [version, setVersion] = createSignal<SpecVersion>(initial.version);
  const [selectedId, setSelectedId] = createSignal(findExample(initial.version, initial.id).id);
  const [stream, setStream] = createSignal<StreamMode>(
    urlChoice('pace', STREAM_MODES) ?? URL_DEFAULTS.pace,
  );
  const [order, setOrder] = createSignal<OrderChoice>(
    urlChoice('order', ORDER_CHOICES) ?? URL_DEFAULTS.order,
  );
  const [source, setSource] = createSignal<StreamSource>(
    urlChoice('source', STREAM_SOURCES) ?? URL_DEFAULTS.source,
  );
  const [showFallbacks, setShowFallbacks] = createSignal(true);
  // Components fade in as they arrive (the @starting-style rules in styles.css).
  const [arrivals, setArrivals] = createStored('playground.arrivals', true, parseFlag);
  const [renderer, setRenderer] = createStored<BasicRenderer>(
    'playground.renderer',
    'solid',
    text => (BASIC_RENDERERS.some(item => item.id === text) ? (text as BasicRenderer) : undefined),
    urlChoice('design', BASIC_RENDERERS),
  );
  const [waTheme, setWaTheme] = createStored<WebAwesomeTheme>(
    'playground.waTheme',
    'awesome',
    text =>
      WEB_AWESOME_THEMES.some(item => item.id === text) ? (text as WebAwesomeTheme) : undefined,
    urlChoice('theme', WEB_AWESOME_THEMES),
  );
  // A design system built on web components loads them when first picked; the
  // switch waits for them, so the surface does not show undefined elements.
  void DESIGN_LOADERS[renderer()]?.();
  const pickDesign = async (id: BasicRenderer) => {
    await DESIGN_LOADERS[id]?.();
    setAutoplay(true);
    setRenderer(id);
  };
  const [autoplay, setAutoplay] = createSignal(true);
  const [run, setRun] = createSignal(0);
  const [primaryColor, setPrimaryColor] = createSignal(DEFAULT_PRIMARY_COLOR);
  // The example's messages with the create surface message edited in the panel.
  const [customMessages, setCustomMessages] = createSignal<readonly Message[] | null>(null);
  const [surfaceDraft, setSurfaceDraft] = createSignal<string | null>(null);
  const [surfaceError, setSurfaceError] = createSignal<string | null>(null);
  // Surfaces whose data model editor holds invalid JSON.
  const [invalidModels, setInvalidModels] = createSignal<
    readonly SurfaceModel<SolidCatalogComponent>[]
  >([]);
  const [sidebarOpen, setSidebarOpen] = createStored('playground.sidebarOpen', true, parseFlag);
  // In a narrow window the sidebar overlays the preview (the 720px container
  // query in app.module.css; the app is as wide as the window). There it has its
  // own state, closed at first and not stored, so closing it on a phone does not
  // hide it on a wide screen.
  const narrowQuery = matchMedia('(width <= 720px)');
  const [narrow, setNarrow] = createSignal(narrowQuery.matches);
  const onNarrowChange = (event: MediaQueryListEvent) => setNarrow(event.matches);
  narrowQuery.addEventListener('change', onNarrowChange);
  onCleanup(() => narrowQuery.removeEventListener('change', onNarrowChange));
  const [overlayOpen, setOverlayOpen] = createSignal(false);
  const showSidebar = () => (narrow() ? overlayOpen() : sidebarOpen());
  const setShowSidebar = (open: boolean) =>
    narrow() ? setOverlayOpen(open) : setSidebarOpen(open);
  const [panelOpen, setPanelOpen] = createStored('playground.panelOpen', true, parseFlag);
  const [panelHeight, setPanelHeight] = createStored('playground.panelHeight', 320, text => {
    const height = Number(text);
    return Number.isFinite(height) ? Math.max(PANEL_MIN_HEIGHT, height) : undefined;
  });
  const [tab, setTab] = createStored<PanelTab>('playground.panelTab', 'surface', text =>
    PANEL_TABS.includes(text as PanelTab) ? (text as PanelTab) : undefined,
  );

  const examples = createMemo(() => EXAMPLES[version()]);
  const example = createMemo(() => findExample(version(), selectedId()));
  const baseMessages = createMemo(() => customMessages() ?? example().messages);
  const coloredMessages = createMemo(() => applyPrimaryColor(baseMessages(), primaryColor()));
  const surfaceText = createMemo(() => {
    const create = coloredMessages().find(message => 'createSurface' in message);
    return create ? JSON.stringify(create, null, 2) : '';
  });

  // Side by side plays one session per order; otherwise there is one session.
  const comparing = () => stream() !== 'off' && order() === 'compare';
  const sessions = createMemo(() => {
    run();
    const choice = order();
    const orders: readonly StreamOrder[] = comparing()
      ? STREAM_ORDERS.map(item => item.id)
      : [choice === 'compare' ? 'shell' : choice];
    return orders.map(streamOrder => ({
      order: streamOrder,
      config: {
        example: example(),
        messages:
          stream() === 'off' ? coloredMessages() : orderMessages(coloredMessages(), streamOrder),
        stream: stream(),
        source: source(),
        autoplay: autoplay(),
        renderer: renderer(),
      } satisfies SessionConfig,
    }));
  });
  const runs = createMemo(() =>
    sessions().map(session => ({order: session.order, run: createRun(session.config)})),
  );
  // The inspector and the header show the first run (Shell first, when side by side).
  const current = () => runs()[0]!.run;
  createEffect(
    () => runs(),
    playing => {
      const stops = playing.map(entry => entry.run.start());
      return () => stops.forEach(stop => stop?.());
    },
  );
  const orderLabel = (id: StreamOrder) => STREAM_ORDERS.find(item => item.id === id)?.label;

  const restart = (play: boolean) => {
    setAutoplay(play);
    setRun(r => r + 1);
  };

  // The URL is `?version=1.0#<file-stem>`, as in the React explorer, plus the
  // design and the stream settings, so a link shows the same preview. The design
  // is always written (it is stored, so a link without it would show the
  // reader's own); the stream settings only when they are not the default.
  createEffect(
    () => ({
      version: version(),
      id: example().id,
      design: renderer(),
      theme: waTheme(),
      pace: stream(),
      order: order(),
      source: source(),
    }),
    selected => {
      const url = new URL(location.href);
      const params = url.searchParams;
      params.set('version', selected.version === 'v1.0' ? '1.0' : '0.9');
      params.set('design', selected.design);
      if (selected.design === 'webawesome') params.set('theme', selected.theme);
      else params.delete('theme');
      for (const name of ['pace', 'order', 'source'] as const) {
        if (selected[name] === URL_DEFAULTS[name]) params.delete(name);
        else params.set(name, selected[name]);
      }
      url.hash = selected.id;
      if (url.href !== location.href) history.replaceState(null, '', url);
    },
  );

  const show = (nextVersion: SpecVersion, id: string) => {
    setVersion(nextVersion);
    setSelectedId(findExample(nextVersion, id).id);
    setCustomMessages(null);
    setSurfaceDraft(null);
    setSurfaceError(null);
    setAutoplay(true);
  };
  // The hash selects the example, so links and the back button work.
  const select = (id: string) => {
    location.hash = encodeURIComponent(id);
    // The overlay sidebar steps aside once an example is picked.
    if (narrow()) setOverlayOpen(false);
  };
  const onHashChange = () => {
    const target = readLocation();
    show(target.version, target.id ?? '');
  };
  // Keeps the example when the other version has a file of the same name.
  const changeVersion = (nextVersion: SpecVersion) => {
    if (nextVersion !== version()) show(nextVersion, example().filename);
  };

  let searchInput: HTMLInputElement | undefined;
  // 'j' and 'k' step through the examples, as in the React explorer; '/' searches.
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'Escape' && narrow() && overlayOpen()) {
      setOverlayOpen(false);
      return;
    }
    const target = event.target as HTMLElement | null;
    if (
      event.ctrlKey ||
      event.metaKey ||
      event.altKey ||
      event.shiftKey ||
      (target && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName)))
    ) {
      return;
    }
    if (event.key === '/') {
      event.preventDefault();
      setShowSidebar(true);
      queueMicrotask(() => searchInput?.focus());
      return;
    }
    if (event.key !== 'j' && event.key !== 'k') return;
    event.preventDefault();
    const list = examples();
    const index = list.findIndex(item => item.id === selectedId());
    const step = event.key === 'j' ? 1 : -1;
    const next = list[(index + step + list.length) % list.length];
    if (next) select(next.id);
  };
  window.addEventListener('hashchange', onHashChange);
  // Going back across a version change changes the query, which fires only popstate.
  window.addEventListener('popstate', onHashChange);
  window.addEventListener('keydown', onKeyDown);
  onCleanup(() => {
    window.removeEventListener('hashchange', onHashChange);
    window.removeEventListener('popstate', onHashChange);
    window.removeEventListener('keydown', onKeyDown);
  });
  // Adds resize handles to the MCP apps the MCP example renders.
  onSettled(() => observeMcpApps(() => document.body));

  // A valid edit replaces the create surface message and replays the example.
  let surfaceDraftValid = true;
  const onSurfaceInput = (text: string) => {
    setSurfaceDraft(text);
    try {
      const parsed: unknown = JSON.parse(text);
      surfaceDraftValid = true;
      setSurfaceError(null);
      if (!parsed || typeof parsed !== 'object' || !('createSurface' in parsed)) return;
      setCustomMessages(
        baseMessages().map(message => ('createSurface' in message ? (parsed as Message) : message)),
      );
      setAutoplay(true);
    } catch (error) {
      surfaceDraftValid = false;
      setSurfaceError(errorText(error));
    }
  };

  const onModelValidity = (surface: SurfaceModel<SolidCatalogComponent>, valid: boolean) =>
    void setInvalidModels(models =>
      valid ? models.filter(model => model !== surface) : [...models, surface],
    );
  const dataModelInvalid = () =>
    current()
      .surfaces()
      .some(surface => invalidModels().includes(surface));

  // Side by side, the counter and the step buttons cover every run.
  const sent = () => runs().reduce((sum, entry) => sum + entry.run.sent(), 0);
  const total = () => runs().reduce((sum, entry) => sum + entry.run.messages.length, 0);
  const sendNext = () => runs().forEach(entry => entry.run.send(1));
  const sendAll = () => runs().forEach(entry => entry.run.send(entry.run.messages.length));
  // Messages can be stepped by hand unless the server is streaming them.
  const serverStreams = () => stream() !== 'off' && source() === 'server';
  const canAdvance = () => sent() < total() && !serverStreams();
  const errorCount = () =>
    current()
      .log()
      .filter(entry => entry.error).length;

  // Dragging the panel's top edge resizes it; the size is kept between visits.
  const startResize = (event: PointerEvent & {currentTarget: HTMLElement}) => {
    event.preventDefault();
    const handle = event.currentTarget;
    const startY = event.clientY;
    const startHeight = panelHeight();
    handle.setPointerCapture(event.pointerId);
    const move = (moveEvent: PointerEvent) => {
      const max = Math.max(PANEL_MIN_HEIGHT, window.innerHeight - 220);
      const height = startHeight + startY - moveEvent.clientY;
      setPanelHeight(Math.round(Math.min(max, Math.max(PANEL_MIN_HEIGHT, height))));
    };
    const stop = () => {
      handle.removeEventListener('pointermove', move);
      handle.removeEventListener('pointerup', stop);
      handle.removeEventListener('pointercancel', stop);
    };
    handle.addEventListener('pointermove', move);
    handle.addEventListener('pointerup', stop);
    handle.addEventListener('pointercancel', stop);
  };
  const resizeWithKeys = (event: KeyboardEvent) => {
    if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
    event.preventDefault();
    const step = event.key === 'ArrowUp' ? 24 : -24;
    setPanelHeight(Math.max(PANEL_MIN_HEIGHT, panelHeight() + step));
  };

  const openTab = (next: PanelTab) => {
    setTab(next);
    setPanelOpen(true);
  };

  return (
    <div class={styles.app}>
      {/* The header stays in place and holds every playback and display setting. */}
      <header class={styles.header}>
        <div class={styles.headerStart}>
          <button
            class={styles.iconButton}
            onClick={() => setShowSidebar(!showSidebar())}
            aria-label={showSidebar() ? 'Hide examples' : 'Show examples'}
            aria-pressed={showSidebar() ? 'true' : 'false'}
            title={showSidebar() ? 'Hide examples' : 'Show examples'}
          >
            <Icon name={showSidebar() ? 'left_panel_close' : 'left_panel_open'} />
          </button>
          {/* The projects' own marks, each beside its name (the dark-surface variants). */}
          <span class={styles.brand}>
            <img src="/logos/a2ui-mark-light.svg" width="20" height="20" alt="" />
            <span class={styles.brandName}>A2UI</span>
            <span class={styles.brandPlus} aria-hidden="true">
              +
            </span>
            <img src="/logos/solid-icon-flat-dark.svg" width="19" height="18" alt="" />
            <strong class={styles.brandName}>Solid</strong>
          </span>
          <span class={styles.headerDivider} aria-hidden="true" />
          <div class={styles.currentExample}>
            <h1 class={styles.exampleTitle}>{example().title}</h1>
            <span class={styles.exampleFile}>{example().filename}</span>
          </div>
        </div>

        <div class={styles.headerControls}>
          <div class={styles.segmented} role="radiogroup" aria-label="Protocol version">
            <For each={['v0.9', 'v1.0'] as const}>
              {item => (
                <button
                  role="radio"
                  aria-checked={version() === item ? 'true' : 'false'}
                  class={cx(styles.segment, version() === item && styles.segmentActive)}
                  data-version={item.slice(1)}
                  onClick={() => changeVersion(item)}
                >
                  {item}
                </button>
              )}
            </For>
          </div>

          <div class={styles.playback} role="group" aria-label="Messages">
            <button
              class={styles.iconButton}
              onClick={() => restart(false)}
              disabled={sent() === 0}
              aria-label="Clear the surface"
              title="Clear the surface (send nothing)"
            >
              <Icon name="first_page" />
            </button>
            <button
              class={styles.iconButton}
              onClick={sendNext}
              disabled={!canAdvance()}
              aria-label="Send the next message"
              title="Send the next message"
            >
              <Icon name="skip_next" />
            </button>
            <button
              class={styles.iconButton}
              onClick={sendAll}
              disabled={!canAdvance()}
              aria-label="Send all messages"
              title="Send all messages"
            >
              <Icon name="last_page" />
            </button>
            <button
              class={styles.counter}
              onClick={() => openTab('messages')}
              title="Show the messages sent"
            >
              <span class={styles.counterValue}>{`${sent()} / ${total()}`}</span>
              <span class={styles.counterLabel}>messages</span>
            </button>
            <button
              class={styles.iconButton}
              onClick={() => restart(true)}
              aria-label="Replay the example"
              title="Replay the example from the start"
            >
              <Icon name="replay" />
            </button>
          </div>

          {/* How messages are streamed: pace, order and source, in one menu. */}
          <Menu
            id="stream-menu"
            icon="stream"
            label="Stream"
            summary={
              stream() === 'off'
                ? 'Off'
                : [
                    STREAM_MODES.find(item => item.id === stream())?.label,
                    ORDER_CHOICES.find(item => item.id === order())?.label,
                    STREAM_SOURCES.find(item => item.id === source())?.label,
                  ].join(' · ')
            }
          >
            <OptionGroup
              legend="Pace"
              name="stream-pace"
              options={STREAM_MODES}
              value={stream()}
              onChange={id => {
                setAutoplay(true);
                setStream(id);
              }}
            />
            <OptionGroup
              legend="Order"
              name="stream-order"
              options={ORDER_CHOICES}
              value={order()}
              disabled={stream() === 'off'}
              onChange={id => {
                setAutoplay(true);
                setOrder(id);
              }}
            />
            <OptionGroup
              legend="Source"
              name="stream-source"
              options={STREAM_SOURCES}
              value={source()}
              disabled={stream() === 'off'}
              onChange={id => {
                setAutoplay(true);
                setSource(id);
              }}
            />
          </Menu>

          {/* What draws the basic catalog: the same A2UI, a different design system. */}
          <Menu
            id="design-menu"
            icon="palette"
            label="Design"
            summary={
              renderer() === 'webawesome'
                ? `Web Awesome · ${WEB_AWESOME_THEMES.find(item => item.id === waTheme())?.label}`
                : BASIC_RENDERERS.find(item => item.id === renderer())?.label
            }
          >
            <OptionGroup
              legend="Design system"
              name="design-system"
              options={BASIC_RENDERERS}
              value={renderer()}
              onChange={id => void pickDesign(id)}
            />
            <Show when={renderer() === 'webawesome'}>
              <OptionGroup
                legend="Web Awesome theme"
                name="web-awesome-theme"
                options={WEB_AWESOME_THEMES}
                value={waTheme()}
                onChange={setWaTheme}
              />
            </Show>
          </Menu>

          {/* How the preview looks. */}
          <Menu id="view-menu" icon="tune" label="View">
            <div class={styles.menuRow}>
              <Switch
                label="Skeletons"
                title="Show a skeleton until a surface's root arrives, and errors for broken components"
                checked={showFallbacks()}
                onChange={setShowFallbacks}
              />
            </div>
            <div class={styles.menuRow}>
              <Switch
                label="Arrivals"
                title="Fade components in as their messages arrive"
                checked={arrivals()}
                onChange={setArrivals}
              />
            </div>
            <div class={styles.menuRow}>
              <span class={styles.menuRowLabel}>Primary color</span>
              {/* Before v1.0 a surface takes its primary color from its theme; v1.0 uses the catalog's. */}
              <Show
                when={version() === 'v0.9'}
                fallback={<span class={styles.menuNote}>v1.0 uses the catalog's colors</span>}
              >
                <div class={styles.colorControl}>
                  <label class={styles.swatch} title="Primary color">
                    <input
                      type="color"
                      aria-label="Primary color"
                      value={primaryColor() || DEFAULT_PRIMARY_COLOR}
                      onInput={event => {
                        setAutoplay(true);
                        setPrimaryColor(event.currentTarget.value);
                      }}
                    />
                    <span
                      class={cx(styles.swatchChip, !primaryColor() && styles.swatchChipEmpty)}
                      style={{'background-color': primaryColor() || 'transparent'}}
                      aria-hidden="true"
                    />
                  </label>
                  <button
                    class={styles.iconButton}
                    disabled={!primaryColor()}
                    onClick={() => {
                      setAutoplay(true);
                      setPrimaryColor('');
                    }}
                    aria-label="Use the example's own color"
                    title="Use the example's own color"
                  >
                    <Icon name="format_color_reset" />
                  </button>
                </div>
              </Show>
            </div>
          </Menu>

          <button
            class={styles.iconButton}
            onClick={() => setPanelOpen(!panelOpen())}
            aria-label={panelOpen() ? 'Hide the inspector' : 'Show the inspector'}
            aria-pressed={panelOpen() ? 'true' : 'false'}
            title={panelOpen() ? 'Hide the inspector' : 'Show the inspector'}
          >
            <Icon name={panelOpen() ? 'bottom_panel_close' : 'bottom_panel_open'} />
          </button>

          <a
            class={styles.iconButton}
            href="https://github.com/oddcelot/a2ui-solid"
            target="_blank"
            rel="noopener"
            aria-label="a2ui-solid on GitHub"
            title="a2ui-solid on GitHub"
          >
            {/* The GitHub mark (Octicons, MIT). Material Symbols has no brand icons. */}
            <svg width="18" height="18" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
              <path d="M8 0c4.42 0 8 3.58 8 8a8.013 8.013 0 0 1-5.45 7.59c-.4.08-.55-.17-.55-.38 0-.27.01-1.13.01-2.2 0-.75-.25-1.23-.54-1.48 1.78-.2 3.65-.88 3.65-3.95 0-.88-.31-1.59-.82-2.15.08-.2.36-1.02-.08-2.12 0 0-.67-.22-2.2.82-.64-.18-1.32-.27-2-.27-.68 0-1.36.09-2 .27-1.53-1.03-2.2-.82-2.2-.82-.44 1.1-.16 1.92-.08 2.12-.51.56-.82 1.28-.82 2.15 0 3.06 1.86 3.75 3.64 3.95-.23.2-.44.55-.51 1.07-.46.21-1.61.55-2.33-.66-.15-.24-.6-.83-1.23-.82-.67.01-.27.38.01.53.34.19.73.9.82 1.13.16.45.68 1.31 2.69.94 0 .67.01 1.3.01 1.49 0 .21-.15.45-.55.38A7.995 7.995 0 0 1 0 8c0-4.42 3.58-8 8-8Z" />
            </svg>
          </a>
        </div>
      </header>

      <div class={cx(styles.body, !showSidebar() && styles.bodyNoSidebar)}>
        <Show when={narrow() && overlayOpen()}>
          {/* Behind the overlay sidebar: a click on the preview closes it. */}
          <div class={styles.scrim} onClick={() => setOverlayOpen(false)} aria-hidden="true" />
        </Show>
        <Show when={showSidebar()}>
          <Sidebar
            examples={examples()}
            selectedId={example().id}
            onSelect={select}
            searchRef={element => (searchInput = element)}
          />
        </Show>

        <main class={styles.workspace}>
          <section class={styles.preview} aria-label="Preview">
            <p class={styles.previewDescription}>{example().description}</p>
            <div class={comparing() ? styles.runsCompared : undefined}>
              <For each={runs()}>
                {entry => {
                  const playing = entry.run;
                  return (
                    <div
                      class={cx(
                        styles.surfaces,
                        `ds-${renderer()}`,
                        renderer() === 'webawesome' && webAwesomeClasses(waTheme()),
                      )}
                      data-arrivals={arrivals() ? '' : undefined}
                    >
                      <Show when={comparing()}>
                        <div class={styles.runHeader}>
                          <span class={styles.runLabel}>{orderLabel(entry.order)}</span>
                          <span class={styles.runCount}>
                            {`${playing.sent()} / ${playing.messages.length}`}
                          </span>
                        </div>
                      </Show>
                      <Show when={playing.surfaces().length === 0}>
                        <div class={styles.previewEmpty}>
                          <p>No surface yet.</p>
                          <button class={styles.button} onClick={() => playing.send(1)}>
                            <Icon name="skip_next" /> Send the first message
                          </button>
                        </div>
                      </Show>
                      <MarkdownContext value={renderMarkdown}>
                        <For each={playing.surfaces()}>
                          {surface => (
                            <div class={styles.surface}>
                              <A2uiSurface
                                surface={surface}
                                fallbacks={showFallbacks() ? fallbacks : undefined}
                              />
                            </div>
                          )}
                        </For>
                      </MarkdownContext>
                    </div>
                  );
                }}
              </For>
            </div>
          </section>

          {/* The inspector: a resizable panel under the preview, with one tab per view. */}
          <section
            class={cx(styles.panel, !panelOpen() && styles.panelClosed)}
            style={panelOpen() ? {height: `${panelHeight()}px`} : undefined}
            aria-label="Inspector"
          >
            <Show when={panelOpen()}>
              <div
                class={styles.resizeHandle}
                role="separator"
                aria-orientation="horizontal"
                aria-label="Resize the inspector"
                aria-valuenow={panelHeight()}
                tabindex={0}
                onPointerDown={startResize}
                onKeyDown={resizeWithKeys}
              />
            </Show>
            <div class={styles.tabBar}>
              <div class={styles.tabs} role="tablist" aria-label="Inspector views">
                <TabButton id="surface" active={tab()} open={panelOpen()} onSelect={openTab}>
                  Surface message
                  <Show when={surfaceError()}>
                    <span class={styles.tabDot} aria-label="invalid JSON" />
                  </Show>
                </TabButton>
                <TabButton id="data" active={tab()} open={panelOpen()} onSelect={openTab}>
                  Data model
                  <Show when={dataModelInvalid()}>
                    <span class={styles.tabDot} aria-label="invalid JSON" />
                  </Show>
                </TabButton>
                <TabButton id="messages" active={tab()} open={panelOpen()} onSelect={openTab}>
                  Messages
                  <span class={styles.tabCount}>{`${sent()}/${total()}`}</span>
                </TabButton>
                <TabButton id="actions" active={tab()} open={panelOpen()} onSelect={openTab}>
                  Actions
                  <Show when={current().log().length > 0}>
                    <span class={cx(styles.tabCount, errorCount() > 0 && styles.tabCountError)}>
                      {current().log().length}
                    </span>
                  </Show>
                </TabButton>
              </div>
              <div class={styles.tabActions}>
                <Show when={panelOpen() && tab() === 'actions' && current().log().length > 0}>
                  <button class={styles.textButton} onClick={() => current().clearLog()}>
                    Clear log
                  </button>
                </Show>
                <Show when={panelOpen() && (tab() === 'surface' || tab() === 'data')}>
                  <span class={styles.panelHint}>Edits apply as you type</span>
                </Show>
                <button
                  class={styles.iconButton}
                  onClick={() => setPanelOpen(!panelOpen())}
                  aria-label={panelOpen() ? 'Collapse the inspector' : 'Expand the inspector'}
                  title={panelOpen() ? 'Collapse the inspector' : 'Expand the inspector'}
                >
                  <Icon name={panelOpen() ? 'expand_more' : 'expand_less'} />
                </button>
              </div>
            </div>

            <Show when={panelOpen()}>
              <div class={styles.panelBody} role="tabpanel" aria-label={tab()}>
                <Show when={tab() === 'surface'}>
                  <div class={styles.editorPane}>
                    <Show when={surfaceError()}>
                      {message => <ErrorMessage message={message()} />}
                    </Show>
                    <CodeEditor
                      label="Create surface message JSON"
                      value={surfaceDraft() ?? surfaceText()}
                      invalid={!!surfaceError()}
                      onFocus={event => setSurfaceDraft(event.currentTarget.value)}
                      onInput={onSurfaceInput}
                      onBlur={() => {
                        if (surfaceDraftValid) setSurfaceDraft(null);
                      }}
                    />
                  </div>
                </Show>

                <Show when={tab() === 'data'}>
                  <div class={styles.dataModels}>
                    <Show
                      when={current().surfaces().length > 0}
                      fallback={<p class={styles.emptyState}>No surface yet, so no data model.</p>}
                    >
                      <For each={current().surfaces()}>
                        {surface => (
                          <DataModelEditor
                            surface={surface}
                            labeled={current().surfaces().length > 1}
                            onValidity={valid => onModelValidity(surface, valid)}
                          />
                        )}
                      </For>
                    </Show>
                  </div>
                </Show>

                <Show when={tab() === 'messages'}>
                  <ol class={styles.entries}>
                    <For each={current().messages.slice(0, sent())}>
                      {(message, index) => (
                        <li class={styles.entry}>
                          <div class={styles.entryHeader}>
                            <span class={styles.entryIndex}>{index() + 1}</span>
                            <span class={styles.entryKind}>{messageKind(message)}</span>
                          </div>
                          <CodeView code={JSON.stringify(message, null, 2)} />
                        </li>
                      )}
                    </For>
                  </ol>
                  <div class={styles.entriesFooter}>
                    <Show when={canAdvance()} fallback={<span>All {total()} messages sent.</span>}>
                      <span>{`${total() - sent()} of ${total()} still to send.`}</span>
                      <button class={styles.textButton} onClick={() => current().send(1)}>
                        Send the next one
                      </button>
                    </Show>
                  </div>
                </Show>

                <Show when={tab() === 'actions'}>
                  <Show
                    when={current().log().length > 0}
                    fallback={
                      <p class={styles.emptyState}>
                        No actions yet. Buttons and inputs in the preview log their actions here.
                      </p>
                    }
                  >
                    <ol class={styles.entries}>
                      <For each={current().log()} keyed={entry => entry.id}>
                        {entry => (
                          <li class={styles.entry}>
                            <div class={styles.entryHeader}>
                              <span class={styles.entryTime}>{entry().time}</span>
                              <span
                                class={cx(styles.entryKind, entry().error && styles.entryKindError)}
                              >
                                {entry().type}
                              </span>
                            </div>
                            <CodeView code={JSON.stringify(entry().detail, null, 2)} />
                          </li>
                        )}
                      </For>
                    </ol>
                  </Show>
                </Show>
              </div>
            </Show>
          </section>
        </main>
      </div>
    </div>
  );
}

const TAB_LABEL_IDS: Record<PanelTab, string> = {
  surface: 'tab-surface',
  data: 'tab-data',
  messages: 'tab-messages',
  actions: 'tab-actions',
};

/** One tab of the inspector. Choosing a tab also opens a collapsed inspector. */
function TabButton(props: {
  readonly id: PanelTab;
  readonly active: PanelTab;
  readonly open: boolean;
  readonly onSelect: (tab: PanelTab) => void;
  readonly children: JSX.Element;
}) {
  const selected = () => props.open && props.active === props.id;
  return (
    <button
      id={TAB_LABEL_IDS[props.id]}
      role="tab"
      aria-selected={selected() ? 'true' : 'false'}
      class={cx(styles.tab, selected() && styles.tabActive)}
      onClick={() => props.onSelect(props.id)}
    >
      {props.children}
    </button>
  );
}

/** Shows a surface's data model; a valid edit replaces it. */
function DataModelEditor(props: {
  readonly surface: SurfaceModel<SolidCatalogComponent>;
  readonly labeled: boolean;
  readonly onValidity: (valid: boolean) => void;
}) {
  const {surface} = props;
  const data = fromA2uiSignal(surface.dataModel.getSignal('/'));
  const text = createMemo(() => JSON.stringify(data() ?? {}, null, 2));
  const [draft, setDraft] = createSignal<string | null>(null);
  const [error, setError] = createSignal<string | null>(null);
  let draftValid = true;

  const setValid = (valid: boolean, message: string | null) => {
    if (valid !== draftValid) props.onValidity(valid);
    draftValid = valid;
    setError(message);
  };

  const onInput = (value: string) => {
    setDraft(value);
    try {
      const parsed: unknown = JSON.parse(value);
      setValid(true, null);
      surface.dataModel.set('/', parsed);
    } catch (err) {
      setValid(false, errorText(err));
    }
  };

  return (
    <div class={styles.editorPane}>
      <Show when={props.labeled}>
        <div class={styles.surfaceLabel}>{surface.id}</div>
      </Show>
      <Show when={error()}>{message => <ErrorMessage message={message()} />}</Show>
      <CodeEditor
        label={props.labeled ? `Data model JSON of ${surface.id}` : 'Data model JSON'}
        value={draft() ?? text()}
        invalid={!!error()}
        onFocus={event => setDraft(event.currentTarget.value)}
        onInput={onInput}
        onBlur={() => {
          if (draftValid) setDraft(null);
        }}
      />
    </div>
  );
}
