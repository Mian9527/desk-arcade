'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const G=require('../release/public/hangma/engine.js');
const {playHand}=require('./mahjong-scenarios.cjs');
const sample=[0,1,2,12,12,12,18,19,20,31,31,31,33,29];

test('杭州 · 白板为财，爆头须在摸入前留财。笃三桌准平胡',()=>{
  assert.equal(G.evaluate(sample,[],33,G.tables[0],29).factor,2);
  assert.equal(G.evaluate(sample,[],33,G.tables[0],33),null);
  assert.equal(G.evaluate(sample,[],33,G.tables[2],33).factor,1);
  assert.equal(G.evaluate(sample,[],33,G.tables[0],29,{fly:2}).factor,8);
  assert.ok(G.ready(sample.slice(0,-1),33));
});

test('杭州 · 翻财时白板代原牌可吃，财神不能明吃碰杠',()=>{
  const s=G.deal(1,1,107);
  s.turn=0;s.phase='reply';s.j=4;s.last={i:0,t:3};
  s.players[1].h=[33,5,4,4];
  assert.deepEqual(G.moves(s,1).find(m=>m.kind==='吃').tiles,[33,5]);
  s.last.t=4;assert.deepEqual(G.moves(s,1),[]);
});

test('杭州 · 三庄才能放冲，须庄闲间无财，过胡同牌受限',()=>{
  const s=G.deal(1,1,107);
  s.turn=0;s.dealer=0;s.phase='reply';s.j=33;s.last={i:0,t:29};
  s.players[1].h=sample.with(12,29).slice(0,-1);
  const can=()=>G.moves(s,1).some(m=>m.kind==='和冲');
  assert.ok(!can());s.level=3;assert.ok(can());
  s.dealer=2;assert.ok(!can());s.dealer=1;s.players[1].miss=[29];assert.ok(!can());
});

test('杭州 · 庄闲三摊按方向承包或反包，萧山单家封顶 128',()=>{
  const s=G.deal(0,1,107);s.dealer=0;
  s.players[1].sets=Array.from({length:3},()=>({from:0,tiles:[3,4,5]}));
  assert.deepEqual(G.settle(s,1,{factor:1}).delta,[-4,4,0,0]);
  assert.deepEqual(G.settle(s,0,{factor:1}).delta,[12,-12,0,0]);
  s.mode=3;assert.deepEqual(G.settle(s,1,{factor:128}).delta,[-128,384,-128,-128]);
});

test('杭州 · 打财后抓打，禁碰，其余手牌不亮出',()=>{
  const s=G.deal(0,1,8);
  s.players[0].h=sample.slice();s.draw=29;s.turn=0;
  G.advance(s,G.moves(s,0).findIndex(m=>m.t===33&&m.kind==='打'));
  assert.equal(s.lock,0);
  assert.ok(G.seats.every(i=>!G.moves(s,i).length));
  G.advance(s);assert.equal(s.turn,1);
  assert.ok(G.moves(s,1).filter(m=>m.kind==='打').every(m=>m.t===s.draw));
  const v=G.view(s,1);assert.ok(!v.wall&&!v.players&&!v.seed);
});

test('杭州 · 四桌各走完八局，连庄和切局倍率、读档重算与损坏保护',()=>{
  for(const mode of G.tables.keys()){
    let s=G.deal(mode,8,107);
    for(let i=1;i<=8;i++){
      const level=s.level,dealer=s.dealer;
      s=playHand(s,{save:G.save,load:G.restore,step:g=>G.advance(g),score:g=>g.result?.delta});
      assert.equal(s.scores.reduce((a,b)=>a+b,0),0);
      const stay=s.result.winner===null||s.result.winner===dealer;
      if(i===8)break;
      s=G.next(s,i*157);
      assert.equal(s.level,stay?Math.min(level+1,3):[1,1,3,2][mode]);
    }
    assert.throws(()=>G.next(s));
    assert.equal(G.restore(G.save(s).slice(1)),null);
    assert.equal(G.restore('[]'),null);
  }
});
