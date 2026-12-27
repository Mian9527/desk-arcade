'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const T = require('../release/public/tavli/engine.js');

function pos(map,dice=[3,1],turn=0,bar=[0,0]) {
  const g=T.create('match',3);
  const cells=Array(25).fill(0);
  Object.assign(cells,map);
  const off=[1,-1].map((s,p)=>15-bar[p]-cells.reduce((sum,n)=>sum+Math.max(s*n,0),0));
  Object.assign(g,{board:{cells,bar,off},turn,dice,phase:'move',ply:1});
  assert.ok(T.validBoard(g.board));
  return g;
}
function throwDice(g,a,b) {
  const dice=[a,b];
  return T.roll(g,()=>(dice.shift()-.5)/6);
}
function play(g,from,to,d) {
  assert.ok(T.move(g,{from,to,d}));
  assert.ok(T.validBoard(g.board));
}
function roundtrip(g) {assert.deepEqual(T.restore(JSON.stringify(g)),g);}
function rng(seed) {return ()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);}

test('双陆棋 · 标准阵型与镜像冲刺，争先同点重掷，按教学筑墙并分步撤销',()=>{
  const g=T.create('classic');
  assert.equal(T.pip(g.board,0),167);
  assert.equal(T.pip(g.board,1),167);
  const short=T.create();
  assert.deepEqual(short.board.off,[9,9]);
  assert.equal(T.pip(short.board,1),43);
  for(const b of [short.board,g.board]) for(let i=1;i<=24;i++)assert.equal(b.cells[i]+b.cells[25-i],0);
  assert.equal(throwDice(g,5,5),false);
  assert.equal(g.phase,'start');
  assert.ok(throwDice(g,3,1));assert.equal(g.turn,0);
  assert.ok(!T.commit(g));assert.ok(!throwDice(g,6,6));
  assert.ok(!T.move(g,{from:13,to:12,d:1}));
  play(g,8,5,3);roundtrip(g);
  play(g,6,5,1);assert.equal(g.board.cells[5],2);
  roundtrip(g);
  assert.ok(T.undo(g));assert.equal(g.board.cells[5],1);
  assert.ok(T.undo(g));assert.deepEqual(g.board,T.setup('classic'));
  assert.ok(!T.undo(g));assert.ok(throwDice(short,1,5));assert.equal(short.turn,1);
});

test('双陆棋 · 不许提前结束，能用两骰时须先用小骰，否则大骰优先',()=>{
  const two=pos({4:1,20:-1},[4,2]);
  assert.equal(T.diceRule(two),'both');
  assert.deepEqual(T.options(two),[{from:4,to:2,d:2,hit:false}]);
  play(two,4,2,2);assert.equal(T.commit(two),false);
  play(two,2,0,4);assert.ok(T.commit(two));assert.equal(two.result.points,1);
  const one=pos({1:1,20:-1},[2,6]);
  assert.equal(T.diceRule(one),'higher');
  assert.deepEqual(T.options(one).map(m=>m.d),[6]);
  const blocked=pos({7:1,3:-2},[1,3]);
  assert.deepEqual(T.options(blocked).map(m=>m.d),[3]);
});

