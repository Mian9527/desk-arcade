'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const E = require('../release/public/domino/engine.js');

function rng(seed) {
  return () => (seed = (Math.imul(seed,1664525) + 1013904223) >>> 0) / 4294967296;
}

function fixture(human, cpu, stock = []) {
  const used = [...human,...cpu,...stock];
  const rest = E.tiles.filter(t => !used.includes(t));
  const deck = [...human,...rest.splice(0,7-human.length),...cpu,...rest.splice(0,7-cpu.length),...stock,...rest];
  const s = E.decode(JSON.stringify({v:1, mode:'single', level:'sharp', round:1, initial:[0,0], starter:0, deck, log:[]}));
  assert.ok(s);
  return s;
}

function check(s) {
  const all = [...s.hands.flat(), ...s.stock, ...s.chain.map(t=>t.split('').sort().join(''))];
  assert.deepEqual(all.sort(),E.tiles);
  for (let j=1; j<s.chain.length; ++j) assert.equal(s.chain[j-1][1],s.chain[j][0]);
  assert.ok(s.log.length<=72);
}

function play(s, random) {
  check(s);
  while (!s.result) {
    const action = E.choose(E.view(s),random);
    assert.ok(E.act(s,action));
    check(s);
  }
  assert.deepEqual(E.legal(s),[]);
  assert.equal(E.act(s,'P'),false);
  assert.deepEqual(E.decode(E.encode(s)),s);
  return s;
}

test('双六 28 张唯一，含 7 张对子，双方各 7 张，重开独立清零', () => {
  assert.equal(E.tiles.length,28);
  assert.equal(new Set(E.tiles).size,28);
  assert.equal(E.tiles.filter(t=>t[0]===t[1]).length,7);
  assert.equal(E.points(E.tiles),168);
  const s = E.start('league','sharp',rng(11));
  check(s);
  assert.deepEqual(s.hands.map(h=>h.length),[7,7]);
  assert.equal(s.stock.length,14);
  assert.equal(E.legal(s).length,7);
  E.act(s,E.legal(s)[0]);
  const fresh = E.start('league','sharp',rng(12));
  assert.notDeepEqual(fresh.deck,s.deck);
  assert.deepEqual(fresh.log,[]);
  assert.deepEqual(fresh.scores,[0,0]);
  assert.equal(fresh.round,1);
  assert.equal(s.chain.length,1);
  assert.throws(()=>E.next(fresh));
});

test('空白算零，左右接牌自动翻向，非法出牌不改变状态', () => {
  const s = fixture(['24','04','00'],['26','16']);
  assert.ok(E.act(s,'R24'));
  assert.ok(E.act(s,'L26'));
  assert.deepEqual(s.chain,['62','24']);
  const snapshot = structuredClone(s);
  for (const m of ['R00','D','P','L04','R40','R24']) assert.equal(E.act(s,m),false);
  assert.deepEqual(s,snapshot);
  assert.ok(E.act(s,'R04'));
  assert.deepEqual(E.ends(s.chain),['6','0']);
  assert.ok(E.act(s,'L16'));
  assert.ok(E.act(s,'R00'));
  assert.deepEqual(E.ends(s.chain),['1','0']);
  check(s);
});

test('同点两端均可接，选择影响牌链方向', () => {
  const a = fixture(['33'],['36']);
  E.act(a,'R33');
  const b = E.decode(E.encode(a));
  assert.ok(E.act(a,'L36') && E.act(b,'R36'));
  assert.deepEqual(E.ends(a.chain),['6','3']);
  assert.deepEqual(E.ends(b.chain),['3','6']);
});

test('无解须逐张抽，能出立即停止抽牌，中途可无损续玩', () => {
  const s = fixture(['66'],['11','12','13','14','15','22','23'],['33','34','56']);
  E.act(s,'R66');
  for (let i=0;i<3;i++) {
    assert.deepEqual(E.legal(s),['D']);
    assert.equal(E.act(s,'P'),false);
    E.act(s,'D');
    assert.equal(s.turn,1);
    assert.deepEqual(E.decode(E.encode(s)),s);
  }
  assert.equal(s.stock.length,11);
  assert.equal(E.act(s,'D'),false);
  assert.deepEqual(E.legal(s),['L56','R56']);
  assert.ok(E.act(s,'R56'));
  assert.equal(s.turn,0);
  check(s);
});

test('出完即胜，得对方余点，单盘不可追加下一盘', () => {
  const r = rng(1);
  const s = play(E.start('single','sharp',r),r);
  assert.deepEqual(s.result,{blocked:false,winner:0,sums:[0,22],gain:22});
  assert.deepEqual(s.scores,[22,0]);
  assert.ok(E.over(s));
  assert.throws(()=>E.next(s));
});

