'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const S=require('../release/public/mcr/score.js');
const E=require('../release/public/mcr/engine.js');
const {playHand}=require('./mahjong-scenarios.cjs');
const four=[3,4,5,12,13,14,27,27];
const bars=[{k:'gang',t:0},{k:'an',t:20}];

test('国标番表有 81 个独立条目，特殊和牌去除重复番',()=>{
  assert.equal(new Set(S.book.map(([n])=>n)).size,81);
  for(const [n,d,v] of S.book)assert.ok(n&&d&&v===S.price[n]);
  assert.deepEqual(S.score([0,8,9,17,18,26,27,28,29,30,31,32,33,33]).fan,{十三幺:1});
  const pairs=S.score([0,0,1,1,2,2,3,3,4,4,5,5,6,6]);
  assert.deepEqual(pairs.fan,{连七对:1});
  assert.deepEqual(S.score([0,3,6,10,13,16,20,27,28,29,30,31,32,33]).fan,{七星不靠:1});
  assert.ok(S.score([0,1,2,12,13,14,24,25,26,31,31,31,28,28]).fan.花龙);
  assert.equal(S.score([0,1,2,3,4,5,6,7,8,27,27],[{k:'chi',t:8}]),null);
  assert.equal(S.score([0,0,0,0,0,6,7,8,27,27,27,28,28,28]),null);
});

test('八番起和 · 明暗杠按桌规合算或分算，花牌只在达标后加番',()=>{
  const s=S.score(four,bars,{rule:'mil',flowers:3});
  assert.equal(s.base,8);
  assert.equal(s.fan.明暗杠,1);
  assert.equal(s.total,11);
  const low=S.score(four,bars,{rule:'classic',flowers:8});
  assert.deepEqual([low.fan.明杠,low.fan.暗杠,low.total,low.ok],[1,1,6,false]);
  for(const rule of Object.keys(E.rules)){
    const g=E.start(1,rule,1);
    Object.assign(g.players[0],{hand:four.slice(0,-1),melds:bars,flowers:rule==='dry'?[]:[35,36]});
    Object.assign(g,{phase:'claim',from:3,tile:27});
    g.players[3].river.push(27);
    const win=E.legal(g).find(m=>m.k==='win');
    if(rule==='classic'){assert.equal(win,undefined);continue}
    assert.equal(win.s.total,rule==='dry'?8:10);
    E.play(g,win);
    assert.deepEqual(g.end.delta,[24+win.s.total,-8,-8,-8-win.s.total]);
  }
});

test('无番和、抢杠不叠加和绝张，妙手回春和杠开不再叠加自摸',()=>{
  const hand=[1,2,3,13,14,15,21,22,27,27,20],melds=[{k:'chi',t:6}];
  assert.deepEqual(S.score(hand,melds).fan,{无番和:1});
  assert.deepEqual(S.score(hand,melds,{rob:true,fourth:true}).fan,{抢杠和:1});
  assert.deepEqual(S.score(hand,melds,{last:true}).fan,{海底捞月:1});
  assert.deepEqual(S.score(hand,melds,{last:true,self:true}).fan,{妙手回春:1});
  assert.deepEqual(S.score(hand,melds,{self:true,afterKong:true}).fan,{杠上开花:1});
});

