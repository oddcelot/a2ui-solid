import {type Catalog, MessageProcessor, type SurfaceModel} from '@a2ui/web_core';
import type {SolidCatalogComponent} from 'a2ui-solid';
import {basicCatalog} from 'a2ui-solid/catalogs/basic/v1';
import {
  messageDelay,
  orderMessages,
  type StreamMode,
  type StreamOrder,
} from '../../../explorer/src/streaming';

type Message = Record<string, unknown>;

interface ExampleFile {
  readonly description?: string;
  readonly messages: readonly Message[];
}

const files = import.meta.glob<ExampleFile>('../../../upstream/catalogs/basic/v1/examples/*.json', {
  eager: true,
  import: 'default',
});

/** The v1.0 examples by id (file name without `.json`). */
export const EXAMPLES = new Map(
  Object.entries(files).map(([path, file]) => [
    path
      .split('/')
      .pop()!
      .replace(/\.json$/, ''),
    file,
  ]),
);

/**
 * Runs `fn` with `Math.random` replaced by a generator seeded with `seed`
 * (mulberry32), so a shuffled order can be replayed. Without a seed, as is.
 */
function seeded<T>(seed: number | undefined, fn: () => T): T {
  if (seed === undefined) return fn();
  const random = Math.random;
  let state = seed >>> 0;
  Math.random = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  try {
    return fn();
  } finally {
    Math.random = random;
  }
}

/** A surface being built from a paced message stream. */
export interface StreamedSurface {
  readonly processor: MessageProcessor<SolidCatalogComponent>;
  readonly surface: SurfaceModel<SolidCatalogComponent>;
  /** Every message processed so far, in order. */
  readonly transcript: () => readonly Message[];
  /** Resolves after the last message is processed. */
  readonly settled: Promise<void>;
  /** When each message was processed, in ms since the stream started. */
  readonly timeline: {readonly at: number; readonly kind: string}[];
}

/**
 * Plays an example's messages into a new processor in `order`, paced like
 * the playground's streams. The first message (which creates the surface) is
 * processed at once, so the surface exists when rendering starts.
 */
export function streamSurface(
  id: string,
  order: StreamOrder,
  pace: Exclude<StreamMode, 'off'>,
  seed?: number,
  catalog: Catalog<SolidCatalogComponent> = basicCatalog,
): StreamedSurface | undefined {
  const example = EXAMPLES.get(id);
  if (!example) return undefined;
  const messages = seeded(seed, () => orderMessages(example.messages, order));
  const processor = new MessageProcessor<SolidCatalogComponent>([catalog]);
  const start = Date.now();
  const timeline: {at: number; kind: string}[] = [];
  const processed: Message[] = [];
  const process = (message: Message) => {
    processor.processMessages([structuredClone(message)] as never);
    processed.push(message);
    timeline.push({at: Date.now() - start, kind: Object.keys(message).find(k => k !== 'version')!});
  };
  process(messages[0]!);
  const surface = processor.model.surfacesMap.values().next().value!;
  const settled = (async () => {
    for (let index = 1; index < messages.length; index++) {
      await new Promise(resolve =>
        setTimeout(resolve, messageDelay(messages[index]!, index, pace)),
      );
      process(messages[index]!);
    }
  })();
  return {processor, surface, transcript: () => processed, settled, timeline};
}
