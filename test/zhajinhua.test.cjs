'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const Z = require('../release/public/zhajinhua/engine.js');
const seeded = start => () => ((start = (Math.imul(start, 1664525) + 1013904223) >>> 0) / 4294967296);
const c = (r, s = 0) => ({ r, s });

test('牌型判定：豹子 > 顺金 > 金花 > 顺子 > 对子 > 单张，A23 为最小顺子', () => {
  assert.equal(Z.evaluate([c(9, 0), c(9, 1), c(9, 2)]).name, '豹子');
  assert.equal(Z.evaluate([c(10, 1), c(11, 1), c(12, 1)]).name, '顺金');
  assert.equal(Z.evaluate([c(2, 0), c(7, 0), c(13, 0)]).name, '金花');
  assert.equal(Z.evaluate([c(14, 0), c(2, 1), c(3, 2)]).name, '顺子');
  assert.equal(Z.evaluate([c(14, 0), c(13, 1), c(12, 2)]).name, '顺子');
  assert.equal(Z.evaluate([c(5, 0), c(5, 2), c(14, 1)]).name, '对子');
  assert.equal(Z.evaluate([c(14, 0), c(10, 1), c(7, 2)]).name, '单张');
  const order = [
    [c(14, 0), c(10, 1), c(7, 2)],
    [c(2, 0), c(2, 1), c(3, 2)],
    [c(4, 0), c(5, 1), c(6, 2)],
    [c(2, 0), c(7, 0), c(13, 0)],
    [c(10, 1), c(11, 1), c(12, 1)],
    [c(3, 0), c(3, 1), c(3, 2)]
  ];
  for (let i = 0; i < order.length - 1; i++) {
    assert.equal(Z.compare(order[i], order[i + 1]), -1, i + ' 应小于 ' + (i + 1));
    assert.equal(Z.compare(order[i + 1], order[i]), 1);
    assert.equal(Z.compare(order[i], order[i].slice().reverse()), 0);
  }
  assert.equal(Z.compare([c(14, 0), c(2, 1), c(3, 2)], [c(4, 0), c(5, 1), c(6, 2)]), -1, 'A23 小于 456');
  assert.equal(Z.compare([c(14, 1), c(13, 1), c(12, 1)], [c(14, 0), c(2, 1), c(3, 2)]), 1);
  assert.equal(Z.compare([c(8, 0), c(8, 1), c(2, 2)], [c(8, 2), c(8, 3), c(3, 0)]), -1, '对子比踢脚');
  assert.equal(Z.compare([c(14, 0), c(9, 1), c(2, 2)], [c(14, 2), c(8, 1), c(3, 2)]), 1);
});

test('发牌：每人三张不重复，底注进入底池，筹码守恒', () => {
  const s = Z.create();
  const total = s.players.reduce((a, p) => a + p.chips, 0) + s.pot;
  Z.deal(s, seeded(5));
  assert.equal(s.phase, 'betting');
  const seen = new Set();
  for (const p of s.players) {
    assert.equal(p.cards.length, 3);
    for (const card of p.cards) {
      const k = card.r + '-' + card.s;
      assert.equal(seen.has(k), false);
      seen.add(k);
    }
  }
  assert.equal(s.pot, 4);
  assert.equal(s.players.reduce((a, p) => a + p.chips, 0) + s.pot, total);
  assert.equal(s.turn, 0);
  assert.equal(s.players[0].seen, false);
});

test('看牌后跟注翻倍，加注提高闷注并封顶，第一轮不能比牌', () => {
  const s = Z.create();
  Z.deal(s, seeded(6));
  assert.equal(Z.costOf(s, 0), 1);
  assert.equal(Z.act(s, { type: 'compare', target: 1 }).ok, false);
  assert.equal(Z.act(s, { type: 'see' }).ok, true);
  assert.equal(Z.act(s, { type: 'see' }).ok, false);
  assert.equal(Z.costOf(s, 0), 2);
  assert.equal(Z.act(s, { type: 'call' }).ok, true);
  assert.equal(s.players[0].chips, 197);
  assert.equal(s.turn, 1);
  assert.equal(Z.act(s, { type: 'see' }).ok, true);
  assert.equal(Z.act(s, { type: 'raise' }).ok, true);
  assert.equal(s.level, 2);
  assert.equal(s.players[1].bet, 1 + 4);
  for (let i = 0; i < 5; i++) {
    if (s.turn === 0) Z.act(s, { type: 'call' }); else Z.act(s, { type: 'call' });
  }
  assert.ok(s.level >= 2);
  // 直接构造封顶局面。
  s.level = Z.MAX_LEVEL;
  s.turn = 0;
  assert.equal(Z.act(s, { type: 'raise' }).ok, false);
});

