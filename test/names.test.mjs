import test from 'node:test';
import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
// When a class has two methods with one name, the second quietly replaces the first. Once, that stopped the water moving.
test('no class has two methods with the same name', async () => {
  const dir = new URL('../js/', import.meta.url);
  for (const f of (await readdir(dir)).filter((n) => n.endsWith('.js'))) for (const part of (await readFile(new URL(f, dir), 'utf8')).split(/^(?:export )?class /m).slice(1)) {
    const names = [...part.split(/^}/m)[0].matchAll(/^  (?:async )?((?:static |get |set )?\w+)\([^\n]*\) \{/gm)].map((m) => m[1]);
    assert.deepEqual(names.filter((n, i) => names.indexOf(n) !== i), [], `${f}: ${part.split(/\W/)[0]}`);
  }
});
