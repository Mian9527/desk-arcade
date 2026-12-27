'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const FourLine = require('../release/public/fourline/engine.js');

test('同屏满列提示、取消离场保留棋盘、确认重开与返回', () => {
  const elements = new Map();
  const $ = id => {
    if (!elements.has(id)) elements.set(id, {
      children: [], dataset: {}, append() {}, setAttribute() {},
      addEventListener(type, fn) { this[type] = fn; },
      showModal() { this.open = true; }, close() { this.open = false; }
    });
    return elements.get(id);
  };
  let message, read;
  vm.runInNewContext(fs.readFileSync(require.resolve('../release/public/fourline/game.js'), 'utf8'), {
    FourLine, document: { querySelector: $, createElement: () => $({}) },
    ArcadeKit: { store: () => ({ get: (_, fallback) => fallback }), beep() {}, toast(m) { message = m; } },
    window: { ArcadeSolo: { active() {}, track(_, fn) { read = fn; } } }
  });
  const target = dataset => ({ target: { closest: () => ({ dataset }) } });
  $('#modes').click(target({ mode: 'two' }));
  $('#start').onclick();
  for (let i = 0; i < 7; i++) $('#board').click(target({ c: 0 }));
  assert.match(message, /满/);
  assert.equal(read().moves.length, 6);
  $('#backHome').onclick();
  assert.ok($('#leave').open);
  $('#stay').onclick();
  assert.equal(read().moves.length, 6);
  $('#restart').onclick();
  $('#proceed').onclick();
  assert.equal(read().moves.length, 0);
  $('#backHome').onclick();
  $('#proceed').onclick();
  assert.equal(read(), null);
});
