'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const E=require('../release/public/gongzhu/engine.js');
const {pig:P,sheep:S,transformer:T,heart:A}=E;
const reds=E.deck.filter(E.red),all=reds.concat(P,S,T);
const score=(mode,p,s=[],others=[])=>E.score(mode,s.map(c=>({c,x:2})),[p,others,[],[]])[0].points;
function rng(seed){
  return ()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
}
function sell(g,s=[]){
  while(g.phase==='sell')E.act(g,E.legal(g).filter(c=>s.includes(c)).map(c=>[c,2]));
}
test('牌面、零分红、变压器和全亮',()=>{
  assert.deepEqual(E.keys.map(E.face),['♠Q','♦J','♣10','♥A']);
  assert.equal(score('home',[T]),50);
  assert.equal(score('home',[T],[T]),100);
  assert.equal(score('home',[T,13]),0);
  assert.equal(score('home',[T,P],[T,P]),-800);
  assert.equal(score('home',[A,24,23,22,21,13], [A]),-300);
  assert.equal(score('home',reds.slice(1)),-200);
  assert.equal(score('home',reds),200);
  assert.equal(score('home',all),800);
  assert.equal(score('home',all,E.keys),3200);
});
test('不同桌全红、满圈、倒羊、变色与整千边界',()=>{
  const p=reds.concat(P);
  assert.equal(score('home',p),100);
  assert.equal(score('go',p),300);
  assert.equal(score('pen',p),100);
  assert.equal(score('pen',p.concat(S)),400);
  assert.equal(score('home',p.concat(S)),200);
  assert.equal(score('sour',[S],[S]),-200);
  assert.equal(score('bitter',[S],[S]),-400);
  assert.equal(score('swap',[13,14,15,16]),-20);
  assert.equal(score('swap',reds),200);
  assert.equal(score('swap',[P],[],reds),100);
  assert.equal(score('swap',[S,T],[],reds),-200);
  assert.equal(score('swap',all),1000);
  const result=E.standings('swap',true,[-990,-980,0,0],[-10,-21,0,0]);
  assert.equal(result.over,true);
  assert.deepEqual(result.final,[1000,-1001,0,0]);
  assert.equal(E.standings('swap',false,[0,0,0,0],[-1000,0,0,0]).final[0],-1000);
});
test('首引、跟牌与卖牌首轮限制，单张及垫牌例外',()=>{
  const g=E.start('home',false,1,E.deck);
  assert.throws(()=>E.act(g,[[P,2]]));
  assert.throws(()=>E.act(g,[[S,4]]));
  sell(g,E.keys);
  assert.deepEqual(E.legal(g),[26]);
  E.act(g,26);
  assert.throws(()=>E.act(g,g.hands[g.turn].find(c=>E.suit(c)!==2)));
  assert.ok(E.legal(g).every(c=>E.suit(c)===2));
  const f=E.start('go',false,1,E.deck);sell(f,[P]);
  assert.equal(f.turn,0);
  f.turn=2; f.hands[2]=[P,8,20];
  assert.deepEqual(E.legal(f),[8,20]);
  f.trick=[{i:1,c:1}];assert.deepEqual(E.legal(f),[8]);
  f.hands[2]=[P,20];assert.deepEqual(E.legal(f),[P]);
  f.hands[2]=[P,8];f.trick=[{i:1,c:15}];assert.deepEqual(E.legal(f),[P,8]);
  f.tricks=[{cards:[{c:1}]}];f.trick=[];assert.deepEqual(E.legal(f),[P,8]);
  assert.equal(E.winner([{i:1,c:5},{i:2,c:25},{i:3,c:6},{i:0,c:38}]).i,3);
});
test('搭档合分、三亮自动亮及首引轮换',()=>{
  const g=E.start('team',true,2,E.deck);sell(g,[P,S,A]);
  assert.equal(g.sales.find(s=>s.auto).c,T);
  assert.equal(g.turn,0);
  assert.deepEqual(E.seats.filter(i=>E.human(g,i)),[0,2]);
  const t=E.standings('team',true,[0,0,0,0],[800,-20,200,40]);
  assert.deepEqual(t.final,[1000,20,1000,20]);assert.equal(t.over,true);
  while(g.phase==='play')E.act(g,E.legal(g)[0]);
  if(g.phase==='between'){E.next(g);sell(g);assert.equal(g.turn,1)}
});
test('明暗卖的倍率、暗牌不进入旁家视图，电脑选择只依赖可见信息',()=>{
  const g=E.start('boulder',false,1,E.deck);
  while(g.phase==='sell')E.act(g,E.legal(g).map(c=>[c,c===T?4:2]));
  assert.equal(E.values('boulder',g.sales).times,8);
  const v=E.view(g,0);
  assert.deepEqual(v.hidden,[0,1,1,0]);
  assert.ok(!v.sales.some(s=>s.c===P));
  assert.ok(!('hands' in v)&&!('decks' in v));
  [g.hands[1][0],g.hands[3][0]]=[g.hands[3][0],g.hands[1][0]];
  assert.deepEqual(v,E.view(g,0));assert.equal(E.hint(v),E.hint(E.view(g,0)));
  while(g.phase==='play')E.act(g,E.legal(g)[0]);
  assert.equal(E.view(g,-1).sales.length,4);
});
test('头张亮只见一张，立即卖四倍，等齐牌再卖两倍，同张不可重卖',()=>{
  const d=[T,P,...E.deck.filter(c=>c!==T&&c!==P)];
  const g=E.start('first',false,1,d);
  assert.deepEqual(E.view(g,0).hand,[T]);
  assert.throws(()=>E.act(g,[[T,2]]));
  E.act(g,[[T,4]]);
  for(let i=1;i<4;i++)E.act(g,[]);
  assert.equal(E.values('first',g.sales).times,8);
  assert.equal(E.view(g,0).hand.length,13);
  assert.ok(!E.legal(g).includes(T));
  E.act(g,[]);E.act(g,[[P,2]]);
  assert.equal(E.values('first',g.sales).pig,-200);
  assert.deepEqual(E.load(E.save(g)),g);
});
test('九桌随机合法牌和电脑完整对局，逐步回放，52 张守恒',()=>{
  const random=rng(293);
  for(const mode of Object.keys(E.tables))for(let k=0;k<16;k++){
    let g=E.start(mode,false,1,E.shuffled(random)),steps=0;
    while(g.phase!=='end'){
      assert.ok(++steps<=60);
      const opts=E.legal(g),v=E.view(g,g.turn);
      if(g.phase==='play'){
        assert.ok(opts.length>0);
        if(g.trick.length){
          const led=E.suit(g.trick[0].c);
          if(v.hand.some(c=>E.suit(c)===led))assert.ok(opts.every(c=>E.suit(c)===led));
        }
      }
      const a=k%2?E.hint(v):g.phase!=='play'?opts.filter(()=>random()<.5).map(c=>[c,g.phase==='first'?4:2]):opts[Math.floor(random()*opts.length)];
      E.act(g,a);
      if(steps===2||steps===26){const copy=E.load(E.save(g));assert.deepEqual(copy,g);g=copy}
    }
    assert.equal(g.tricks.length,13);
    assert.equal(new Set(g.tricks.flatMap(t=>t.cards.map(x=>x.c))).size,52);
    assert.deepEqual(g.piles.flat().sort((a,b)=>a-b),all.slice().sort((a,b)=>a-b));
    assert.deepEqual(E.load(E.save(g)),g);assert.throws(()=>E.next(g));
  }
});
test('千分场达到终点、吃猪者先引，下一副发完即存、另起一场、损坏数据',()=>{
  const random=rng(81),g=E.start('go',true,1,E.shuffled(random));
  while(g.phase!=='end'){
    assert.ok(g.history.length<60);
    if(g.phase==='between'){
      const prev=g.history.at(-1).owner;
      E.next(g,E.shuffled(random));assert.equal(g.first,prev);
      assert.deepEqual(E.load(E.save(g)),g);
    }
    E.act(g,E.hint(E.view(g,g.turn)));
  }
  assert.ok(Math.min(...g.total)<=-1000);
  assert.ok(g.history.length>1);
  assert.deepEqual(E.load(E.save(g)),g);
  const fresh=E.start(g.mode,g.long,g.humans);assert.equal(fresh.history.length,0);
  assert.deepEqual(fresh.total,[0,0,0,0]);
  const corrupt=JSON.parse(E.save(g));corrupt.actions[4]=99;
  assert.equal(E.load(JSON.stringify(corrupt)),null);
  corrupt.decks[0][0]=corrupt.decks[0][1];assert.equal(E.load(JSON.stringify(corrupt)),null);
  for(const bad of ['{','null','{}','[]'])assert.equal(E.load(bad),null);
});

