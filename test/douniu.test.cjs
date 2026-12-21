'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const D = require('../release/public/douniu/engine.js');
const seeded = start => () => ((start = (Math.imul(start, 1664525) + 1013904223) >>> 0) / 4294967296);
const c = (r, s = 0) => ({ r, s });

test('牛几判定与特殊牌型', () => {
  // J J Q Q K → 五张花牌，五花牛。
  assert.equal(D.evaluate([c(11, 0), c(11, 1), c(12, 2), c(12, 3), c(13, 0)]).name, '五花牛');
  // 4 张同点 + 任意 → 炸弹。
  assert.equal(D.evaluate([c(7, 0), c(7, 1), c(7, 2), c(7, 3), c(2, 0)]).name, '炸弹');
  // 10 10 10 10? 不能重复牌，改 10 J Q + 3 7 → 10+J+Q=30 有牛，3+7=10 牛牛。
  const niuniu = D.evaluate([c(10, 0), c(11, 1), c(12, 2), c(3, 0), c(7, 1)]);
  assert.equal(niuniu.niu, 10);
  assert.equal(niuniu.name, '牛牛');
  assert.equal(niuniu.mult, 3);
  // A 9 10 + 8 A → A+9+10=20，8+A=9 → 牛九 ×2。
  const n9 = D.evaluate([c(14, 0), c(9, 1), c(10, 2), c(8, 3), c(14, 1)]);
  assert.equal(n9.niu, 9);
  assert.equal(n9.mult, 2);
  // 1+9+J(10)=20，余 2+5=7 → 牛七 ×2。
  const n7 = D.evaluate([c(14, 0), c(9, 1), c(11, 2), c(2, 3), c(5, 0)]);
  assert.equal(n7.niu, 7);
  assert.equal(n7.mult, 2);
  // 2+3+5=10，余 6+8=14 → 牛四 ×1。
  const n4 = D.evaluate([c(2, 0), c(3, 1), c(5, 2), c(6, 3), c(8, 0)]);
  assert.equal(n4.niu, 4);
  assert.equal(n4.mult, 1);
  // 无三张成 10 的倍数 → 没牛。
  const none = D.evaluate([c(2, 0), c(3, 1), c(4, 2), c(6, 3), c(7, 0)]);
  assert.equal(none.niu, 0);
  assert.equal(none.name, '没牛');
  assert.equal(none.mult, 1);
  assert.throws(() => D.evaluate([c(2, 0)]));
});

test('比牌顺序：炸弹 > 五花牛 > 牛牛 > 牛九 > … > 没牛，同档比最大牌', () => {
  const bomb = D.evaluate([c(7, 0), c(7, 1), c(7, 2), c(7, 3), c(2, 0)]);
  const flower = D.evaluate([c(11, 0), c(11, 1), c(12, 2), c(12, 3), c(13, 0)]);
  const nn = D.evaluate([c(10, 0), c(11, 1), c(12, 2), c(3, 0), c(7, 1)]);
  const n9 = D.evaluate([c(14, 0), c(9, 1), c(10, 2), c(8, 3), c(14, 1)]);
  const none = D.evaluate([c(2, 0), c(3, 1), c(4, 2), c(6, 3), c(7, 0)]);
  assert.equal(D.compare(bomb, flower), 1);
  assert.equal(D.compare(flower, nn), 1);
  assert.equal(D.compare(nn, n9), 1);
  assert.equal(D.compare(n9, none), 1);
  assert.equal(D.compare(none, none), 0);
  const n9low = D.evaluate([c(14, 2), c(9, 3), c(10, 1), c(8, 0), c(14, 3)]);
  assert.equal(n9low.name, '牛九');
  assert.equal(D.compare(n9, n9low), 0);
  const n9mid = D.evaluate([c(8, 0), c(8, 1), c(4, 2), c(9, 3), c(10, 0)]);
  assert.equal(n9mid.name, '牛九');
  const n9high = D.evaluate([c(13, 0), c(13, 1), c(10, 2), c(9, 3), c(10, 0)]);
  assert.equal(n9high.name, '牛九');
  assert.equal(D.compare(n9high, n9mid), 1);
  assert.equal(D.compare(n9, n9mid), 1);
});

