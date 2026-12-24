'use strict';

/**
 * 靛缸次第 demo 的规则回归。
 * 覆盖开局、染色顺序、非法操作、交单、驻缸、胜负和电脑对局。
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const Indigo = require('../release/public/indigo/engine.js');

/**
 * 开一局固定种子的双人 demo，便于复现订单。
 * @returns {object} 对局状态。
 */
function fresh() {
  return Indigo.start({ mode: 'hotseat', seed: 7 });
}

/**
 * 让指定座位完成一次入缸、出缸和晾布。中间把回合交回该座位，便于单独检查颜色结果。
 * @param {object} state 对局状态。
 * @param {string} vat 染缸编号，取值 indigo、madder 或 weld。
 * @param {number} seat 座位号，只能是 0 或 1。
 * @returns {void}
 * @throws {Error} 入缸、出缸或晾布不合法时抛出。
 */
function dyeOnce(state, vat, seat = 0) {
  state.turn = seat;
  Indigo.act(state, { type: 'dip', vat });
  state.turn = seat;
  Indigo.act(state, { type: 'lift' });
  state.turn = seat;
  Indigo.act(state, { type: 'dry' });
}

test('开局三口缸为空，双方都是素布，台面上有三张订单', () => {
  const state = fresh();
  assert.equal(state.turn, 0);
  assert.deepEqual(state.scores, [0, 0]);
  assert.equal(state.winner, null);
  assert.equal(state.market.length, 3);
  for (const player of state.players) {
    assert.equal(player.color, 'plain');
    assert.equal(player.vat, null);
  }
  for (const vat of Indigo.VATS) assert.equal(state.vats[vat].occupant, null);
});

test('素布入靛缸再取出，得到靛蓝', () => {
  const state = fresh();
  dyeOnce(state, 'indigo');
  assert.equal(state.players[0].color, 'indigo');
  assert.equal(state.players[0].wet, false);
  assert.equal(state.vats.indigo.occupant, null);
});

test('出缸后布是湿的，晾干前不能交单或再入缸', () => {
  const state = fresh();
  state.market[0] = { id: 'wet-order', color: 'indigo', points: 1, steps: ['indigo'] };
  state.turn = 0;
  Indigo.act(state, { type: 'dip', vat: 'indigo' });
  state.turn = 0;
  Indigo.act(state, { type: 'lift' });
  assert.equal(state.players[0].wet, true);
  state.turn = 0;
  assert.throws(() => Indigo.act(state, { type: 'submit', orderId: 'wet-order' }));
  assert.throws(() => Indigo.act(state, { type: 'dip', vat: 'weld' }));
  Indigo.act(state, { type: 'dry' });
  assert.equal(state.players[0].wet, false);
});

test('先黄后靛得到翠绿，先靛后黄得到天青', () => {
  const green = fresh();
  dyeOnce(green, 'weld');
  dyeOnce(green, 'indigo');
  assert.equal(green.players[0].color, 'green');

  const cyan = fresh();
  dyeOnce(cyan, 'indigo');
  dyeOnce(cyan, 'weld');
  assert.equal(cyan.players[0].color, 'cyan');
});

test('九种染出色的色值和名称互不相同', () => {
  const dyed = Indigo.COLORS.filter((item) => item.id !== 'plain' && item.id !== 'muddy');
  assert.equal(dyed.length, 9);
  assert.equal(new Set(dyed.map((item) => item.name)).size, 9);
  assert.equal(new Set(dyed.map((item) => item.hex)).size, 9);
  assert.equal(new Set(dyed.map((item) => item.pattern)).size, 9);
});

test('缸被占用、布已在缸中或重复染同一色时拒绝操作', () => {
  const state = fresh();
  Indigo.act(state, { type: 'dip', vat: 'indigo' });
  assert.equal(state.turn, 1);
  assert.throws(() => Indigo.act(state, { type: 'dip', vat: 'indigo' }));
  Indigo.act(state, { type: 'dip', vat: 'weld' });
  assert.throws(() => Indigo.act(state, { type: 'dip', vat: 'madder' }));
  state.turn = 0;
  Indigo.act(state, { type: 'lift' });
  state.turn = 0;
  Indigo.act(state, { type: 'dry' });
  state.turn = 0;
  Indigo.act(state, { type: 'dip', vat: 'indigo' });
  assert.equal(state.players[0].vat, 'indigo');
});

