'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const Zhajinhua = require('../release/public/zhajinhua/engine.js');

function render(cards) {
  const ids = [];
  const source = fs.readFileSync(require.resolve('../release/public/zhajinhua/cards.js'), 'utf8');
  const markup = vm.runInNewContext(source + '\nZjhCards.hand(cards)', {
    cards, Zhajinhua, Cards: { legacy(id) { ids.push(id); return ''; } }
  });
  return { ids, markup };
}

test('炸金花四种花色按 A 到 K 映射到共享牌组，不使用大小王', () => {
  const deck = Zhajinhua.makeDeck();
  const { ids } = render(deck);
  assert.equal(new Set(ids).size, 52);
  deck.forEach(({s,r}, i) => {
    assert.equal(Math.floor(ids[i] / 13), s);
    assert.equal(ids[i] % 13 + 1, r === 14 ? 1 : r);
  });
});

test('炸金花未看牌时只有三张共享牌背，辅助名称不含牌值', () => {
  for (const blind of [null, undefined]) {
    const { ids, markup } = render(blind);
    assert.deepEqual(ids, [52, 52, 52]);
    assert.deepEqual([...markup.matchAll(/aria-label="([^"]+)"/g)].map(m => m[1]), Array(3).fill('牌背'));
  }
});
