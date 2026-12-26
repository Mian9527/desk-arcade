'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { runInNewContext } = require('node:vm');
const engine = require('../release/public/freecell/engine.js');
const source = file => readFileSync(require.resolve('../release/public/' + file), 'utf8');

// 只缩短发牌过程。回收、撤销、计步、存储和提示沿用实际代码。
function ui(t, stats) {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const storage = new Map([['arcade.freecell.stats', JSON.stringify(stats)]]);
  const nodes = new Map();
  function element() {
    const classes = new Set();
    return {
      dataset: {}, textContent: '', append() {},
      classList: { add: c => classes.add(c), remove: c => classes.delete(c), contains: c => classes.has(c) },
      addEventListener(type, fn) { this[type] = fn; }
    };
  }
  function get(id) {
    if (!nodes.has(id)) nodes.set(id, element());
    return nodes.get(id);
  }
  const context = {
    setTimeout, clearTimeout,
    localStorage: { getItem: k => storage.get(k) ?? null, setItem: (k, v) => storage.set(k, v) },
    document: {
      querySelector: get, getElementById: id => get('#' + id),
      createElement: tag => tag === 'template'
        ? { content: { children: Array(52).fill({ cloneNode: element }) } } : element()
    },
    Cards: { front: () => '' },
    Freecell: { ...engine, create(seed) {
      const s = engine.create(seed);
      s.cols.forEach(col => { col.length = 0; });
      s.cols[0].push({ r: 13, s: 0, color: 0 });
      s.found = [12, 13, 13, 13];
      s.moves = 83;
      return s;
    } }
  };
  context.window = context;
  runInNewContext(source('arcade-new.js'), context);
  context.ArcadeKit.beep = () => {};
  runInNewContext(source('freecell/game.js'), context);
  return {
    get, click: id => get('#' + id).onclick(),
    stats: () => JSON.parse(storage.get('arcade.freecell.stats')),
    input(value) {
      const target = get('#seedInput');
      target.value = value;
      target.oninput({ target });
      assert.equal(target.value, value, '编辑局号时不改写输入框');
      return get('#bestline').innerHTML;
    }
  };
}

test('空当接龙同局撤销再通关只计一次，重开或重新开始同编号可分别计入', t => {
  const { click, get, stats } = ui(t);
  click('start');
  click('autoBtn');
  assert.deepEqual(stats(), { wins: 1, bestMoves: { 1: 84 } });
  click('undo');
  assert.equal(get('#progress').textContent, '51 / 52');
  assert.equal(Number(get('#moves').textContent), 83);
  click('autoBtn');
  assert.equal(stats().wins, 1);
  click('restart');
  click('autoBtn');
  assert.equal(stats().wins, 2);
  click('backHome');
  click('start');
  click('autoBtn');
  assert.deepEqual(stats(), { wins: 3, bestMoves: { 1: 84 } });
});

test('空当接龙手动移牌带动自动回收，撤销后用更少步数通关只更新最佳', t => {
  const { click, get, stats } = ui(t, { wins: 2, bestMoves: { 24: 96 } });
  const tap = targets => get('.boardWrap').click({ target: { closest: s => targets[s] } });
  click('start');
  tap({ '.card': { dataset: { col: 0, idx: 0 } }, '.col': { dataset: { col: 0 } } });
  tap({ '.slot[data-free]': { dataset: { free: 0 } } });
  assert.deepEqual(stats(), { wins: 3, bestMoves: { 1: 85, 24: 96 } });
  click('undo');
  assert.equal(Number(get('#moves').textContent), 83);
  click('autoBtn');
  t.mock.timers.tick(200);
  assert.match(get('#toast').textContent, /通关！84 步/);
  assert.deepEqual(stats(), { wins: 3, bestMoves: { 1: 84, 24: 96 } });
});

test('空当接龙手输局号立即显示对应最佳步数，空值和无记录局号只显示累计', t => {
  const { input } = ui(t, { wins: 3, bestMoves: { 1: 84, 24: 96 } });
  assert.doesNotMatch(input('2'), /本局号最佳/);
  assert.match(input('24'), /最佳 <b>96<\/b>/);
  assert.doesNotMatch(input(''), /本局号最佳/);
  assert.match(input('1'), /累计通关 <b>3<\/b>.*最佳 <b>84<\/b>/);
});

for (const [action, label] of [['undo', '撤销'], ['restart', '重开'], ['backHome', '返回菜单']]) {
  test('空当接龙通关后' + label + '，已显示和未显示的旧提示都失效', t => {
    const { click, get } = ui(t);
    const toast = get('#toast');
    for (const elapsed of [100, 0]) {
      click('start');
      click('autoBtn');
      t.mock.timers.tick(elapsed);
      if (elapsed) assert.match(toast.textContent, /通关！84 步/);
      click(action);
      assert.equal(toast.classList.contains('on'), false);
      assert.equal(toast.textContent, '');
      t.mock.timers.tick(200);
      assert.equal(toast.textContent, '');
      assert.equal(toast.classList.contains('on'), false);
    }
  });
}
