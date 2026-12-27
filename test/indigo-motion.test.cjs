'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const Indigo = require('../release/public/indigo/engine.js');
const Yard = require('../release/public/indigo/yard.js');

test('所有工位落脚点均可站立，湿布提示与实际交互一致', () => {
  for (const spot of Yard.STATIONS) {
    assert.equal(Yard.distance(spot, Yard.clamp(spot)), 0, spot.id);
    assert.equal(Yard.nearest(spot).id, spot.id);
  }
  const state = Indigo.start({ mode: 'solo', seed: 7 });
  state.players[0].wet = true;
  const vat = Yard.station('weld');
  assert.match(Yard.prompt(state, vat), /先晾布/);
  assert.equal(Yard.prompt(state, vat), Yard.interact(state, vat).reason);
});

// 只替换 DOM、拾取和三维渲染，保留游戏帧循环、碰撞和双方动作。
async function game(seed) {
  let frame, state, target, now = 1;
  const elements = new Map();
  function element(id) {
    if (!elements.has(id)) elements.set(id, {
      addEventListener(name, callback) { this[name] = callback; },
      focus() {}, querySelector: element, querySelectorAll: () => [],
    });
    return elements.get(id);
  }
  const scene = {
    canvas: element('canvas'), pick: () => ({ station: target }),
    resize() {}, render() {}, syncState() {}, placeWorker() {},
  };
  vm.runInNewContext(fs.readFileSync(require.resolve('../release/public/indigo/game.js'), 'utf8'), {
    document: { ...element('document'), getElementById: element },
    window: { ...element('window'), IndigoScene: { create: async () => scene } },
    Yard, Indigo: { ...Indigo, start(options) { return state = Indigo.start({ ...options, seed }); } },
    requestAnimationFrame(callback) { frame = callback; },
  });
  await element('start').onclick();
  return { state, element, click(id) { target = id; scene.canvas.click({}); },
    advance(ms) { frame(now += ms); } };
}

test('单击黄缸后自动入缸，电脑行动后交还控制', async () => {
  const g = await game(18708);
  g.click('weld');
  for (let i = 0; i < 300; i++) g.advance(16);
  assert.equal(g.state.players[0].vat, 'weld');
  assert.equal(g.state.turn, 0);
});

test('多帧率下点选工位完成对电脑整局，三张订单随交单更新', async () => {
  for (const ms of [10, 17, 50]) {
    const g = await game(18708);
    const s = g.state;
    for (let n = 0; n < 150 && s.winner === null; n++) {
      const seat = s.turn;
      const action = Indigo.bot(s);
      const spot = Yard.stationForAction(action, s);
      if (seat === 0) {
        if (action.type === 'stay') g.element('[data-act="stay"]').onclick();
        else g.click(spot.id);
      }
      for (let t = 0; t < 5000 && seat === s.turn && s.winner === null; t += ms) g.advance(ms);
      assert.ok(s.turn !== seat || s.winner !== null, [ms, n, seat, spot.id].join('/'));
      const html = g.element('hud').innerHTML;
      for (const order of s.market) {
        assert.ok(html.includes(Indigo.colorOf(order.color).name + ' · ' + order.points + ' 分'));
        assert.ok(html.includes(Indigo.recipeText(order.steps)));
      }
    }
    assert.ok(s.scores[s.winner] >= Indigo.TARGET);
  }
});
