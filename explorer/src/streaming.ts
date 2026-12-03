/**
 * How the playground streams an example's messages: their order and their
 * pacing. The browser source plays them with timers; the server source sends
 * them to the agent (`./agent`), which streams them back with the same pacing.
 */

type Message = Record<string, unknown>;

/** How messages are sent: all at once, at a fixed pace, or timed like a model's output. */
export type StreamMode = 'off' | 'steady' | 'realistic';

/**
 * The order the messages arrive in when streaming:
 * - `shell`: all components in one message, then the data one field at a time.
 * - `components`: the components one message each, then the data one field at a time.
 * - `shuffled`: like `shell`, with the data fields in a random order.
 * - `shuffled-components`: like `components`, with the components in a random
 *   order, so a child can arrive before the component that holds it.
 * - `build`: the data first, then the components one message each.
 */
export type StreamOrder = 'shell' | 'components' | 'shuffled' | 'shuffled-components' | 'build';

/** Where streamed messages come from: timers in the browser, or the agent on the server. */
export type StreamSource = 'browser' | 'server';

const STEADY_DELAY_MS = 350;
// Realistic mode: a model's time to its first token, then its output speed.
const FIRST_TOKEN_DELAY_MS = 900;
const TOKENS_PER_SECOND = 100;
const CHARS_PER_TOKEN = 4;

const surfaceIdOf = (message: Message): unknown => {
  const body = Object.entries(message).find(([key]) => key !== 'version')?.[1];
  return body && typeof body === 'object' ? (body as Message)['surfaceId'] : undefined;
};

/** Splits every component list into one message per component. */
function oneComponentPerMessage(messages: readonly Message[]): Message[] {
  const result: Message[] = [];
  for (const message of messages) {
    const create = message['createSurface'] as Message | undefined;
    const update = message['updateComponents'] as Message | undefined;
    if (create?.['components']) {
      const {components, ...rest} = create;
      result.push({...message, createSurface: rest});
      for (const component of components as unknown[]) {
        result.push({
          version: message['version'],
          updateComponents: {surfaceId: create['surfaceId'], components: [component]},
        });
      }
    } else if (update) {
      for (const component of update['components'] as unknown[]) {
        result.push({...message, updateComponents: {...update, components: [component]}});
      }
    } else {
      result.push(message);
    }
  }
  return result;
}

/**
 * Moves each surface's first data model update to right after the surface is
 * created, ahead of its components, so each component shows its values as
 * soon as it arrives. Later data updates keep their place.
 */
function dataFirst(messages: readonly Message[]): Message[] {
  const result = [...messages];
  const surfaces = new Set(result.filter(m => 'createSurface' in m).map(surfaceIdOf));
  for (const surfaceId of surfaces) {
    const created = result.findIndex(m => 'createSurface' in m && surfaceIdOf(m) === surfaceId);
    const data = result.findIndex(m => 'updateDataModel' in m && surfaceIdOf(m) === surfaceId);
    if (data <= created + 1) continue;
    const [update] = result.splice(data, 1);
    result.splice(created + 1, 0, update!);
  }
  return result;
}

/** One `[path, value]` per field of a data model value; arrays stay whole. */
function dataFields(value: unknown, path: string): [string, unknown][] {
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    const entries = Object.entries(value);
    if (entries.length > 0) {
      return entries.flatMap(([key, child]) =>
        dataFields(child, `${path}/${key.replace(/~/g, '~0').replace(/\//g, '~1')}`),
      );
    }
  }
  return [[path || '/', value]];
}

/** Shuffles `items` in place (Fisher-Yates). */
function shuffle<T>(items: T[]): void {
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [items[i], items[j]] = [items[j]!, items[i]!];
  }
}

/**
 * The surface, then all its components, then the data one field at a time.
 * A data update sent before the components moves to right after them. Later
 * data updates still come after earlier ones, so the final data is the same
 * whatever the order of the fields.
 */
function componentsThenData(
  messages: readonly Message[],
  options: {
    readonly splitComponents: boolean;
    readonly shuffleComponents?: boolean;
    readonly shuffleFields: boolean;
  },
): Message[] {
  const result: Message[] = [];
  const early = new Map<unknown, Message[]>();
  const hasShell = new Set<unknown>();
  const splitData = (message: Message): Message[] => {
    const update = message['updateDataModel'] as Message;
    const base = typeof update['path'] === 'string' && update['path'] !== '/' ? update['path'] : '';
    const fields = dataFields(update['value'], base);
    if (options.shuffleFields) shuffle(fields);
    return fields.map(([path, value]) => ({...message, updateDataModel: {...update, path, value}}));
  };
  for (const message of messages) {
    const surfaceId = surfaceIdOf(message);
    if ('updateDataModel' in message) {
      if (hasShell.has(surfaceId)) result.push(...splitData(message));
      else early.set(surfaceId, [...(early.get(surfaceId) ?? []), message]);
      continue;
    }
    const create = message['createSurface'] as Message | undefined;
    const hasComponents = 'updateComponents' in message || !!create?.['components'];
    if (options.splitComponents) {
      const split = oneComponentPerMessage([message]);
      // The surface comes first either way; only its components change places.
      const [first, ...rest] = split;
      const lead = 'createSurface' in first! ? [first!] : [];
      const components = lead.length ? rest : split;
      if (options.shuffleComponents) shuffle(components);
      result.push(...lead, ...components);
    } else {
      result.push(message);
    }
    if (hasComponents) {
      hasShell.add(surfaceId);
      for (const waiting of early.get(surfaceId) ?? []) result.push(...splitData(waiting));
      early.delete(surfaceId);
    }
  }
  // A surface that never got components still gets its data.
  for (const waiting of early.values()) result.push(...waiting.flatMap(splitData));
  return result;
}

/** The messages in the order `order` sends them. */
export function orderMessages(messages: readonly Message[], order: StreamOrder): Message[] {
  switch (order) {
    case 'shell':
      return componentsThenData(messages, {splitComponents: false, shuffleFields: false});
    case 'components':
      return componentsThenData(messages, {splitComponents: true, shuffleFields: false});
    case 'shuffled':
      return componentsThenData(messages, {splitComponents: false, shuffleFields: true});
    case 'shuffled-components':
      return componentsThenData(messages, {
        splitComponents: true,
        shuffleComponents: true,
        shuffleFields: false,
      });
    case 'build':
      return dataFirst(oneComponentPerMessage(messages));
  }
}

/**
 * The part of a message a model writes for it. A message the playground split
 * out of a larger one is timed by its components only: a model writing the
 * original message writes the wrapper once.
 */
function generatedText(message: Message): string {
  const update = message['updateComponents'];
  if (update && typeof update === 'object' && 'components' in update) {
    return JSON.stringify(update.components);
  }
  return JSON.stringify(message);
}

/**
 * The wait before the message at `index`: a fixed step when steady; when
 * realistic, the time a model takes to write it, with some variation, plus
 * the time to the first token before the first message.
 */
export function messageDelay(message: Message, index: number, mode: StreamMode): number {
  if (mode === 'off') return 0;
  if (mode === 'steady') return STEADY_DELAY_MS;
  const tokens = generatedText(message).length / CHARS_PER_TOKEN;
  const jitter = 0.75 + Math.random() * 0.5;
  const writing = Math.max(40, (tokens / TOKENS_PER_SECOND) * 1000 * jitter);
  return index === 0 ? FIRST_TOKEN_DELAY_MS + writing : writing;
}
