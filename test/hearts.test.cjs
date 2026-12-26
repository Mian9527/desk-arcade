'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const H = require('../release/public/hearts/engine.js');

function step(g) {
  let action;
  switch(g.phase) {
    case 'pass': action=H.bot(g,0,true).cards; break;
    case 'ready': action='go'; break;
    case 'play': action=H.bot(g,g.turn).card; break;
    case 'take': action='take'; break;
    case 'round': action='next'; break;
    default: throw Error('意外阶段');
  }
  return H.act(g,action);
}
function play(g) {
  while(g.phase!=='done') {
    assert.ok(g.log.length<1088);
    step(g);
  }
  return g;
}

test('首墩、跟花、红心未破、缺门与唯一分牌例外',()=>{
  const hand=[0,11,16,23,36,39,51];
  const lead=[{id:2,card:0}];
  assert.deepEqual(H.legal(hand,[],true,false),[0]);
  assert.deepEqual(H.legal(hand.slice(1),lead,true,false),[11]);
  assert.deepEqual(H.legal(hand.slice(2),lead,true,false),[16,23]);
  assert.deepEqual(H.legal(hand.slice(4),lead,true,false),[36,39,51]);
  assert.deepEqual(H.legal(hand.slice(4),[],false,false),[36]);
  assert.deepEqual(H.legal(hand.slice(5),[],false,false),[39,51]);
  assert.deepEqual(H.legal(hand.slice(4),[],false,true),[36,39,51]);
  assert.deepEqual(H.legal(hand.slice(2),lead,false,false),hand.slice(2));
  assert.equal(H.high([...lead,{id:3,card:51},{id:0,card:10},{id:1,card:36}]).id,0);
  assert.deepEqual([35,36,37,39,51].map(H.points),[0,13,0,1,1]);
  assert.deepEqual(H.score([0,26,0,0]),[26,0,26,26]);
  assert.deepEqual(H.score([25,1,0,0]),[25,1,0,0]);
  assert.deepEqual(H.winners({phase:'done',total:[4,4,6,12]}),[0,1]);
});
test('同时传牌、拒绝重复、越界及其他人的牌，先出梅花 2',()=>{
  const g=H.start('quick',2,15), old=structuredClone(g);
  const [a,b,c]=g.hands[0];
  for(const action of [[a,a,b],[a,b,g.hands[3][0]],[a,b,55],null,'go']) {
    assert.throws(()=>H.act(g,action));
    assert.deepEqual(g,old);
  }
  H.act(g,[a,b,c]);
  assert.ok([a,b,c].every(x=>g.hands[1].includes(x) && !g.hands[0].includes(x)));
  assert.ok(g.passed[3].every(x=>g.hands[0].includes(x)));
  assert.equal(new Set(g.hands.flat()).size,52);
  step(g);
  assert.throws(()=>H.act(g,1));
  step(g);
  assert.equal(g.table[0].card,0);
});
test('公开视图隔离暗牌，强档能弃黑桃 Q、阻止全收',()=>{
  const g=H.start('match',2,42);
  step(g);step(g);step(g);
  const id=g.turn, v=H.view(g,id);
  assert.deepEqual(Object.keys(v).sort(),'broken dir first hand id passed raw seen table total voids'.split(' '));
  const other=(id+1)%4, next=(id+2)%4;
  const before=H.bot(g,id);
  [g.hands[other][0],g.hands[next][0]]=[g.hands[next][0],g.hands[other][0]];
  assert.deepEqual(v,H.view(g,id));
  assert.deepEqual(before,H.bot(g,id));
  v.first=false; v.hand=[26,36,51]; v.table=[{id:3,card:38}];
  assert.equal(H.choose(v).card,36);
  v.id=0; v.hand=[39,45]; v.table=[{id:2,card:42}]; v.raw=[0,0,13,0];
  assert.equal(H.choose(v).card,45);
});
test('三档短局与百分快局轮换，牌张守恒、得分与胜负',()=>{
  for(const level of [0,1,2]) for(const mode of ['quick','match']){
    const g=play(H.start(mode,level,777+level));
    if(mode==='quick') assert.equal(g.history.length,1);
    else {
      assert.ok(Math.max(...g.total)>=100);
      assert.deepEqual(g.history.slice(0,4).map(h=>h.dir),[1,3,2,0]);
    }
    for(const [i,h] of g.history.entries()){
      assert.equal(h.dir,[1,3,2,0][i%4]);
      assert.equal(h.tricks.length,13);
      assert.equal(h.tricks[0].cards[0].card,0);
      assert.equal(new Set(h.tricks.flatMap(t=>t.cards.map(p=>p.card))).size,52);
      assert.equal(h.raw.reduce((a,b)=>a+b),26);
      assert.deepEqual(h.delta,H.score(h.raw));
      if(i<g.history.length-1) assert.ok(Math.max(...h.total)<100);
      for(const [j,t] of h.tricks.entries()) {
        assert.equal(t.winner,H.high(t.cards).id);
        if(j) assert.equal(t.cards[0].id,h.tricks[j-1].winner);
      }
    }
    assert.ok(H.winners(g).length>0);
    assert.ok(H.winners(g).every(i=>g.total[i]===Math.min(...g.total)));
    assert.throws(()=>step(g));
    assert.throws(()=>H.act(g,'next'));
  }
});
test('各阶段读档复演、损坏拒绝与重开',()=>{
  const g=H.start('match',1,42);
  for(let i=0;i<77;i++) {
    if([0,1,2,6,30,67,68,76].includes(i)) assert.deepEqual(H.restore(JSON.parse(JSON.stringify(H.save(g)))),g);
    step(g);
  }
  const data=H.save(g);
  for(const bad of [null,{}, {...data,log:[null]}, {...data,level:4}, {...data,log:Array(1090)}, {...data,seed:-1}, {...data,mode:'<script>'}]){
    assert.throws(()=>H.restore(bad));
  }
  const resumed=H.restore(data);
  assert.deepEqual(play(g),play(resumed));
  assert.deepEqual(H.restore(H.save(g)),g);
  const fresh=H.start('match',1,43);
  assert.deepEqual(fresh.total,[0,0,0,0]);
  assert.equal(fresh.log.length,0);
  assert.notDeepEqual(H.save(fresh).seed,data.seed);
});
test('实战第 17 号牌序全收，结算只给另外三人记分',()=>{
  const g=play(H.start('quick',2,17));
  assert.deepEqual(g.raw,[0,0,0,26]);
  assert.deepEqual(g.total,[26,26,26,0]);
  assert.deepEqual(H.winners(g),[3]);
});