test('比牌：输家弃牌，平局发起方输；只剩一人直接赢底池', () => {
  const s = Z.create();
  Z.deal(s, seeded(8));
  s.players[0].cards = [c(14, 0), c(14, 1), c(14, 2)];
  s.players[1].cards = [c(2, 0), c(3, 1), c(5, 2)];
  s.turnCount = 4;
  s.turn = 0;
  const potBefore = s.pot;
  const ok = Z.act(s, { type: 'compare', target: 1 });
  assert.equal(ok.ok, true);
  assert.equal(s.players[1].folded, true);
  assert.equal(s.players[0].folded, false);
  assert.ok(s.pot > potBefore);
  // 平局：发起方输。
  const g = Z.create();
  Z.deal(g, seeded(9));
  g.players[0].cards = [c(10, 0), c(9, 1), c(2, 2)];
  g.players[1].cards = [c(10, 1), c(9, 2), c(2, 3)];
  g.players[2].folded = true; g.players[3].folded = true;
  g.turnCount = 4; g.turn = 0;
  assert.equal(Z.act(g, { type: 'compare', target: 1 }).ok, true);
  assert.equal(g.players[0].folded, true);
  assert.equal(g.winner, 1);
  assert.equal(g.phase, 'over');
});

test('电脑闷牌不偷看，面对持续加注会看牌，单挑大对子主动比牌', () => {
  const s = Z.deal(Z.create(), seeded(1));
  s.turn = 1;
  const bot = s.players[1];
  assert.equal(bot.seen, false);
  const blind = () => Z.aiAction(s, 1, () => .25);
  bot.cards = [c(2),c(4,1),c(7,2)];
  const low = blind();
  bot.cards = [c(14),c(14,1),c(7,2)];
  assert.deepEqual(blind(),low);
  s.players[2].folded = s.players[3].folded = true;
  s.level = 5; s.turnCount = 12; s.pot = 52;
  assert.equal(blind().type,'see');
  bot.seen = true;
  s.players[0].cards = [c(14),c(14,1),c(14,2)];
  assert.deepEqual(blind(),{type:'compare',target:0});
  bot.chips = 10;
  assert.equal(blind().type,'call');
});

test('电脑低注能跟 A 高，面对高注会放弃小单张，强牌不因加注封顶而弃牌', () => {
  const s = Z.deal(Z.create(), seeded(2));
  const p = s.players[1];
  p.seen = true;
  p.cards = [c(14),c(13,1),c(4,2)];
  assert.equal(Z.aiAction(s,1,()=>.25).type,'call');
  s.level = 5;
  p.cards = [c(7),c(5,1),c(2,2)];
  assert.equal(Z.aiAction(s,1,()=>.25).type,'fold');
  p.cards = [c(14),c(13,1),c(12,2)];
  s.turnCount = 16;
  assert.notEqual(Z.aiAction(s,1,()=>.3).type,'fold');
});

test('电脑自动对局能正常结束，筹码总额始终为 800', () => {
  for (let seed = 1; seed <= 30; seed++) {
    const rng = seeded(seed);
    const s = Z.create();
    for (let hand = 0; hand < 6; hand++) {
      Z.deal(s, rng);
      let guard = 0;
      while (s.phase === 'betting' && guard++ < 200) {
        const i = s.turn;
        const action = Z.aiAction(s, i, rng);
        const res = Z.act(s, action);
        assert.equal(res.ok,true,res.error);
        const total = s.players.reduce((a, p) => a + p.chips, 0) + s.pot;
        assert.equal(total, 800, 'seed ' + seed + ' 筹码不守恒');
        assert.ok(s.players.every(p => p.chips >= 0));
      }
      assert.equal(s.phase, 'over');
      assert.ok(s.winner >= 0 && s.winner < 4);
    }
  }
});

test('单人桌 2 至 4 人按实际座位发牌、收底注、轮转和结算，下一局保留人数', () => {
  for (const count of [2,3,4]) {
    const s = Z.create(count);
    for (let hand = 1; hand <= 2; hand++) {
      Z.deal(s, seeded(10 * count + hand));
      assert.equal(s.players.length, count);
      assert.equal(s.pot, count * Z.ANTE);
      assert.equal(new Set(s.players.flatMap(p => p.cards.map(Z.cardText))).size, count * 3);
      for (let i = 0; i < count - 1; i++) {
        assert.equal(s.turn, i);
        assert.ok(Z.act(s, { type: 'fold' }).ok);
      }
      assert.equal(s.phase, 'over');
      assert.equal(s.winner, count - 1);
      assert.equal(s.players.reduce((sum,p) => sum + p.chips, 0), count * Z.START_CHIPS);
    }
  }
  for (const invalid of [1, 5, 2.5, '2', null]) assert.equal(Z.create(invalid).players.length, 4);
});
