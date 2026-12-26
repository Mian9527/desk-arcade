'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { runInNewContext } = require('node:vm');
const engine = require('../release/public/spider/engine.js');
const source = file => readFileSync(require.resolve('../release/public/' + file), 'utf8');
const up = r => ({ r, s: 0, up: true });

// Exercise the page handlers against the real engine, with in-memory storage and a controlled clock.
function ui(setup = () => {}) {
  const nodes = new Map(), storage = new Map(), timers = new Map();
  let state, target;
  function element() {
    const classes = new Set();
    return {
      children: [], dataset: {}, style: {}, classList: {
        add: name => classes.add(name), remove: name => classes.delete(name),
        contains: name => classes.has(name),
        toggle(name, on) { if (on) classes.add(name); else classes.delete(name); }
      },
      set innerHTML(value) { this.children = []; this.html = value; },
      get innerHTML() { return this.html; },
      append(child) { child.parentElement = this; this.children.push(child); },
      addEventListener(type, fn) { this[type] = fn; },
      showModal() { this.open = true; }, close() { this.open = false; },
      setPointerCapture(id) { this.captured = id; },
      hasPointerCapture(id) { return this.captured === id; },
      releasePointerCapture() { this.captured = null; }
    };
  }
  function get(selector) {
    if (!nodes.has(selector)) nodes.set(selector, element());
    return nodes.get(selector);
  }
  const context = {
    setTimeout(fn, delay) { timers.set(fn, delay); return fn; },
    clearTimeout(fn) { timers.delete(fn); },
    addEventListener() {},
    localStorage: { getItem: k => storage.get(k) ?? null, setItem: (k, v) => storage.set(k, v) },
    document: {
      querySelector: get, getElementById: id => get('#' + id),
      createElement: tag => tag === 'template'
        ? { content: { children: Array(52).fill({ cloneNode: element }) } } : element(),
      elementFromPoint: () => target
    },
    Cards: { front: () => '' },
    Spider: { ...engine, create(suits) {
      state = engine.create(suits, () => .25);
      state.cols[0] = [up(5), up(4)];
      state.cols[1] = [up(13)];
      state.cols[2] = [up(6)];
      setup(state);
      return state;
    } }
  };
  context.window = context;
  runInNewContext(source('arcade-new.js'), context);
  context.ArcadeKit.beep = () => {};
  runInNewContext(source('spider/game.js'), context);
  const click = id => get('#' + id).onclick();
  const table = get('#table'), wrap = get('.tableWrap');
  function hit(ci, idx) {
    const column = table.children[ci], card = column.children[idx];
    return { closest: s => s.endsWith('.col') ? column : s.startsWith('.card') ? card : null };
  }
  click('start');
  return {
    get, click, state: () => state,
    wins: () => JSON.parse(storage.get('arcade.spider.stats')).wins,
    tick() { for (const [fn, ms] of timers) if (ms < 500) { timers.delete(fn); fn(); } },
    tap(ci, idx, detail = 1) {
      const target = hit(ci, idx);
      const e = { target, pointerId: 1, button: 0, isPrimary: true, clientX: 20, clientY: 50 };
      table.pointerdown(e);
      table.pointermove({ ...e, clientX: 23 });
      table.pointerup(e);
      wrap.click({ target, detail });
    },
    drag(ci, idx, to, end = 'pointerup') {
      const e = { target: hit(ci, idx), pointerId: 7, button: 0, isPrimary: true, clientX: 20, clientY: 50 };
      table.pointerdown(e);
      target = to === null ? null : hit(to, 0);
      e.clientX = 250;
      table.pointermove(e);
      table[end](e);
      // A completed drag can be followed by a click targeted at the original card.
      if (end === 'pointerup') wrap.click({ target: e.target, detail: 1 });
    }
  };
}