const fs=require('node:fs'), vm=require('node:vm'), path=require('node:path');
const root=path.join(__dirname,'../release/public/hearts');
const source=name=>fs.readFileSync(path.join(root,name),'utf8');

test('入口脚本顺序、路径、封面和 CSP 约束',()=>{
  const html=source('index.html');
  assert.match(html,/<title>红心避分<\/title>/);
  assert.match(html,/<script defer src="\/chat.js" data-chat="public" data-collapse="all"><\/script><script defer src="\/solo.js"><\/script>/);
  assert.deepEqual(Array.from(html.matchAll(/<script defer src="(.*?)"/g),m=>m[1]),['/chat.js','/solo.js','engine.js','game.js']);
  assert.doesNotMatch(html,/\son\w+=|<script\s*>|style=|<style>|https?:/i);
  assert.match(html,/href="\/"/);
  assert.doesNotMatch(source('game.js')+source('engine.js'),/\bfetch\(|WebSocket|XMLHttpRequest|https?:/);
  const cover=source('cover.svg');
  assert.match(cover,/viewBox="0 0 960 720"/);
  assert.doesNotMatch(cover,/<text|<image|<script/);
  for(const file of fs.readdirSync(root)) assert.match(file,/^[a-z]+\.(html|css|js|svg)$/);
  assert.deepEqual(Array.from(source('art.svg').matchAll(/<symbol\s+id="([^"]+)"/g),m=>m[1]).sort(),
    ['fox','hearts','heron','owl','swan']);
});

// Minimal event doubles exercise the controller without a browser, network, sound or live storage.
function controller(storage) {
  const events={}, nodes={};
  const on=(name,fn)=>{events[name]=fn;};
  const node=id=>nodes[id]??={
    innerHTML:'',hidden:true,setAttribute(){},addEventListener:on,querySelector(){return null;},
    contains(){return true;},showModal(){this.open=true;},close(){this.open=false;}
  };
  const window={addEventListener:on,ArcadeSolo:{active(value){window.active=value;}}};
  const document={querySelector:id=>id==='dialog[open]'?null:node(id),addEventListener:on};
  let pending;
  vm.runInNewContext(source('game.js'),{Cards:require('./deck-fixture.cjs')('hearts',window),
    ArcadeTable:{watch(read){window.table=read;}},
    Hearts:H,window,document,localStorage:storage,crypto:{getRandomValues(n){n[0]=81;}},
    setTimeout(fn){pending=fn;return 1;},clearTimeout(){pending=null;}
  });
  function click(id,n) {
    const html=node('#sheet').open?node('#sheet').innerHTML:node('#app').innerHTML;
    assert.ok(html.includes('data-do="'+id+'"'),id+' 缺少按钮');
    events.click({target:{closest(){return {dataset:{do:id,id:n}};}}});
  }
  return {click,events,node,window,timer:()=>pending};
}
test('事件模拟：暂停停表、提示传牌、读档、复盘、逐次跳转、整场与战绩',()=>{
  let data=null;
  const storage={getItem:()=>data,setItem:(key,str)=>{assert.equal(key,'hearts.table.v1');data=str;}};
  const read=()=>JSON.parse(data);
  let ui=controller(storage);
  ui.click('level',2);
  ui.click('match');
  assert.equal(ui.window.active,true);
  ui.click('hint');
  ui.click('pass');
  ui.click('go');
  ui.events['arcade-pause']();
  assert.equal(ui.timer(),null);
  assert.equal(ui.window.active,false);
  ui.click('menu');
  ui=controller(storage);
  ui.click('quick');
  ui.click('back');
  ui.click('resume');
  ui.events.blur();
  ui.click('back');
  ui.click('review');
  ui.click('back');
  let g=H.restore(read().slot);
  for(let i=0;i<1088 && g.phase!=='done';i++) {
    switch(g.phase){
      case 'pass':ui.click('hint');ui.click('pass');H.act(g,read().slot.log.at(-1));break;
      case 'ready':ui.click('go');step(g);break;
      case 'play':
        if(g.turn===0) {
          const card=H.bot(g,0).card;
          ui.click('card',card);H.act(g,card);break;
        }
        // falls through
      case 'take':
        assert.ok(ui.timer());
        if(i===0) {ui.timer()();step(g);}
        else {
          ui.click('skip');
          do {step(g);} while(g.phase==='take'||(g.phase==='play'&&g.turn!==0));
        }
        break;
      case 'round':ui.click('next');step(g);break;
    }
  }
  assert.equal(g.phase,'done');
  assert.deepEqual(read().slot,H.save(g));
  assert.equal(ui.window.active,false);
  ui.click('review');ui.click('prev');ui.click('more');ui.click('back');
  ui.click('menu');ui.click('stats');ui.click('back');
  ui.click('resume');ui.click('again');
  assert.equal(read().stats.match2.played,1);
  assert.equal(read().slot.log.length,0);
});
test('禁用存储或损坏 JSON 时仍可以开始新游戏',()=>{
  for(const storage of [
    {getItem(){throw Error();},setItem(){throw Error();}},
    {getItem(){return '{bad';},setItem(){}}
  ]) {
    const ui=controller(storage);
    ui.click('quick');
    ui.click('hint');ui.click('pass');ui.click('go');
    assert.equal(ui.window.active,true);
    ui.events.blur();
    assert.equal(ui.window.active,false);
  }
});
test('方向键和空格传牌，输入框、聊天、随手记保留键不触发出牌',()=>{
  let data;
  const ui=controller({getItem:()=>null,setItem:(_,str)=>{data=JSON.parse(str);}});
  ui.click('quick');
  function key(code,ignore='') {
    let prevented=false;
    ui.events.keydown({key:code,code,target:{closest:s=>ignore&&s.includes(ignore)?{}:null},
      preventDefault(){prevented=true;}});
    return prevented;
  }
  assert.equal(key('KeyB'),false);
  assert.equal(key('Space','#arcade-chat'),false);
  assert.equal(key('Enter','input'),false);
  for(let i=0;i<3;i++) {
    assert.equal(key('ArrowRight'),true);
    assert.equal(key('Space'),true);
  }
  assert.equal(key('Enter'),true);
  assert.equal(H.restore(data.slot).phase,'ready');
  key('Enter');
  assert.equal(H.restore(data.slot).phase,'play');
  key('Escape');
  assert.equal(ui.window.active,false);
  assert.equal(key('Space'),false);
});
test('换牌提示可撤回，超选保留原三张，收到的牌只读',()=>{
  const ui=controller({getItem:()=>null,setItem(){}});
  const html=()=>ui.node('#app').innerHTML;
  ui.click('quick');
  ui.click('hint');
  const ids=()=>Array.from(html().matchAll(/data-id="(\d+)" aria-label="撤回/g),m=>Number(m[1]));
  const first=ids();
  assert.equal(first.length,3);
  const extra=H.start('quick',1,81).hands[0].find(c=>!first.includes(c));
  ui.click('card',extra);
  assert.deepEqual(ids(),first);
  assert.match(ui.node('.guide p').textContent,/已选满三张/);
  ui.click('card',first[0]);
  assert.match(html(),/已选 2\/3/);
  assert.match(html(),/data-do="pass" class="gold" disabled/);
  ui.click('card',extra);
  ui.click('pass');
  assert.deepEqual(ids(),[]);
  assert.match(html(),/开始出牌/);
});

test('共享座位显示已收罚分，跨副只保留结算累计',()=>{
  for(const mode of ['quick','match']){
    const g=H.start(mode,1,81);
    const check=()=>{
      const ui=controller({getItem:()=>JSON.stringify({slot:H.save(g)}),setItem(){}});
      ui.click('resume');
      const {scores}=ui.window.table();
      for(let i=0;i<4;i++){
        const expected='本副 '+g.raw[i]+(mode==='match'?'\n累计 '+g.total[i]:'');
        assert.equal(scores(i),expected);
      }
    };
    while(!g.raw.some(Boolean)) step(g);
    assert.equal(g.phase,'play');
    check();
    if(mode==='quick')continue;
    while(g.phase!=='round') step(g);
    const settled=g.total.slice();
    step(g);
    assert.deepEqual(g.raw,[0,0,0,0]);
    check();
    while(!g.raw.some(Boolean)) step(g);
    assert.deepEqual(g.total,settled);
    check();
  }
});
