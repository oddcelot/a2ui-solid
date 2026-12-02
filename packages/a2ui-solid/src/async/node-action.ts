import {type Accessor, action, createOptimistic, until} from 'solid-js';
import type {ActionDispatchOptions, NodeAction} from '@a2ui/web_core';

/** Options of {@link createNodeAction}. */
export interface NodeActionOptions {
  /**
   * Keeps `running` true after the action is dispatched until this returns a
   * truthy value, for example until the agent's reply has written a data
   * model path. Read reactive values in it, such as the component's props.
   */
  readonly until?: () => unknown;
}

/** What {@link createNodeAction} returns. */
export interface NodeActionHandle {
  /**
   * Runs the action. Call it inside the event handler of the user gesture:
   * the action starts synchronously, so functions that need user activation
   * can run.
   */
  readonly run: (options?: ActionDispatchOptions) => Promise<void>;
  /** Whether a run started here has not finished yet. */
  readonly running: Accessor<boolean>;
}

/**
 * Wraps an A2UI action prop in a Solid action, so a view can show that it is
 * running.
 *
 * A `NodeAction` finishes once the action is dispatched (or once a local
 * function call returns). It does not wait for the agent's reply; pass
 * `until` for that.
 *
 * ```tsx
 * const submit = createNodeAction(() => props.action);
 * <button disabled={submit.running()} onClick={() => submit.run()}>Send</button>
 * ```
 */
export function createNodeAction(
  get: Accessor<NodeAction | undefined>,
  options: NodeActionOptions = {},
): NodeActionHandle {
  const [running, setRunning] = createOptimistic(false);
  const track = action(function* (dispatched: void | Promise<void>) {
    // Shown at once; reverts to false when the action's transition completes.
    setRunning(true);
    yield dispatched;
    if (options.until) yield until(options.until);
  });
  return {
    // The action is called before the Solid action starts, inside the gesture.
    run: dispatchOptions => track(get()?.(dispatchOptions)),
    running,
  };
}
