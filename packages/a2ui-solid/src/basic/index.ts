import type {Catalog, ComponentApi} from '@a2ui/web_core';
import {LABELS_ITSELF} from '../binding/host-state';
import {componentApiFields} from '../catalog/create-component-implementation';
import {A2uiSolidHost} from '../catalog/host-element';
import {HOST_BOX, HOST_STYLES} from '../catalog/host-styles';
import type {SolidCatalogComponent} from '../types';
import type {BasicViewDefinition} from './basic-view';
import {Button, Card, Column, List, Row} from './containers';
import {Divider, Icon, Image} from './media';
import {Text} from './text';

/**
 * The basic catalog components rendered with Solid, by the tag name of the
 * web_core element each one replaces.
 */
const SOLID_VIEWS: ReadonlyMap<string, BasicViewDefinition> = new Map([
  ['a2ui-basic-text', Text],
  ['a2ui-image', Image],
  ['a2ui-icon', Icon],
  ['a2ui-divider', Divider],
  ['a2ui-basic-button', Button],
  ['a2ui-basic-row', Row],
  ['a2ui-basic-column', Column],
  ['a2ui-card', Card],
  ['a2ui-list', List],
]);

/** The names of the basic catalog components that have a Solid view. */
export const SOLID_BASIC_COMPONENTS: readonly string[] = [...SOLID_VIEWS.values()].map(
  view => view.name,
);

/** One element class per basic component; its host renders whichever node it is given. */
const elements = new Map<BasicViewDefinition, typeof A2uiSolidHost>();

/** The entries made so far, per API, so that copying a catalog twice gives the same entries. */
const entries = new WeakMap<ComponentApi, SolidCatalogComponent>();

/**
 * A basic catalog entry rendered by Solid, already in its custom element
 * form: every version's entry for one component shares the tag
 * `a2ui-solid-basic-<name>`, since the element renders the view of the node
 * it is given.
 */
function solidEntry(api: ComponentApi, definition: BasicViewDefinition): SolidCatalogComponent {
  const cached = entries.get(api);
  if (cached) return cached;
  let element = elements.get(definition);
  if (!element) {
    element = class extends A2uiSolidHost {};
    elements.set(definition, element);
  }
  const entry = {
    ...componentApiFields(api),
    view: definition.view,
    tagName: `a2ui-solid-basic-${definition.name.toLowerCase()}`,
    element,
    [LABELS_ITSELF]: true,
    [HOST_STYLES]: definition.css,
    [HOST_BOX]: definition.host === 'box',
  } as SolidCatalogComponent;
  entries.set(api, entry);
  return entry;
}

/**
 * Returns a copy of `catalog` in which the basic catalog components that
 * a2ui-solid implements (Text, Image, Icon, Divider, Button, Row, Column,
 * Card and List) render with Solid instead of web_core's Lit elements.
 *
 * Only entries that are web_core's own elements are replaced, so a catalog
 * that brings its own `Text` keeps it. Each entry keeps its API (name,
 * schema, allowed parents and children), so the copy accepts exactly the
 * messages the original does, for v0.9 and v1.0 alike. The other components
 * (inputs, Tabs, Modal, media players) stay Lit elements; both kinds nest in
 * each other.
 */
export function withSolidBasicComponents<T extends ComponentApi>(
  catalog: Catalog<T>,
): Catalog<SolidCatalogComponent> {
  const components = new Map<string, SolidCatalogComponent>();
  for (const [name, entry] of catalog.components) {
    const tagName = (entry as {tagName?: unknown}).tagName;
    const definition = typeof tagName === 'string' ? SOLID_VIEWS.get(tagName) : undefined;
    components.set(
      name,
      definition ? solidEntry(entry, definition) : (entry as unknown as SolidCatalogComponent),
    );
  }
  // A copy that shares everything but the components: the functions, theme
  // schema and catalog document stay those of the original.
  const copy = Object.create(Object.getPrototypeOf(catalog)) as Catalog<SolidCatalogComponent>;
  Object.assign(copy, catalog, {components});
  return copy;
}