// Independent oracle: keep a list of distances for our men, and a list of
// the opponent's positions in that same coordinate system. Try each full
// permutation of the dice without pruning transpositions or using engine moves.
function reference(g) {
  const own=Array(g.board.bar[g.turn]).fill(25), foe=[];
  for(let i=1;i<=24;i++) {
    const n=g.board.cells[i]*(g.turn?-1:1);
    for(let k=0;k<Math.abs(n);k++)(n>0?own:foe).push(g.turn?25-i:i);
  }
  const point=i=>i===25||i===0||!g.turn?i:25-i;
  const lines=[];
  function search(men,enemy,ds,seq) {
    const far=Math.max(0,...men), d=ds[0];
    let advanced=false;
    if(d)for(const source of new Set(men)) {
      if(far===25&&source!==25)continue;
      const dest=Math.max(0,source-d);
      if(!dest&&(far>6||d>source&&source<far))continue;
      const occupied=enemy.filter(x=>x===dest).length;
      if(occupied>=2)continue;
      advanced=true;
      const next=men.slice();next.splice(next.indexOf(source),1);
      if(dest)next.push(dest);
      search(next,enemy.filter(x=>x!==dest),ds.slice(1),[...seq,
        [point(source),point(dest),d,occupied===1].join('/')]);
    }
    if(!advanced&&seq.length)lines.push(seq);
  }
  search(own,foe,g.dice,[]);
  if(g.dice.length===2)search(own,foe,g.dice.slice().reverse(),[]);
  const n=lines.reduce((best,l)=>Math.max(best,l.length),0);
  const high=lines.reduce((best,l)=>Math.max(best,+l[0].split('/')[2]),0);
  return {n,first:new Set(lines.filter(l=>l.length===n&&(n>1||+l[0].split('/')[2]===high)).map(l=>l[0]))};
}
test('双陆棋 · 独立枚举核对 6 种局面、双方方向各 21 种骰面组合及电脑整手',()=>{
  const boards=[T.setup('classic'),T.setup('sprint'),
    pos({1:-1,3:-2,7:2,9:-1,12:1,20:2,21:-1,23:-2,24:-1},[],0,[1,2]).board,
    pos({4:1,5:1,6:1,19:-2,22:-1,24:-1}).board,
    pos({2:1,7:1,8:1,15:-1,18:-1,22:-1}).board,
    pos({1:2,2:2,3:2,4:2,5:2,6:2,19:-2,20:-2,21:-2,22:-2,23:-2,24:-2},[],0,[1,1]).board];
  for(const board of boards)for(let turn=0;turn<=1;turn++)for(let a=1;a<=6;a++)for(let b=a;b<=6;b++){
    const dice=a===b?[a,a,a,a]:[a,b];
    const g={...T.create('match',3),board,dice,turn,phase:'move',ply:2};
    const expected=reference(g);
    const actual=new Set(T.options(g).map(m=>[m.from,m.to,m.d,m.hit].join('/')));
    assert.deepEqual(actual,expected.first,JSON.stringify({board,turn,dice}));
    const steps=T.plan(g);
    assert.equal(steps.length,expected.n);
    for(const m of steps)assert.ok(T.move(g,m));
    assert.ok(T.validBoard(g.board));
    assert.ok(T.commit(g));
  }
});

test('双陆棋 · 新旧冲刺开局保留 43 点余距，旧档首手中途仍可撤销',()=>{
  const old=T.create('sprint');
  old.board=T.setup('sprint',true);
  assert.notDeepEqual(old.board,T.setup('sprint'));
  assert.equal(T.pip(old.board,0),43);roundtrip(old);
  throwDice(old,3,1);play(old,17,14,3);roundtrip(old);
  const restored=T.restore(JSON.stringify(old));
  assert.ok(T.undo(restored));assert.deepEqual(restored.board,T.setup('sprint',true));
  const fresh=T.create('sprint');
  throwDice(fresh,3,1);play(fresh,14,11,3);assert.equal(fresh.board.bar[1],1);roundtrip(fresh);
});

test('双陆棋 · 关键开局筑墙与 6、5 后排脱险，高手不读取后续随机数',()=>{
  for(const [a,b,point] of [[3,1,5],[4,2,4],[5,3,3],[6,1,7],[6,5,13]]) {
    const g=T.create('classic',3);throwDice(g,a,b);
    for(const m of T.plan(g,3,()=>assert.fail('高手不应提前读取随机数')))assert.ok(T.move(g,m));
    assert.equal(g.board.cells[point],point===13?6:2);
    if(point===13)assert.equal(g.board.cells[24],1);
  }
});

