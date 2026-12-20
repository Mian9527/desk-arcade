'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const E=require('../release/public/zhengfen/engine.js');
const hand=(cards,top=null)=>E.resolve(cards,cards,top);
const total=a=>a.reduce((n,c)=>n+c,0);
const same=(actual,expected)=>assert.deepEqual(actual,expected);
function sample(hands,table='classic',stock=[]) {
  const s=E.newGame({count:hands.length,seed:1,table});
  return Object.assign(s,{hands,turn:0,stock});
}
function doMoves(s,sequence){
  for(const cards of sequence) assert.ok(E.play(s,cards),'illegal action '+cards);
}
function intact(s){
  const all=s.hands.flat().concat(s.stock,s.taken.flat(),s.pot);
  assert.equal(new Set(all).size,all.length);
  assert.equal(all.length,s.table==='keep'?52:54);
  assert.equal(E.sum(all),100);
  if(s.phase==='play'){
    assert.ok(s.hands[s.turn].length);
    assert.ok(s.turn!==s.owner);
    assert.ok(!s.passed.includes(s.turn));
  } else {
    assert.equal(total(s.result.score),100);
    assert.equal(total(s.totals),100*s.round);
    assert.equal(new Set(s.order).size,s.count);
    if(s.table!=='keep') assert.equal(s.result.score[s.order.at(-1)],0);
  }
}

