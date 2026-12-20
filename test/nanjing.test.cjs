'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const G=require('../release/public/nanjing/engine.js');
const {playHand}=require('./mahjong-scenarios.cjs');
const {south,north,garden}=G.tables;
test('南京 · 144 张，花牌亮出并补牌',()=>{
  const s=G.newGame('garden',8,125);
  const all=s.wall.concat(s.players.flatMap(p=>[...p.hand,...p.flowers]));
  assert.equal(all.length,144);
  assert.equal(all.filter(t=>t>=31).length,20);
  assert.ok(s.players.every((p,i)=>p.hand.length===(i?13:14)&&p.hand.every(t=>t<31)));
  assert.deepEqual(s.points,[300,300,300,300]);
  assert.ok(!('wall' in G.view(s)));
});
test('南京 · 开门小胡须四花，直杠门清差异与大小杠开',()=>{
  const p={hand:[0,1,2,9,10,11,18,19,20,28,28],flowers:[31,32,33],melds:[{type:'direct',from:1,t:4}]};
  assert.equal(G.score(p,28,south),null);
  const ordinary=G.score(p,28,north);
  assert.ok(ordinary.rows.some(([k])=>k==='门清'));
  assert.equal(G.score(p,28,north,'kong').unit,2*ordinary.unit);
  p.flowers.push(34);
  assert.equal(G.score(p,28,south,'kong').unit,G.score(p,28,south).unit+40);
  assert.equal(G.score(p,28,south,'flower').unit,G.score(p,28,south).unit+20);
  assert.equal(G.score(p,28,garden,'bloom').factor,4);
});
test('南京 · 豪华七对、三口包牌和快照',()=>{
  const p={hand:[1,1,1,1,2,2,3,3,5,5,8,8,9,9],melds:[],flowers:[]};
  assert.ok(G.score(p,9,south).rows.some(([k,x])=>k==='豪华七对'&&x===160));
  p.melds=[10,13,14].map(t=>({type:'peng',t,from:2}));
  p.hand=[3,3,7,8];
  assert.equal(G.liability(p),2);
  assert.ok(G.snap(p));
  p.melds[0].from=3;assert.equal(G.snap(p),false);
});
test('南京 · 园子整铲收齐可用余额，立即停桌',()=>{
  const s=G.newGame('garden',8,148);
  s.players[0].hand=[...Array(4).fill(6),0,1,2,3,4,5,7,8,9,10];
  s.players[0].flowers=[31,31,31,32,32,32,33,33,33,34,35,36,37];
  s.wall.push(38);G.act(s,'dark6');
  assert.equal(s.end.wins[0].event,'sweep');
  assert.equal(s.end.over,true);assert.deepEqual(s.points,[1200,0,0,0]);
  assert.deepEqual(G.actions(s),[]);
});
test('南京 · 三桌实走、比下胡、累计积分、续局和坏档',()=>{
  for(const mode of Object.keys(G.tables)){
    let s=G.newGame(mode,mode==='south'?8:1,109,true);
    for(let i=0;i<s.length;i++){
      if(i){const m=s.end.nextMult;G.act(s,'next');assert.equal(s.mult,m)}
      const points=s.points.slice();
      s=playHand(s,{save:G.save,load:G.restore,step:x=>G.act(x,G.suggest(G.view(x))),score:x=>x.end?.diff});
      for(const {from,to,amount} of s.ledger){points[from]-=amount;points[to]+=amount}
      assert.deepEqual(s.points,points);
      if(mode==='garden')assert.ok(points.every(v=>v>=0));
    }
    assert.ok(s.end.over);
    const bad=JSON.parse(G.save(s));bad[5][0]='next';
    assert.equal(G.restore(JSON.stringify(bad)),null);
    assert.equal(G.restore('[]'),null);
  }
});
