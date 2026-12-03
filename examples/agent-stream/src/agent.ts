type Message = Record<string, unknown>;

interface ExampleFile {
  readonly description?: string;
  readonly messages: readonly Message[];
}

/** A message the agent streams, and when the server sent it. */
export interface AgentEvent {
  readonly message: Message;
  /** Milliseconds since the agent started, measured on the server. */
  readonly sentAt: number;
}

/**
 * The order the agent sends an example in:
 * - `shell`: all components in one message, then the data one field at a time.
 * - `components`: the components one message each, then the data one field at a time.
 */
export type AgentOrder = 'shell' | 'components';

export interface AgentOptions {
  readonly order: AgentOrder;
  /** Model output speed. */
  readonly tokensPerSecond: number;
  /** Wait before the first message, like a model's time to its first token. */
  readonly firstTokenMs: number;
}

const EXAMPLES = import.meta.glob<ExampleFile>(
  '../../../upstream/catalogs/basic/v1/examples/*.json',
  {eager: true, import: 'default'},
);

const sleep = (ms: number, signal?: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    const timer = setTimeout(resolve, ms);
    signal?.addEventListener('abort', () => {
      clearTimeout(timer);
      reject(signal.reason);
    });
  });

function findExample(id: string): ExampleFile {
  const entry = Object.entries(EXAMPLES).find(([path]) => path.endsWith(`/${id}.json`));
  if (!entry) throw new Error(`Unknown example: ${id}`);
  return entry[1];
}

const surfaceIdOf = (message: Message): unknown => {
  const body = Object.entries(message).find(([key]) => key !== 'version')?.[1];
  return body && typeof body === 'object' ? (body as Message)['surfaceId'] : undefined;
};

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

/**
 * The order a shell-first agent sends an example in: the surface, all its
 * components (in one message, or one message each), then the data one field
 * at a time.
 */
function shellFirst(messages: readonly Message[], oneByOne: boolean): Message[] {
  const result: Message[] = [];
  const waiting = new Map<unknown, Message[]>();
  const hasShell = new Set<unknown>();
  const split = (message: Message): Message[] => {
    const update = message['updateDataModel'] as Message;
    const base = typeof update['path'] === 'string' && update['path'] !== '/' ? update['path'] : '';
    return dataFields(update['value'], base).map(([path, value]) => ({
      ...message,
      updateDataModel: {...update, path, value},
    }));
  };
  for (const message of messages) {
    const surfaceId = surfaceIdOf(message);
    if ('updateDataModel' in message) {
      if (hasShell.has(surfaceId)) result.push(...split(message));
      else waiting.set(surfaceId, [...(waiting.get(surfaceId) ?? []), message]);
      continue;
    }
    const update = message['updateComponents'] as Message | undefined;
    if (update && oneByOne) {
      for (const component of update['components'] as unknown[]) {
        result.push({...message, updateComponents: {...update, components: [component]}});
      }
    } else {
      result.push(message);
    }
    if (update) {
      hasShell.add(surfaceId);
      for (const early of waiting.get(surfaceId) ?? []) result.push(...split(early));
      waiting.delete(surfaceId);
    }
  }
  for (const early of waiting.values()) result.push(...early.flatMap(split));
  return result;
}

/** The time a model takes to write `message`, with some variation. */
function generationMs(message: Message, tokensPerSecond: number): number {
  const tokens = JSON.stringify(message).length / 4;
  return (tokens / tokensPerSecond) * 1000 * (0.75 + Math.random() * 0.5);
}

/** Streams an example as a shell-first agent would, paced like model output. */
async function* stream(id: string, options: AgentOptions, signal?: AbortSignal) {
  const messages = shellFirst(findExample(id).messages, options.order === 'components');
  const start = Date.now();
  let sent = 0;
  try {
    await sleep(options.firstTokenMs, signal);
    for (const message of messages) {
      await sleep(generationMs(message, options.tokensPerSecond), signal);
      yield {message, sentAt: Date.now() - start} satisfies AgentEvent;
      sent++;
    }
  } finally {
    // Runs when the stream ends, and also when the browser goes away mid-stream.
    if (sent < messages.length) {
      console.log(`[agent] ${id}: stopped after ${sent} of ${messages.length} messages`);
    }
  }
}

/** The examples the agent can play. */
export async function listExamples(): Promise<string[]> {
  'use server';
  return Object.keys(EXAMPLES)
    .map(path =>
      path
        .split('/')
        .pop()!
        .replace(/\.json$/, ''),
    )
    .sort();
}

/**
 * Runs the mock agent on the server. The result is an async iterable, which
 * Solid's server functions stream to the browser one message at a time; if
 * the browser disconnects, the generator stops.
 */
export async function runAgent(id: string, options: AgentOptions) {
  'use server';
  return stream(id, options);
}