test('发牌、人数、红桃 3、点数和非法开桌',()=>{
  for(const count of [3,4,5,6]) for(const table of Object.keys(E.tables)){
    const s=E.newGame({count,table,seed:42});
    intact(s);
    assert.equal(s.stock.length,table==='draw'?54-count*7:0);
    assert.ok(s.stock.includes(1)||s.hands[s.turn].includes(1));
    const sizes=s.hands.map(h=>h.length);
    assert.ok(Math.max(...sizes)-Math.min(...sizes)<=1);
  }
  assert.throws(()=>E.newGame({table:'constructor'}));
  assert.throws(()=>E.newGame({count:2}));
  assert.throws(()=>E.newGame({target:1}));
  assert.equal(E.sum([8,28,40,52,53]),25);
  assert.ok(hand([53],hand([52])) && hand([52],hand([51])));
});
test('普通四张不跨型，真五十K与四个2顺序，同级不能互压',()=>{
  const quad=hand([4,5,6,7]), mix=hand([8,29,42],quad), flush=hand([9,29,41],mix);
  assert.equal(quad.kind,'四张');
  assert.equal(hand(quad.cards,hand([0])),null);
  assert.equal(mix.high,1);
  assert.equal(flush.high,2);
  assert.equal(hand([8,28,40],flush),null);
  assert.equal(hand([8,28,52]),null);
  assert.equal(hand([48,49,50,52],flush),null);
  assert.equal(hand([48,49,50,51],flush).high,3);
  assert.equal(hand([48,49,50,51],hand([48,49,50,51])),null);
});
test('连对、连三、连四、同花顺可到 2，同顶看长度，不能绕回',()=>{
  for(const width of [2,3,4]){
    const series=(...rs)=>rs.flatMap(r=>Array.from({length:width},(_,i)=>r*4+i));
    const low=hand(series(0,1,2,3)), high=hand(series(2,3,4),low);
    assert.equal(high.high,4);
    assert.ok(hand(series(1,2,3,4),high));
    assert.equal(hand(series(1,2,3),low),null);
    assert.equal(hand(series(10,11,12)).high,12);
    assert.equal(hand(series(11,12,0)),null);
    assert.equal(hand(series(0,1)),null);
  }
  assert.equal(hand([32,36,40,44,48]).kind,'同花顺');
  assert.equal(hand([0,4,8,12,17]),null);
  assert.equal(hand([0,4,8,12]),null);
  assert.ok(hand([0,4,8,12,16,20],hand([5,9,13,17,21])));
});
test('四种三带二、双王补缺、真牌同点不让、王不计分',()=>{
  const trio=[16,17,18];
  for(const wings of [[20,21],[20,24],[1,27],[8,41]]) {
    const m=hand(trio.concat(wings));
    assert.equal(m.kind,'三带二');
    assert.equal(m.high,4);
  }
  assert.equal(hand(trio.concat(20,25)),null);
  assert.equal(hand([16,52,53],hand(trio)),null);
  assert.equal(hand([52,53]).high,12);
  assert.equal(hand([8,52,53]).high,2);
  assert.equal(E.sum([8,52,53]),5);
  assert.equal(hand([0,4,12,52,53]).kind,'同花顺');
  assert.equal(hand([4,5,8,52,12,53]).kind,'连对');
  assert.equal(hand([0,4,8,52,53],hand([12,13,14,8,28])),null);
});
test('重复牌、越权出牌、领出跳过、跟错牌型全都原子拒绝',()=>{
  const s=sample([[0,1,4],[2,3,8],[16,17]]);
  for(const cards of [[0,0],[2],[],[4,0],null]){
    const before=structuredClone(s);
    assert.equal(E.play(s,cards),false);
    same(s,before);
  }
  doMoves(s,[[0,1]]);
  for(const cards of [[2,3],[8],[0,1],[99]]) assert.equal(E.play(s,cards),false);
});
test('过牌可以重入，走完赢家将领出交给下一位',()=>{
  const s=sample([[8,5],[16,2],[12,6]]);
  doMoves(s,[[8],[],[12],[],[16],[],[]]);
  assert.equal(s.turn,1);
  assert.equal(s.last.points,5);
  doMoves(s,[[2],[],[]]);
  assert.equal(s.turn,2);
  same(s.order,[1]);
});
test('末家最后反压并交分，余牌按真实分值；留分桌只交余牌',()=>{
  for(const table of ['classic','keep']){
    const s=sample([[0],[8],[40,28]],table);
    doMoves(s,[[0],[8]]);
    assert.equal(s.turn,2);
    doMoves(s,[[40]]);
    assert.equal(s.phase,'over');
    same(s.order,[0,1,2]);
    same(s.result.raw,[0,0,15]);
    same(s.result.score,table==='classic'?[25,0,0]:[10,0,15]);
    assert.equal(E.play(s,[]),false);
    assert.equal(E.nextRound(s),false);
  }
  const t=sample([[0],[8],[40]]);
  doMoves(t,[[0],[8],[40]]);
  same(t.order,[0,1,2]);
  same(t.result.score,[15,0,0]);
  const p=sample([[0],[8],[40]]);
  doMoves(p,[[0],[8],[]]);
  same(p.result.score,[10,5,0]);
});
test('补牌从收墩者开始，临时空手可以回桌，末批不足只补前几位',()=>{
  const s=sample([[0],[8],[16,17]],'draw',[12,13,14,15]);
  doMoves(s,[[0],[8],[]]);
  same(s.hands,[[13],[15],[16,17,14]]);
  same(s.order,[]);
  same(s.last.draw,[1,2,0]);
  doMoves(s,[[15],[],[]]);
  same(s.hands[1],[12]);
  same(s.last.draw,[1]);
  assert.equal(s.stock.length,0);
  assert.equal(s.turn,1);
});
test('AI 视野不含对手牌、牌库内容或随机种子',()=>{
  const s=E.newGame({table:'draw',seed:98});
  const before=E.view(s), other=(s.turn+1)%s.count;
  const a=s.hands[other];
  [a[0],s.stock[0]]=[s.stock[0],a[0]];
  same(before,E.view(s));
  same(E.decide(before),E.decide(E.view(s)));
  same(Object.keys(before).sort(),['hand','others','points','seat','stock','top']);
});
test('多桌随机合法推进，无死循环、丢牌、重复收分或无法领出',()=>{
  let x=2741;
  const rand=n=>{x=(Math.imul(1664525,x)+1013904223)>>>0;return x%n;};
  for(const table of Object.keys(E.tables)) for(const count of [3,4,5,6]) for(let seed=0;seed<4;seed++){
    const s=E.newGame({table,count,seed});
    while(s.phase==='play'){
      intact(s);
      assert.ok(s.history.length<=54*count);
      const list=E.moves(s.hands[s.turn],s.top);
      const cards=s.top && (!list.length||rand(4)===0)?[]:list[rand(list.length)].cards;
      assert.ok(E.play(s,cards));
    }
    intact(s);
    same(E.restore(E.save(s)),s);
  }
});
test('分赛连续开局、下一局头家领、AI 能完成、存档重放与重开',()=>{
  for(const [table,target] of [['classic',500],['draw',1000],['keep',500]]){
    const opts={table,target,count:3,seed:72};
    let s=E.newGame(opts);
    while(s.phase!=='over'){
      if(s.phase==='between'){
        const leader=s.order[0];
        intact(s);
        assert.ok(E.nextRound(s));
        assert.equal(s.turn,leader);
      } else {
        assert.ok(E.play(s,E.decide(E.view(s))));
        if(s.history.length===9){
          const restored=E.restore(E.save(s)); same(restored,s); s=restored;
        }
      }
      assert.ok(s.history.length<10000);
    }
    intact(s);
    assert.ok(Math.max(...s.totals)>=target);
    same(E.restore(E.save(s)),s);
    const reset=E.newGame(opts);
    same(reset.totals,[0,0,0]);
    assert.equal(reset.round,1);
    assert.equal(reset.history.length,0);
  }
});
test('提示轮换保留不同牌型，同点花色可自行改选',()=>{
  const s=sample([[16,17,18,19,8,28,40],[1],[2]]);
  const list=E.choices(E.view(s));
  const keys=list.map(m=>[m.kind,m.high,m.cards.length,E.sum(m.cards)].join('/'));
  assert.equal(new Set(keys).size,list.length);
  assert.equal(new Set(list.slice(0,6).map(m=>m.kind)).size,6);
  for(const m of list) assert.ok(E.resolve(s.hands[0],m.cards,null));
  for(const pair of [[16,17],[17,18],[18,19]]) {
    assert.equal(E.resolve(s.hands[0],pair,hand([12,13])).kind,'对子');
  }
});
test('达标时比较累计分，末家交分后允许并列',()=>{
  const s=sample([[0],[8],[40]]);
  s.target=500;
  s.totals=[490,495,215];
  doMoves(s,[[0],[8],[]]);
  same(s.totals,[500,500,215]);
  same(s.result.winners,[0,1]);
  assert.equal(s.phase,'over');
});
test('损坏或伪造的存档拒绝加载',()=>{
  const raw=JSON.parse(E.save(E.newGame()));
  for(const bad of [null,'{','{}',...[
    {history:[[]]},{history:[null]},{history:[[55]]},{history:[[0,0]]},{seed:-1},
    {count:1},{table:'bad'},{totals:[100]},{version:2}
  ].map(p=>JSON.stringify({...raw,...p}))]) assert.equal(E.restore(bad),null);
});
