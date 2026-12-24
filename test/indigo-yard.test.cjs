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

test('向右走和向上走会得到对应朝向', () => {
  const right = Yard.step({ x: 40, y: 88 }, 1, 0, 0.1);
  const up = Yard.step({ x: 40, y: 88 }, 0, -1, 0.1);
  assert.ok(Math.abs(right.heading - Math.PI / 2) < 0.001);
  assert.ok(Math.abs(Math.abs(up.heading) - Math.PI) < 0.001);
});

test('走进染缸时会被挡在桶身外面', () => {
  const blocked = Yard.clamp({ x: 35, y: 70.5 });
  const stand = Yard.station('indigo');
  assert.ok(Yard.distance(blocked, { x: 35, y: 70.5 }) > 7);
  assert.ok(Yard.distance(stand, { x: 35, y: 70.5 }) > 7);
  assert.equal(Yard.interact(fresh(), stand).action.type, 'dip');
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
  const result = Yard.interact(state, { x: 40, y: 92 });
  assert.equal(result.action, null);
  assert.match(result.reason, /走近/);
});

test('染缸站位靠近桶边，离缸稍远就不能入缸', () => {
  const stand = Yard.station('indigo');
  const center = { x: 35, y: 70.5 };
  assert.ok(Yard.distance(stand, center) < 10);
  assert.ok(Yard.distance(stand, center) > 7);
  const far = Yard.interact(fresh(), { x: 35, y: 88 });
  assert.equal(far.action, null);
  assert.match(far.reason, /走近/);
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
    assert.ok(bytes.includes(Buffer.from('Run')));
    assert.ok(bytes.includes(Buffer.from('Work')));
    const jsonLength = bytes.readUInt32LE(12);
    const gltf = JSON.parse(bytes.subarray(20, 20 + jsonLength).toString('utf8'));
    const work = gltf.animations.find((clip) => clip.name === 'Work');
    const times = gltf.accessors[work.samplers[0].input];
    assert.ok(times.max[0] >= 2.4);
    const walk = gltf.animations.find((clip) => clip.name === 'Walk');
    const leg = gltf.nodes.findIndex((node) => node.name === 'LeftLeg');
    const channel = walk.channels.find((item) => item.target.node === leg && item.target.path === 'rotation');
    assert.ok(channel, '走路动画应驱动小腿转动');
    const rotation = gltf.accessors[walk.samplers[channel.sampler].output];
    const view = gltf.bufferViews[rotation.bufferView];
    const binStart = 20 + jsonLength + 8 + (view.byteOffset || 0) + (rotation.byteOffset || 0);
    const stride = view.byteStride || 16;
    const first = [0, 1, 2, 3].map((axis) => bytes.readFloatLE(binStart + axis * 4));
    let swing = 0;
    for (let index = 1; index < rotation.count; index += 1) {
      for (let axis = 0; axis < 4; axis += 1) {
        const value = bytes.readFloatLE(binStart + index * stride + axis * 4);
        swing = Math.max(swing, Math.abs(value - first[axis]));
      }
    }
    assert.ok(swing > 0.08, '走路时小腿应有明显摆动');
  }
});

test('开局落脚点不在漂盆或染缸里', () => {
  for (const home of Yard.HOMES) {
    const clamped = Yard.clamp(home);
    assert.equal(clamped.x, home.x);
    assert.equal(clamped.y, home.y);
  }
  const inBasin = Yard.clamp({ x: 16, y: 82 });
  assert.ok(Yard.distance(inBasin, { x: 16, y: 82 }) > 4);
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