test('双陆棋 · 小残局按有序骰面概率求解，择优留点并考虑翻倍得失',()=>{
  const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-10,a+' vs '+b);
  for(const [distance,rolls] of [[1,36],[3,36],[4,34],[5,31],[6,27]]) {
    near(T.raceChance(pos({[distance]:1,24:-1}).board,0),rolls/36);
    near(T.raceChance(pos({[25-distance]:-1,1:1}).board,1),rolls/36);
  }
  near(T.raceChance(pos({1:3,24:-3}).board,0),31/36);
  assert.equal(T.raceChance(T.setup('classic'),0),null);
  const g=pos({4:1,5:1,6:1,24:-3},[4,1]);
  for(const m of T.plan(g))assert.ok(T.move(g,m));
  // The same pip total can leave 5+5 or 4+6. The latter has more ways out.
  assert.equal(g.board.cells[4],1);assert.equal(g.board.cells[6],1);
  assert.ok(T.raceChance(g.board,1)<T.raceChance(pos({5:2,24:-3}).board,1));
  const sure=pos({1:1,24:-1},[]);sure.phase='roll';
  assert.ok(T.cubeDecision(sure));T.offer(sure);
  assert.equal(T.cubeDecision(sure),false);
  sure.score=[4,1];sure.used=true;
  assert.ok(T.cubeDecision(sure),'拒绝将立刻输掉计分赛时应接受');
  const gammon=pos({1:1,17:-15},[]);gammon.phase='roll';
  assert.equal(T.cubeDecision(gammon),false);
  const behind=pos({1:3,24:-1},[]);behind.phase='roll';
  assert.ok(!T.cubeDecision(behind));T.offer(behind);assert.ok(T.cubeDecision(behind));
});

test('双陆棋 · 双数最多四步，无法用尽时允许少走',()=>{
  const g=pos({20:1,24:-1});g.phase='roll';g.dice=[];
  throwDice(g,3,3);
  for(let i=20;i>8;i-=3)play(g,i,i-3,3);
  assert.ok(!T.options(g).length);
  roundtrip(g);
  assert.ok(T.commit(g));assert.equal(g.turn,1);
  const limited=pos({5:1,2:-2},[1,1,1,1]);
  play(limited,5,4,1);play(limited,4,3,1);
  assert.ok(T.commit(limited));
});

test('双陆棋 · 击打与中栏优先、封门、双方入场方向和撤销',()=>{
  const g=pos({24:-1,23:-2,7:1},[1,2],0,[1,0]);
  assert.deepEqual(T.options(g),[{from:25,to:24,d:1,hit:true}]);
  play(g,25,24,1);assert.deepEqual(g.board.bar,[0,1]);roundtrip(g);
  assert.ok(T.undo(g));assert.equal(g.board.cells[24],-1);
  play(g,25,24,1);play(g,7,5,2);assert.ok(T.commit(g));
  throwDice(g,5,2);assert.ok(T.options(g).every(m=>m.from===25));
  play(g,25,5,5);assert.deepEqual(g.board.bar,[1,0]);
  const sealed=pos({24:-2,19:-2,6:2},[6,1],0,[1,0]);
  assert.deepEqual(T.options(sealed),[]);assert.ok(T.commit(sealed));
  const two=pos({1:-1,12:1},[1,2],1,[0,2]);
  play(two,25,1,1);assert.ok(T.options(two).every(m=>m.from===25));
});

test('双陆棋 · 全回家、精确与超点移出、蓝方反向移出',()=>{
  const g=pos({7:1,2:1,12:-1},[2,1]);
  assert.ok(!T.options(g).some(m=>m.to===0));
  play(g,7,6,1);play(g,2,0,2);
  const over=pos({4:1,2:1,10:-1},[6,5]);
  assert.ok(T.options(over).every(m=>m.from===4&&m.to===0));
  const blue=pos({24:-1,22:-1,2:1},[1,3],1);
  play(blue,24,0,1);play(blue,22,0,3);
  assert.ok(T.commit(blue));assert.equal(blue.result.winner,1);
});