test('已染色的布再入会染坏的缸，得到浊褐', () => {
  const state = fresh();
  dyeOnce(state, 'indigo');
  state.turn = 0;
  Indigo.act(state, { type: 'dip', vat: 'indigo' });
  state.turn = 0;
  Indigo.act(state, { type: 'lift' });
  assert.equal(state.players[0].color, 'muddy');
});

test('交单按订单得分，并补上一张新订单', () => {
  const state = fresh();
  state.market = [
    { id: 'a', color: 'indigo', points: 1, steps: ['indigo'] },
    { id: 'b', color: 'green', points: 2, steps: ['weld', 'indigo'] },
    { id: 'c', color: 'madder', points: 1, steps: ['madder'] },
  ];
  dyeOnce(state, 'indigo');
  state.turn = 0;
  const before = state.market.map((order) => order.id);
  Indigo.act(state, { type: 'submit', orderId: 'a' });
  assert.equal(state.scores[0], 1);
  assert.equal(state.players[0].color, 'plain');
  assert.equal(state.market.length, 3);
  assert.ok(!state.market.some((order) => order.id === 'a'));
  assert.ok(before.includes('a'));
});

test('颜色对不上的订单不能交', () => {
  const state = fresh();
  state.market[0] = { id: 'need-green', color: 'green', points: 2, steps: ['weld', 'indigo'] };
  dyeOnce(state, 'indigo');
  state.turn = 0;
  assert.throws(() => Indigo.act(state, { type: 'submit', orderId: 'need-green' }));
});

test('驻缸只能做一次，用来继续占住染缸', () => {
  const state = fresh();
  Indigo.act(state, { type: 'dip', vat: 'madder' });
  state.turn = 0;
  Indigo.act(state, { type: 'stay' });
  assert.equal(state.vats.madder.occupant, 0);
  assert.equal(state.players[0].vat, 'madder');
  state.turn = 0;
  assert.throws(() => Indigo.act(state, { type: 'stay' }));
  Indigo.act(state, { type: 'lift' });
  assert.equal(state.players[0].color, 'madder');
});

test('漂洗把染过的布变回素布，素布不能漂洗', () => {
  const state = fresh();
  assert.throws(() => Indigo.act(state, { type: 'rinse' }));
  dyeOnce(state, 'weld');
  state.turn = 0;
  Indigo.act(state, { type: 'rinse' });
  assert.equal(state.players[0].color, 'plain');
});

test('先到 9 分获胜，结束后不能再操作', () => {
  const state = fresh();
  state.scores[0] = 8;
  state.market[0] = { id: 'last', color: 'indigo', points: 1, steps: ['indigo'] };
  dyeOnce(state, 'indigo');
  state.turn = 0;
  Indigo.act(state, { type: 'submit', orderId: 'last' });
  assert.equal(state.scores[0], 9);
  assert.equal(state.winner, 0);
  assert.throws(() => Indigo.act(state, { type: 'rinse' }));
});

test('提示会指出湿布要先晾，以及下一缸能得到什么颜色', () => {
  const state = fresh();
  state.market = [
    { id: 'g', color: 'green', points: 2, steps: ['weld', 'indigo'] },
    { id: 'i', color: 'indigo', points: 1, steps: ['indigo'] },
    { id: 'm', color: 'madder', points: 1, steps: ['madder'] },
  ];
  const opening = Indigo.advice(state);
  assert.match(opening, /黄缸/);
  assert.match(opening, /缃黄|翠绿/);
  state.turn = 0;
  Indigo.act(state, { type: 'dip', vat: 'weld' });
  state.turn = 0;
  Indigo.act(state, { type: 'lift' });
  state.turn = 0;
  assert.match(Indigo.advice(state), /晾/);
});

test('开局订单带有对应工序，错缸按钮会说明结果是浊褐', () => {
  const state = fresh();
  for (const order of state.market) {
    assert.deepEqual(order.steps, Indigo.recipeOf(order.color));
    assert.equal(order.points, Indigo.colorOf(order.color).points);
  }
  assert.equal(Indigo.resultOf('indigo', ['indigo'], 'indigo'), 'muddy');
  assert.equal(Indigo.resultOf('plain', [], 'weld'), 'weld');
});

test('电脑可以连续行动并结束一局', () => {
  const state = Indigo.start({ mode: 'solo', seed: 19 });
  for (let step = 0; step < 480 && state.winner === null; step++) {
    const action = Indigo.bot(state);
    Indigo.act(state, action);
  }
  assert.notEqual(state.winner, null);
  assert.ok(state.scores[state.winner] >= Indigo.TARGET);
});
