'use strict';

/**
 * 靛缸次第染坊走动与工位交互的回归。
 * 覆盖落脚范围、靠近染缸、入缸、出缸、驻缸和远离工位时的拒绝。
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const Indigo = require('../release/public/indigo/engine.js');
const Yard = require('../release/public/indigo/yard.js');

/**
 * 开一局固定种子的双人局。
 * @returns {object} 对局状态。
 */
function fresh() {
  return Indigo.start({ mode: 'hotseat', seed: 7 });
}

test('师傅走出场地时被留在地板范围内', () => {
  const next = Yard.step({ x: 10, y: 80 }, -40, -40, 1);
  assert.ok(next.x >= Yard.FLOOR.minX);
  assert.ok(next.y >= Yard.FLOOR.minY);
  assert.ok(next.x <= Yard.FLOOR.maxX);
  assert.ok(next.y <= Yard.FLOOR.maxY);
});

test('站在靛缸前交互会得到入缸动作', () => {
  const state = fresh();
  const stand = Yard.station('indigo');
  const result = Yard.interact(state, stand);
  assert.equal(result.reason, '');
  assert.deepEqual(result.action, { type: 'dip', vat: 'indigo' });
});

test('离缸太远时不能入缸', () => {
  const state = fresh();
  const result = Yard.interact(state, { x: 48, y: 91 });
  assert.equal(result.action, null);
  assert.match(result.reason, /走近/);
});

test('布在靛缸里时，站在缸边交互会出缸', () => {
  const state = fresh();
  Indigo.act(state, { type: 'dip', vat: 'indigo' });
  state.turn = 0;
  const result = Yard.interact(state, Yard.station('indigo'));
  assert.equal(result.reason, '');
  assert.deepEqual(result.action, { type: 'lift' });
});

test('布在缸里时，站在缸边可以驻缸', () => {
  const state = fresh();
  Indigo.act(state, { type: 'dip', vat: 'indigo' });
  state.turn = 0;
  const result = Yard.interact(state, Yard.station('indigo'), { stay: true });
  assert.equal(result.reason, '');
  assert.deepEqual(result.action, { type: 'stay' });
});

test('三维染坊和师傅模型是 Blender 导出的 GLB', () => {
  const fs = require('node:fs');
  const path = require('node:path');
  for (const name of ['yard.glb', 'worker-you.glb', 'worker-rival.glb', 'cloth.glb']) {
    const bytes = fs.readFileSync(path.join(__dirname, '..', 'release', 'public', 'indigo', name));
    assert.equal(bytes.subarray(0, 4).toString(), 'glTF');
    assert.ok(bytes.length > 1000);
  }
  for (const name of ['worker-you.glb', 'worker-rival.glb']) {
    const bytes = fs.readFileSync(path.join(__dirname, '..', 'release', 'public', 'indigo', name));
    assert.ok(bytes.includes(Buffer.from('Idle')));
    assert.ok(bytes.includes(Buffer.from('Walk')));
  }
});

test('湿布站在黄缸前不能再入缸', () => {
  const state = fresh();
  Indigo.act(state, { type: 'dip', vat: 'indigo' });
  state.turn = 0;
  Indigo.act(state, { type: 'lift' });
  state.turn = 0;
  const result = Yard.interact(state, Yard.station('weld'));
  assert.equal(result.action, null);
  assert.match(result.reason, /湿/);
});