test('双陆棋 · 普通胜、双胜、三胜、中栏与倍数相乘',()=>{
  for(const [map,bar,factor] of [[{20:-14},0,1],[{20:-15},0,2],[{5:-1,20:-14},0,3],[{20:-14},1,3]]) {
    const g=pos({1:1,...map},[1,2],0,[0,bar]);
    g.cube=2;g.owner=1;
    play(g,1,0,2);assert.ok(T.commit(g));
    assert.equal(g.result.points,factor*2);roundtrip(g);
    assert.equal(T.next(g),factor<3);
    if(factor<3) {assert.equal(g.cube,1);assert.equal(g.owner,-1);roundtrip(g);}
  }
});

test('双陆棋 · 方块所有权、拒绝付原分、赛点禁倍仅一局、重开',()=>{
  const g=T.create('match',0,true);assert.ok(!T.offer(g));
  g.phase='roll';g.ply=2;
  assert.ok(T.offer(g));roundtrip(g);assert.ok(!throwDice(g,1,2));
  T.answer(g,true);assert.equal(g.owner,1);assert.ok(!T.offer(g));
  g.turn=1;assert.ok(T.offer(g));T.answer(g,true);
  assert.equal(g.cube,4);g.turn=0;T.offer(g);T.answer(g,false);
  assert.deepEqual(g.score,[4,0]);roundtrip(g);
  assert.ok(T.next(g));assert.equal(g.crawford,true);
  g.phase='roll';g.ply=2;
  assert.ok(!T.offer(g));
  Object.assign(g,{board:pos({24:-1,2:1}).board,dice:[2,1],phase:'move',turn:1});
  play(g,24,0,2);T.commit(g);assert.ok(T.next(g));
  assert.deepEqual(g.score,[4,1]);assert.ok(!g.crawford);roundtrip(g);
  g.phase='roll';g.ply=2;assert.ok(T.offer(g));T.answer(g,false);
  assert.equal(g.score[0],5);assert.ok(!T.next(g));roundtrip(g);
  const fresh=T.create(g.mode,g.level,g.enabled);assert.deepEqual(fresh.score,[0,0]);
  for(const m of ['classic','match','sprint']) {
    const h=T.create(m,1,false);h.phase='roll';assert.ok(!T.canDouble(h));
  }
});

test('双陆棋 · 拒绝损坏存档，含伪造的走子历史与越界值',()=>{
  const g=T.create('match',3);throwDice(g,3,1);play(g,8,5,3);
  for(const mutate of [
    s=>s.board.cells[2]=99,s=>s.level=6,s=>s.mode='invalid',s=>s.turn=2,
    s=>s.history[0].move.to=2,s=>s.dice=[1,1],s=>s.owner=1,s=>s.board.bar[0]=-1,
    s=>s.dice=[7,1],s=>s.phase='end',s=>s.version=0,s=>s.history[0].board.cells[1]=0,
    s=>delete s.level,s=>delete s.mode
  ]) {
    const bad=structuredClone(g);mutate(bad);
    assert.equal(T.restore(JSON.stringify(bad)),null);
  }
  for(const raw of ['null','[]','{','x'.repeat(13000)])assert.equal(T.restore(raw),null);
  roundtrip(g);
});

test('双陆棋 · 三档电脑在固定种子的三种赛制都能合法完赛，定期存档复盘',()=>{
  for(const [i,mode] of ['sprint','classic','match'].entries()) {
    const rand=rng(607+i);let g=T.create(mode,i+1,true),count=0;
    for(;count<3000;count++) {
      if(count%13===0) {roundtrip(g);g=T.restore(JSON.stringify(g));}
      if(g.phase==='move') {
        const m=T.choose(g,g.level,rand);
        assert.ok(m?T.move(g,m):T.commit(g));
      } else if(g.phase==='end') {
        if(!T.next(g))break;
      } else if(g.phase==='offer') T.answer(g,T.cubeDecision(g,g.level,rand));
      else if(T.canDouble(g)&&T.cubeDecision(g,g.level,rand))T.offer(g);
      else T.roll(g,rand);
      assert.ok(T.validBoard(g.board));
    }
    assert.ok(count<3000);assert.equal(g.phase,'end');
    assert.ok(Math.max(...g.score)>=g.goal);roundtrip(g);
  }
});

