import {
  type Accessor,
  createMemo,
  createSignal,
  isHydrating,
  NotReadyError,
  onCleanup,
  onHydrationEnd,
} from 'solid-js';
import {isServer} from '@solidjs/web';
import {effect, type EventSource, getValue, peekValue, type Signal} from '@a2ui/web_core';

/**
 * Mirrors external state into a Solid signal.
 *
 * web_core state changes synchronously and is the source of truth, so the
 * mirror is written from web_core callbacks, which can run while a Solid
 * component or computation runs (for example when a view's first read makes
 * web_core settle a value). `ownedWrite` allows that for this signal only.
 *
 * Values are boxed, because Solid treats a function passed to
 * `createSignal` or its setter as a computation or an updater, and web_core
 * values can be functions (such as `NodeAction`).
 */
export function createMirror<T>(initial: T): [Accessor<T>, (value: T) => void] {
  const [box, setBox] = createSignal<{readonly value: T}>(
    {value: initial},
    {ownedWrite: true, equals: (a, b) => a.value === b.value},
  );
  return [() => box().value, value => setBox({value})];
}

/**
 * Reads a web_core signal as a Solid accessor.
 *
 * The value is current at once, and a web_core write becomes visible at the
 * next Solid flush, like a write to a Solid signal. Disposing the owning scope
 * stops the web_core subscription.
 */
export function fromA2uiSignal<T>(
  signal: Signal<T>,
  options: {readonly holdWhileHydrating?: boolean} = {},
): Accessor<T> {
  // A server render is pure and renders each part once, when it is ready: read
  // the current value, with no subscription writing into Solid.
  if (isServer) return () => peekValue(signal);
  // Writes are staged until the next flush, so seed the mirror with the current value.
  const [value, set] = createMirror<T>(peekValue(signal));
  // While a streamed surface hydrates, its parts replay messages that change
  // parts already hydrated. Writing those changes into Solid mid-hydration
  // would start a transition that holds every part until the stream ends, and
  // rebuild parts the server rendered. So the mirror catches up once, after.
  let holding = !!options.holdWhileHydrating && isHydrating();
  if (holding) {
    onHydrationEnd(() => {
      holding = false;
      set(peekValue(signal));
    });
  }
  onCleanup(
    effect(() => {
      const current = getValue(signal);
      if (!holding) set(current);
    }),
  );
  return value;
}

/**
 * Like {@link fromA2uiSignal}, but subscribes to web_core only when the
 * accessor is first read. For values most views never read, such as metadata.
 */
export function fromA2uiSignalLazily<T>(signal: Signal<T>): Accessor<T> {
  if (isServer) return () => peekValue(signal);
  const [value, set] = createMirror<T>(peekValue(signal));
  let stop: (() => void) | undefined;
  onCleanup(() => stop?.());
  return () => {
    stop ??= effect(() => set(getValue(signal)));
    return value();
  };
}

/**
 * Alias of {@link fromA2uiSignal} under the name `@a2ui/react` uses.
 */
export const useSignalValue: typeof fromA2uiSignal = fromA2uiSignal;

/**
 * Reads a web_core signal through the Solid async graph: the accessor is
 * pending until the value satisfies `ready`.
 *
 * While pending, the nearest `<Loading>` shows its fallback on first load.
 * When a later value is not ready, Solid keeps showing the last ready value
 * until a ready one arrives.
 */
export function fromA2uiSignalWhen<T, R extends T>(
  signal: Signal<T>,
  ready: (value: T) => value is R,
): Accessor<R> {
  const value = fromA2uiSignal(signal);
  return createMemo(() => {
    const current = value();
    if (!ready(current)) throw new NotReadyError(signal);
    return current;
  });
}

const NO_EVENT = Symbol('no event');

/**
 * Reads the latest event of a web_core event source as a Solid accessor.
 *
 * The accessor is pending until the first event arrives.
 */
export function fromA2uiEvent<T>(source: EventSource<T>): Accessor<T> {
  const [latest, set] = createMirror<T | typeof NO_EVENT>(NO_EVENT);
  const subscription = source.subscribe(value => set(value));
  onCleanup(() => subscription.unsubscribe());
  return createMemo(() => {
    const current = latest();
    if (current === NO_EVENT) throw new NotReadyError(source);
    return current;
  });
}

/**
 * Returns a Solid trigger for an event source whose events only say
 * "something changed". Call the returned function inside a tracking scope to
 * subscribe to the source.
 */
export function trackA2uiEvent(source: EventSource<unknown>): () => void {
  const [version, set] = createMirror(0);
  let count = 0;
  const subscription = source.subscribe(() => set(++count));
  onCleanup(() => subscription.unsubscribe());
  return () => void version();
}
