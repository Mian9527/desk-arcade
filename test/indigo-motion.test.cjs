'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const Indigo = require('../release/public/indigo/engine.js');
const IndigoLevels = require('../release/public/indigo/levels.js');

// 二维版直接选缸。使用真实控制器、订单逻辑和电脑决策，只替换 DOM 和定时器。
function game() {
  function element() {
    return {
      dataset: {}, classList: {toggle() {}}, append() {}, focus() {},
      setAttribute(key, value) { this[key] = value; },
      querySelector: element, cloneNode: element, replaceChildren() {},
      close() { this.open = false; }, showModal() { this.open = true; }
    };
  }
  const nodes = new Map();
  const get = id => {
    if (!nodes.has(id)) nodes.set(id, element());
    return nodes.get(id);
  };
  const vats = Array.from({length:3}, element);
  const orders = Array.from({length:3}, element);
  const apprentice = element();
  apprentice.dataset.mode = 'apprentice';
  const controls = {'.order':orders, '.vat':vats, '[data-mode]':[apprentice]};
  let state, bot;
  vm.runInNewContext(fs.readFileSync(require.resolve('../release/public/indigo/game.js'), 'utf8'), {
    IndigoLevels, Indigo:{...Indigo,
      start(_, level) { return state = Indigo.start(18708, level); },
      play(s, c) { return state = Indigo.play(s, c); }
    },
    document: {getElementById:get, body:element(), createElement:element, addEventListener() {},
      querySelectorAll:q => controls[q] || [], querySelector:q => q === 'dialog[open]' ? null : get(q)},
    window: {addEventListener() {}}, performance, matchMedia:()=>({matches:true}),
    setTimeout(fn) { assert.equal(bot, undefined); bot = fn; return 1; },
    clearTimeout() { bot = undefined; }
  });
  function checkOrders() {
    state.market.forEach(({code, price}, i) => {
      const label = orders[i]['aria-label'];
      assert.ok(label.includes(Indigo.names[code] + '，' + price + ' 分'));
      assert.ok(label.includes(Indigo.vats[Indigo.from(code)] + '底配' + Indigo.vats[Indigo.to(code)] + '缸'));
    });
  }
  return {get, vats, apprentice, checkOrders, state:()=>state,
    reply() { const fn = bot; bot = undefined; fn(); }};
}

test('单击黄缸只处理一手，电脑行动后交还控制', () => {
  const g = game();
  g.get('start').onclick();
  g.vats[2].onclick();
  assert.deepEqual(g.state().racks[0], [0, 2]);
  assert.ok(g.vats.every(v => v.disabled));
  g.vats[1].onclick();
  assert.equal(g.state().moves, 1);
  g.reply();
  assert.equal(g.state().moves, 2);
  assert.ok(g.vats.some(v => !v.disabled));
  g.checkOrders();
  g.vats[1].onclick();
  assert.equal(g.get('winner').textContent, '第 1 关通过');
});

test('完整十轮交替选缸，每次交付后三张公开订单与引擎一致', () => {
  const g = game();
  g.apprentice.onclick();
  g.checkOrders();
  for (let i = 0; i < 10; i++) {
    const c = Indigo.choose(g.state(), 1);
    assert.equal(g.vats[c].disabled, false);
    g.vats[c].onclick();
    g.checkOrders();
    g.reply();
    g.checkOrders();
    assert.equal(g.state().moves, 2 * i + 2);
  }
  assert.ok(g.get('result').open);
  assert.notEqual(Indigo.winner(g.state()), null);
});