test('蜘蛛纸牌非法落点保留原牌串，可继续点选合法目标并撤销', () => {
  const { tap, click, state, get } = ui();
  tap(0, 0);
  tap(1, 0);
  assert.equal(state().moves, 0);
  assert.match(get('#toast').textContent, /放不下/);
  assert.ok(get('#table').children[0].children.every(c => c.classList.contains('sel')));
  tap(2, 0);
  assert.deepEqual(state().cols[2].map(c => c.r), [6, 5, 4]);
  assert.equal(state().score, 499);
  assert.equal(get('#toast').classList.contains('on'), false);
  click('undo');
  assert.equal(state().score, 500);
});

test('蜘蛛纸牌通关后撤销、再赢只计一次，重开另计，旧局延迟提示不会重现', () => {
  const { tap, click, wins, tick, get, state } = ui(s => {
    s.cols = Array.from({ length: 10 }, () => []);
    s.cols[0] = Array.from({ length: 8 }, (_, i) => up(13 - i));
    s.cols[2] = [5, 4, 3, 2, 1].map(up);
    Object.assign(s, { completed: 7, moves: 177, score: 1023, stock: [], deals: 0 });
  });
  const finish = () => { tap(2, 0); tap(0, 7); };
  const noOldWin = () => {
    tick();
    assert.equal(get('#toast').classList.contains('on'), false);
    assert.doesNotMatch(get('#toast').textContent || '', /通关/);
  };
  finish();
  assert.equal(state().score, 1122);
  assert.equal(wins(), 1);
  click('undo');
  noOldWin();
  assert.equal(state().score, 1023);
  finish();
  tick();
  assert.match(get('#toast').textContent, /1122/);
  assert.equal(wins(), 1);
  click('restart');
  noOldWin();
  finish();
  assert.equal(wins(), 2);
  click('backHome');
  noOldWin();
  assert.equal(get('#play').hidden, true);
});

test('蜘蛛纸牌进行中取消重开和返回菜单不改变局面，确认后才离开', () => {
  const { tap, click, get, state } = ui();
  tap(0, 0);
  tap(2, 0);
  const original = state();
  for (const id of ['restart', 'backHome']) {
    click(id);
    assert.equal(get('#leaveGame').open, true);
    click('keepPlaying');
    assert.equal(get('#leaveGame').open, false);
    assert.equal(state(), original);
    assert.equal(original.moves, 1);
    assert.equal(get('#play').hidden, false);
  }
  click('restart');
  click('confirmLeave');
  assert.notEqual(state(), original);
  assert.equal(state().moves, 0);
  click('backHome');
  click('confirmLeave');
  assert.equal(get('#play').hidden, true);
  assert.equal(get('#table').children.length, 0);
});

test('蜘蛛纸牌拖放整串使用相同的落点和计分，取消、越界、非法落点均不扣分', () => {
  const { drag, state, click } = ui();
  drag(0, 0, 1);
  drag(0, 0, null);
  drag(0, 0, 2, 'pointercancel');
  assert.equal(state().moves, 0);
  assert.equal(state().history.length, 0);
  drag(0, 0, 2);
  assert.deepEqual(state().cols[2].map(c => c.r), [6, 5, 4]);
  assert.equal(state().moves, 1);
  assert.equal(state().score, 499);
  drag(2, 1, 0);
  assert.deepEqual(state().cols[0].map(c => c.r), [5, 4]);
  click('undo');
  assert.deepEqual(state().cols[0], []);
});

test('蜘蛛纸牌拖放后的附带点击不会换牌或多走一步，下一次点选仍有效', () => {
  const { tap, drag, get, state } = ui();
  tap(0, 0);
  drag(0, 1, 1);
  assert.equal(state().moves, 0);
  assert.ok(get('#table').children[0].children.every(c => c.classList.contains('sel')));
  drag(0, 1, 2);
  assert.equal(state().moves, 1);
  assert.deepEqual(state().cols[2].map(c => c.r), [6, 5, 4]);
  tap(2, 2);
  assert.ok(get('#table').children[2].children[2].classList.contains('sel'));
  tap(0);
  assert.equal(state().moves, 2);
  assert.deepEqual(state().cols[0].map(c => c.r), [4]);
});
