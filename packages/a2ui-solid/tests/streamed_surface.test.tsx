import {afterEach, describe, expect, it} from 'vite-plus/test';
import {type Catalog, MessageProcessor, NodeResolver} from '@a2ui/web_core';
import {basicCatalog as litBasicCatalog} from '@a2ui/web_core/catalogs/basic/v1';

import {basicCatalog} from '../src/catalogs/basic/v1';
import {A2uiStreamedSurface, MarkdownContext, type SolidCatalogComponent} from '../src/index';
import {whenReady} from '../src/nodes/inline-node';
import {mount, settle, waitFor} from './utils';

// In the browser without server HTML to hydrate, A2uiStreamedSurface renders
// the processor's surface inline, as the server does.

function processorWith(
  components: Record<string, unknown>[],
  catalog: Catalog<SolidCatalogComponent> = basicCatalog,
) {
  const processor = new MessageProcessor<SolidCatalogComponent>([catalog]);
  processor.processMessages([
    {version: '1.0', createSurface: {surfaceId: 's1', catalogId: catalog.id, components}},
  ] as never);
  return processor;
}

afterEach(() => {
  document.body.innerHTML = '';
});

describe('A2uiStreamedSurface', () => {
  it('hands Lit components their node, so they render themselves', async () => {
    const processor = processorWith(
      [
        {id: 'root', component: 'Column', children: ['greeting']},
        {id: 'greeting', component: 'Text', text: 'Hello from Lit'},
      ],
      litBasicCatalog as Catalog<SolidCatalogComponent>,
    );
    const {container, dispose} = mount(() => <A2uiStreamedSurface processor={processor} />);
    await waitFor(() => expect(container.textContent).toContain('Hello from Lit'));
    expect(container.querySelector('a2ui-basic-column')).not.toBeNull();
    dispose();
  });

  it('builds element ids from the surface, the component and its data path', async () => {
    const processor = processorWith([
      {id: 'root', component: 'TextField', label: 'Email', value: 'ada@example.com'},
    ]);
    const {container, dispose} = mount(() => <A2uiStreamedSurface processor={processor} />);
    await waitFor(() => expect(container.querySelector('input')).not.toBeNull());
    const input = container.querySelector('input')!;
    expect(input.id).toBe('a2ui-s1-root-_-input');
    expect(container.querySelector('label')?.htmlFor).toBe(input.id);
    dispose();
  });

  it('renders Markdown through the renderer from MarkdownContext', async () => {
    const processor = processorWith([{id: 'root', component: 'Text', text: 'hello'}]);
    const renderMarkdown = async (markdown: string) => `<em>${markdown}</em>`;
    const {container, dispose} = mount(() => (
      <MarkdownContext value={renderMarkdown}>
        <A2uiStreamedSurface processor={processor} />
      </MarkdownContext>
    ));
    await waitFor(() => expect(container.querySelector('em')?.textContent).toBe('hello'));
    dispose();
  });
});

describe('whenReady', () => {
  it('waits for the data of a template child list', async () => {
    const processor = processorWith([
      {id: 'root', component: 'List', children: {componentId: 'item', path: '/items'}},
      {id: 'item', component: 'Text', text: {path: 'name'}},
    ]);
    const surface = processor.model.getSurface('s1')!;
    const resolver = new NodeResolver(surface, surface.defaultCatalog);
    let ready = false;
    const settled = new Promise(() => {});
    void whenReady(read => read(resolver.rootNode) ?? undefined, settled).then(
      () => (ready = true),
    );
    await settle();
    expect(ready).toBe(false);
    processor.processMessages([
      {version: '1.0', updateDataModel: {surfaceId: 's1', path: '/items', value: [{name: 'A'}]}},
    ] as never);
    await settle();
    expect(ready).toBe(true);
    resolver.dispose();
  });
});
