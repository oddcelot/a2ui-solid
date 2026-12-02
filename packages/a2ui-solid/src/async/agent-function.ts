import {type Accessor, createMemo, onCleanup} from 'solid-js';
import type {AgentFunctionCall, SurfaceModel} from '@a2ui/web_core';
import {useA2uiSurface} from '../surface/context';

/** Options of {@link createAgentFunction}. */
export interface AgentFunctionOptions {
  /** The surface to call through. Defaults to the enclosing `A2uiSurface`. */
  readonly surface?: SurfaceModel<never>;
  /** Skips the surface's cache of agent function results. */
  readonly bypassCache?: boolean;
}

/**
 * Calls an agent function and reads its result through the Solid async graph.
 *
 * The accessor is pending while the call is in flight: a `<Loading>` above
 * the reader shows its fallback on the first call, `isPending` reports later
 * calls, a failure reaches the nearest `<Errored>`, and `refresh()` calls
 * again. A call that a newer one replaces is aborted.
 *
 * Returns `undefined` while `call` returns `undefined`.
 */
export function createAgentFunction<T = unknown>(
  call: Accessor<AgentFunctionCall | undefined>,
  options: AgentFunctionOptions = {},
): Accessor<T | undefined> {
  const surface = options.surface ?? useA2uiSurface();
  if (!surface) {
    throw new Error('createAgentFunction needs an enclosing A2uiSurface or a surface option.');
  }
  return createMemo(async () => {
    // Read every input before the first await; later reads are not tracked.
    const current = call();
    if (!current) return undefined;
    const controller = new AbortController();
    // Runs when a newer call replaces this one, or when the owner is disposed.
    onCleanup(() => controller.abort());
    return (await surface.callAgentFunction(current, {
      abortSignal: controller.signal,
      bypassCache: options.bypassCache,
    })) as T;
  });
}
