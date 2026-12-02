import {flush} from 'solid-js';
import {render} from '@solidjs/web';
import type {Element as SolidElement} from 'solid-js';

/** A rendered test tree. */
export interface Mounted {
  readonly container: HTMLElement;
  readonly dispose: () => void;
}

/** Renders `view` into a new container attached to the document. */
export function mount(view: () => SolidElement): Mounted {
  const container = document.createElement('div');
  document.body.append(container);
  const disposeRender = render(view, container);
  flush();
  return {
    container,
    dispose: () => {
      disposeRender();
      container.remove();
    },
  };
}

/**
 * Lets Solid and Lit finish their work: Solid commits on a microtask and Lit
 * elements update on microtasks too.
 */
export async function settle(rounds = 5): Promise<void> {
  for (let i = 0; i < rounds; i++) {
    flush();
    await new Promise(resolve => setTimeout(resolve, 0));
  }
  flush();
}

/** Retries `assertion` while Solid and Lit settle, then runs it a last time. */
export async function waitFor(assertion: () => void, attempts = 20): Promise<void> {
  for (let i = 0; i < attempts; i++) {
    try {
      assertion();
      return;
    } catch {
      await settle(1);
    }
  }
  assertion();
}
