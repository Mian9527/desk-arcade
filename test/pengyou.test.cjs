'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const E=require('../release/public/pengyou/engine.js');
const AI=require('../release/public/pengyou/player.js');
const {make,act,range,need,problem,shape,leading,settle,pack,unpack}=E;

test('所有桌主牌严格排序，级牌和王可连对',()=>{
  for(const mode of Object.keys(E.tables)) for(const trump of range(4)) {
    const g=make({mode,seed:23});
    g.trump=trump;
    const off=((trump+1)%4)*13;
    const order=[13*trump+12,off,13*trump,52,53];
    if (g.rule.red) order.push(16);
    assert.ok(g.hands.flat().concat(g.kitty).every(c=>Number.isFinite(E.value(g,c))));
    for(let i=1;i<order.length;i++) {
      const a=order[i-1], b=order[i];
      assert.equal(leading(g,[{p:0,cards:[a]},{p:1,cards:[b]}]),1);
      assert.equal(shape(g,[a,a+54,b,b+54]).len,2);
    }
  }
});

test('五人和六人桌发牌、王数、分牌守恒、重开隔离',()=>{
  for(const [mode,n,size,bottom] of [
    ['quick',5,11,5],['quick',6,9,6],['three',5,31,7],['three',6,26,6],
    ['twin',5,20,8],['twin',6,17,6],['bid',6,17,6],['red',5,20,8]]) {
    const g=make({mode,n,seed:1});
    assert.equal(g.hands.length,n);
    assert.ok(g.hands.every(h=>h.length===size));
    assert.equal(g.kitty.length,bottom);
    const cards=g.hands.flat().concat(g.kitty);
    assert.equal(new Set(cards).size,cards.length);
    assert.equal(E.total(cards),g.rule.packs*100);
    assert.equal(cards.filter(c=>E.suit(c)===4).length,2*g.rule.packs);
    assert.equal(g.slots,n-4);
    act(g,0);
    assert.equal(make(g.options).log.length,0);
  }
  assert.throws(()=>make({mode:'red',n:6}));
});

test('亮主、反主、自反、竞标、无人亮牌、扣底拒绝重复和越权',()=>{
  const g=make({mode:'red'});
  g.hands[0]=[0,13,67];
  assert.throws(()=>act(g,12));
  act(g,10);
  for(let i=0;i<4;i++) act(g,0);
  assert.deepEqual(E.choices(g),[21]);
  act(g,21);
  assert.equal(g.trump,1);
  assert.equal(g.phase,'bury');
  assert.throws(()=>act(g,Array(8).fill(13)));
  assert.throws(()=>act(g,[13,67,201,202,203,204,205,206]));
  const b=make({mode:'bid',n:6});
  assert.throws(()=>act(b,125));
  act(b,120);act(b,125);
  for(let i=0;i<5;i++) act(b,0);
  assert.equal(b.target,75);
  assert.equal(b.turn,1);
  assert.equal(b.phase,'trump');
  act(b,2);assert.equal(b.hands[1].length,23);
  const t=make({mode:'three'});
  t.hands[0]=[0];t.hands[1]=[13,67];t.hands[2]=[26,80,134];
  act(t,10);act(t,21);act(t,32);
  assert.equal(t.dealer,2);
  const s=make();
  for(let i=0;i<5;i++) act(s,0);
  assert.equal(s.phase,'trump');
});

function table(hand,lead,mode='three') {
  const g=make({mode});
  Object.assign(g,{phase:'play',trump:3,level:4,turn:1,dealer:0,team:[0],trick:[{p:0,cards:lead}]});
  g.hands[1]=hand;return g;
}
test('跟门、跟尽、跟对、补对、拖拉机跳级牌、连三、同大在先和毙牌',()=>{
  const g=table([1,55,2,3,5,17],[0,54]);
  assert.ok(problem(g,[1,2]));
  assert.ok(problem(g,[1,17]));
  assert.equal(problem(g,[1,55]),'');
  assert.equal(shape(g,[3,57,5,59]).len,2);
  assert.equal(shape(g,[3,57,4,58]),null);
  assert.equal(shape(g,[4,58,17,71]),null);
  const req=table([1,55,2,56,8,62],[9,63,10,64]);
  assert.equal(need(req).full,true);
  assert.ok(problem(req,[1,55,8,62]));
  assert.equal(problem(req,[1,55,2,56]),'');
  const broken=table([1,55,3,57,8,9],[10,64,11,65]);
  assert.ok(problem(broken,[1,55,8,9]));
  assert.equal(problem(broken,[1,55,3,57]),'');
  const triple=table([1,55,109,3,57,7,8,9],[10,64,118,11,65,119]);
  assert.ok(problem(triple,[1,55,109,3,7,9]));
  assert.equal(problem(triple,[1,55,109,3,57,9]),'');
  const cut=table([1,52,106],[0,54]);
  assert.ok(problem(cut,[52,106]));
  assert.equal(problem(cut,[1,52]),'');
  const who=cards=>leading(cut,cut.trick.concat({p:1,cards}));
  assert.equal(who([1,52]),0);
  assert.equal(who([52,53]),0);
  assert.equal(who([52,106]),1);
  assert.equal(who([13,67]),0);
  assert.equal(leading(g,[{p:0,cards:[4]},{p:1,cards:[17]}]),0);
  assert.equal(leading(table([],[],'red'),[{p:0,cards:[53]},{p:1,cards:[16]}]),1);
});

