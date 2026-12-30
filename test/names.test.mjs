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
// Every place's moving things share one hook. When maps called it in different ways, the Amazon crashed.
test('things along the way are moved from one place only, with everything they need', async () => {
  const calls = [...(await readFile(new URL('../js/world.js', import.meta.url), 'utf8')).matchAll(/userData\.move\?\.\(([^)]*)\)/g)].map((m) => m[1]);
  assert.deepEqual(calls, ['this.t, e, this, dt']);
});
