'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const E=require('../release/public/jinma/rules.js');
const seed=n=>()=>((n=(Math.imul(1664525,n)+1013904223)>>>0)/2**32);
const hand=[0,1,2,3,4,5,6,7,8,12,12,12,20,20];
function act(g,k,t){E.act(g,E.actions(g).findIndex(a=>a.k===k&&(t===undefined||a.t===t)))}

test('山西 · 牌墙带风、太原立牌和尾墩',()=>{
  assert.equal(E.start('push').wall.length,55);
  assert.equal(E.start('push',1,true).wall.length,83);
  const g=E.start('four',1,false,seed(41));
  assert.equal(g.ps[0].lock.length,4);
  assert.deepEqual([0,1,2,3].map(k=>E.left(g,k)),[69,68,67,64]);
  for(const a of E.actions(g))if(a.k==='drop')assert.ok(g.ps[0].hand.includes(a.t));
  const p=g.ps[0];p.lock=[20,0,1,2];p.hand=hand.slice(3,-1).concat(25);
  assert.ok(!E.actions(g).some(a=>a.k==='ready'&&a.t===25));
  p.hand=hand.slice(3,-1);p.lock[0]=25;
  act(g,'ready',25);
  assert.equal(p.lock.length,3);assert.equal(p.ready,true);assert.equal(p.cover,0);
  assert.ok(!('wall' in E.view(g)));
  assert.equal(E.view(g).seen[25],E.all(g.ps[g.turn]).filter(t=>t===25).length);
});
test('山西 · 推倒胡清龙、七对、立牌青龙和晋中缺门',()=>{
  const dragon=hand.slice(0,9).concat([1,1,1,2,2]);
  assert.equal(E.score(dragon,[],'push',2,true,false).unit,18);
  assert.ok(E.score(hand,[],'four',20,false,false).unit>=21);
  assert.equal(E.splits(hand,[],'jin').length,0);
  const seven=[0,0,0,0,2,2,3,3,4,4,7,7,8,8];
  assert.equal(E.score(seven,[],'push',8,true,false).unit,27);
  assert.equal(E.splits(seven,[],'four').length,0);
});
test('山西 · 庄位为零也计庄，换庄后闲家不计庄',()=>{
  for(const mode of ['four','jin'])for(const dealer of [0,2]){
    const g=E.start(mode,1,false,seed(9));
    const p=g.ps[0],a=hand.slice(0,12).concat([16,16]);
    g.dealer=dealer;p.ready=true;p.lock=[];p.hand=a;g.drawn=16;
    act(g,'win');
    assert.equal(g.result.lines.some(s=>s.includes('庄家')),dealer===0);
    assert.equal(g.totals[0],3*E.score(a,[],mode,16,true,dealer===0).unit);
  }
});
test('山西 · 推倒胡一炮双响、太原过胡禁胡和晋中未听包三家',()=>{
  for(const mode of Object.keys(E.modes)){
    const g=E.start(mode,1,true,seed(33));
    const waiting=[
      [18,19,20,21,22,23,24,25,26,27,28,29,30,16],
      hand.slice(0,12).concat(16),
      [0,1,2,3,4,5,6,7,8,13,13,13,16],
      [9,10,11,14,15,17,21,23,25,28,31,32,33]
    ];
    for(const i of E.seats){
      const cut=mode==='four'?4:0;
      g.ps[i].hand=waiting[i].slice(cut);g.ps[i].lock=waiting[i].slice(0,cut);
    }
    g.drawn=16;
    if(mode!=='push')g.ps[1].ready=true;
    act(g,'drop',16);
    if(mode==='four'){act(g,'pass');assert.ok(g.ps[1].out);continue}
    act(g,'win');
    if(mode==='push'){
      act(g,'win');assert.deepEqual(g.wins,[1,2]);assert.equal(g.result.next,1);
    }else{
      assert.equal(g.totals[0],-g.totals[1]);assert.ok(g.result.lines[0].includes('包三份'));
    }
  }
});
test('山西 · 三桌完整博弈、八局累计零和、续局重放及伪造数据拒绝',()=>{
  for(const mode of Object.keys(E.modes)){
    const rng=seed(123),g=E.start(mode,mode==='push'?8:1,false,rng);
    for(let j=0;j<g.limit;j++){
      if(j)E.next(g,rng);
      const before=[...g.totals];
      for(let i=0;i<320&&!g.result;i++){
        E.act(g,E.choose(E.view(g)));
        if(!j&&i===5)assert.deepEqual(E.unpack(E.pack(g)),g);
      }
      assert.ok(g.result);
      assert.equal(g.totals.reduce((a,b)=>a+b),0);
      assert.deepEqual(g.totals,before.map((v,i)=>v+g.result.delta[i]));
    }
    assert.throws(()=>E.next(g));
    assert.deepEqual(E.unpack(E.pack(g)),g);
    const raw=JSON.parse(E.pack(g));raw.records[0].moves[0]=999;
    assert.equal(E.unpack(JSON.stringify(raw)),null);
    raw.records[0].moves=[];raw.records[0].deck.fill(2);
    assert.equal(E.unpack(JSON.stringify(raw)),null);
  }
});