test('国标控制器 · 终局重载复盘、开桌、整理手牌、暂停和回桌',()=>{
  const vm=require('node:vm'),fs=require('node:fs');
  const state={},events={},storage=new Map();
  const addEventListener=(k,f)=>events[k]=f;
  const getElementById=id=>state[id]??={dataset:{},focus(){},contains:()=>true,setAttribute(){},querySelector:getElementById};
  const env={
    window:{MJTiles:require('./helpers/mahjong-faces.cjs'),Mcr:E,McrScore:S,addEventListener},document:{getElementById,querySelector:getElementById,addEventListener},
    localStorage:{setItem:(k,v)=>storage.set(k,v),getItem:k=>storage.get(k)},setTimeout(){},clearTimeout(){}
  };
  const g=E.start(1,'mil',101);
  while(!g.end&&g.steps.length<550)E.play(g,E.policy(E.view(g,g.actor),E.legal(g)));
  assert.ok(g.end);
  storage.set('mcr.table.v1',E.save(g));
  vm.runInNewContext(fs.readFileSync(require.resolve('../release/public/mcr/game.js'),'utf8'),env);
  const click=a=>events.click({target:{closest:()=>({dataset:{a},closest:()=>true})}});
  click('resume');
  assert.match(state.sheet.innerHTML,/复盘 · 1 /);
  click('frame-1');
  assert.match(state.sheet.innerHTML,/复盘 · 2 /);
  assert.equal(storage.get('mcr.table.v1'),E.save(g));
  click('close');click('home');click('length-4');click('new');
  const raw=storage.get('mcr.table.v1');
  click('sort');click('sort');click('hint');
  assert.match(state.game.innerHTML,/建议打/);
  events['arcade-pause']();
  assert.equal(state.game.inert,true);
  assert.match(state.sheet.innerHTML,/已暂停/);
  click('close');
  assert.equal(state.game.inert,false);
  assert.equal(storage.get('mcr.table.v1'),raw);
  assert.doesNotMatch(state.game.innerHTML,/undefined/);
});

test('仅下家能吃，碰优先，明牌视图隐藏对方暗杠和摸牌',()=>{
  const g=E.start(1,'dry',88);
  g.players[0].hand[13]=2;
  g.players[1].hand=[0,1,4,4,5,6,7,8,10,11,12,13,14];
  g.players[2].hand=[2,2,3,4,8,9,10,11,12,13,14,15,16];
  g.players[3].melds=[{k:'an',t:31}];
  assert.equal(E.view(g,1).seen[31],0);
  assert.equal(E.view(g,1).tile,null);
  assert.equal(E.view(g,3).seen[31],4);
  E.play(g,{k:'out',t:2});
  E.play(g,{k:'chi',t:0});
  assert.ok(!E.legal(g).some(m=>m.k==='chi'));
  E.play(g,{k:'peng',t:2});
  E.play(g,{k:'pass'});
  assert.equal(g.actor,2);
  assert.equal(g.players[0].river.length,0);
  assert.deepEqual(g.players[2].melds,[{k:'peng',t:2,from:0}]);
  assert.equal(g.tile,null);
});

test('存档拒绝破损、伪造操作和非零和历史，局中禁看四家手牌',()=>{
  const g=E.start(4,'classic',7);
  assert.throws(()=>E.review(g));
  assert.equal(E.load(E.save(g).slice(0,-2)),null);
  assert.equal(E.load(E.save({...g,steps:[99]})),null);
  assert.equal(E.load(E.save({...g,history:[[1,0,0,0]]})),null);
  assert.throws(()=>E.next(g));
});

for(const [rule,seed] of [['mil',101],['classic',102],['dry',103]]){
  test('国标 '+rule+' 人机整盘、局中续玩、累计积分与只读复盘',()=>{
    const history=Array.from({length:3},()=>[24,-8,-8,-8]);
    const g=E.start(16,rule,seed,history);
    const all=g.wall.concat(...g.players.map(p=>p.hand.concat(p.flowers)));
    assert.equal(all.length,rule==='dry'?136:144);
    assert.ok(S.counts(all).slice(0,34).every(n=>n===4));
    const played=playHand(g,{save:E.save,load:E.load,step:s=>E.play(s,E.policy(E.view(s,s.actor),E.legal(s))),score:s=>s.end?.delta,max:550});
    const saved=E.save(played),frames=E.review(E.load(saved));
    assert.equal(E.save(played),saved);
    assert.ok(frames.length>2);
    assert.deepEqual(frames.at(-1).players.map(p=>p.hand),played.players.map(p=>p.hand));
    assert.deepEqual(E.totals(played),played.end.delta.map((n,id)=>n+(id?-24:72)));
    const next=E.next(played,seed+1);
    assert.equal(next.round,1);
    assert.equal(E.human(next),1);
    assert.deepEqual(E.totals(next),E.totals(played));
    assert.equal(E.save(E.load(E.save(next))),E.save(next));
  });
}
