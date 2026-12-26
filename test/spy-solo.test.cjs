const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const Spy = require('../release/public/spy/engine.js');
const script = new vm.Script(fs.readFileSync(require.resolve('../release/public/spy/game.js'), 'utf8'));

// Exercise the actual solo screen and its submit callback, including a random non-first seat.
for (const n of [2, 3, 4]) for (let me = 0; me < n; me++) {
  test(`同步特工单人 ${n} 人局 · 玩家坐 ${me + 1} 号位锁定一轮并还原`, () => {
    const nodes = new Map();
    const node = id => {
      if (!nodes.has(id)) nodes.set(id, {});
      return nodes.get(id);
    };
    const start = {dataset: {count: String(n)}};
    let saved;
    const noop = () => {};
    script.runInNewContext({
      Spy, URLSearchParams, location: {search: '?solo=1'},
      Math: Object.assign(Object.create(Math), {random: () => (me + 0.5) / n}),
      document: {getElementById: node, querySelector: node,
        querySelectorAll: selector => selector === '[data-count]' ? [start] : []},
      ArcadeRoomEntry: {decorate: noop, facePicker: noop, nickname: () => ''},
      ArcadeSolo: {active: noop, track: noop}, ArcadeKit: {beep: noop},
      localStorage: {setItem: (key, value) => { if (key.startsWith('spy:record:')) saved = JSON.parse(value); }},
      setTimeout: noop, clearTimeout: noop
    });
    start.onclick();
    assert.equal(saved.me, me);
    for (const key of ['W', 'W', 'W', 'lock']) {
      node('mission').onclick({target: {closest: () => ({dataset: {key}})}});
    }
    assert.equal(saved.rounds.length, 1);
    const round = saved.rounds[0];
    assert.equal(round.plans[me], 'WWW');
    assert.deepEqual(round.order, [me, ...Array.from({length: n}, (_, i) => i).filter(i => i !== me)]);
    assert.equal(saved.steps.length, 3);
    assert.deepEqual(Spy.restore(saved), saved);
  });
}
