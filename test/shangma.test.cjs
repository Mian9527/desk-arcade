'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {playHand}=require('./mahjong-scenarios.cjs');
const E=require('../release/public/shangma/engine.js');

test('上海敲麻须先敲听，同顺两副不能误算碰碰胡，封顶 128',()=>{
  const g=E.create('knock',1,2);
  Object.assign(g.p[0],{h:[0,0,1,1,2,2,3,3,3,4,4,4,6,6],f:[]});
  assert.equal(E.score(g,0,'self',6),null);
  g.p[0].ready=true;
  const sc=E.score(g,0,'self',6);
  assert.ok(!sc.fan.some(([label])=>label==='碰碰胡'));
  assert.equal(sc.pay,80);
  g.p[0].h=[0,0,0,1,1,1,2,2,2,4,4,4,6,6];
  assert.equal(E.score(g,0,'self',6).pay,128);
});

test('清混碰拒绝普通杂色胡，八花六勒，三口双向承包',()=>{
  const g=E.create('pure',1,2);
  g.turns=1;
  const p=g.p[0];
  p.h=[0,1,2,9,10,11,18,19,20,7,7,7,5,5];
  assert.equal(E.score(g,0,'self',5),null);
  p.f=[34,35,36,37,38,39,40,41];
  assert.equal(E.score(g,0,'self',5).pay,60);
  p.m=[0,3,6].map(t=>({kind:'pong',from:2,a:[t,t,t]}));
  assert.deepEqual(E.liable(g,0),[2]);
  assert.deepEqual(E.liable(g,2),[0]);
  p.m.pop();
  assert.deepEqual(E.liable(g,0),[]);
});

test('翻百搭循环、补顺子、四百搭直胡并拒绝点炮',()=>{
  assert.deepEqual([8,17,26,30,31].map(E.joker),[0,9,18,27,27]);
  assert.ok(E.shape([7,8,20,5,5],20));
  const g=E.create('wild',1,2);
  g.w=22;
  g.p[0].h=[22,22,22,22,1,2,3,5,6,7,13,16,18,19];
  assert.deepEqual(E.score(g,0,'self',19).fan,[['四百搭',2]]);
  g.p[0].h.pop();
  assert.equal(E.score(g,0,'ron',19),null);
});

for(const mode of ['knock','pure','wild'])test('上海麻将 '+mode+' 行牌、局中续桌、账单及坏档拒绝',()=>{
  let g=E.create(mode,mode==='knock'?8:1,108);
  for(let j=0;j<g.length;j++){
    if(j)g=E.next(g,108+j);
    const before=g.total.slice();
    const dealt=g.wall.concat(...g.p.map(p=>p.h.concat(p.f)),g.indicator>=0?[g.indicator]:[]);
    assert.equal(dealt.length,144);
    g=playHand(g,{save:E.save,load:E.load,step:s=>E.act(s,E.choose(E.view(s))),score:s=>s.result?.delta});
    assert.deepEqual(g.total,before.map((x,i)=>x+g.result.delta[i]));
  }
  assert.throws(()=>E.next(g));
  const b=JSON.parse(E.save(g));
  b[9][0]=900;
  assert.equal(E.load(JSON.stringify(b)),null);
  b[9]=[];
  b[7][0]++;
  assert.equal(E.load(JSON.stringify(b)),null);
});

function controller(engine=E){
  const vm=require('node:vm'),fs=require('node:fs');
  const state={},events={},saves=new Map();
  const addEventListener=(k,f)=>events[k]=f;
  const getElementById=id=>state[id]??={setAttribute(){},addEventListener,
    showModal(){this.open=true},close(){this.open=false},contains(){return true}};
  const env={
    window:{MJTiles:require('./helpers/mahjong-faces.cjs'),Shangma:engine,addEventListener,scrollTo(){}},document:{getElementById,addEventListener},
    crypto:{getRandomValues:a=>a.fill(108)},localStorage:{
      setItem:(k,v)=>saves.set(k,v),getItem:k=>saves.get(k)
    },setTimeout(){},clearTimeout(){}
  };
  const boot=()=>vm.runInNewContext(fs.readFileSync(require.resolve('../release/public/shangma/game.js'),'utf8'),env);
  const click=cmd=>events.click({target:{closest:()=>({dataset:{do:cmd}})}});
  boot();
  return {state,events,saves,boot,click};
}

test('上海手牌只分隔本人最后一张同值摸牌，敲听、吃碰、应答独立',()=>{
  const g=E.create('knock',1,108);
  g.p[0].h=[0,0,0,1,2,3,4,5,6,7,8,8,8,0];
  g.draw=0;
  const {state,click}=controller({...E,create:()=>g});
  const pieces=()=>Array.from(state.stage.innerHTML.matchAll(/data-do="pick(\d+)"[^>]*class="([^"]+)"/g));
  const marked=cls=>pieces().filter(m=>m[2].split(' ').includes(cls)).map(m=>+m[1]);
  click('new1');
  assert.deepEqual(marked('drawn'),[3]);
  assert.ok(marked('fresh').some(i=>i!==3));
  click('sort');
  assert.deepEqual(marked('drawn'),[13]);
  g.draw=-1;
  click('sort');
  assert.deepEqual(marked('drawn'),[]);
  g.draw=0;g.phase='reply';g.queue=[{i:0,moves:[{k:'pass'}]}];
  click('sort');
  assert.deepEqual(marked('drawn'),[]);
});

test('清混碰真实行牌 · 吃碰不隔牌，明杠、补杠和暗杠只隔补摸牌',()=>{
  for(const [seed,kind] of [[1,'pong'],[1,'kong'],[3,'chi'],[9,'add'],[10,'hidden']]){
    const g=E.create('pure',1,seed);
    while(!g.result){
      const action=E.choose(E.view(g));
      const mine=E.actor(g)===0;
      E.act(g,action);
      if(mine&&action.k===kind)break;
    }
    assert.equal(E.actor(g),0,kind);
    assert.equal(g.phase,'play');
    const {state,click}=controller({...E,create:()=>g});
    click('pure');click('new1');
    const drawn=Array.from(state.stage.innerHTML.matchAll(/data-do="pick(\d+)"[^>]*class="[^"]*\bdrawn\b/g),m=>+m[1]);
    if(kind==='chi'||kind==='pong'){
      assert.equal(g.draw,-1);
      assert.deepEqual(drawn,[]);
    }else{
      assert.ok(g.extra&&g.draw>=0);
      assert.deepEqual(drawn,[E.sorted(g.p[0].h).lastIndexOf(g.draw)]);
    }
  }
});

test('上海控制器 · 读明牌簿、暂停、分别续玩两桌和查看账单',()=>{
  const {state,events,saves,boot,click}=controller();
  click('new8');click('book');
  assert.match(state.sheet.innerHTML,/明牌簿/);
  click('back');events['arcade-pause']();
  assert.match(state.sheet.innerHTML,/继续游戏/);
  click('home');assert.match(state.sheet.innerHTML,/取消/);click('back');assert.match(state.stage.innerHTML,/上海敲麻/);
  click('pause');click('home');click('leave');click('wild');click('new1');
  const g=E.create('wild',1,108);
  while(!g.result&&g.path.length<360)E.act(g,E.choose(E.view(g)));
  assert.ok(g.result);
  saves.set('shangma.table.1.1',E.save(g));
  boot();click('load1');
  assert.match(state.stage.innerHTML,/最高分/);
  click('home');click('load8');click('hint');
  assert.match(state.stage.innerHTML,/上海敲麻/);
  assert.doesNotMatch(state.stage.innerHTML,/undefined/);
});
