import type {Element as SolidElement} from 'solid-js';
import {Dynamic, isServer} from '@solidjs/web';
import type {A2uiFallbacks, A2uiPendingInfo} from '../surface/context';

/** The shape a skeleton takes in place of a component that has not arrived. */
export type A2uiSkeletonKind =
  | 'text'
  | 'title'
  | 'image'
  | 'avatar'
  | 'icon'
  | 'button'
  | 'divider'
  | 'inline'
  | 'block'
  | 'group'
  | 'row';

const TAG = 'a2ui-skeleton';

/**
 * Words in a component id that name its likely shape, checked in order.
 * A pending node has no type yet, so the id is the best hint there is.
 */
const ID_HINTS: readonly (readonly [A2uiSkeletonKind, RegExp])[] = [
  ['avatar', /^(avatar|portrait|headshot)$/],
  ['image', /^(image|img|photo|picture|cover|thumbnail|thumb|banner|poster|artwork|hero|logo)$/],
  ['icon', /^icon$/],
  ['button', /^(button|btn|cta|submit)$/],
  ['divider', /^(divider|separator|hr|rule)$/],
  ['title', /^(title|heading|header|headline|name)$/],
  ['row', /^(row|actions|toolbar|chips|tags|stats)$/],
  [
    'group',
    /^(column|col|list|grid|group|section|container|stack|content|body|details|info|form)$/,
  ],
];

/** Splits `player_image`, `heroImage` or `stat-1-value` into lowercase words. */
function idWords(componentId: string): string[] {
  return componentId
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .toLowerCase()
    .split(/[^a-z]+/)
    .filter(Boolean);
}

/**
 * Picks a skeleton shape for a pending component from its id and the type of
 * the component that holds it. Ids such as `player_image` or `submit_button`
 * give the shape away, and container ids such as `main_column` or `stats_row`
 * become a few stacked lines or a row of blocks. Otherwise the surface's root (which has no parent) is a
 * block, a child of a Row a short inline block, and anything else a line of
 * text.
 */
export function skeletonKind(info: A2uiPendingInfo): A2uiSkeletonKind {
  const words = idWords(info.componentId);
  for (const [kind, pattern] of ID_HINTS) {
    if (words.some(word => pattern.test(word))) return kind;
  }
  if (info.parentComponentType === undefined) return 'block';
  return info.parentComponentType === 'Row' ? 'inline' : 'text';
}

