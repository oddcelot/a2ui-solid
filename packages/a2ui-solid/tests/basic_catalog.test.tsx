import {afterEach, describe, expect, it, vi} from 'vite-plus/test';
import {Catalog, MessageProcessor} from '@a2ui/web_core';
import {basicCatalog as litBasicCatalog} from '@a2ui/web_core/catalogs/basic/v1';

import {
  basicCatalog,
  SOLID_BASIC_COMPONENTS,
  withSolidBasicComponents,
} from '../src/catalogs/basic/v1';
import {
  A2uiSurface,
  type A2uiFallbacks,
  MarkdownContext,
  type SolidCatalogComponent,
} from '../src/index';
import {basicCatalog as v09BasicCatalog} from '../src/v0_9/basic_catalog/index';
import {mount, settle, waitFor} from './utils';

afterEach(() => {
  document.body.innerHTML = '';
});

function render(
  components: Record<string, unknown>[],
  options: {
    dataModel?: Record<string, unknown>;
    theme?: Record<string, unknown>;
    fallbacks?: A2uiFallbacks;
    catalog?: Catalog<SolidCatalogComponent>;
    wrap?: (surface: () => unknown) => unknown;
  } = {},
) {
  const catalog = options.catalog ?? basicCatalog;
  const actions: unknown[] = [];
  const processor = new MessageProcessor<SolidCatalogComponent>([catalog], action => {
    actions.push(action);
  });
  processor.processMessages([
    {
      version: '1.0',
      createSurface: {
        surfaceId: 's1',
        catalogId: catalog.id,
        components,
        ...(options.dataModel ? {dataModel: options.dataModel} : {}),
        ...(options.theme ? {theme: options.theme} : {}),
      },
    },
  ] as never);
  const surface = processor.model.getSurface('s1')!;
  const mounted = mount(() => <A2uiSurface surface={surface} fallbacks={options.fallbacks} />);
  const update = (components: Record<string, unknown>[]) =>
    processor.processMessages([
      {version: '1.0', updateComponents: {surfaceId: 's1', components}},
    ] as never);
  const setData = (path: string, value: unknown) =>
    processor.processMessages([
      {version: '1.0', updateDataModel: {surfaceId: 's1', path, value}},
    ] as never);
  return {...mounted, processor, surface, update, setData, actions};
}

