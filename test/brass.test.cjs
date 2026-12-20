'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const base=path.resolve(__dirname,'../release/public/brass');
const E=require(path.join(base,'engine.js'));
const read=name=>fs.readFileSync(path.join(base,name),'utf8');
const unit=(id,p,s=1,part=-1)=>({id,p,s,part});
const run=(g,...steps)=>steps.forEach(args=>assert.ok(E.act(g,...args),args.join(' ')));
const resume=g=>assert.deepEqual(E.restore(E.save(g)),g);
test('封装 · 资源路径、脚本顺序、标题、封面与离线边界',()=>{
  const html=read('index.html');
  assert.match(html,/<title>百械斗场<\/title>/);
  assert.match(html,/<script defer src="\/chat.js" data-chat="public" data-collapse="all"><\/script>\s*<script defer src="\/solo.js"><\/script>/);
  assert.deepEqual([...html.matchAll(/<script defer src="([^"]+)"/g)].map(m=>m[1]),['/chat.js','/solo.js','engine.js','draw.js','game.js']);
  assert.doesNotMatch(html,/\son\w+=|<script(?! defer)|https?:/);
  assert.match(html,/href="\/"/);
  for(const file of fs.readdirSync(base)){
    assert.match(file,/^[a-z]+\.(js|svg|css|html)$/);
    if(file.endsWith('.js'))assert.doesNotMatch(read(file),/\b(fetch|WebSocket|XMLHttpRequest)\b/)
  }
  assert.match(read('cover.svg'),/viewBox="0 0 1200 900"/);
  assert.doesNotMatch(read('cover.svg'),/<text|<script/)
});
test('新手开场 · 初阵、射程集火、护卫、锁定刷新、配件与利息',()=>{
  const g=E.create('league',19);
  assert.equal(E.income(g),6);
  run(g,['buy',0],['buy',1],['fit',11,0],['lock']);
  const prev=g.shop.slice();
  assert.equal(E.roster(g)[0].max,Math.round(530*1.59));
  assert.equal(E.income(g),5);
  assert.equal(E.act(g,'buy',1),false);
  run(g,['fight']);resume(g);
  assert.equal(E.act(g,'roll'),false);
  assert.equal(E.finish(g),true);
  assert.equal(E.finish(g),false);
  assert.ok(g.report.win);
  assert.equal(g.cash,10);
  resume(g);
  run(g,['next']);assert.equal(g.phase,'part');resume(g);
  run(g,['pick',1]);assert.deepEqual(g.shop,prev);assert.ok(!g.lock);
  assert.equal(g.foes.length,2);
  run(g,['focus',g.foes[0].team[0].p],['route',1]);assert.equal(g.focus,-1);
  run(g,['strip',11],['fit',11,1],['level']);
  assert.equal(g.cap,4);assert.equal(g.cash,5);
  resume(g)
});
test('替补换位与非法操作不改变进度，出售退还配件，最后一台不能卖',()=>{
  const g=E.create();
  assert.equal(E.act(g,'sell',11),false);
  run(g,['buy',0],['buy',1],['buy',2]);
  assert.equal(E.at(g,32).id,6);
  const original=E.save(g);
  for(const args of [['move',32,3],['move',32,7],['move',11,38],['move',11,-1],['fit',11,1.5],['level'],['next'],['pick',0],['buy',99],['__proto__']])assert.ok(!E.act(g,...args));
  assert.equal(E.save(g),original);
  run(g,['move',32,11],['fit',32,0],['sell',32]);
  assert.equal(E.at(g,11).id,6);assert.equal(g.cash,3);assert.deepEqual(g.bag,[1]);
  resume(g)
});
test('同星三合一可连锁，满仓仍可合成，不同型号才算羁绊',()=>{
  const g=E.create();
  g.team=[unit(1,3,2,4),unit(1,11,2,1),unit(1,19),unit(1,32,1,3),...Array.from({length:5},(_,i)=>unit(i+3,33+i))];
  assert.deepEqual(E.counts(E.on(g)),[1,0,0,0,0,1,0,0]);
  assert.ok(!E.act(g,'buy',2));
  run(g,['buy',0]);assert.equal(g.team.length,6);
  assert.deepEqual(E.at(g,3),unit(1,3,3,4));assert.deepEqual(g.bag.sort(),[1,1,3]);
  assert.equal(E.refund(g.team[0]),17)
});
test('射程内集火切换、相邻铁卫减伤与潜刃跃袭',()=>{
  const g=E.create();g.team=[unit(9,11)];
  const setup=()=>{g.foes[0]={path:0,factor:1,team:[unit(1,12),unit(7,15)]}};
  setup();
  const opener=()=>E.battle(g).events.find(e=>e.from===0&&e.type==='hit');
  assert.equal(opener().to,1);
  run(g,['focus',15]);assert.equal(opener().to,2);
  g.foes[0].team.push(unit(0,23));assert.equal(opener().value,55);
  g.team=[unit(14,0)];g.focus=-1;
  const fight=E.battle(g);
  assert.equal(E.distance(fight.frames[1][0].p,15),1);
  assert.ok(fight.events.some(e=>e.value==='跃袭'))
});
test('16 种机体的技能、充能、动画帧边界与战斗可复现',()=>{
  for(const t of E.units){
    const g=E.create();g.team=[unit(t.id,11,2,3)];
    g.foes[0]={path:0,factor:1,team:[unit(0,12,3)]};
    const result=E.battle(g);
    assert.ok(result.ticks<=360);
    assert.ok(result.events.some(e=>e.value===t.skill),t.name);
    for(const frame of result.frames)for(const x of frame)assert.ok(x.hp>=0&&Number.isFinite(x.hp)&&x.p>=0&&x.p<32&&x.energy<=3);
    if(t.id===3)assert.deepEqual(E.battle(g),result)
  }
});
test('损坏或伪造的续玩指令安全回退，重开没有继承',()=>{
  for(const s of [null,'','{}','bad','[1,"cup",1,[["finish",null,null]]]','[1,"cup",0,[["move",11,4]]]','[1,"cup",0,[["buy","1",0]]]','[1,"league",-1,[]]','[1,"league",1,[[{}]]]','[1,"cup",1,[["constructor",null,null]]]',' '.repeat(250001)])assert.equal(E.restore(s),null);
  const a=E.create('league',224);
  run(a,['buy',1],['roll']);const fresh=E.create('league',224);
  assert.equal(fresh.team.length,1);assert.equal(fresh.cash,8);assert.equal(fresh.round,1);
  assert.deepEqual(fresh.log,[]);assert.throws(()=>E.create('other'))
});
test('孤机失利，船体归零后不得再开战',()=>{
  const g=E.create();
  for(let i=0;i<6&&g.phase!=='end';i++){
    run(g,['fight']);E.finish(g);run(g,['next']);
    if(g.options.length)run(g,['pick',0])
  }
  assert.equal(g.life,0);assert.equal(g.phase,'end');
  assert.ok(!E.act(g,'fight'));resume(g)
});
// A reproducible economy strategy: expand when full and buy duplicates, then fill open spaces.
function route(mode,seed){
  const g=E.create(mode,seed),act=(...a)=>E.act(g,...a),bosses=new Set();
  run(g,['buy',0],['buy',1]);
  for(let i=0;i<24;i++){
    if(g.cash>=E.cost(g)&&E.on(g).length===g.cap)act('level');
    for(let l=0;l<6;l++){
      for(let j=0;j<4;j++)if(g.shop[j]>=0&&(g.team.length<g.cap||g.team.some(u=>u.id===g.shop[j]&&u.s<3)))act('buy',j);
      if(g.cash<7||!act('roll'))break
    }
    for(const x of g.team.filter(x=>x.p>=32))if(E.on(g).length<g.cap)for(const p of [3,27,19,10,2,0,8,1,18])if(!E.at(g,p)&&act('move',x.p,p))break;
    for(const x of E.on(g).sort((a,b)=>b.s-a.s))if(x.part===-1)act('fit',x.p,0);
    if(g.foes[0].boss>=0)bosses.add(g.foes[0].boss);
    if(g.round===4)resume(g);
    run(g,['fight']);assert.ok(E.finish(g));
    const end=g.report.end;run(g,['next']);
    if(end)break;
    if(g.phase==='plan'||g.phase==='part')act('pick',0)
  }
  assert.equal(g.phase,'end');assert.equal(g.round,E.limit(g));assert.equal(g.report.win,true);
  assert.equal(bosses.size,mode==='cup'?1:3);resume(g);
  return g
}
test('短局六轮含末轮重试，联赛十五轮三位首领均可夺冠',()=>{
  assert.ok(route('cup',13).life>0);
  assert.equal(route('league',0).mods.length,5)
});
test('Node 事件桩 · 禁写下启动、键鼠布阵、随手记暂停、战报、返回与继续',()=>{
  const listeners={},els={},active=[],storage=new Map();
  let frame,allow=false,paint=0;
  const on=(type,callback)=>{listeners[type]=callback};
  const ctx=new Proxy({createLinearGradient(){return {addColorStop(){}}}},{
    get:(o,k)=>o[k]||((...args)=>{paint++;if(args.some(x=>typeof x==='number'&&!Number.isFinite(x)))throw Error(k)})
  });
  const el=id=>els[id]??=( {hidden:false,innerHTML:'',children:[],addEventListener:on,closest:()=>null,
    getContext:()=>ctx,setPointerCapture(){},getBoundingClientRect:()=>({left:0,top:0,width:1152,height:528}),
    prepend(){},focus(){},querySelector:()=>el('action'),contains:()=>true} );
  const doc={body:{dataset:{}},hidden:false,getElementById:el,addEventListener:on,querySelectorAll:()=>[],querySelector:()=>null,createElement:()=>el('temp')};
  const env=vm.createContext({document:doc,requestAnimationFrame(fn){frame=fn},clearTimeout(){},setTimeout(){},
    window:{addEventListener:on,scrollTo(){},ArcadeSolo:{active:b=>active.push(b)}},
    localStorage:{getItem(k){return storage.get(k)},setItem(k,v){if(!allow)throw Error('disabled');assert.match(k,/^brass-/);storage.set(k,v)}}});
  for(const f of ['engine.js','draw.js','game.js'])vm.runInContext(read(f),env);
  const click=(key,i='')=>listeners.click({target:{closest:()=>({dataset:{do:key,i}})}});
  const tap=(x,y)=>{const e={pointerId:1,button:0,clientX:x,clientY:y};listeners.pointerdown(e);listeners.pointerup(e)};
  assert.match(el('menu').innerHTML,/短局锦标赛/);
  click('start','cup');assert.equal(active.at(-1),true);assert.match(el('toast').textContent,/不可用/);
  allow=true;
  listeners.keydown({code:'Digit1',key:'1',target:el('doc')});click('buy','1');
  tap(511,209);click('fit','0');frame(100);
  assert.ok(paint>100);assert.equal(E.restore(storage.get('brass-cup')).team[0].part,1);
  click('fight');frame(150);listeners['arcade-pause']();assert.equal(active.at(-1),false);
  click('close');click('speed');frame(500);frame(600);listeners.blur();click('close');
  doc.hidden=true;listeners.visibilitychange();assert.equal(active.at(-1),false);
  doc.hidden=false;click('close');click('skip');assert.equal(active.at(-1),false);assert.match(el('page').innerHTML,/伤害/);
  click('next');click('pick','0');click('pause');click('home');assert.match(el('menu').innerHTML,/续玩/);
  click('continue','cup');assert.match(el('strip').innerHTML,/第 2/);
  click('pause');click('home');click('start','league');assert.match(el('strip').innerHTML,/15 轮/);
  assert.equal(E.restore(storage.get('brass-cup')).round,2)
});
test('联赛三段金框提供不同增益，双方开局对称，短局不启用',()=>{
  assert.equal(E.sockets(E.create()),null);
  const g=E.create('league',555);
  for(let i=0;i<3;i++){
    g.round=i*5+1;
    const {home,enemy,stage}=E.sockets(g);
    assert.equal(stage,i);assert.equal(home%8+enemy%8,7);
    assert.equal(home>>3,enemy>>3);
    g.team[0].p=home;
    const roster=E.roster(g),a=roster[0],b=roster.find(x=>x.home===enemy);
    assert.equal(a.speed,i===0?1.2:1);assert.equal(a.shield,i===1?110:0);assert.equal(a.energy,i===2?2:0);
    assert.equal(b.energy,a.energy);assert.equal(b.speed,a.speed);assert.equal(b.shield,Math.round(a.shield*b.k));
    run(g,['move',home,home^1]);assert.equal(E.roster(g)[0].energy,0);assert.equal(E.roster(g)[0].speed,1);assert.equal(E.roster(g)[0].shield,0)
  }
});
test('联赛精英悬赏仅在获胜时生效，末轮须击败首领',()=>{
  for(const path of [1,2,3]){
    const g=E.create('league',77);
    g.life=3;g.foes[0].path=path;g.team=[unit(9,11,3,3),unit(5,19,3,3)];
    run(g,['fight']);E.finish(g);assert.ok(g.report.win);
    assert.equal(g.report.gain,path===1?11:7);assert.equal(g.bag.length,path===2?2:1);
    assert.equal(g.life,path===3?4:3)
  }
  const g=E.create();g.round=6;g.foes[0].factor=10;
  run(g,['fight']);E.finish(g);assert.equal(g.report.win,false);assert.equal(g.report.end,false);
  run(g,['next']);assert.equal(g.phase,'prep');assert.equal(g.round,6);assert.ok(g.foes[0].boss>=0)
});
