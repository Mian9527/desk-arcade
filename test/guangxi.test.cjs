'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const G=require('../release/public/guangxi/engine.js');
const sum=a=>a.reduce((n,t)=>n+t,0);
const plain=[0,1,2,4,5,6,10,11,12,18,19,20,28,28];
function seed(k) {return ()=>((k=Math.imul(k,1664525)+1013904223)>>>0)/4294967296}
const choose=(g,type)=>G.step(g,G.legal(g).find(a=>a.type===type).id);

test('广西 · 南宁九分起胡，普通门清可自摸，杠上炮与全求人可达门槛',()=>{
  const s=G.shape(plain,[],'nn');
  assert.equal(G.price('nn',s,0,0,2),null);
  assert.equal(G.price('nn',s,0,0,0).unit,4);
  assert.equal(G.price('nn',s,0,0,2,'杠上炮').unit,12);
  const sets=[0,2,10,18].map(t=>({type:'pong',tiles:[t,t,t],from:2}));
  const p=G.shape([28,28],sets,'nn');
  const payout=G.price('nn',p,0,0,1);
  assert.equal(payout.unit,18);
  assert.ok(payout.labels.includes('全求人'));
  assert.equal(G.price('nn',G.shape([18,18,18,28,28],sets.slice(0,3),'nn'),0,0,1).unit,9);
});

test('广西 · 南宁中两马三倍，庄家位移和风箭归属',()=>{
  for(const t of [0,4,8,27,31])assert.equal(G.horseSeat(t,2),2);
  assert.equal(G.horseSeat(10,2),3);
  const g=G.start();g.wall=[31,8];g.hands[0]=plain.slice();g.draw=28;choose(g,'win');
  assert.equal(g.result.hits,2);assert.deepEqual(g.totals,[36,-12,-12,-12]);
});

test('广西 · 柳州七星烂与桂林乱烂，重复和相邻破坏疏牌',()=>{
  const a=[0,3,6,9,12,18,22,27,28,29,30,31,32,33];
  assert.equal(G.shape(a,[],'nn'),null);
  for(const t of [0,1,2])assert.equal(G.shape(a.with(1,t),[],'gl'),null);
  const h=G.shape(a,[],'lz');assert.ok(h.stars);
  assert.equal(G.price('lz',h,1,0,2).unit,35);
  assert.equal(G.price('gl',h,1,0,2).unit,8);
  const loose=G.shape(a.with(13,15),[],'gl');
  assert.ok(loose.loose&&!loose.stars);
  assert.equal(G.price('gl',loose,1,0,2).unit,4);
});

test('广西 · 柳州平胡庄闲分差，清一色七对再翻倍',()=>{
  const h=G.shape(plain,[],'lz');
  const self=G.price('lz',h,1,0,1);assert.equal(self.unit,2);assert.equal(self.extra,2);
  assert.equal(G.price('lz',h,0,0,1).unit,7);
  const big=G.shape([0,1,2,3,4,5,6].flatMap(t=>[t,t]),[],'lz');
  assert.equal(G.price('lz',big,1,0,3).unit,70);
});

test('广西 · 桂林三口自摸由一家包付六份',()=>{
  const g=G.start('gl');g.hands[0]=[4,5,6,28,28];g.draw=28;
  g.melds[0]=[0,10,18].map(x=>({type:'chi',tiles:[x,x+1,x+2],from:3}));
  choose(g,'win');
  assert.equal(g.horses,0);assert.deepEqual(g.totals,[12,0,0,-12]);
  assert.equal(g.ledger[0].reason,'三口包付 ×6');
});

test('广西 · 南宁不吃，桂林和柳州可吃上家。墙空不可吃',()=>{
  for(const city of ['nn','gl','lz']){
    const g=G.start(city);g.phase='react';g.hands[1]=[1,3];g.actor=1;
    g.last={from:0,tile:2,rob:false};
    assert.equal(G.legal(g).some(a=>a.type==='chi'),city!=='nn');
    g.wall=[];assert.equal(G.legal(g).length,0);
  }
});

test('广西 · 三地八局合法自走、明牌视图、逐笔记分、续牌和坏档',()=>{
  for(const city of Object.keys(G.regions)){
    const rng=seed(120),g=G.start(city,8,2,rng);
    for(let r=1;r<=8;r++){
      if(r>1){const next=g.result.next;G.next(g,rng);assert.equal(g.actor,next);}
      let moves=0;
      while(!g.result){
        const v=G.view(g);assert.ok(!v.hands&&!v.wall&&!v.records);
        G.step(g,G.suggest(v).id);assert.ok(++moves<256);
        if(moves===9&&r===2)assert.deepEqual(G.decode(G.encode(g)),g);
      }
      const d=[0,0,0,0];
      for(const e of g.ledger){d[e.from]-=e.value;d[e.to]+=e.value;}
      assert.deepEqual(d,g.result.delta);assert.equal(sum(g.totals),0);
    }
    assert.throws(()=>G.next(g));assert.equal(g.history.length,8);
    const raw=G.encode(g);assert.deepEqual(G.decode(raw),g);
    const bad=JSON.parse(raw);bad.records[0].moves.push('win.999');
    assert.equal(G.decode(JSON.stringify(bad)),null);
    bad.records[0].moves.pop();
    bad.records[0].deck[0]=42;assert.equal(G.decode(JSON.stringify(bad)),null);
  }
});
