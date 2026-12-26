'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const D = require('../release/public/douniu/engine.js');
const online = require('../release/online-douniu.cjs');

test('斗牛 52 张实牌的花色与点数可一一映射到共享牌面', () => {
  const source = fs.readFileSync(require.resolve('../release/public/gdy/cards.js'), 'utf8');
  const cards = vm.runInNewContext(source + '\nCards', {Gdy:require('../release/public/gdy/rules.js')});
  const faces = D.makeDeck().map(c => {
    const face = cards.picture(D.cardText(c));
    assert.ok(face && face !== cards.back);
    assert.equal(face, cards.legacy(c.s * 13 + (c.r === 14 ? 0 : c.r - 1)));
    return face;
  });
  assert.equal(new Set(faces).size, 52);
});

for (const rounds of [8, 16]) test('斗牛联机 ' + rounds + ' 局逐席暗牌、非法组牛、结算与换局', () => {
  const game = online.create({rounds});
  for (let hand = 1; hand <= rounds; hand++) {
    for (let step = 0; step < 11; step++) {
      const frame = game.frame();
      for (let me = 0; me < 4; me++) {
        const b = frame.view(me).bull;
        assert.equal(b.hand, hand);
        assert.equal(b.history.length, hand - 1);
        b.players.forEach((p, i) => {
          assert.equal(p.cards.length, step < 7 ? 4 : 5);
          if (me === i) return assert.ok(p.cards.every(Boolean));
          assert.ok(p.cards.every(c => c === null));
          assert.equal(p.hand, null);
          if (step < 4) assert.equal(p.bid, null);
          if (step >= 4 && step < 7) assert.equal(p.stake, 0);
        });
      }
      if (step >= 7) {
        assert.throws(() => frame.submit([0,0,0]));
        assert.equal(game.frame().turn, frame.turn);
      }
      frame.auto();
    }
    const end = game.frame();
    for (let me = 0; me < 4; me++) {
      const b = end.view(me).bull;
      assert.equal(b.phase, hand === rounds ? 'over' : 'reveal');
      assert.equal(b.history.length, hand);
      assert.ok(b.players.every(p => p.cards.every(Boolean) && p.hand));
      assert.equal(b.players.reduce((sum,p) => sum + p.delta, 0), 0);
    }
    if (hand < rounds) end.auto();
  }
});