// Drive the event handlers in a small Node harness. No browser, network or real timers.
const vm=require('node:vm');
const fs=require('node:fs');
function harness(block=false){
  const db=new Map(),events={},nodes={},timers=new Map();
  let id=0,activity=false;
  function node(){
    const handlers={};
    return {handlers,innerHTML:'',hidden:false,open:false,
      addEventListener(k,f){handlers[k]=f},
      querySelector(){return {}},showModal(){this.open=true},close(){this.open=false}};
  }
  for(const key of ['#app','#panel','#pause','#audio','#storage','#guide','header'])nodes[key]=node();
  const win={Gongzhu:E,ArcadeSolo:{active(a){activity=a}},addEventListener(k,f){events[k]=f}};
  const document={addEventListener(k,f){events[k]=f},querySelector:k=>nodes[k]};
  const storage={
    getItem(k){if(block)throw Error('denied');return db.get(k)??null},
    setItem(k,v){if(block)throw Error('denied');db.set(k,v)}
  };
  vm.runInNewContext(fs.readFileSync(require.resolve('../release/public/gongzhu/game.js'),'utf8'),{Cards:require('./deck-fixture.cjs')('gongzhu',win),
    window:win,document,localStorage:storage,setTimeout(f){timers.set(++id,f);return id},
    clearTimeout(k){timers.delete(k)}
  });
  const html=()=>nodes['#app'].innerHTML;
  function click(op){
    const n=nodes['#panel'].open?nodes['#panel']:nodes['#app'];
    const found=n.innerHTML.split('data-do="'+op+'"')[1];
    assert.ok(found!==undefined,op+' missing');
    assert.ok(!found.split('>')[0].includes('disabled'),op+' disabled');
    n.handlers.click({target:{closest:()=>({dataset:{do:op}})}});
  }
  function advance(){
    let steps=0;
    while(timers.size){
      const [k,f]=timers.entries().next().value;timers.delete(k);f();assert.ok(++steps<20);
    }
  }
  return {html,click,advance,events,db,nodes,playing:()=>activity};
}
test('单机菜单到结算，暂停、再战、读档与重开（无浏览器）',()=>{
  const ui=harness(),{click,advance,events,playing,html}=ui;
  assert.ok(!playing());
  click('short');assert.ok(playing());
  click('hint');click('send');events.blur();advance();assert.ok(!playing());
  click('resume');advance();events['arcade-pause']();click('menu');click('leaveMenu');click('load-short');advance();
  click('record');assert.ok(!playing());click('back');
  for(let i=0;i<13;i++){
    click('sort');click('hint');click('send');advance();
  }
  assert.ok(!playing());assert.match(html(),/再来一场/);
  click('again');events['arcade-pause']();click('restart');click('new');
  assert.equal(E.load(ui.db.get('gongzhu.v1.short')).actions.length,0);
  assert.ok(playing());
});
test('存储拒写时仍能同屏遮牌、继续和打完',()=>{
  const {click,advance,events,html,nodes}=harness(true);
  assert.ok(!nodes['#storage'].hidden);
  click('num-4');click('set-boulder');click('league');
  for(let i=0;i<56;i++){
    assert.doesNotMatch(html(),/data-do="c-/);
    click('reveal');click('hint');
    if(i===5){
      events['arcade-pause']();click('menu');click('leaveMenu');click('load-league');click('reveal');click('hint');
    }
    click('send');advance();
  }
  assert.match(html(),/下一副|再来一场/);
});
test('暂停两处离场可取消，换手保持遮牌，普通牌桌交给公共确认',()=>{
  const {click,events,nodes,html}=harness();
  const panel=nodes['#panel'];
  let intercepted=0;
  const back=()=>nodes.header.handlers.click({button:0,preventDefault(){intercepted++},
    target:{closest:s=>s.startsWith('a')?{href:'./'}:null}});
  assert.doesNotMatch(html(),/class="poster"/);
  click('num-2');click('short');back();assert.equal(intercepted,0);
  click('reveal');events.blur();back();
  assert.equal(intercepted,1);assert.match(panel.innerHTML,/确认离开/);
  panel.handlers.cancel({preventDefault(){}});
  assert.ok(!panel.open);assert.match(html(),/继续牌局/);
  click('menu');click('back');click('resume');
  assert.match(html(),/查看手牌/);assert.doesNotMatch(html(),/data-do="c-/);
});
test('局内与暂停玩法均使用统一的知道了出口，关闭后保持原状态',()=>{
  const {click,events,nodes,html,playing}=harness();
  click('short');
  for(const paused of [false,true]){
    if(paused)events['arcade-pause']();
    const before=html();
    nodes.header.handlers.click({target:{closest:()=>({dataset:{do:'help'}})}});
    const panel=nodes['#panel'];
    assert.match(panel.innerHTML,/>知道了<\/button>/);
    assert.doesNotMatch(panel.innerHTML,/返回牌局/);
    click('back');
    assert.equal(panel.open,false);
    assert.equal(playing(),!paused);
    assert.equal(html(),before);
  }
});
