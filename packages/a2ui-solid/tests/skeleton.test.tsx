import {afterEach, describe, expect, it} from 'vite-plus/test';
import {MessageProcessor} from '@a2ui/web_core';
import {basicCatalog} from '@a2ui/web_core/catalogs/basic/v1';
import * as universal from '@a2ui/web_core/universal';

import {
  A2uiSkeleton,
  A2uiSurface,
  skeletonFallbacks,
  skeletonKind,
  type SolidCatalogComponent,
} from '../src/index';
import {mount, settle, waitFor} from './utils';

afterEach(() => {
  document.body.innerHTML = '';
});

describe('skeletonKind', () => {
  it.each([
    ['player_image', 'image'],
    ['heroImage', 'image'],
    ['user-avatar', 'avatar'],
    ['status_icon', 'icon'],
    ['submit_button', 'button'],
    ['section-divider', 'divider'],
    ['player_name', 'title'],
    ['cardTitle', 'title'],
    ['stat1_value', 'text'],
    ['main_column', 'group'],
    ['player_details', 'group'],
    ['stats_row', 'row'],
  ] as const)('reads %s as %s', (componentId, kind) => {
    expect(skeletonKind({componentId, parentComponentType: 'Column'})).toBe(kind);
  });

  it('makes an unnamed child of a Row an inline block', () => {
    expect(skeletonKind({componentId: 'stat2', parentComponentType: 'Row'})).toBe('inline');
    expect(skeletonKind({componentId: 'stat2', parentComponentType: 'Column'})).toBe('text');
  });

  it('makes the root, which has no parent, a block', () => {
    expect(skeletonKind({componentId: 'root'})).toBe('block');
  });

  it('does not match a hint inside a longer word', () => {
    // "imagery" and "renamed" contain "image" and "name" but are other words.
    expect(skeletonKind({componentId: 'imagery_note', parentComponentType: 'Column'})).toBe('text');
    expect(skeletonKind({componentId: 'renamed_label', parentComponentType: 'Column'})).toBe(
      'text',
    );
  });
});

describe('A2uiSkeleton', () => {
  it('renders a hidden element with its shape and its own styles', () => {
    const element = A2uiSkeleton({componentId: 'player_image'});
    expect(element.localName).toBe('a2ui-skeleton');
    expect(element.getAttribute('kind')).toBe('image');
    expect(element.getAttribute('aria-hidden')).toBe('true');
    expect(element.dataset['componentId']).toBe('player_image');
    expect(element.shadowRoot?.querySelector('style')?.textContent).toContain(':host');
  });

  it('gives a line of text the same width for the same id, and varies it between ids', () => {
    const width = (id: string) =>
      A2uiSkeleton({componentId: id, kind: 'text'}).style.getPropertyValue('--_width');
    expect(width('line_a')).toBe(width('line_a'));
    expect(new Set(['line_a', 'line_b', 'line_c', 'line_d'].map(width)).size).toBeGreaterThan(1);
    expect(width('line_a')).toMatch(/^\d+(\.\d)?em$/);
  });

  it('fills a group with stacked lines and a row with blocks side by side', () => {
    const parts = (id: string) =>
      [...A2uiSkeleton({componentId: id}).children].map(child => child.getAttribute('kind'));
    expect(parts('main_column')).toEqual(['text', 'text', 'text']);
    expect(parts('stats_row')).toEqual(['inline', 'inline', 'inline']);
    expect(parts('player_name')).toEqual([]);
  });

  it('takes an explicit kind over the id', () => {
    expect(A2uiSkeleton({componentId: 'player_image', kind: 'avatar'}).getAttribute('kind')).toBe(
      'avatar',
    );
  });
});

function surfaceWith(components: Record<string, unknown>[]) {
  const processor = new MessageProcessor<SolidCatalogComponent>([basicCatalog]);
  const create = {surfaceId: 's1', catalogId: basicCatalog.id};
  processor.processMessages([
    {
      version: '1.0',
      createSurface: components.length > 0 ? {...create, components} : create,
    },
  ] as never);
  return {processor, surface: processor.model.getSurface('s1')!};
}

// Published web_core releases do not ask for fallbacks inside their containers
// yet (proposed in a2ui-project/a2ui#4500). This test runs once one does.
const HAS_FALLBACK_REQUEST = 'A2UI_FALLBACK_REQUEST_EVENT' in universal;

describe('skeletonFallbacks', () => {
  it('shows a skeleton for the root before it arrives', async () => {
    const {surface} = surfaceWith([]);
    const {container, dispose} = mount(() => (
      <A2uiSurface surface={surface} fallbacks={skeletonFallbacks} />
    ));
    await waitFor(() =>
      expect(container.querySelector('a2ui-skeleton')?.getAttribute('kind')).toBe('block'),
    );
    dispose();
  });

  it('shows nothing for pending children, whose size is unknown', async () => {
    const {surface} = surfaceWith([
      {id: 'root', component: 'Column', children: ['player_image', 'player_name']},
    ]);
    const {container, dispose} = mount(() => (
      <A2uiSurface surface={surface} fallbacks={skeletonFallbacks} />
    ));
    await waitFor(() => expect(container.querySelector('a2ui-basic-column')).not.toBeNull());
    await settle();
    expect(container.querySelector('a2ui-skeleton')).toBeNull();
    dispose();
  });
});

describe('A2uiSkeleton as the pending fallback', () => {
  it.runIf(HAS_FALLBACK_REQUEST)(
    'shapes the skeletons of pending children inside a basic catalog Column',
    async () => {
      const {processor, surface} = surfaceWith([
        {id: 'root', component: 'Column', children: ['player_image', 'player_name', 'stat']},
      ]);
      const {container, dispose} = mount(() => (
        <A2uiSurface surface={surface} fallbacks={{pending: A2uiSkeleton}} />
      ));
      await waitFor(() => expect(container.querySelectorAll('a2ui-skeleton')).toHaveLength(3));
      const kinds = [...container.querySelectorAll('a2ui-skeleton')].map(element =>
        element.getAttribute('kind'),
      );
      expect(kinds).toEqual(['image', 'title', 'text']);

      processor.processMessages([
        {
          version: '1.0',
          updateComponents: {
            surfaceId: 's1',
            components: [{id: 'player_name', component: 'Text', text: 'Marcus'}],
          },
        },
      ] as never);
      await waitFor(() => expect(container.textContent).toContain('Marcus'));
      await settle();
      expect(container.querySelector('a2ui-skeleton[data-component-id="player_name"]')).toBeNull();
      expect(container.querySelectorAll('a2ui-skeleton')).toHaveLength(2);
      dispose();
    },
  );
});
