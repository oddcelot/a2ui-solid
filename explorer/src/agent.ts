import {messageDelay, type StreamMode} from './streaming';

type Message = Record<string, unknown>;

const sleep = (ms: number) => new Promise<void>(resolve => setTimeout(resolve, ms));

/** Yields the messages one by one, each after its delay. */
async function* replay(messages: readonly Message[], mode: StreamMode) {
  let sent = 0;
  try {
    for (const [index, message] of messages.entries()) {
      await sleep(messageDelay(message, index, mode));
      yield message;
      sent++;
    }
  } finally {
    // Runs when the stream ends, and also when the browser goes away mid-stream.
    if (sent < messages.length) {
      console.log(`[agent] stopped after ${sent} of ${messages.length} messages`);
    }
  }
}

/**
 * The playground's mock agent. It streams the messages it is given back to the
 * browser, paced like model output; a real agent would produce them itself.
 * The result is an async iterable, which Solid's server functions stream one
 * message at a time; when the browser disconnects, the generator stops.
 */
export async function streamFromAgent(messages: Message[], mode: StreamMode) {
  'use server';
  return replay(messages, mode);
}
