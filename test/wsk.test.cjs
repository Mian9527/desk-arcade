'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const E=require('../release/public/wsk/engine.js');
const gf=E.options(), ss=E.options('ss'), fz=E.options('fz');
const bare=E.options('ss',false,'mate',true,true);
const pure=[8,28,40], mixed=[8,29,40];

test('两副牌唯一、四人均发、总牌分 200 与先手',()=>{
  for(const o of [gf,ss,bare,fz]){
    const s=E.start(o,49);
    assert.deepEqual(s.hands.map(a=>a.length),Array(4).fill(o===fz||o===bare?26:27));
    assert.equal(new Set(s.hands.flat()).size,4*E.size(o));
    assert.equal(E.value(s.hands.flat()),200);
    assert.ok(s.hands[s.turn].some(c=>c%54===(o===gf?3:2)));
    assert.deepEqual(s,E.start(o,49));
  }
});

test('正副、可选花色、炸弹长度和四王',()=>{
  const r=a=>E.read(a,gf);
  assert.equal(E.value(mixed),25);
  assert.ok(E.beats(r(mixed),r([53])));
  assert.ok(E.beats(r(pure),r(mixed)));
  assert.ok(!E.beats(r([11,31,43]),r(pure)));
  assert.ok(E.beats(E.read([11,31,43],bare),E.read(pure,bare)));
  assert.ok(E.beats(r([0,1,2,52]),r(pure)));
  assert.ok(E.beats(r([0,1,2,3,54]),r([48,49,50,51])));
  assert.ok(E.beats(r([52,53,106,107]),r([48,49,50,51,102])));
  assert.equal(E.read([0,1,2,52],ss),null);
  assert.equal(r([8,28,53]),null);
  assert.equal(r([8,8]),null);
  assert.equal(E.read([52],fz),null);
});
test('跟牌必须同型同长，地方连牌、带牌各有区别',()=>{
  const seq=[0,4,8,12,16], plane=[0,1,2,4,5,6,9,12,17,18];
  assert.ok(E.beats(E.read(seq.map(x=>x+4),gf),E.read(seq,gf)));
  assert.ok(!E.beats(E.read([4,8,12,16,20,24],gf),E.read(seq,gf)));
  assert.ok(!E.beats(E.read([52],gf),E.read([0,1],gf)));
  assert.equal(E.read([32,36,40,44,48],gf),null);
  assert.equal(E.read(seq,fz),null);
  assert.equal(E.read(plane,gf).name,'飞机');
  assert.equal(E.read(plane.slice(0,6),ss).name,'连三');
  assert.equal(E.read([0,1,2,4,8],gf).name,'三带二');
  assert.equal(E.read([0,1,2,4,8],fz),null);
  assert.equal(E.read([0,1,2,4,5],fz).name,'三带对');
  assert.equal(E.read([0,1,4,5],ss),null);
  assert.equal(E.read([0,1,4,5],bare).name,'连对');
});
function fixture(o,hands){
  return {...E.start(o,1),hands,turn:0};
}
test('领出禁过、伪牌拒绝、被加牌后重新跟、全过收分',()=>{
  const s=fixture(gf,[[8,16],[4,28,18],[12,20],[40,44]]);
  const before=E.encode(s);
  for(const move of [[],[40],[8,8],[8,16]])assert.equal(E.play(s,move),false);
  assert.equal(E.encode(s),before);
  assert.ok(E.play(s,[8]));assert.ok(!E.play(s,[4]));
  for(const m of [[],[12],[],[],[28],[],[],[]])assert.ok(E.play(s,m));
  assert.equal(s.bank[1],15);assert.equal(s.turn,1);
  assert.equal(s.target,null);assert.equal(s.pot,0);
});
test('出清后仍能被压，无人压才按桌规接风',()=>{
  for(const o of [gf,ss]){
    const s=fixture(o,[[8],[28,29],[30],[31]]);
    for(const m of [[8],[],[]])assert.ok(E.play(s,m));
    assert.equal(s.pot,5);
    assert.ok(E.play(s,[]));
    assert.equal(s.turn,o===gf?1:2);
    assert.equal(s.bank[0],5);
    assert.equal(s.last.trick.wind,s.turn);
  }
  const t=fixture(ss,[[8],[28,29],[30],[31]]);
  for(const m of [[8],[28],[],[]])assert.ok(E.play(t,m));
  assert.equal(t.turn,1);assert.equal(t.bank[1],15);
});
test('三游收尾，末游手分与已抓分分列，结束不能再走',()=>{
  const s=fixture(gf,[[8],[28],[40],[41]]);
  s.bank=[50,35,20,60];
  for(const c of [8,28,40])assert.ok(E.play(s,[c]));
  assert.deepEqual(s.order,[0,1,2,3]);
  assert.deepEqual(s.result.bank,[95,95]);
  assert.equal(s.result.rest,10);
  assert.deepEqual(s.result.gain,[165,35]);
  assert.equal(s.result.win,0);assert.equal(s.result.done,true);
  assert.ok(!E.play(s,[41]));assert.throws(()=>E.next(s));
});
test('石首一二、一三、一四游，福州废分与双抓可选，同分看头游',()=>{
  function result(o,order){
    return E.settle({o,bank:[50,45,45,50],hands:[[40],[41],[42],[43]],order,total:[0,0]});
  }
  assert.deepEqual(result(ss,[0,2,1,3]).gain,[195,-5]);
  assert.deepEqual(result(ss,[1,0,3,2]).gain,[45,145]);
  assert.deepEqual(result(ss,[0,1,3,2]).gain,[95,95]);
  assert.equal(result(fz,[1,3,0,2]).win,1);
  assert.deepEqual(result(E.options('fz',false,'mate',false,false,true),[0,2,1,3]).gain,[95,-5]);
});
test('电脑仅持自己的牌与公开信息，搭档领先时可让牌',()=>{
  const s=fixture(fz,[[8,12],[1],[28,4],[5]]);
  E.play(s,[8]);E.play(s,[]);
  const v=E.view(s);
  assert.deepEqual(Object.keys(v).sort(),['counts','hand','lead','o','p','pot','target']);
  assert.deepEqual(E.advise(v).pick,[]);
  s.hands[3]=[44];assert.deepEqual(E.view(s),v);
});
function run(s,random){
  let turns=0,x=901;
  while(!s.result){
    const v=E.view(s), {moves,pick}=E.advise(v);
    assert.ok(moves.every(m=>E.beats(m,s.target)&&m.cards.every(c=>v.hand.includes(c))));
    x=(Math.imul(x,1664525)+1013904223)>>>0;
    const a=random?moves[x%(moves.length+Number(!!s.target))]?.cards||[]:pick;
    assert.ok(E.play(s,a));assert.ok(++turns<=432);
    assert.equal(E.value(s.hands.flat())+s.pot+s.bank.reduce((a,b)=>a+b),200);
  }
  assert.equal(new Set(s.order).size,4);
  assert.equal(s.result.bank[0]+s.result.bank[1]+s.result.rest,200);
}
test('各桌随机合法对局均可结束，读档一致，重开清空',()=>{
  for(const o of [gf,ss,bare,fz])for(const seed of [0,57,901]){
    const s=E.start(o,seed);
    run(s,true);assert.deepEqual(E.decode(E.encode(s)),s);
    const fresh=E.start(o,seed+1);
    assert.equal(fresh.round,1);assert.deepEqual(fresh.bank,[0,0,0,0]);
    assert.equal(fresh.result,null);assert.deepEqual(fresh.logs[0].moves,[]);
  }
});
test('千分赛续局、跨局回放及损坏拒绝',()=>{
  let s=E.start(E.options('ss',true),31);
  for(let i=0;i<8;i++)assert.ok(E.play(s,E.advise(E.view(s)).pick));
  const raw=E.encode(s);assert.deepEqual(E.decode(raw),s);
  for(const bad of [null,raw.slice(1),raw.slice(0,-2),'x','0|[]'])assert.equal(E.decode(bad),null);
  for(;;){
    run(s,false);
    if(s.result.done)break;
    assert.ok(s.round<20);
    const t=E.next(s,31+s.round);
    assert.deepEqual(t.total,s.result.total);assert.equal(t.turn,s.order[0]);s=t;
  }
  assert.ok(s.round>1);assert.ok(s.result.total[s.result.champ]>=1000);
  assert.deepEqual(E.decode(E.encode(s)),s);
});

