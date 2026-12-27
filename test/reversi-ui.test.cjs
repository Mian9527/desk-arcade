'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const Reversi = require('../release/public/reversi/engine.js');

function setup() {
  const nodes = new Map();
  function element() {
    return {
      dataset: {}, children: [], classList: { toggle() {} },
      setAttribute() {}, append() {}, focus() {},
      addEventListener(type, fn) { this['on' + type] = fn; },
      showModal() { this.open = true; }, close() { this.open = false; }
    };
  }
  const $ = key => {
    if (!nodes.has(key)) nodes.set(key, element());
    return nodes.get(key);
  };
  const kit = { store: () => ({ get: () => false }), beep() {}, toast(msg) { $('#toast').textContent = msg; } };
  vm.runInNewContext(fs.readFileSync(require.resolve('../release/public/reversi/game.js'), 'utf8'), {
    document: { querySelector: $, createElement: element }, window: {}, ArcadeKit: kit, Reversi
  });
  $('#start').onclick();
  return $;
}

test('非法空格和已占格说明原因并保持局面', () => {
  const $ = setup();
  for (const [i, reason] of [[0, /夹/], [27, /已有/]]) {
    $('#board').onclick({ target: { closest: () => ({ dataset: { i } }) } });
    assert.match($('#toast').textContent, reason);
    assert.equal($('#blackCount').textContent, 2);
    assert.equal($('#whiteCount').textContent, 2);
  }
});

test('返回、重开和上一级均可取消，确认才离场', () => {
  const $ = setup();
  let prevented = false;
  for (const selector of ['header a', '#restart', '#backHome']) {
    $(selector).onclick({ preventDefault() { prevented = true; } });
    assert.equal($('#leave').open, true);
    $('#cancelLeave').onclick();
    assert.equal($('#play').hidden, false);
  }
  assert.equal(prevented, true);
  $('#backHome').onclick();
  $('#confirmLeave').onclick();
  assert.equal($('#play').hidden, true);
});
