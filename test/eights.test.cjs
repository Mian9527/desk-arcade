'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const E=require('../release/public/eights/engine.js');
const storage=require('../release/public/eights/store.js');

function fixture(hands,card,stock=[]) {
  return Object.assign(E.start({n:hands.length,seed:10}),{
    hands,stock,pile:[card],color:E.suit(card),log:[{type:'open',card}]
  });
}
function fullDeck(s) {
  const cards=s.hands.flat().concat(s.stock,s.pile);
  assert.equal(cards.length,52);
  assert.equal(new Set(cards).size,52);
  assert.ok(cards.every(c=>Number.isInteger(c)&&c>=0&&c<52));
}
function move(s) {
  if (s.result) return E.next(s);
  if (s.turn) return E.step(s);
  const choice=E.choose(s);
  return choice ? E.play(s,choice.card,choice.color) : E.draw(s);
}

test('按人数发牌，首牌不能是 8，种子可复现',()=>{
  for (const n of [2,3,4]) {
    for (const seed of [0,1,9,27,55,0xffffffff]) {
      const s=E.start({n,seed});
      fullDeck(s);
      assert.deepEqual(s,E.start({n,seed}));
      assert.equal(s.turn,0);
      assert.equal(s.hands.length,n);
      assert.ok(s.hands.every(h=>h.length===(n===2?7:5)));
      assert.ok(!E.wild(E.top(s)));
      assert.equal(s.color,E.suit(E.top(s)));
    }
  }
  for (const opts of [{n:1},{n:5},{style:1.1},{seed:-1},{goal:1}])
    assert.throws(()=>E.start(opts),RangeError);
});

test('跟花或跟点，不能偷摸、代打、越权出牌',()=>{
  const s=fixture([[0,18,28,46],[2,4]],5);
  assert.deepEqual(E.legal(s),[0,18,46]);
  const before=structuredClone(s);
  assert.equal(E.draw(s),false);
  assert.equal(E.step(s),false);
  assert.equal(E.next(s),false);
  for (const c of [28,2,-1,52,undefined]) assert.equal(E.play(s,c),false);
  assert.deepEqual(s,before);
  assert.ok(E.play(s,18,3));
  assert.equal(s.turn,1);
  assert.equal(s.color,1);
  assert.equal(E.top(s),18);
});

test('8 必须选花色，可以连盖，最后一张 8 也可获胜',()=>{
  const s=fixture([[7,13],[1,26,20]],5);
  for (const color of [undefined,-1,4,1.5,'1',null]) assert.equal(E.play(s,7,color),false);
  assert.ok(E.play(s,7,2));
  assert.deepEqual(E.legal(s),[26,20]);
  assert.ok(E.play(s,20,1));
  assert.equal(s.color,1);
  assert.deepEqual(E.legal(s),[13]);
  const t=fixture([[33],[7,0,10]],18);
  assert.ok(E.play(t,33,2));
  assert.equal(t.result.bonus,61);
  assert.equal(t.result.final,true);
  assert.deepEqual(t.scores,[61,0]);
  for (const f of [E.next,E.step,E.draw,x=>E.play(x,0)]) assert.equal(f(t),false);
});

test('摸到合适的牌必须出，否则立即轮转；日志不展示电脑摸牌',()=>{
  const s=fixture([[13],[15]],5,[27,7]);
  assert.ok(E.draw(s));
  assert.equal(s.turn,0);
  assert.equal(s.log.at(-1).card,7);
  assert.deepEqual(E.legal(s),[7]);
  assert.ok(!E.draw(s));
  assert.ok(E.play(s,7,0));
  assert.ok(E.step(s));
  assert.equal(s.log.at(-1).card,null);
  assert.equal(s.log.at(-1).can,false);
  assert.equal(s.turn,0);
  assert.deepEqual(s.hands[1],[15,27]);
});

test('牌堆用完重洗；保留指定花色和牌面、总张数不变',()=>{
  const s=fixture([[13],[3]],7);
  s.color=2;
  s.pile=[26,7];
  assert.ok(E.draw(s));
  assert.equal(s.recycle,1);
  assert.deepEqual(s.pile,[7]);
  assert.equal(s.color,2);
  assert.equal(s.log.at(-2).type,'shuffle');
  assert.deepEqual(E.legal(s),[26]);
  assert.equal(s.stock.length,0);
});

test('无可回收牌时过牌，全员受阻按差额计分，平局不加分',()=>{
  for (const [other,bonus] of [[28,2],[26,0]]) {
    const s=fixture([[13],[other]],9);
    assert.ok(E.draw(s));
    assert.equal(s.result,null);
    assert.ok(E.draw(s));
    assert.ok(s.result.blocked);
    assert.equal(s.result.bonus,bonus);
    assert.equal(s.result.winners.length,bonus?1:2);
    assert.deepEqual(s.scores,[bonus,0]);
  }
});

