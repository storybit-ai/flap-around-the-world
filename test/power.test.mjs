import test from 'node:test';
import assert from 'node:assert/strict';
import { judge, Tuner, WAYS } from '../js/power.js';

test('older laptops start light, newer computers do not', () => {
  assert.equal(judge({ gpu: 'ANGLE (Intel Inc., ANGLE Metal Renderer: Intel(R) Iris(TM) Plus Graphics 650, Unspecified Version)', cores: 4 }), 'weak');
  assert.equal(judge({ gpu: 'ANGLE (ATI Technologies Inc., ANGLE Metal Renderer: AMD Radeon Pro 560, Unspecified Version)', cores: 8 }), 'weak');
  assert.equal(judge({ gpu: 'ANGLE (Apple, ANGLE Metal Renderer: Apple M6, Unspecified Version)', cores: 10 }), 'strong');
  assert.equal(judge({ gpu: 'ANGLE (NVIDIA, NVIDIA GeForce RTX 3060)', cores: 12 }), 'strong');
  assert.equal(judge({ gpu: 'ANGLE (Google, Vulkan (SwiftShader Device))' }), 'none');
});
const feed = (t, ms) => { for (let i = 0; i < 40; i++) { const way = t.time(i < 10 ? 900 : ms); if (way) return way; } return null; };
test('a quick tracker is left alone, even after slow first frames', () => { assert.equal(feed(new Tuner(WAYS.strong), 9), null); });
test('a slow tracker moves to a lighter one, and stays if that helps', () => {
  const t = new Tuner(WAYS.strong); assert.deepEqual(feed(t, 90), ['lite', 'GPU']); assert.equal(feed(t, 20), null); assert.deepEqual(t.way, ['lite', 'GPU']);
});
test('it goes back if the next one is no better, and then settles', () => {
  const t = new Tuner(WAYS.weak); assert.deepEqual(feed(t, 60), ['lite', 'GPU']); assert.deepEqual(feed(t, 80), ['lite', 'CPU']); assert.equal(feed(t, 200), null);
});
test('a tracker that never answers is left behind', () => {
  const t = new Tuner(WAYS.strong); assert.deepEqual(t.stuck(), ['lite', 'GPU']); assert.deepEqual(t.stuck(), ['lite', 'CPU']); assert.equal(t.stuck(), null);
});
