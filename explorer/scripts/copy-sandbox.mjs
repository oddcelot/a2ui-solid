/*
 * Copies the MCP app sandbox shipped in @a2ui/catalog-mcp to public/a2ui-sandbox/,
 * the path the catalog loads it from by default.
 */

import {cpSync, existsSync, readFileSync, rmSync} from 'node:fs';
import {dirname, join} from 'node:path';
import {fileURLToPath} from 'node:url';

const explorer = join(dirname(fileURLToPath(import.meta.url)), '..');

function packageRoot(name) {
  let dir = dirname(fileURLToPath(import.meta.resolve(name)));
  while (
    !existsSync(join(dir, 'package.json')) ||
    JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8')).name !== name
  ) {
    const parent = dirname(dir);
    if (parent === dir) throw new Error(`Could not find the root of ${name}`);
    dir = parent;
  }
  return dir;
}

const source = join(packageRoot('@a2ui/catalog-mcp'), 'sandbox');
const target = join(explorer, 'public', 'a2ui-sandbox');
rmSync(target, {recursive: true, force: true});
cpSync(source, target, {recursive: true});
console.log(`Copied the MCP sandbox to ${target}`);
