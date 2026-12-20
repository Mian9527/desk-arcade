'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const E = require('../release/public/redten/engine.js');
const zero = [0,0,0,0];
const sum = a => a.reduce((n,x)=>n+x,0);
const dark = s => {while(s.phase==='call') E.step(s,'略过');return s;};
const beats = (t,a,b) => E.beats(t,E.shape(t,a),E.shape(t,b),a);
function fixture(t,hands,owners=[0,2]) {
  return Object.assign(E.start(t,1,0),{hands,owners,first:0,turn:0,phase:'play',played:1});
}

test('四人分牌、首家与暗打',()=>{
  for(const [t,count] of Object.entries({fast:40,slow:52,yan:52,jia:54})){
    const s=dark(E.start(t,1,0));
    assert.equal(s.hands.length,4);
    assert.equal(new Set(s.hands.flat()).size,count);
    assert.deepEqual(s.hands.map(a=>a.length),t==='jia'?[14,14,13,13]:Array(4).fill(count/4));
    assert.ok(s.hands[s.turn].includes(E.tables[t].first));
    assert.deepEqual(s.seen,[null,null]);
    assert.throws(()=>E.step(s,[]));
    assert.throws(()=>E.step(s,[999]));
  }
});
test('快十首手、揪牌不拆、四十齐聚',()=>{
  const s=fixture('fast',[[24,28,32],[40],[41],[45]]);
  s.played=0;
  assert.equal(E.check(E.view(s),[28]),null);
  assert.equal(E.check(E.view(s),[24,28,32]).kind,'单龙');
  s.hands[0].push(25,26);
  assert.ok(E.check(E.view(s),[28]));
  s.phase='call';s.owners=[1,2];
  E.step(s,'揪6');
  assert.deepEqual(s.seen,[1,2]);
  assert.throws(()=>E.step(s,[24]));
  E.step(s,[24,25,26]);
  assert.equal(s.top.kind,'炮');
  let found;
  for(let seed=0;seed<2000 && !found;seed++){
    const x=E.start('fast',1,seed);
    if(x.phase==='end') found=x;
  }
  assert.equal(found.total[found.owners[0]],18);
  assert.equal(sum(found.total),0);
});
test('龙长度与炮轰层级、各桌单张和特殊牌',()=>{
  assert.ok(beats('slow',[12],[60]));
  assert.ok(!beats('slow',[40],[60]));
  assert.ok(beats('fast',[40],[60]));
  assert.equal(E.shape('slow',[12,16,20]),null);
  assert.equal(E.shape('fast',[24,24]),null);
  assert.ok(!beats('slow',[20,24,28,32],[16,20,24]));
  const d=[24,25,28,29,32,33];
  assert.ok(!beats('fast',[36,37,38],d));
  assert.ok(beats('fast',[36,37,38,39],d));
  assert.ok(beats('yan',[16,17,56],[60,61,62]));
  assert.ok(beats('yan',[42,43],[40,41]));
  assert.ok(!beats('fast',[42,43],[40,41]));
  assert.ok(beats('yan',[44,45],[42,43]));
  assert.ok(beats('jia',[64,68],[60,61,62,63]));
  assert.ok(beats('jia',[40,41],[64,68]));
  assert.ok(beats('jia',[60,12,16],[56,60,12]));
  assert.ok(!E.shape('jia',[52,56,60]));
  assert.equal(E.shape('jia',d),null);
});
test('延边抢叉、勾和放弃抢叉后顺位',()=>{
  const make=()=>fixture('yan',[[24,40],[27,50],[25,26,41],[32]]);
  let s=E.step(make(),[24]);
  assert.equal(s.phase,'叉');assert.equal(s.turn,2);
  assert.throws(()=>E.step(s,[25]));
  E.step(s,[25,26]);assert.equal(s.phase,'勾');assert.equal(s.turn,1);
  E.step(s,[27]);assert.equal(s.turn,1);assert.equal(s.top,null);
  s=E.step(make(),[24]);E.step(s,[]);
  assert.equal(s.turn,1);assert.equal(s.top.kind,'单张');
});
test('延边顶牌、被揪独家投降',()=>{
  const make=()=>Object.assign(fixture('yan',[[20,21,22],[40,41],[26],[30]],[1,1]),{phase:'call'});
  const s=E.step(make(),'揪5');
  assert.equal(s.turn,1);
  E.step(s,'投降');assert.deepEqual(s.total,[3,-9,3,3]);
  const r=E.step(make(),'揪5');E.step(r,'顶牌');
  assert.ok(r.raised);assert.equal(r.phase,'play');
});
test('嘉兴暗选须合亮，不向电脑暴露未公开选择和牌权',()=>{
  for(const both of [true,false]){
    const s=Object.assign(fixture('jia',[[40],[30],[41],[32]]),{phase:'call',first:3});
    E.step(s,'亮十');
    const v=E.view(s);
    for(const k of ['hands','owners','votes','seed','actions']) assert.ok(!(k in v));
    assert.deepEqual(v.seen,[null,null]);
    const other=structuredClone(s);
    other.owners=[3,2];other.votes=[];[other.hands[0],other.hands[3]]=[other.hands[3],other.hands[0]];
    assert.deepEqual(E.view(other),v);
    E.step(s,'略过');E.step(s,both?'亮十':'略过');E.step(s,'略过');
    assert.deepEqual(s.seen,both?[0,2]:[null,null]);
  }
});
test('明打队友接风、暗打下家接风、过后可再接',()=>{
  for(const open of [true,false]){
    const s=fixture('slow',[[40],[26],[41],[30]]);
    if(open){s.call={kind:'亮十',by:0};s.seen=s.owners.slice();}
    E.step(s,[40]);assert.equal(s.seen[0],0);
    for(let j=0;j<3;j++)E.step(s,[]);
    assert.equal(s.turn,open?2:1);assert.equal(s.top,null);
  }
  const s=fixture('slow',[[20,40],[44,26],[32,41],[30]]);
  for(const a of [[20],[],[32],[],[],[44]])E.step(s,a);
  assert.equal(s.top.by,1);
});
test('双人名次、独家中游与倍率，分数守恒',()=>{
  const D=(...args)=>E.score(...args).delta;
  assert.deepEqual(D('fast',[0,1],[0,1]),[2,2,-2,-2]);
  assert.deepEqual(D('slow',[0,1],[0,2,1]),[3,3,-3,-3]);
  assert.deepEqual(D('fast',[0,1],[0,2,3]),zero);
  assert.deepEqual(D('fast',[0,0],[1,0]),[4,0,-2,-2]);
  assert.deepEqual(D('fast',[0,0],[1,2,0]),[1,0,0,-1]);
  assert.deepEqual(D('jia',[0,0],[1,2,0]),zero);
  assert.deepEqual(D('slow',[0,0],[1,2,3]),[-27,9,9,9]);
  assert.deepEqual(D('slow',[0,0],[1,0]),[12,0,-6,-6]);
  assert.deepEqual(D('slow',[0,0],[1,2,0]),[3,0,0,-3]);
  assert.deepEqual(D('fast',[0,0],[0],{by:1}),[36,-12,-12,-12]);
  assert.deepEqual(D('yan',[0,1],[0,1],{by:0},true),[8,8,-8,-8]);
  assert.deepEqual(D('yan',[0,1],[0,1],{by:0},true,true),[2,2,-2,-2]);
});
test('存档拒绝损坏、非法动作和越界局数，重开不继承牌权',()=>{
  for(const raw of ['{','[]','[1,"fast",7,42,false,[]]','[1,"slow",1,0,false,[[50]]]','[1,"bad",1,1,false,[]]']){
    assert.throws(()=>E.restore(raw));
  }
  const s=dark(E.start('slow',6,2));E.step(s,E.advice(E.view(s)));
  assert.deepEqual(E.restore(E.save(s)),s);
  const reset=E.start('slow',6,2);
  assert.equal(reset.phase,'call');assert.equal(reset.top,null);
  assert.deepEqual(reset.total,zero);assert.equal(reset.actions.length,0);
});
for(const t of Object.keys(E.tables)) test(t+' 随机合法与电脑各六局，续局、重放、守恒和行动上限',()=>{
  let x=918;
  const rand=()=>((x=(Math.imul(x,1664525)+1013904223)>>>0)/4294967296);
  for(const bot of [false,true]){
    const s=E.start(t,6,bot?762:411);
    for(let round=0;round<6;round++){
      if(round){
        const previous=s.order[0];E.step(s,'next');
        if(t==='yan')assert.equal(s.first,previous);
      }
      let turns=0;
      while(s.phase!=='end'){
        assert.ok(++turns<240);
        const v=E.view(s), moves=E.moves(v);
        assert.ok(moves.length>0);
        E.step(s,bot?E.advice(v):moves[Math.floor(rand()*moves.length)]);
      }
      assert.deepEqual([...s.hands.flat(),...s.log.flatMap(m=>m.cards)].sort((a,b)=>a-b),E.deck(t));
      assert.equal(sum(s.total),0);
      assert.equal(s.history.length,round+1);
    }
    assert.deepEqual(E.restore(E.save(s)),s);
    assert.throws(()=>E.step(s,'next'));
  }
});