test('累计赛的余分、轮换先手、达到终点即封盘',()=>{
  assert.equal(E.total([0,1,7,8,9,10,11,12]),102);
  const s=fixture([[4],[0,8],[20,25]],5);
  s.goal=100;
  assert.ok(E.play(s,4));
  assert.deepEqual(s.result.left,[0,10,60]);
  assert.deepEqual(s.scores,[70,0,0]);
  assert.ok(E.next(s));
  fullDeck(s);
  assert.equal(s.round,2);
  assert.equal(s.turn,1);
  assert.equal(s.result,null);
  assert.deepEqual(s.scores,[70,0,0]);
  Object.assign(s,{hands:[[7],[9],[46]],pile:[2],color:0});
  assert.ok(E.step(s));
  assert.deepEqual(s.result.winners,[1]);
  assert.deepEqual(s.scores,[70,100,0]);
  assert.ok(s.result.final);
  assert.equal(E.next(s),false);
});

test('三种风格有实际差异，选择不依赖暗牌',()=>{
  const s=fixture([[12,14,15],[1,7,25,27]],0);
  s.turn=1;
  s.log.push({type:'draw',seat:0,color:3,can:false,card:12});
  const picks=[0,1,2].map(k=>E.choose(s,k));
  assert.equal(picks[2].color,3);
  assert.equal(picks[1].card,1);
  s.hands[0]=[17,22,39];
  s.log.at(-1).card=17;
  s.stock=[26,8,5];
  assert.deepEqual([0,1,2].map(k=>E.choose(s,k)),picks);
  const t=fixture([[0,1,12,14],[20,22,27]],4);
  assert.equal(E.choose(t,0).card,12);
  assert.equal(E.choose(t,1).card,1);
});

test('坏档和违法牌谱被拒绝，换种子新开及同种子重开均清空进度',()=>{
  const s=E.start({seed:0,goal:100});
  const init=structuredClone(s);
  for (const raw of [null,'','{}','[','[2,3,0,0,0,[]]','[1,3,0,100,0,[-1]]',
    '[1,3,0,100,0,[7]]','[1,3,0,100,0,[68]]','[1,3,0,100,0,[-2]]',
    '[1,3,0,100,0,[null]]','[1,2,3,0,1,[]]','[1,2,0,0,-1,[]]']) assert.equal(E.restore(raw),null);
  assert.ok(E.play(s,7,3));
  assert.deepEqual(E.restore(E.encode(s)),s);
  while (!s.result) assert.ok(move(s));
  const reset=E.start({seed:0,goal:100});
  assert.deepEqual(reset,init);
  const other=E.start({seed:2,goal:100});
  assert.notDeepEqual(other.hands,init.hands);
  assert.deepEqual(other.scores,[0,0,0]);
});

test('实战模拟：各人数、两种赛制可胜可负，中途恢复一致且包含真实重洗',()=>{
  let recycled=0;
  const outcomes=new Set();
  for (const n of [2,3,4]) for (const goal of [0,100]) for (const seed of [0,1,2,3,4,5,17]) {
    const s=E.start({n,goal,seed,style:seed%3});
    while (!s.result?.final) {
      assert.ok(s.moves.length<1800,'未在合理步数内结束');
      assert.ok(move(s));
      fullDeck(s);
      if (s.moves.length===9 || (s.result&&s.round===1)) assert.deepEqual(E.restore(E.encode(s)),s);
      if (s.result) recycled+=s.recycle;
    }
    assert.deepEqual(E.restore(E.encode(s)),s);
    assert.ok(s.result.winners.length===1);
    assert.ok(s.scores[s.result.winners[0]]>=goal);
    outcomes.add(s.result.winners[0]===0);
    if (!goal) assert.equal(s.round,1);
  }
  assert.equal(outcomes.size,2);
  assert.ok(recycled>0);
});

test('两种存档彼此隔离，损坏、错槽、拒读及拒写均可恢复游玩',()=>{
  const data=new Map(),warnings=[];
  const warn=t=>warnings.push(t);
  const driver={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)};
  const open=()=>storage(E,()=>driver,warn);
  const quick=E.start({seed:3}), series=E.start({seed:0,goal:100});
  const a=open();
  a.save(quick);
  assert.ok(E.play(series,7,1));
  a.save(series);
  a.write('sound','0');
  const b=open();
  assert.deepEqual(b.get(0),quick);
  assert.deepEqual(b.get(100),series);
  assert.equal(b.read('last'),'100');
  assert.equal(b.read('sound'),'0');
  assert.ok([...data.keys()].every(k=>k.startsWith('eights.')));
  assert.equal(warnings.length,0);
  data.set('eights.quick','{');
  assert.ok(!open().has(0));
  data.set('eights.quick',E.encode(series));
  const c=open();
  assert.ok(!c.has(0));
  assert.deepEqual(c.get(100),series);
  assert.equal(warnings.length,2);
  driver.setItem=()=>{ throw new Error('quota'); };
  c.save(quick);
  assert.ok(warnings.at(-1).includes('保存失败'));
  assert.equal(c.get(0),quick);
  const d=storage(E,()=>{ throw new Error('denied'); },warn);
  assert.ok(warnings.at(-1).includes('无法读取'));
  d.save(series);
  assert.equal(d.get(100),series);
});