test('双陆棋 · 页面本地路径、共享脚本顺序及资源限制',()=>{
  const root=path.resolve(__dirname,'../release/public/tavli');
  const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
  assert.match(html,/<title>双陆棋<\/title>/);
  assert.match(html,/<a href="\/"/);
  assert.doesNotMatch(html,/\son\w+=|<script(?! defer)|https?:\/\//i);
  const scripts=[...html.matchAll(/<script defer src="([^"]+)"[^>]*><\/script>/g)].map(m=>m[1]);
  assert.deepEqual(scripts,['/chat.js','/solo.js','engine.js','board.js','game.js']);
  for(const file of fs.readdirSync(root)) {
    assert.match(file,/^[a-z]+\.(?:css|js|html|svg)$/);
    const source=fs.readFileSync(path.join(root,file),'utf8');
    if(file.endsWith('.js')) {
      new vm.Script(source);assert.doesNotMatch(source,/\b(?:fetch|WebSocket|XMLHttpRequest|eval)\b/);
    }
    if(file.endsWith('.svg')) assert.doesNotMatch(source,/<(?:image|text|script)\b/i);
  }
});

// Run the actual controller against inert elements. This checks its callbacks,
// timers and persistence without a browser, network or real player storage.
function controller(blocked=false,saves=[]) {
  const root=path.resolve(__dirname,'../release/public/tavli');
  const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
  const elements=new Map(), data=new Map(), timers=new Map(), events={}, frames=new Map();
  for(const g of saves)data.set('tavli.1.'+g.mode,JSON.stringify(g));
  const noop=()=>{};
  const labels=[], delays=[];
  const ctx=new Proxy({fillText:(...args)=>labels.push(args)}, {get:(t,key)=>key==='createLinearGradient'||key==='createRadialGradient'?()=>({addColorStop:noop}):t[key]||noop});
  function element(dataset={}) {
    const sub={};
    return {dataset,children:[],classList:{remove:noop,toggle:noop},
      click(){if(!this.disabled)this.onclick();},
      showModal(){this.open=true;},close(){this.open=false;},
      getContext:()=>ctx,focus:noop,setAttribute:noop,closest:()=>null,
      append(el){this.children.push(el);},replaceChildren(){this.children=[];},
      querySelector(k){return sub[k]??=element();},
      addEventListener(event,fn){this[event]=fn;},
      setPointerCapture:noop,getBoundingClientRect:()=>({left:0,top:0,width:1200,height:880})};
  }
  for(const [,id] of html.matchAll(/ id="([^"]+)"/g))elements.set('#'+id,element());
  for(const key of ['canvas','#notice h2','#notice p'])elements.set(key,element());
  const groups={
    '[data-mode]':['sprint','classic','match'].map(mode=>element({mode})),
    '[data-level]':[1,2,3,0].map(level=>element({level})),
    '#players div':[element(),element()]
  };
  const $=k=>elements.get(k);
  let active=false,id=0;
  const dice=[.4,.05,.23,.62];
  const context=vm.createContext({
    document:{querySelector:$,querySelectorAll:k=>groups[k],createElement:()=>element(),addEventListener:noop},
    window:{addEventListener:(k,f)=>{events[k]=f;},ArcadeSolo:{active:v=>{active=v;}}},
    localStorage:{
      setItem(k,v){if(blocked)throw Error();data.set(k,v);},
      getItem(k){if(blocked)throw Error();return data.get(k)??null;},
      removeItem(k){data.delete(k);}
    },
    Math:Object.assign(Object.create(Math),{random:()=>dice.shift()??.31}),
    performance:{now:()=>0},matchMedia:()=>({matches:false}),
    requestAnimationFrame:f=>{frames.set(++id,f);return id;},
    cancelAnimationFrame:k=>frames.delete(k),
    setTimeout:(f,ms)=>{delays.push(ms);timers.set(++id,f);return id;},clearTimeout:k=>timers.delete(k)
  });
  for(const file of ['engine','board','game'])vm.runInContext(fs.readFileSync(path.join(root,file+'.js'),'utf8'),context);
  function flush(map,time) {
    const jobs=[...map.values()];map.clear();
    jobs.forEach(job=>job(time));
  }
  return {$,events,groups,labels,delays,doc:context.document,active:()=>active,flush:()=>{flush(frames,60);flush(frames,500);},
    ai:()=>flush(timers),save:k=>T.restore(data.get('tavli.1.'+k))};
}

test('双陆棋 · 模拟桌面选子、提示、撤销、暂停续玩，暂停时电脑不再走棋',()=>{
  const {$,events,groups,active,flush,ai,save}=controller();
  assert.ok(!active());
  groups['[data-mode]'][1].click();
  assert.ok(active());$('#primary').click();flush();
  const canvas=$('canvas');
  function tap(x,y){
    const e={clientX:x,clientY:y,isPrimary:true,pointerId:1,button:0};
    canvas.pointerdown(e);canvas.pointerup(e);
  }
  tap(418,783);tap(750,770);flush();
  assert.equal(save('classic').board.cells[5],1);
  $('#undo').click();assert.equal(save('classic').history.length,0);
  $('#hint').click();assert.match($('#message').textContent,/建议/);
  tap(418,783);
  if(!$('#message').textContent.includes('已选'))tap(418,783);
  tap(750,770);flush();tap(666,790);tap(750,710);flush();
  assert.equal(save('classic').board.cells[5],2);
  $('#primary').click();events['arcade-pause']();ai();
  assert.ok(!active());assert.equal(save('classic').phase,'roll');
  $('#responses').children[1].click();$('#resume').click();
  assert.ok(active());ai();flush();assert.equal(save('classic').phase,'move');
  events.blur();assert.ok(!active());$('#responses').children[0].click();
  assert.ok(active());
});

test('双陆棋 · 禁止存储时同屏模式仍能掷骰、暂停、回菜单继续和重开',()=>{
  const {$,groups,flush,active}=controller(true);
  assert.ok(!$('#warning').hidden);
  groups['[data-level]'][3].click();groups['[data-mode]'][0].click();
  $('#primary').click();flush();$('#pause').click();$('#responses').children[1].click();
  assert.ok(!$('#resume').hidden);$('#resume').click();assert.ok(active());
  assert.equal($('#title').textContent,'琥珀走棋');
  $('#pause').click();$('#responses').children[2].click();$('#responses').children[1].click();
  assert.equal($('#primary').textContent,'掷骰争先');
});

test('双陆棋 · 同屏键盘走完短局，结算退出活跃状态，再来一场恢复初始阵型',()=>{
  const {$,groups,events,flush,active,save}=controller();
  const press=key=>events.keydown({target:$('canvas'),code:key,key,preventDefault(){}});
  groups['[data-level]'][3].click();groups['[data-mode]'][0].click();
  for(let n=0;n<120&&active();n++) {
    if(!$('#primary').disabled)press('Space');
    else {
      press('KeyH');press('ArrowRight');press('Enter');
    }
    flush();
  }
  assert.ok(!active());assert.match($('#title').textContent,/获胜/);
  assert.equal(save('sprint'),null);assert.equal($('#primary').textContent,'再来一场');
  $('#primary').click();assert.ok(active());assert.deepEqual(save('sprint').board,T.setup('sprint'));
});

test('双陆棋 · 两骰皆可移出时按钮可指定点数，拖离棋盘或对方托盘不会误落子',()=>{
  const g=pos({4:1,2:1,19:-1},[4,6]);g.level=0;
  const {$,events,flush,save,labels}=controller(false,[g]);
  $('#resume').click();
  const c=$('canvas'),pointer=(x,y)=>({clientX:x,clientY:y,isPrimary:true,pointerId:1,button:0});
  const drag=(x,y)=>{
    c.pointerdown(pointer(834,760));c.pointermove(pointer(x,y));flush();c.pointerup(pointer(x,y));flush();
  };
  assert.equal($('#choices').children.length,2);
  assert.match($('#choices').children[0].textContent,/6 点/);
  assert.ok(labels.some(([n,x,y])=>n===6&&x===1159&&y===499));
  drag(1280,760);drag(1159,120);assert.equal(save('match').history.length,0);
  drag(1159,760);
  assert.equal(save('match').history[0].move.d,6);
  $('#undo').click();$('#choices').children[1].click();flush();
  assert.equal(save('match').history[0].move.d,4);
  $('#undo').click();
  events.keydown({target:c,code:'Digit4',key:'4',preventDefault(){}});
  flush();assert.equal(save('match').history[0].move.d,4);
  $('#undo').click();
  for(const code of ['KeyH','Enter'])events.keydown({target:c,code,key:code,preventDefault(){}});
  assert.equal($('#title').textContent,'琥珀走棋');
  assert.equal($('#primary').textContent,'落子中…');
  flush();assert.equal(save('match').history[0].move.d,6);
});

test('双陆棋 · 聊天暂停保留输入焦点，翻倍拒绝可取消，确认后按原分结算',()=>{
  const g=T.create('match',0);g.ply=2;g.phase='roll';
  const {$,events,doc,active,save}=controller(false,[g]);
  $('#resume').click();doc.activeElement={id:'arcade-chat'};events['arcade-pause']();
  assert.ok(!active());assert.ok(!$('#popup').open);assert.ok(!$('#chatpause').hidden);
  doc.activeElement=null;$('#back').click();assert.ok(active());
  $('#double').click();assert.equal(save('match').phase,'offer');
  $('#double').click();assert.ok(!active());assert.ok($('#popup').open);
  $('#responses').children[0].click();assert.equal(save('match').phase,'offer');assert.ok(active());
  $('#double').click();$('#responses').children[1].click();
  assert.deepEqual(save('match').score,[1,0]);assert.ok(!active());
  assert.equal($('#primary').textContent,'进入下一局');
  $('#primary').click();assert.ok(active());assert.equal(save('match').round,2);
});

test('双陆棋 · 常速和快走途中暂停再恢复，走法与局分保持一致',()=>{
  const g=pos({24:-1,22:-1,2:1},[3,1],1);
  const normal=controller(false,[g]),quick=controller(false,[g]);
  for(const c of [normal,quick])c.$('#resume').click();
  quick.$('#speed').click();
  assert.equal(quick.$('#speed').textContent,'电脑快走');
  assert.ok(quick.delays.at(-1)<normal.delays.at(-1));
  normal.ai();quick.ai();
  quick.events.blur();quick.flush();quick.ai();
  assert.ok(!quick.active());assert.equal(quick.save('match').history.length,1);
  normal.flush();assert.deepEqual(normal.save('match'),quick.save('match'));
  quick.$('#responses').children[0].click();
  for(const c of [normal,quick]) {
    c.ai();c.flush();assert.equal(c.save('match').board.off[1],15);
    c.ai();assert.ok(!c.active());assert.deepEqual(c.save('match').score,[0,1]);
  }
  assert.deepEqual(normal.save('match'),quick.save('match'));
});
test('双陆棋 · 局内玩法关闭后继续，返回上一级可取消且保留同屏棋局',()=>{
  const {$,groups,active,save}=controller();
  groups['[data-level]'][3].click();
  groups['[data-mode]'][0].click();
  const before=save('sprint');
  $('#help').click();
  assert.ok(!active());
  $('#responses').children[0].click();
  assert.ok(active());
  let blocked=false;
  $('#parent').onclick({preventDefault(){blocked=true;}});
  assert.ok(blocked&&!active());
  assert.match($('#notice p').textContent,/进度/);
  $('#responses').children[0].click();
  assert.ok(active());
  assert.deepEqual(save('sprint'),before);
});