test('同牌两张次归同人、晚认旧分、自己打出、底牌截断与独庄',()=>{
  const g=make({mode:'twin',n:6});
  Object.assign(g,{phase:'call',dealer:0,team:[0],trump:0,level:0,bank:[0,60,10,0,0,0],
    hands:[[14,68],[15,69],[16,70],[17,71],[18,72],[19,73]]});
  assert.throws(()=>act(g,[{f:0,k:1},{f:2,k:1}]));
  assert.throws(()=>act(g,[{f:15,k:1},{f:15,k:1}]));
  for(const k of [0,3]) assert.throws(()=>act(g,[{f:15,k},{f:16,k:1}]));
  const s=structuredClone(g),d=structuredClone(g);
  act(g,[{f:15,k:1},{f:15,k:2}]);
  act(g,[14,68]);act(g,[15,69]);
  assert.deepEqual(g.team,[0,1]);
  assert.deepEqual(g.calls.map(c=>c.p),[1,1]);
  while(!g.result) act(g,g.hands[g.turn]);
  assert.equal(g.result.raw,20);
  assert.equal(g.result.bonus,2);
  s.bottom=[25,79];
  act(s,[{f:14,k:2},{f:25,k:1}]);
  while(!s.result) act(s,s.hands[s.turn]);
  assert.deepEqual(s.team,[0]);
  assert.deepEqual(s.calls.map(c=>c.p),[0,-1]);
  act(d,[]);assert.equal(d.phase,'play');
  assert.deepEqual(d.team,[0]);
});

function scored(mode,score,final=0,bottom=[],team=[0,1],lead=[0]) {
  const g=make({mode});
  Object.assign(g,{trump:3,team,dealer:0,bottom,bank:[0,0,score,0,0],history:[{winner:final,trick:[{p:0,cards:lead}]}]});
  return settle(g);
}
test('守底、抠底、和局、换庄、升级边界、连对倍率、红五分账',()=>{
  assert.equal(scored('twin',75,0,[8]).extra,0);
  assert.equal(scored('twin',75,2,[8]).score,95);
  assert.equal(scored('twin',80).draw,true);
  assert.equal(scored('twin',115).gain,0);
  assert.equal(scored('twin',120).gain,1);
  assert.equal(scored('twin',160).gain,2);
  assert.equal(scored('twin',200).gain,3);
  assert.equal(scored('three',0,0,[],[0]).gain,6);
  assert.equal(scored('three',55).gain,2);
  assert.equal(scored('three',60).gain,1);
  assert.equal(scored('three',120).gain,0);
  assert.equal(scored('three',180).gain,1);
  assert.equal(scored('three',100,2,[8],[0,1],[1,55,2,56]).score,180);
  assert.deepEqual(scored('red',80).levels,[-4,-2,2,2,2]);
  assert.deepEqual(scored('red',40,0,[],[0]).levels,[8,-2,-2,-2,-2]);
});

test('隐藏信息置换不改变建议，存档校验及拒绝非法回放',()=>{
  const g=make({mode:'bid',seed:777});
  const h=AI.hint(g);
  g.hands[2].reverse();g.kitty.reverse();g.hands[3]=[];
  assert.equal(h,AI.hint(g));
  assert.equal(AI.view(g).hands[1],undefined);
  assert.equal(AI.view(g).kitty,undefined);
  assert.equal(AI.view(g).options,undefined);
  assert.throws(()=>unpack('bad'));
  assert.throws(()=>unpack(pack(g).replace('777','123')));
  g.log.push(195);assert.throws(()=>unpack(pack(g)));
});