describe('the Solid basic catalog', () => {
  it('replaces the nine components and keeps the rest of the catalog', () => {
    expect(SOLID_BASIC_COMPONENTS).toEqual([
      'Text',
      'Image',
      'Icon',
      'Divider',
      'Button',
      'Row',
      'Column',
      'Card',
      'List',
    ]);
    expect(basicCatalog.id).toBe(litBasicCatalog.id);
    expect([...basicCatalog.components.keys()]).toEqual([...litBasicCatalog.components.keys()]);
    expect(basicCatalog.functions).toBe(litBasicCatalog.functions);
    expect(basicCatalog.components.get('Text')).toMatchObject({
      tagName: 'a2ui-solid-basic-text',
      schema: litBasicCatalog.components.get('Text')!.schema,
    });
    // Inputs stay web_core's Lit elements.
    expect(basicCatalog.components.get('TextField')).toBe(
      litBasicCatalog.components.get('TextField'),
    );
  });

  it('keeps a component a catalog brings itself, and returns the same entries each time', () => {
    const ownText = {...litBasicCatalog.components.get('Text')!, tagName: 'my-text'};
    const catalog = new Catalog('custom', '1.0', [ownText, litBasicCatalog.components.get('Row')!]);
    const copy = withSolidBasicComponents(catalog);
    expect(copy.components.get('Text')).toBe(ownText);
    expect(copy.components.get('Row')).toBe(basicCatalog.components.get('Row'));
  });

  it('renders the components with Solid, nested in each other and around Lit inputs', async () => {
    const {container, dispose} = render(
      [
        {id: 'root', component: 'Card', child: 'column'},
        {id: 'column', component: 'Column', children: ['title', 'row', 'divider', 'name']},
        {id: 'title', component: 'Text', text: 'Hello', variant: 'caption'},
        {
          id: 'row',
          component: 'Row',
          children: ['icon', 'image', 'button'],
          justify: 'spaceBetween',
        },
        {id: 'icon', component: 'Icon', name: 'favoriteOff'},
        {id: 'image', component: 'Image', url: 'https://example.com/a.png', variant: 'avatar'},
        {id: 'button', component: 'Button', child: 'label', action: {event: {name: 'go'}}},
        {id: 'label', component: 'Text', text: 'Go'},
        {id: 'divider', component: 'Divider'},
        {id: 'name', component: 'TextField', label: 'Name', value: {'@path': '/name'}},
      ],
      {dataModel: {name: 'Ada'}},
    );
    await settle();
    expect(container.querySelector('a2ui-solid-basic-card > .a2ui-card')).not.toBeNull();
    expect(
      container.querySelector('.a2ui-card > a2ui-solid-basic-column > a2ui-solid-basic-row'),
    ).not.toBeNull();
    expect(container.querySelector('.a2ui-text-caption > em')!.textContent).toBe('Hello');
    const row = container.querySelector<HTMLElement>('a2ui-solid-basic-row')!;
    expect(row.style.justifyContent).toBe('space-between');
    expect(container.querySelector('i.a2ui-icon')!.textContent).toBe('favorite_border');
    expect(container.querySelector('img.a2ui-image-avatar')!.getAttribute('src')).toBe(
      'https://example.com/a.png',
    );
    expect(container.querySelector('button.a2ui-button')!.textContent).toBe('Go');
    expect(container.querySelector('hr.a2ui-divider-horizontal')).not.toBeNull();
    // A Lit input inside a Solid Column.
    await waitFor(() =>
      expect(container.querySelector<HTMLInputElement>('a2ui-basic-textfield input')?.value).toBe(
        'Ada',
      ),
    );
    expect(container.querySelector('a2ui-basic-text, a2ui-basic-row, a2ui-card')).toBeNull();
    dispose();
  });

  it('runs the action on click, and disables the button while its checks fail', async () => {
    const {container, actions, setData, dispose} = render(
      [
        {
          id: 'root',
          component: 'Button',
          child: 'label',
          variant: 'primary',
          action: {event: {name: 'submit'}},
          '@checks': [
            {condition: {'@call': 'required', args: {value: {'@path': '/name'}}}, message: 'Name'},
          ],
        },
        {id: 'label', component: 'Text', text: 'Submit'},
      ],
      {dataModel: {name: ''}},
    );
    await settle();
    const button = container.querySelector<HTMLButtonElement>('button')!;
    expect(button.className).toBe('a2ui-button a2ui-button-primary');
    expect(button.disabled).toBe(true);
    button.click();
    await settle();
    expect(actions).toHaveLength(0);

    setData('/name', 'Ada');
    await settle();
    expect(button.disabled).toBe(false);
    button.click();
    await settle();
    expect(actions).toHaveLength(1);
    dispose();
  });

  it('shows the pending fallback inside a Solid container, until the child arrives', async () => {
    const {container, update, dispose} = render(
      [
        {id: 'root', component: 'Column', children: ['first', 'late']},
        {id: 'first', component: 'Text', text: 'First'},
      ],
      {
        fallbacks: {
          pending: info => (
            <i class="pending">
              {info.componentId} in {info.parentComponentType}
            </i>
          ),
        },
      },
    );
    await settle();
    expect(container.querySelector('a2ui-solid-basic-column > .pending')!.textContent).toBe(
      'late in Column',
    );

    update([{id: 'late', component: 'Text', text: 'Late'}]);
    await waitFor(() => expect(container.textContent).toContain('Late'));
    expect(container.querySelector('.pending')).toBeNull();
    dispose();
  });

  it('shows a placeholder for a text or image bound to data that has not arrived', async () => {
    const {container, setData, dispose} = render([
      {id: 'root', component: 'Row', children: ['name', 'photo', 'literal']},
      {id: 'name', component: 'Text', text: {'@path': '/name'}},
      {id: 'photo', component: 'Image', url: {'@path': '/photo'}, variant: 'avatar'},
      {id: 'literal', component: 'Text', text: ''},
    ]);
    await settle();
    expect(container.querySelector('a2ui-solid-basic-text .a2ui-pending')).not.toBeNull();
    expect(
      container.querySelector('span.a2ui-image.a2ui-image-avatar.a2ui-pending'),
    ).not.toBeNull();
    // An empty literal is a value, not missing data.
    expect(container.querySelectorAll('.a2ui-text .a2ui-pending')).toHaveLength(1);

    setData('/name', 'Ada');
    setData('/photo', 'https://example.com/ada.png');
    await settle();
    expect(container.querySelector('.a2ui-pending')).toBeNull();
    expect(container.textContent).toContain('Ada');
    expect(container.querySelector('img')!.getAttribute('src')).toBe('https://example.com/ada.png');
    dispose();
  });

  it('labels its own elements, as the Lit elements do, and keeps host-level state on the host', async () => {
    const {container, dispose} = render([
      {
        id: 'root',
        component: 'Column',
        children: ['button', 'card', 'icon'],
        '@accessibility': {label: 'Profile'},
      },
      {
        id: 'button',
        component: 'Button',
        child: 'x',
        action: {event: {name: 'close'}},
        '@accessibility': {label: 'Close', description: 'Closes it'},
      },
      {id: 'x', component: 'Icon', name: 'close'},
      {id: 'card', component: 'Card', child: 'hidden', '@accessibility': {label: 'Details'}},
      {
        id: 'hidden',
        component: 'Text',
        text: 'Secret',
        '@accessibility': {hidden: true, live: 'polite'},
      },
      {id: 'icon', component: 'Icon', name: 'star', '@accessibility': {label: 'Starred'}},
    ]);
    await settle();
    const column = container.querySelector('a2ui-solid-basic-column')!;
    expect(column.getAttribute('role')).toBe('group');
    expect(column.getAttribute('aria-label')).toBe('Profile');
    const button = container.querySelector('button')!;
    expect(button.getAttribute('aria-label')).toBe('Close');
    expect(button.getAttribute('aria-description')).toBe('Closes it');
    expect(container.querySelector('.a2ui-card')!.getAttribute('role')).toBe('region');
    // A decorative icon is hidden; a labelled one is an image.
    expect(container.querySelector('button i')!.getAttribute('aria-hidden')).toBe('true');
    const star = [...container.querySelectorAll('i')].find(icon => icon.textContent === 'star')!;
    expect(star.getAttribute('role')).toBe('img');
    expect(star.getAttribute('aria-label')).toBe('Starred');
    // Other hosts are not labelled as groups.
    for (const host of container.querySelectorAll(
      'a2ui-solid-basic-button, a2ui-solid-basic-card',
    )) {
      expect(host.getAttribute('role')).toBeNull();
      expect(host.getAttribute('aria-label')).toBeNull();
    }
    const hiddenHost = container.querySelector<HTMLElement>('a2ui-solid-basic-text')!;
    expect(hiddenHost.getAttribute('aria-hidden')).toBe('true');
    expect(hiddenHost.getAttribute('aria-live')).toBe('polite');
    expect(hiddenHost.inert).toBe(true);
    dispose();
  });

  it('applies the flex weight and the theme primary color', async () => {
    const {container, dispose} = render([
      {id: 'root', component: 'Row', children: ['a', 'b']},
      {id: 'a', component: 'Text', text: 'A', weight: 2},
      {id: 'b', component: 'Card', child: 'c', weight: 1},
      {id: 'c', component: 'Text', text: 'C'},
    ]);
    await settle();
    // Text has no box of its own, so its span takes the weight; other hosts take it themselves.
    const text = container.querySelector<HTMLElement>('.a2ui-text')!;
    expect(text.style.flex).toMatch(/^2/);
    const card = container.querySelector<HTMLElement>('a2ui-solid-basic-card')!;
    expect(card.style.flex).toMatch(/^1/);
    dispose();

    const themed = renderV09([
      {
        id: 'root',
        component: 'Button',
        child: 'label',
        variant: 'primary',
        action: {event: {name: 'x'}},
      },
      {id: 'label', component: 'Text', text: 'Go'},
    ]);
    await settle();
    const host = themed.container.querySelector<HTMLElement>('a2ui-solid-basic-button')!;
    expect(host.style.getPropertyValue('--a2ui-color-primary')).toBe('#ff0000');
    expect(host.style.display).toBe('');
    themed.dispose();
  });

  it('renders the v0.9 variants: headings and list styles', async () => {
    const {container, dispose} = renderV09([
      {id: 'root', component: 'List', children: ['title', 'body'], listStyle: 'ordered'},
      {
        id: 'title',
        component: 'Text',
        text: 'Hello',
        variant: 'h2',
        accessibility: {label: 'Greeting'},
      },
      {id: 'body', component: 'Text', text: 'World'},
    ]);
    await settle();
    expect(container.querySelector('ol.a2ui-list')).not.toBeNull();
    const heading = container.querySelector('ol > li .a2ui-text-h2 > h2')!;
    expect(heading.textContent).toBe('Hello');
    expect(heading.getAttribute('aria-label')).toBe('Greeting');
    expect(container.querySelectorAll('ol > li')).toHaveLength(2);
    dispose();
  });

  it('keeps each item of a template list in place when items are inserted', async () => {
    const {container, setData, dispose} = render(
      [
        {id: 'root', component: 'List', children: {componentId: 'item', path: '/items'}},
        {id: 'item', component: 'Text', text: {'@path': 'name'}},
      ],
      {dataModel: {items: [{name: 'Alpha'}, {name: 'Beta'}]}},
    );
    await settle();
    const first = container.querySelector('[role=listitem] > *');
    setData('/items', [{name: 'Alpha'}, {name: 'Gamma'}, {name: 'Beta'}]);
    await settle();
    expect(
      [...container.querySelectorAll('[role=listitem]')].map(item => item.textContent),
    ).toEqual(['Alpha', 'Gamma', 'Beta']);
    expect(container.querySelector('[role=listitem] > *')).toBe(first);
    dispose();
  });

  it('gives no list item to a child that cannot render', async () => {
    const {container, update, dispose} = render([
      {id: 'root', component: 'List', children: ['a', 'late']},
      {id: 'a', component: 'Text', text: 'A'},
    ]);
    await settle();
    expect(container.querySelectorAll('[role=listitem]')).toHaveLength(1);
    update([{id: 'late', component: 'Text', text: 'Late'}]);
    await waitFor(() => expect(container.querySelectorAll('[role=listitem]')).toHaveLength(2));
    dispose();
  });

  it('renders Markdown through the renderer in context', async () => {
    const renderer = vi.fn(async (markdown: string) => `<p><strong>${markdown}</strong></p>`);
    const processor = new MessageProcessor<SolidCatalogComponent>([basicCatalog]);
    processor.processMessages([
      {
        version: '1.0',
        createSurface: {
          surfaceId: 's1',
          catalogId: basicCatalog.id,
          components: [{id: 'root', component: 'Text', text: 'bold'}],
        },
      },
    ] as never);
    const surface = processor.model.getSurface('s1')!;
    const {container, dispose} = mount(() => (
      <MarkdownContext value={renderer}>
        <A2uiSurface surface={surface} />
      </MarkdownContext>
    ));
    await waitFor(() =>
      expect(container.querySelector('.a2ui-text strong')?.textContent).toBe('bold'),
    );
    expect(renderer).toHaveBeenCalledWith('bold');
    dispose();
  });

  it('adds its styles to the document once', async () => {
    const {dispose} = render([
      {id: 'root', component: 'Row', children: ['a', 'b']},
      {id: 'a', component: 'Text', text: 'A'},
      {id: 'b', component: 'Text', text: 'B'},
    ]);
    await settle();
    const sheets = [
      ...[...document.querySelectorAll('style')].map(style => style.textContent ?? ''),
      ...(document.adoptedStyleSheets ?? []).map(sheet =>
        [...sheet.cssRules].map(rule => rule.cssText).join('\n'),
      ),
    ];
    expect(sheets.filter(css => css.includes('a2ui-solid-basic-row {'))).toHaveLength(1);
    expect(sheets.filter(css => css.includes('.a2ui-text h1'))).toHaveLength(1);
    dispose();
  });
});

function renderV09(components: Record<string, unknown>[]) {
  const processor = new MessageProcessor<SolidCatalogComponent>([v09BasicCatalog]);
  processor.processMessages([
    {
      version: 'v0.9',
      createSurface: {
        surfaceId: 's1',
        catalogId: v09BasicCatalog.id,
        theme: {primaryColor: '#ff0000'},
      },
    },
    {version: 'v0.9', updateComponents: {surfaceId: 's1', components}},
  ] as never);
  const surface = processor.model.getSurface('s1')!;
  return mount(() => <A2uiSurface surface={surface} />);
}