test('抽尽最后一张后，有解就出，无解才可停手', () => {
  for (const [seed,expected] of [[3,'P'],[5,'R35']]) {
    const random = rng(seed);
    const s = E.start('league','sharp',random);
    while (s.stock.length>0) {
      assert.ok(s.log.length<72 && !s.result);
      assert.ok(E.act(s,E.choose(E.view(s),random)));
    }
    assert.deepEqual(E.legal(s),[expected]);
    assert.equal(E.act(s,'D'),false);
    assert.equal(E.act(s,expected),true);
    assert.equal(s.passes,expected==='P'?1:0);
    check(s);
  }
});

test('积分 99 仍可续盘，恰好 100 或超过立即结束', () => {
  for (const initial of [77,78,79]) {
    const r = rng(1);
    const x = JSON.parse(E.encode(E.start('league','sharp',r)));
    const s = E.decode(JSON.stringify({...x,round:8,initial:[initial,96]}));
    play(s,r);
    assert.deepEqual(s.scores,[initial+22,96]);
    assert.equal(E.over(s),initial>=78);
    if (initial>=78) assert.throws(()=>E.next(s));
    else assert.deepEqual(E.next(s).scores,[99,96]);
  }
});

test('连续两次停手才封局，按差额计分，空白对子不算出完', () => {
  const r = rng(3);
  const s = play(E.start('league','sharp',r),r);
  assert.deepEqual(s.log.slice(-4),['P','R66','P','P']);
  assert.deepEqual(s.hands[1],['00']);
  assert.equal(s.stock.length,0);
  assert.deepEqual(s.result,{blocked:true,winner:1,sums:[52,0],gain:52});
  const r2 = rng(5);
  const diff = play(E.start('league','sharp',r2),r2);
  assert.deepEqual(diff.result,{blocked:true,winner:0,sums:[8,10],gain:2});
});

test('封局同点算平，积分赛不加分，轮换先手', () => {
  const r = rng(74);
  const s = play(E.start('league','sharp',r),r);
  assert.deepEqual(s.result,{blocked:true,winner:-1,sums:[26,26],gain:0});
  const next = E.next(s,r);
  assert.equal(next.starter,1-s.starter);
  assert.equal(next.round,2);
  assert.deepEqual(next.scores,[0,0]);
});

test('电脑只看本手与公开信息，调换对手和牌池暗牌不影响决策', () => {
  const s = E.start('single','sharp',rng(9));
  const other = 1-s.turn;
  const before = E.view(s);
  assert.deepEqual(Object.keys(before).sort(),['chain','hand','level','passed','rival','stockCount']);
  [s.hands[other][0],s.stock[0]] = [s.stock[0],s.hands[other][0]];
  const after = E.view(s);
  assert.deepEqual(after,before);
  assert.equal(E.choose(after,rng(13)),E.choose(before,rng(13)));
  after.hand.length=0;
  assert.equal(s.hands[s.turn].length,7);
});

test('损坏、重复牌、伪造动作、异常分数和超长存档被拒绝', () => {
  const x = JSON.parse(E.encode(E.start('league')));
  for (const value of [null,'','{','[]','x'.repeat(5000)]) assert.equal(E.decode(value),null);
  for (const patch of [{v:2},{round:-1},{starter:2},{mode:'other'},{level:'x'},
    {deck:x.deck.slice(1)},{deck:Array(28).fill('01')},{initial:[0,1]},{initial:[101,0],round:2},
    {log:['P']},{log:['D']},{log:[{}]},{log: Array(73).fill('D')}]) {
    assert.equal(E.decode(JSON.stringify({...x,...patch})),null);
  }
});

test('两档电脑模拟完整积分赛，逐步验证牌守恒与可接性，轮间续玩到 100 分', () => {
  for (const level of ['easy','sharp']) for (const seed of [8,14,33]) {
    const r = rng(seed);
    let s = E.start('league',level,r);
    for (;;) {
      assert.ok(s.round<50);
      const old = s.scores.slice();
      play(s,r);
      const {winner,gain} = s.result;
      if (winner>=0) old[winner]+=gain;
      assert.deepEqual(s.scores,old);
      if (E.over(s)) break;
      assert.ok(Math.max(...s.scores)<100);
      const next = E.next(E.decode(E.encode(s)),r);
      assert.equal(next.starter,1-s.starter);
      assert.deepEqual(next.scores,s.scores);
      s = next;
    }
    assert.ok(s.scores[s.result.winner]>=100);
    assert.throws(()=>E.next(s));
  }
});