// Exercise controller commands with in-memory stubs only. No browser, socket, or disk storage.
test('拒写和坏档时仍能玩，暂停清定时器，续玩和重开可操作',()=>{
  const handlers={}, nodes={}, timers=new Map();
  let live=false,id=0;
  const listen=(k,fn)=>{handlers[k]=fn};
  const window={Wsk:E,addEventListener:listen,ArcadeSolo:{active(x){live=x}}};
  const document={addEventListener:listen,querySelector(q){
    if(q==='dialog[open]'||q==='#arcade-chat')return null;
    return nodes[q]??={focus(){},contains(){return true}};
  }};
  const source=require('node:fs').readFileSync(require.resolve('../release/public/wsk/game.js'),'utf8');
  require('node:vm').runInNewContext(source,{Cards:require('./deck-fixture.cjs')('wsk',window),
    window,document,setTimeout(fn){timers.set(++id,fn);return id},clearTimeout(i){timers.delete(i)},
    localStorage:{getItem(){return 'bad'},setItem(){throw Error('denied')}}
  });
  function click(action){
    const button={dataset:{action}};
    handlers.click({target:{closest:()=>button}});
  }
  assert.match(nodes['#warning'].textContent,/损坏/);
  click('start');assert.ok(live);assert.match(nodes['#warning'].textContent,/保存失败/);
  click('auto');assert.equal(timers.size,1);
  handlers.blur();assert.ok(!live);assert.equal(timers.size,0);
  click('continue');assert.ok(live);
  handlers['arcade-pause']();assert.ok(!live);
  click('menu');assert.match(nodes['#panel'].innerHTML,/确认离开/);
  click('close');assert.match(nodes['#panel'].innerHTML,/继续游戏/);
  click('continue');click('rules');assert.ok(!live);
  click('close');assert.ok(live);
  click('pause');click('menu');click('leave');assert.match(nodes.main.innerHTML,/继续游戏/);
  click('resume');assert.ok(live);
  click('pause');click('restart');click('yes');assert.ok(live);
  assert.match(nodes.main.innerHTML,/27 张/);
  click('auto');
  let turns=0;
  while(timers.size){
    const [key,fn]=timers.entries().next().value;
    timers.delete(key);fn();assert.ok(++turns<=432);
  }
  assert.ok(!live);assert.match(nodes.main.innerHTML,/分数明细/);
  click('again');assert.ok(live);
});