test('下注、结算与轮庄，筹码守恒且只能下 1 至 3 注', () => {
  const rng = seeded(21);
  const s = D.create();
  assert.equal(s.banker, 0);
  D.deal(s, rng);
  assert.equal(s.phase, 'bet');
  assert.equal(D.setStake(s, 2), false, '庄家不能下注');
  const before = s.players.reduce((a, p) => a + p.chips, 0);
  const results = D.settle(s, rng);
  assert.equal(results.length, 3);
  assert.equal(s.phase, 'reveal');
  const after = s.players.reduce((a, p) => a + p.chips, 0);
  assert.equal(after, before);
  for (const r of results) {
    assert.ok(r.amount >= 0);
    assert.equal(r.delta, r.winner === r.seat ? r.amount : -r.amount);
  }
  // 下一局轮到阿福坐庄，闲家可以下注。
  D.next(s, rng);
  assert.equal(s.banker, 1);
  assert.equal(D.setStake(s, 0), false);
  assert.equal(D.setStake(s, 4), false);
  assert.equal(D.setStake(s, 3), true);
  assert.equal(s.stake, 3);
  D.settle(s, rng);
  assert.equal(s.players[0].stake, 3);
});

test('多局循环不会出现负筹码', () => {
  const rng = seeded(33);
  const s = D.create();
  D.deal(s, rng);
  for (let i = 0; i < 24; i++) {
    if (s.banker !== 0) D.setStake(s, 1 + (i % 3));
    D.settle(s, rng);
    for (const p of s.players) assert.ok(p.chips >= 0, p.name + ' 筹码为负');
    if (i < 23) D.next(s, rng);
  }
  assert.equal(s.banker, 23 % 4);
});

test('普通牛三牛四不等同特殊牌，A 不属于花牌', () => {
  const hand = (...rs) => D.evaluate(rs.map((r,i) => c(r,i%4)));
  assert.equal(D.strengthOrder(hand(2,3,5,6,7)), 3);
  assert.equal(D.strengthOrder(hand(2,3,5,6,8)), 4);
  assert.notEqual(hand(11,12,13,11,14).name, '五花牛');
});

test('积分赛阶段限制、三张校验、下注后发牌和整场零和', () => {
  for (const rounds of [8,16]) {
    const rng = seeded(rounds);
    const s = D.tournament(rounds,rng);
    for (let i=0;i<rounds;i++) {
      assert.equal(s.hand,i+1);
      assert.ok(s.players.every(p => p.cards.length === 4 && !p.hand));
      assert.equal(D.stake(s,1),false);
      assert.equal(D.bid(s,5),false);
      assert.ok(D.bid(s,i%5,rng));
      assert.equal(s.rate, Math.max(1,...s.players.map(p => p.bid)));
      assert.equal(D.bid(s,2),false);
      assert.equal(D.stake(s,s.banker ? 0 : 1),false);
      assert.ok(D.stake(s,s.banker ? 3 : 0,rng));
      assert.equal(new Set(s.players.flatMap(p => p.cards.map(D.cardText))).size,20);
      assert.equal(D.score(s,[]),false);
      assert.ok(D.flip(s));
      assert.equal(D.score(s,[0,0,0]),false);
      assert.ok(D.score(s,D.evaluate(s.players[0].cards).triple || []));
      assert.equal(D.score(s,[]),false);
      for (const r of s.results) {
        const p = s.players[r.seat], b = s.players[s.banker];
        assert.equal(r.delta, s.rate * p.stake * (D.compare(p.hand,b.hand)>0 ? p.hand.mult : -b.hand.mult));
      }
      assert.equal(s.players.reduce((n,p) => n+p.chips,0),0);
      assert.equal(s.history.length,i+1);
      if (i+1 < rounds) assert.ok(D.openRound(s,rng));
    }
    assert.equal(s.phase,'over');
    assert.equal(D.openRound(s,rng),false);
  }
});

test('电脑不读取未发的第五张牌', () => {
  const s = D.tournament(8,seeded(77));
  const other = structuredClone(s);
  other.river.reverse();
  for (const game of [s,other]) {
    D.bid(game,2,seeded(3));
    D.stake(game,game.banker ? 1 : 0,seeded(4));
  }
  const decisions = t => t.players.map(p => [p.bid,p.stake]);
  assert.deepEqual(decisions(s),decisions(other));
});