/** A stable number in [0, 1) for an id, so a skeleton keeps its width across renders. */
function idFraction(componentId: string): number {
  let hash = 2166136261;
  for (let i = 0; i < componentId.length; i++) {
    hash ^= componentId.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  // Final mix, so ids that differ only in their last character spread out.
  hash ^= hash >>> 16;
  hash = Math.imul(hash, 0x85ebca6b);
  hash ^= hash >>> 13;
  hash = Math.imul(hash, 0xc2b2ae35);
  hash ^= hash >>> 16;
  return (hash >>> 0) / 2 ** 32;
}

/**
 * Widths in `em`, varied a little per id so a column of skeleton lines reads
 * as text. Each skeleton sizes itself: a percentage would depend on the
 * container, which often takes its width from its content and has none yet.
 */
const WIDTHS: Partial<Record<A2uiSkeletonKind, readonly [number, number]>> = {
  text: [8, 18],
  title: [6, 12],
  inline: [3, 7],
};

const STYLES = `
:host {
  --_tone: var(--a2ui-skeleton-color, color-mix(in srgb, currentColor 12%, transparent));
  --_shine: var(--a2ui-skeleton-shine, color-mix(in srgb, currentColor 7%, transparent));
  --_radius: var(--a2ui-skeleton-radius, 6px);
  display: block;
  box-sizing: border-box;
  max-width: 100%;
  border-radius: var(--_radius);
  background: var(--_tone);
  background-image: linear-gradient(90deg, transparent 0, var(--_shine) 50%, transparent 100%);
  background-size: 200% 100%;
  background-repeat: no-repeat;
  animation: a2ui-skeleton-shine var(--a2ui-skeleton-duration, 1.6s) cubic-bezier(0.4, 0, 0.2, 1) infinite;
  pointer-events: none;
}
/* Fixed shapes keep their size, also as flex items in a Row. */
:host([kind='avatar']),
:host([kind='icon']),
:host([kind='button']),
:host([kind='inline']) { flex-shrink: 0; }
/* Fluid shapes have their own width, capped at the space there is. */
:host([kind='text']) { width: var(--_width, 12em); height: 0.75em; margin: 0.35em 0; }
:host([kind='title']) { width: var(--_width, 9em); height: 1.1em; margin: 0.3em 0; }
:host([kind='inline']) { display: inline-block; width: var(--_width, 4em); height: 0.85em; vertical-align: middle; }
:host([kind='image']) { width: 20em; aspect-ratio: 16 / 10; max-height: 220px; }
:host([kind='avatar']) { width: 40px; height: 40px; border-radius: 50%; }
:host([kind='icon']) { width: 24px; height: 24px; border-radius: 6px; }
:host([kind='button']) { width: 112px; height: 36px; border-radius: var(--a2ui-skeleton-radius, 8px); }
:host([kind='block']) { width: 100%; height: 160px; border-radius: var(--a2ui-skeleton-radius, 12px); }
:host([kind='group']),
:host([kind='row']) { background: none; animation: none; border-radius: 0; }
:host([kind='group']) { display: grid; gap: 0.25em; justify-items: inherit; }
:host([kind='row']) { display: flex; gap: 0.75em; justify-content: center; flex-wrap: wrap; margin: 0.35em 0; }
:host([kind='divider']) { width: 100%; min-width: 8em; height: 1px; margin: 0.5em 0; animation: none; background-image: none; }
@keyframes a2ui-skeleton-shine {
  from { background-position: 150% 0; }
  to { background-position: -50% 0; }
}
@media (prefers-reduced-motion: reduce) {
  :host { animation: none; background-image: none; }
}
`;

/** Defines `<a2ui-skeleton>` once, in a browser. Its styles live in its shadow root. */
function defineSkeletonElement(): void {
  if (typeof customElements === 'undefined' || customElements.get(TAG)) return;
  class A2uiSkeletonElement extends HTMLElement {
    constructor() {
      super();
      const root = this.attachShadow({mode: 'open'});
      const style = document.createElement('style');
      style.textContent = STYLES;
      // Group and row skeletons show their parts through the slot.
      root.append(style, document.createElement('slot'));
    }
  }
  customElements.define(TAG, A2uiSkeletonElement);
}

/**
 * A placeholder shaped like the component that has not arrived yet: a line
 * of text, a title, an image, an avatar, an icon, a button or a divider.
 *
 * Renders an `<a2ui-skeleton>` element that carries its own styles, so it
 * looks the same inside the basic catalog's containers (in their shadow
 * roots) as anywhere else. Theme it with `--a2ui-skeleton-color`,
 * `--a2ui-skeleton-shine`, `--a2ui-skeleton-radius` and
 * `--a2ui-skeleton-duration`; by default it takes its tone from the text
 * color around it. It is hidden from assistive technology.
 */
export function A2uiSkeleton(
  props: A2uiPendingInfo & {readonly kind?: A2uiSkeletonKind},
): HTMLElement {
  if (isServer) return ServerSkeleton(props) as unknown as HTMLElement;
  defineSkeletonElement();
  const kind = props.kind ?? skeletonKind(props);
  const element = document.createElement(TAG);
  element.setAttribute('kind', kind);
  element.setAttribute('aria-hidden', 'true');
  element.dataset['componentId'] = props.componentId;
  // A container stands in for a few children: lines stacked, or blocks side by side.
  if (kind === 'group' || kind === 'row') {
    const part: A2uiSkeletonKind = kind === 'group' ? 'text' : 'inline';
    for (const index of [1, 2, 3]) {
      element.append(A2uiSkeleton({componentId: `${props.componentId}#${index}`, kind: part}));
    }
    return element;
  }
  const range = WIDTHS[kind];
  if (range) {
    const [min, max] = range;
    const width = min + (max - min) * idFraction(props.componentId);
    element.style.setProperty('--_width', `${Math.round(width * 10) / 10}em`);
  }
  return element;
}

/** The width a fluid skeleton gets for an id, or `undefined` for a fixed shape. */
function widthFor(kind: A2uiSkeletonKind, componentId: string): string | undefined {
  const range = WIDTHS[kind];
  if (!range) return undefined;
  const [min, max] = range;
  return `${Math.round((min + (max - min) * idFraction(componentId)) * 10) / 10}em`;
}

/** {@link A2uiSkeleton} as markup, for server rendering; styled by {@link skeletonStyles}. */
function ServerSkeleton(props: A2uiPendingInfo & {readonly kind?: A2uiSkeletonKind}): SolidElement {
  const kind = props.kind ?? skeletonKind(props);
  const part: A2uiSkeletonKind | undefined =
    kind === 'group' ? 'text' : kind === 'row' ? 'inline' : undefined;
  const width = widthFor(kind, props.componentId);
  return (
    <Dynamic
      component={TAG}
      kind={kind}
      aria-hidden="true"
      data-component-id={props.componentId}
      style={width ? {'--_width': width} : undefined}
    >
      {part
        ? [1, 2, 3].map(index => (
            <ServerSkeleton componentId={`${props.componentId}#${index}`} kind={part} />
          ))
        : null}
    </Dynamic>
  );
}

/**
 * The skeleton's styles for a page rendered on the server, where the
 * element's shadow root does not exist yet: put them in a `<style>` in the
 * page's head.
 */
export function skeletonStyles(): string {
  return STYLES.replace(/:host\(([^)]*)\)/g, 'a2ui-skeleton$1').replace(/:host/g, 'a2ui-skeleton');
}

/**
 * Fallbacks that show a block {@link A2uiSkeleton} in place of a surface
 * until its root arrives. Other pending components show nothing: their size
 * is unknown before they arrive, and a guessed shape can overflow its
 * container or shift the layout when the component replaces it.
 *
 * Spread them to add an error view:
 * `{...skeletonFallbacks, error: info => <MyError {...info} />}`. To show a
 * guessed skeleton for every pending component anyway, pass
 * `{pending: A2uiSkeleton}`.
 */
export const skeletonFallbacks: A2uiFallbacks = {
  pending: info => (info.parentComponentType === undefined ? A2uiSkeleton(info) : undefined),
};
