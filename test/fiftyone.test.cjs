'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const G=require('../release/public/fiftyone/engine.js');
const {plain,wild,high,bomb}=G.presets;
function random(seed=94) {
  return ()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
}
const start=(mode='plain',players=4,goal=0,r=random())=>G.start({mode,players,goal},r);
function step(s,type,data={}) {
  assert.ok(G.move(s,{type,...data}),type);
}
function discard(s) {step(s,'discard',{give:s.hands[s.turn].at(-1)});}
function open(n) {
  const s=start();
  discard(s);
  for(let i=1;i<n;i++) {step(s,'draw');discard(s);}
  return s;
}
function intact(s){
  const cards=[...s.hands.flat(),...s.stock,...s.table,...s.out];
  assert.equal(cards.length,s.order.length);
  assert.equal(new Set(cards).size,cards.length);
  assert.ok(s.table.length<=5);
  assert.equal(s.out.length%5,0);
  s.hands.forEach((h,i)=>assert.equal(h.length,5+Number(i===s.turn&&s.phase==='discard')));
}
const flush=(i,p)=>[0,12,11,10,p-42].map(c=>c+i*13);
test('首家六张，三四人桌依次行动，未弃牌不可换或敲',()=>{
  for(const n of [3,4]){
    const s=start('plain',n);
    assert.equal(s.stock.length,51-5*n);
    assert.equal(s.hands[0].length,6);
    assert.ok(!G.move(s,{type:'call'}));
    assert.ok(!G.move(s,{type:'discard',give:s.hands[1][0]}));
    discard(s);
    assert.equal(s.turn,1);
    assert.equal(s.table.length,1);
    step(s,'draw');
    assert.ok(!G.move(s,{type:'draw'}));
    discard(s);intact(s);
  }
});
test('同花计点、四二门槛、双王、四条与杂花',()=>{
  assert.equal(G.tally([0,12,11,10,9],plain).clear,102);
  assert.equal(G.tally([0,12,11,10,22],plain).points,0);
  assert.equal(G.tally([0,12,11,52,53],wild).clear,102);
  assert.equal(G.tally([0,12,14,52,53],wild).points,0);
  assert.equal(G.tally([7,20,33,46,4],bomb).clear,204);
  assert.equal(G.tally([7,20,33,46,4],plain).clear,0);
  const v={phase:'play',hand:[0,12,11,6,2],rule:plain};
  assert.equal(G.tally(v.hand,plain).points,41);
  assert.ok(G.canCall(v));
  assert.ok(!G.canCall({...v,rule:high}));
  assert.ok(G.canCall({...v,rule:high,hand:[0,12,11,6,3]}));
});
test('桌不满必须等量整换，重复或非法选牌不可改变状态',()=>{
  const s=open(3),v=G.view(s),raw=G.encode(s);
  for(const m of [{type:'one',give:v.hand[0],take:v.table[0]},{type:'all',give:v.hand.slice(0,2)},
    {type:'all',give:Array(3).fill(v.hand[0])},{type:'all',give:[...v.hand.slice(0,2),55]}])
    assert.equal(G.move(s,m),false);
  assert.equal(G.encode(s),raw);
  const m={type:'all',give:v.hand.slice(0,3)};
  const preview=G.preview(v,m);
  assert.ok(G.move(s,m));intact(s);
  assert.deepEqual(s.table,m.give);
  assert.deepEqual(s.hands[v.seat],preview);
  assert.notEqual(s.turn,v.seat);
});
test('桌满可单换或换整手，摸弃会封存原五张',()=>{
  const s=open(5),v=G.view(s);
  assert.equal(G.actions(v).filter(m=>m.type==='one').length,25);
  step(s,'one',{give:v.hand[2],take:v.table[3]});
  assert.equal(s.table[3],v.hand[2]);assert.equal(s.hands[v.seat][2],v.table[3]);
  const w=G.view(s);
  step(s,'all',{give:w.hand});intact(s);
  assert.deepEqual(s.hands[w.seat],w.table);
  step(s,'draw');discard(s);intact(s);
  assert.deepEqual(s.out,w.hand);assert.equal(s.table.length,1);
});
test('普通同花须等下一次轮到自己，敲后依次顶，不顶保分',()=>{
  const s=open(1);
  s.hands[1]=[0,12,11,10,20];s.table=[6];
  step(s,'all',{give:[20]});
  assert.equal(s.turn,2);
  for(let j=0;j<3;j++){step(s,'draw');discard(s);}
  assert.equal(s.turn,1);
  s.hands[2]=flush(1,45);s.hands[3]=flush(2,48);s.hands[0]=flush(3,49);
  step(s,'call');assert.equal(s.phase,'answer');
  assert.ok(!G.move(s,{type:'draw'}));
  step(s,'pass');step(s,'top');step(s,'pass');
  assert.deepEqual(s.result.earned,[49,0,45,96]);
  assert.equal(s.result.winner,3);
  assert.equal(s.result.over,true);
  assert.ok(!G.move(s,{type:'top'}));
});
test('多人最高同点最后顶者赢，双王同点先看无王，达标并列加赛',()=>{
  const hands=[49,47,50,50].map((p,i)=>flush(i,p));
  const a=G.score(hands,plain,'call',0,[2,3],[0,0,0,0],500);
  assert.deepEqual(a.earned,[0,47,0,149]);
  assert.ok(!a.over);
  const b=G.score(hands,plain,'call',0,[],[420,400,450,450],500);
  assert.deepEqual(b.top,[2,3]);assert.ok(!b.over);
  const c=G.score(hands,plain,'call',0,[1],[420,400,450,450],500);
  assert.deepEqual(c.top,[0]);assert.ok(c.over);
  hands[3][2]=52;
  assert.equal(G.score(hands,wild,'call',2,[3],[0,0,0,0],0).winner,2);
});
test('换成五十一或四条当场明算，末张先弃再计，明算优先',()=>{
  for(const [mode,hand,take,points] of [['plain',[0,12,11,10,15],9,102],['bomb',[7,20,33,4,15],46,204]]){
    const s=open(1);s.options.mode=mode;s.table=[take];s.hands[1]=hand;
    s.hands[2]=flush(2,47);
    step(s,'all',{give:[15]});
    assert.equal(s.result.reason,'clear');
    assert.equal(s.result.earned[1],points);
    assert.equal(s.result.earned[2],47);
  }
  const s=open(1);s.stock=[9];s.hands[1]=[0,12,11,10,18];
  step(s,'draw');assert.equal(s.result,null);
  step(s,'discard',{give:18});assert.equal(s.result.earned[1],102);
  const t=open(1);
  while(!t.result){step(t,'draw');discard(t);}
  assert.equal(t.result.reason,'empty');
  assert.deepEqual(t.result.earned,t.result.raw);intact(t);
});
test('两圈无人摸牌后禁止无限互换',()=>{
  const s=open(1);
  for(let j=0;j<8;j++) step(s,'all',{give:[s.hands[s.turn][0]]});
  assert.ok(G.view(s).forced);
  assert.ok(!G.move(s,{type:'all',give:[s.hands[s.turn][1]]}));
  step(s,'draw');discard(s);assert.equal(s.streak,0);
});
test('未知牌互换不会影响电脑和提示',()=>{
  const s=open(4),v=G.view(s),pick=G.suggest(v);
  const j=(s.turn+1)%4;
  [s.hands[j][2],s.stock[0]]=[s.stock[0],s.hands[j][2]];
  s.stock.reverse();
  assert.deepEqual(G.view(s),v);
  assert.deepEqual(G.suggest(G.view(s)),pick);
  assert.deepEqual(Object.keys(v).sort(),['forced','hand','left','phase','rivals','rule','seat','table']);
});
test('逐步重放、存档损坏、存储拒绝和重开隔离',()=>{
  const s=open(2);step(s,'draw');
  const raw=G.encode(s);
  assert.deepEqual(G.decode(raw),s);
  const obj=JSON.parse(raw);
  for(const bad of ['{',null,'[]',JSON.stringify({...obj,order:Array(52).fill(3)}),
    JSON.stringify({...obj,moves:[{type:'draw'}]}),JSON.stringify({...obj,round:-5})]) assert.equal(G.decode(bad),null);
  const warnings=[],mem=new Map(),storage={getItem:k=>mem.get(k)??null,setItem:(k,v)=>mem.set(k,v)};
  const store=G.records(()=>storage,k=>warnings.push(k));
  assert.ok(store.write('quick',s));assert.deepEqual(store.read('quick'),s);
  assert.ok(store.write('match',start('wild',3,1000)));
  assert.ok(store.write('quick',start()));
  assert.equal(store.read('quick').moves.length,0);assert.equal(store.read('match').options.goal,1000);
  mem.set('fiftyone.v1.quick','oops');
  assert.equal(store.read('quick'),null);
  const denied=G.records(()=>{throw Error();},k=>warnings.push(k));
  assert.equal(denied.write('match',s),false);assert.equal(denied.read('quick'),null);
  assert.deepEqual(warnings,['corrupt','write','read']);
});
test('随机合法选牌与电脑对局，所有桌规有限结束，牌张守恒',()=>{
  const r=random(100);
  for(const mode of Object.keys(G.presets)) for(const n of [3,4]) for(let run=0;run<8;run++){
    const s=start(mode,n,0,r);
    while(!s.result){
      const v=G.view(s),list=G.actions(v);
      assert.ok(list.length&&list.every(m=>G.legal(v,m)));
      const m=run<4?list[Math.floor(r()*list.length)]:G.suggest(v);
      assert.ok(G.move(s,m));intact(s);
      assert.ok(s.moves.length<600);
      if(s.phase==='answer') assert.deepEqual(G.decode(G.encode(s)),s);
    }
    assert.deepEqual(G.decode(G.encode(s)),s);
    assert.ok(s.result.over);
  }
});
test('两档长赛从开局到达标，交替先手，局间保存并续玩',()=>{
  for(const goal of [500,1000]){
    const r=random(goal);
    let s=start('wild',4,goal,r);
    for(;;){
      while(!s.result) assert.ok(G.move(s,G.suggest(G.view(s))));
      assert.ok(s.round<100);
      const p=G.decode(G.encode(s));
      assert.deepEqual(p,s);
      if(p.result.over){assert.ok(Math.max(...p.result.total)>=goal);assert.throws(()=>G.next(p));break;}
      s=G.next(p,r);
      assert.equal(s.starter,(p.starter+1)%4);assert.deepEqual(s.initial,p.result.total);intact(s);
    }
  }
});
function harness(saved,assign) {
  const elements={},events={},timers=new Map(),memory=new Map();
  if(saved) memory.set('fiftyone.v1.quick',G.encode(saved));
  let active=false,id=0;
  const element=key=>elements[key]??={innerHTML:'',setAttribute(){},showModal(){this.open=true;},close(){this.open=false;}};
  const on=(key,fn)=>{events[key]=fn;};
  const context={window:{location:{assign},FiftyOne:G,ArcadeSolo:{active:x=>active=x},addEventListener:on},
    document:{getElementById:element,addEventListener:on,querySelector:()=>null},
    localStorage:{getItem:k=>memory.get(k)??null,setItem:(k,v)=>memory.set(k,v)},
    setTimeout:fn=>{timers.set(++id,fn);return id;},clearTimeout:i=>timers.delete(i)};
  context.Cards=require('./deck-fixture.cjs')('fiftyone',context.window);
  vm.runInNewContext(fs.readFileSync(require.resolve('../release/public/fiftyone/game.js'),'utf8'),context);
  const click=act=>events.click({target:{closest:()=>({dataset:{act}})}});
  const html=()=>element('app').innerHTML;
  return {events,timers,memory,element,click,html,playing:()=>active};
}
test('无浏览器脚本冒烟，菜单、提示、暂停、重开、随手记及结算',()=>{
  const {events,timers,memory,element,click,html,playing}=harness();
  assert.match(html(),/开始短局/);assert.equal(playing(),false);
  click('new-quick');assert.ok(playing());
  click('hint');click('commit');assert.ok(timers.size);
  events['arcade-pause']();assert.equal(playing(),false);assert.equal(timers.size,0);
  click('resume');events.blur();click('restart');element('panel').contains=()=>true;click('confirm');
  assert.ok(playing());
  for(let i=0;playing()&&i<600;i++){
    if(timers.size) {const [key,fn]=timers.entries().next().value;timers.delete(key);fn();continue;}
    const s=G.decode(memory.get('fiftyone.v1.quick'));
    assert.equal(s.turn,0);
    const m=G.suggest(G.view(s));
    click('hint');click(['one','all','discard'].includes(m.type)?'commit':m.type);
  }
  assert.ok(!playing());assert.match(html(),/再来一局/);
  click('next');assert.ok(playing());click('pause');click('home');assert.match(html(),/续玩短局/);
});
test('续玩满桌，手牌与桌牌键盘选择、整手确认和聊天避让',()=>{
  const s=open(5);
  while(s.turn!==0) step(s,'all',{give:s.hands[s.turn].slice()});
  for(const whole of [true,false]){
    const {click,events,memory,html}=harness(s);
    click('load-quick');
    function key(code,shiftKey=false,editing=false) {
      let intercepted=false;
      events.keydown({code,shiftKey,target:{closest:()=>editing},preventDefault(){intercepted=true;}});
      return intercepted;
    }
    assert.ok(!key('KeyB'));assert.ok(!key('KeyD',false,true));
    if(whole) {click('whole');assert.match(html(),/整换 5\/5/);click('commit');}
    else {
      assert.ok(key('Digit1',true));assert.ok(key('Digit2'));
      assert.match(html(),/点「单换」交出/);assert.ok(key('Space'));
    }
    const after=G.decode(memory.get('fiftyone.v1.quick'));
    assert.equal(after.moves.at(-1).type,whole?'all':'one');
    assert.equal(after.hands[0].filter(c=>s.table.includes(c)).length,whole?5:1);
    intact(after);
  }
});

test('顶栏仅在暂停时由本款确认离开，取消保留选牌与存档',()=>{
  let destination;
  const {events,click,element,html,memory}=harness(null,url=>destination=url);
  const link={href:'https://example.invalid/fiftyone/',hasAttribute:()=>false};
  function back(){
    let prevented=false;
    events.click({button:0,target:{closest:selector=>selector==='header a[href="./"]'?link:null},
      preventDefault(){prevented=true;}});
    return prevented;
  }
  assert.equal(back(),false);
  click('new-quick');click('hint');
  const before=html(),saved=memory.get('fiftyone.v1.quick');
  assert.equal(back(),false);
  click('pause');
  const paused=html(),panel=element('panel');
  assert.equal(back(),true);
  assert.match(panel.innerHTML,/尚未结束.*取消.*确认离开/);
  panel.contains=()=>true;
  click('close');
  assert.equal(html(),paused);
  click('resume');
  assert.equal(html(),before);
  assert.equal(memory.get('fiftyone.v1.quick'),saved);
  click('pause');
  assert.equal(back(),true);
  click('confirm');
  assert.equal(destination,link.href);
});