function finish(g,random=false) {
  let x=g.options.seed;
  const pick=list=>list[(x=(Math.imul(x,1103515245)+12345)>>>0)%list.length];
  while(!g.result) {
    assert.ok(g.log.length<240,'出现死循环');
    let move=AI.hint(g);
    if (random && g.phase==='bid') move=pick([0,...E.choices(g)]);
    if (random && g.phase==='play') {
      const list=AI.moves(AI.view(g));
      for(const a of list) assert.equal(problem(g,a),'');
      move=pick(list);
    }
    act(g,move);
    if(g.log.length===19) assert.deepEqual(unpack(pack(g)),g);
  }
  assert.ok(g.hands.every(h=>h.length===0));
  assert.equal(g.bank.reduce((a,b)=>a+b)+E.total(g.bottom),g.rule.packs*100);
  assert.deepEqual(unpack(pack(g)),g);
  return g;
}
test('全桌规随机合法行动到结算，牌数分数守恒，逐手回放一致',()=>{
  for(const mode of Object.keys(E.tables)) for(const n of mode==='red'?[5]:[5,6])
    for(let i=1;i<=4;i++) finish(make({mode,n,seed:1219*i,humans:2}),i%2===0);
});
test('连续多局打过 A、红五星达标、降级保底、终局禁止再续',()=>{
  for(const mode of ['three','red','twin','bid']) {
    let g=make({mode,seed:98});
    for(let i=1;i<=80;i++) {
      finish(g);
      if(g.result.champs.length) break;
      const next=E.next(g,120+i);
      assert.equal(next.base.round,i+1);
      assert.deepEqual(next.base.levels,g.result.levels);
      g=next;
    }
    assert.ok(g.result.champs.length,mode);
    assert.throws(()=>E.next(g));
  }
  const d=finish(make({mode:'bid',drop:true,seed:13},{levels:[0,2,2,2,2],round:5,starter:2}));
  d.result.levels.forEach((l,p)=>{if(!d.result.winners.includes(p))assert.equal(l,p===0?0:1);});
});

// Exercise the local controller without a browser, timers, network or real storage.
test('菜单、双人遮牌、手动恢复、提示出牌、续局、存档损坏和拒写',()=>{
  const fs=require('node:fs'),vm=require('node:vm');
  const code=fs.readFileSync(require.resolve('../release/public/pengyou/game.js'),'utf8');
  const memory=new Map([['pengyou.v1.quick','broken']]);
  const localStorage={getItem:k=>memory.get(k)??null,setItem:(k,v)=>memory.set(k,v)};
  function boot() {
    const events={}, fields={}, on=(k,f)=>events[k]=f;
    const element=()=>({addEventListener:on,contains:()=>true,showModal(){this.open=true;},close(){this.open=false;}});
    const document={addEventListener:on,querySelector:s=>fields[s]??=element()};
    let active,table;
    const window={Friends:E,PengyouBot:AI,innerWidth:390,addEventListener:on,ArcadeSolo:{active:v=>active=v}};
    const math=Object.create(Math);math.random=()=>0.21;
    vm.runInNewContext(code,{ArcadeTable:{watch:get=>table=get},Cards:require('./deck-fixture.cjs')('pengyou',window),document,window,localStorage,Math:math,setTimeout(){},clearTimeout(){}});
    const html=()=>fields['#app'].innerHTML;
    function click(op,v='') {
      const el={dataset:{do:op,v:String(v)}};
      events.click({target:{closest:()=>el}});
    }
    return {html,click,events,table,active:()=>active};
  }
  const first=boot();
  assert.match(first.html(),/存档损坏/);
  first.click('humans',2);first.click('new');
  assert.match(first.html(),/查看手牌/);
  assert.doesNotMatch(first.html(),/data-do="card"/);
  first.click('reveal');
  assert.match(first.html(),/亮主/);
  assert.equal(first.table().names(0),'玩家一');
  assert.equal(first.table().names(1),'玩家二');
  assert.equal(first.table().scoreUnit,'分');
  first.events['arcade-pause']();
  assert.equal(first.active(),false);
  first.click('menu');first.click('close');
  assert.match(first.html(),/已暂停/);
  first.click('resume');
  assert.match(first.html(),/请交给/);
  const {html,click,events,active,table}=boot();
  click('continue');
  assert.equal(active(),true);
  events.blur();assert.match(html(),/已暂停/);
  click('resume');
  for(let i=0;i<150 && !html().includes('再来一桌');i++) {
    const has=op=>html().includes('data-do="'+op+'"');
    if(has('reveal'))click('reveal');
    else if(has('skip'))click('skip');
    else if(has('act'))click('act',html().match(/data-do="act"[^>]*data-v="(\d+)"/)[1]);
    else if(has('call'))click('call');
    else {
      assert.ok(has('hint'));
      click('hint');
      assert.doesNotMatch(html(),/data-do="confirm"[^>]*disabled/);
      click('confirm');
    }
  }
  assert.match(html(),/再来一桌/);
  const {scores,state}=table();
  assert.deepEqual(scores,state.bank);
  assert.deepEqual(scores,E.unpack(memory.get('pengyou.v1.quick')).bank);
  assert.ok(scores.some(x=>x>0));
  assert.equal(active(),false);
  click('menu');click('mode','three');click('n',6);click('humans',1);
  localStorage.setItem=()=>{throw Error('deny');};
  click('new');
  assert.match(html(),/存储不可用/);
  assert.match(html(),/6 人/);
  events.blur();click('restart');click('fresh');
  assert.equal(active(),true);
});
