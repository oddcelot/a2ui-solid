import {type Accessor, onCleanup} from 'solid-js';
import type {ComponentApi, MessageProcessor, SurfaceModel} from '@a2ui/web_core';
import {createMirror} from '../reactivity/bridge';

/**
 * Returns the processor's surfaces as a Solid accessor, in creation order,
 * updated as surfaces are created and deleted.
 *
 * ```tsx
 * const surfaces = createSurfaces(processor);
 * <For each={surfaces()}>{surface => <A2uiSurface surface={surface} />}</For>
 * ```
 */
export function createSurfaces<T extends ComponentApi>(
  processor: MessageProcessor<T>,
): Accessor<readonly SurfaceModel<T>[]> {
  const read = () => [...processor.getSurfaces().values()];
  const [surfaces, set] = createMirror<readonly SurfaceModel<T>[]>(read());
  const created = processor.onSurfaceCreated(() => set(read()));
  const deleted = processor.onSurfaceDeleted(() => set(read()));
  onCleanup(() => {
    created.unsubscribe();
    deleted.unsubscribe();
  });
  return surfaces;
}
