// @vitest-environment node

import {readFileSync} from 'node:fs';
import {describe, expect, it} from 'vite-plus/test';

const RUNTIME_EXPORTS = [
  'A2uiSkeleton',
  'A2uiSolidHost',
  'A2uiStreamedSurface',
  'A2uiSurface',
  'MarkdownComponentContext',
  'MarkdownContext',
  'createAgentFunction',
  'createComponentImplementation',
  'createMarkdown',
  'createNodeAction',
  'createNodeComponentImplementation',
  'createSurfaces',
  'fromA2uiEvent',
  'fromA2uiSignal',
  'fromA2uiSignalWhen',
  'skeletonFallbacks',
  'skeletonKind',
  'skeletonStyles',
  'toWebComponent',
  'trackA2uiEvent',
  'useA2uiSurface',
  'useMarkdownRenderer',
  'useNodeProps',
  'useSignalValue',
];

/** The exported names, without the module URL the Solid Vite plugin adds in tests. */
function exportedNames(module: object): string[] {
  return Object.keys(module)
    .filter(name => !name.startsWith('$$'))
    .sort();
}

describe('package', () => {
  it('imports without a DOM', async () => {
    expect(typeof HTMLElement).toBe('undefined');
    const root = await import('../src/index');
    expect(exportedNames(root)).toEqual(RUNTIME_EXPORTS);
  });

  it('exposes the v0.9 alias with the same functions', async () => {
    const root = await import('../src/index');
    const v0_9 = await import('../src/v0_9/index');
    const names = exportedNames(v0_9);
    for (const name of names) {
      expect(v0_9[name as keyof typeof v0_9]).toBe(root[name as keyof typeof root]);
    }
    expect(names).toContain('A2uiSurface');
  });

  it('declares a types, solid, node and default condition for every entry point', () => {
    const manifest = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
    for (const entry of Object.keys(manifest.exports)) {
      expect(Object.keys(manifest.exports[entry])).toEqual(['types', 'solid', 'node', 'default']);
    }
    expect(manifest.peerDependencies).toMatchObject({
      'solid-js': expect.any(String),
      '@solidjs/web': expect.any(String),
    });
    expect(manifest.dependencies).not.toHaveProperty('solid-js');
  });
});
