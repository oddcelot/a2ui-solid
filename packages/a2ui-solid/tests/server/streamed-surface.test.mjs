// Server rendering of A2uiStreamedSurface, against the package's `node` build
// (`dist/server`), with Solid's server build. Runs with `node --test` after
// `pnpm build`: the browser test runner resolves Solid's browser build.

import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createComponent} from 'solid-js';
import {renderToStream} from '@solidjs/web';
import {MessageProcessor} from '@a2ui/web_core';
import {A2uiStreamedSurface, MarkdownContext} from 'a2ui-solid';
import {basicCatalog} from 'a2ui-solid/catalogs/basic/v1';

const SURFACE = 's1';

/**
 * Plays `later` into a processor one message at a time after `first`, and
 * renders the surface while they arrive. `later` starts once the first chunk
 * is written, so the test does not depend on how fast the machine is. Resolves with the chunks Solid
 * streamed, each with the number of messages processed when it was written.
 */
async function stream(first, later, renderMarkdown) {
  const processor = new MessageProcessor([basicCatalog]);
  const processed = [];
  const process = message => {
    processor.processMessages([structuredClone(message)]);
    processed.push(message);
  };
  first.forEach(process);
  let shellWritten;
  const shell = new Promise(resolve => (shellWritten = resolve));
  const settled = (async () => {
    await shell;
    for (const message of later) {
      await new Promise(resolve => setTimeout(resolve, 30));
      process(message);
    }
  })();
  const chunks = [];
  await new Promise((resolve, reject) => {
    renderToStream(
      () => {
        const surface = () =>
          createComponent(A2uiStreamedSurface, {processor, transcript: () => processed, settled});
        return renderMarkdown
          ? createComponent(MarkdownContext, {
              value: renderMarkdown,
              get children() {
                return surface();
              },
            })
          : surface();
      },
      {onError: reject},
    ).pipe({
      write: html => {
        chunks.push({html, messages: processed.length});
        shellWritten();
      },
      end: resolve,
    });
  });
  return chunks;
}

const create = components => ({
  version: '1.0',
  createSurface: {surfaceId: SURFACE, catalogId: basicCatalog.id, components},
});
/** The HTML of `chunks`, without scripts: those carry the serialized messages. */
const markup = chunks =>
  chunks
    .map(chunk => chunk.html)
    .join('')
    .replace(/<script[\s\S]*?<\/script>/g, '');

const data = (path, value) => ({
  version: '1.0',
  updateDataModel: {surfaceId: SURFACE, path, value},
});

test('streams each part once its data has arrived', async () => {
  const chunks = await stream(
    [
      create([
        {id: 'root', component: 'Column', children: ['title', 'body']},
        {id: 'title', component: 'Text', text: {'@path': '/title'}},
        {id: 'body', component: 'Text', text: {'@path': '/body'}},
      ]),
    ],
    [data('/title', 'Hello'), data('/body', 'World')],
  );
  const html = markup(chunks);
  assert.match(html, />Hello</);
  assert.match(html, />World</);
  // The shell goes out before any data; each part follows once its data arrived.
  assert.equal(chunks[0].messages, 1);
  assert.doesNotMatch(markup([chunks[0]]), /Hello|World/);
  const title = chunks.findIndex(chunk => markup([chunk]).includes('Hello'));
  const body = chunks.findIndex(chunk => markup([chunk]).includes('World'));
  // Each part goes out once its own data has arrived: the title after the
  // second message, the body after the third.
  assert.ok(chunks[title].messages >= 2);
  assert.ok(chunks[body].messages >= 3);
});

test('waits for the data of a template list', async () => {
  const chunks = await stream(
    [
      create([
        {id: 'root', component: 'List', children: {componentId: 'item', path: '/items'}},
        {id: 'item', component: 'Text', text: {'@path': 'name'}},
      ]),
    ],
    [data('/items', [{name: 'Ada'}, {name: 'Grace'}])],
  );
  const html = markup(chunks);
  assert.match(html, />Ada</);
  assert.match(html, />Grace</);
});

test('gives elements ids the browser rebuilds the same way', async () => {
  const chunks = await stream(
    [create([{id: 'root', component: 'TextField', label: 'Email', value: 'a@b.c'}])],
    [],
  );
  const html = markup(chunks);
  assert.match(html, /id="a2ui-s1-root-_-input"/);
  assert.match(html, /for="a2ui-s1-root-_-input"/);
});

test('streams a final part with the messages that arrive after the last one', async () => {
  const chunks = await stream(
    [create([{id: 'root', component: 'Text', text: 'Static'}])],
    [data('/late', 1)],
  );
  // The browser replays this part's messages, so it ends with the server's state.
  assert.equal(chunks.at(-1).messages, 2);
  assert.match(chunks.at(-1).html, /path:"\/late"/);
});

test('renders Markdown with the renderer from MarkdownContext', async () => {
  const chunks = await stream(
    [create([{id: 'root', component: 'Text', text: 'Some *emphasis*'}])],
    [],
    async markdown => `<p>${markdown.replace(/\*(.+?)\*/g, '<em>$1</em>')}</p>`,
  );
  assert.match(markup(chunks), /<em>emphasis<\/em>/);
});
