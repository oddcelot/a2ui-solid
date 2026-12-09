import {type Element, For, Show} from 'solid-js';
import type {Catalog, ComponentApi} from '@a2ui/web_core';
import {
  createComponentImplementation,
  type SolidA2uiComponentProps,
  type SolidCatalogComponent,
} from 'a2ui-solid';

/*
 * What the design systems share. Each one replaces some basic components with
 * views of its own; a view keeps the replaced component's API (name, schema),
 * so the same A2UI renders, for v0.9 and v1.0 alike.
 */

/**
 * A view's props: the fields of the basic components the design systems
 * replace (v0.9 and v1.0), resolved, with the setter of the bound `value`.
 */
export interface Props {
  readonly child?: string;
  readonly variant?: string;
  readonly action?: () => void | Promise<void>;
  readonly label?: unknown;
  readonly value?: unknown;
  readonly setValue?: (value: unknown) => void;
  readonly placeholder?: string;
  readonly isValid?: boolean;
  readonly validationErrors?: readonly string[];
  readonly min?: number;
  readonly max?: number;
  readonly steps?: number;
  readonly tabs?: readonly {readonly title: unknown; readonly child: string}[];
  readonly options?: readonly {readonly label: unknown; readonly value: string}[];
  readonly displayStyle?: string;
  readonly filterable?: boolean;
  /** Divider. */
  readonly axis?: string;
  /** Modal. */
  readonly trigger?: string;
  readonly content?: string;
}
export type View = SolidA2uiComponentProps<Props>;

/** A resolved text prop as a string; anything but a string or number shows nothing. */
export const text = (value: unknown): string =>
  typeof value === 'string' || typeof value === 'number' ? String(value) : '';

/** The validation errors of a component with checks, under it. */
export function Errors(props: {readonly view: View; readonly class: string}) {
  const errors = () =>
    props.view.props.isValid === false
      ? ((props.view.props.validationErrors ?? []) as string[])
      : [];
  return (
    <Show when={errors().length > 0}>
      <ul class={props.class} ref={props.view.validationErrorsRef}>
        <For each={errors()}>{error => <li>{error}</li>}</For>
      </ul>
    </Show>
  );
}

/**
 * A Slider's range: `min` (0) to `max` (100), in `steps` steps (v1.0) or else
 * whole numbers, or hundredths of a range of 100 or less (a 0 to 1 volume).
 */
export function sliderRange(view: View) {
  const min = () => (typeof view.props.min === 'number' ? view.props.min : 0);
  const max = () => (typeof view.props.max === 'number' ? view.props.max : 100);
  const step = () => {
    const range = max() - min();
    if (typeof view.props.steps === 'number' && view.props.steps > 0 && range > 0)
      return range / view.props.steps;
    return range > 100 ? 1 : range / 100;
  };
  return {min, max, step};
}

/** A ChoicePicker's options (filtered by `filter`, when filterable) and selection. */
export function choices(view: View, filter: () => string) {
  const options = () => {
    const all = view.props.options ?? [];
    const query = filter().toLowerCase();
    return view.props.filterable && query
      ? all.filter(option => text(option.label).toLowerCase().includes(query))
      : all;
  };
  const selected = (): string[] =>
    Array.isArray(view.props.value)
      ? (view.props.value as string[])
      : typeof view.props.value === 'string'
        ? [view.props.value]
        : [];
  const multiple = () => view.props.variant === 'multipleSelection';
  /** Selects or clears one option; a mutually exclusive picker keeps one selected. */
  const choose = (value: string, on: boolean) => {
    if (!multiple()) {
      if (on) view.props.setValue?.([value]);
    } else
      view.props.setValue?.(
        on ? [...new Set([...selected(), value])] : selected().filter(item => item !== value),
      );
  };
  return {options, selected, multiple, choose};
}

/** A design system's views, by the name of the basic component each one replaces. */
export type Views = Readonly<Record<string, (view: View) => Element>>;

/** Returns a copy of `catalog` with the components named in `views` replaced. */
export function withViews(
  catalog: Catalog<SolidCatalogComponent>,
  views: Views,
): Catalog<SolidCatalogComponent> {
  const components = new Map<string, SolidCatalogComponent>();
  for (const [name, entry] of catalog.components) {
    const view = views[name];
    components.set(
      name,
      view
        ? (createComponentImplementation(
            entry as ComponentApi,
            view as never,
          ) as SolidCatalogComponent)
        : entry,
    );
  }
  // A copy that shares everything but the components (as withSolidBasicComponents does).
  const copy = Object.create(Object.getPrototypeOf(catalog)) as Catalog<SolidCatalogComponent>;
  Object.assign(copy, catalog, {components});
  return copy;
}
