import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
// bonus.js needs three.js from the web, so pull out just the arithmetic.
const src = await readFile(new URL('../js/bonus.js', import.meta.url), 'utf8'), body = src.slice(src.indexOf('export function opening'), src.indexOf('export class Tunnels')).replace('export ', '');
const opening = new Function('mix', 'REACH', 'ROOF', body + 'return opening;')((a, b, t) => a + (b - a) * t, 6.5, 14);
test('every way through the cave can be reached, and is wide enough', () => {
  for (const kind of ['left', 'right', 'over', 'under', 'hole']) for (let i = 0; i < 60; i++) for (let k = 0; k < 20; k++) {
    const g = opening(kind, i), wide = Math.min(6.5, g.x1 - 0.8) - Math.max(-6.5, g.x0 + 0.8), tall = Math.min(14, g.y1 - 0.55) - Math.max(1.4, g.y0 + 0.55);
    assert.ok(wide > 2.9 && tall > 3.2, `${kind} ${i}: ${wide} x ${tall}`);
  }
});
