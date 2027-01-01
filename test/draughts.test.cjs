'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const E=require('../release/public/draughts/engine.js');
const M=require('../release/public/draughts/match.js');
const root=path.resolve(__dirname,'../release/public/draughts');
const paths=s=>s.legal.map(m=>m.path.map(i=>E.names[i]).join(' '));
const play=(s,line)=>E.next(s,s.legal[paths(s).indexOf(line)]);
const pos=(spec,side)=>E.state(E.layout(spec),side);
const taps=(g,line)=>line.split(' ').forEach(c=>assert.ok(M.tap(g,E.idx(c)),c));
const json=v=>JSON.parse(JSON.stringify(v));
const rng=seed=>()=>((seed=seed*16807%2147483647)/2147483647);

test('32 dark squares, starting moves, men cannot retreat or capture backwards',()=>{
  assert.equal(E.names.length,32);
  assert.equal(E.idx('b1'),-1);
  assert.deepEqual(paths(E.state()),['a3 b4','c3 b4','c3 d4','e3 d4','e3 f4','g3 f4','g3 h4']);
  assert.deepEqual(paths(pos('rc3 wb2')),['c3 b4','c3 d4']);
  assert.deepEqual(paths(pos('rc3 wb2','w')),['b2 a1','b2 c1']);
  assert.deepEqual(paths(pos('Rc3 wb2')),['c3 a1']);
  assert.deepEqual(paths(pos('rc3 Wb2','w')),['b2 d4']);
  assert.throws(()=>E.layout('rb1'));
  assert.throws(()=>E.layout('ra1 wa1'));
});

test('capture is compulsory, short and long routes legal, promotion cuts off the reverse jump',()=>{
  const s=pos('rc3 wd4 wf6 wb4 re1');
  assert.deepEqual(paths(s),['c3 a5','c3 e5 g7']);
  assert.equal(play(s,'c3 e5 g7').board,E.layout('rg7 wb4 re1'));
  const crown=pos('rb6 wc7 we7');
  assert.deepEqual(paths(crown),['b6 d8']);
  assert.equal(play(crown,'b6 d8').board,E.layout('Rd8 we7'));
  assert.equal(crown.legal[0].crown,true);
  assert.deepEqual(paths(pos('wa3 rb2 rd2','w')),['a3 c1']);
  assert.deepEqual(paths(pos('Rb6 wc7 we7')),['b6 d8 f6']);
  assert.throws(()=>E.next(s,{...s.legal[0]}));
});

test('unable to move loses, repetition is side-sensitive and progress resets the draw clock',()=>{
  assert.equal(pos('ra1 rc1 wb2','w').winner,'r');
  assert.equal(pos('Wb2','r').winner,'w');
  let s=pos('Ra1 Wh8');
  for(let i=0;i<2;i++){
    for(const line of ['a1 b2','h8 g7','b2 a1','g7 h8'])s=play(s,line);
    assert.equal(s.winner,i?'draw':null);
  }
  assert.equal(s.reason,'repeat');
  const quiet=play({...pos('Ra1 Wh8'),quiet:79},'a1 b2');
  assert.equal(quiet.reason,'quiet');assert.equal(quiet.winner,'draw');
  assert.equal(play({...pos('ra1 Wh8'),quiet:79},'a1 b2').quiet,0);
  assert.equal(play({...pos('Ra1 wb2 Wh8'),quiet:79},'a1 c3').trail.length,1);
});

test('partial jump can be saved, undone, branched, and reloaded with no double move',()=>{
  let g=M.create('rush');
  taps(g,'c3 e5');
  assert.equal(M.options(g).length,2);
  assert.equal(M.tap(g,E.idx('f4')),false);
  const restored=M.restore(json(M.pack(g)),'rush');
  assert.ok(M.undo(g));assert.equal(g.part.length,1);
  assert.equal(M.undo(g),false);assert.deepEqual(g.part,[E.idx('c3')]);
  g=restored;
  assert.equal(E.partial(M.current(g).board,M.options(g)[0],1),E.layout('re5 Rf4 wd6 wf6'));
  taps(g,'c7');assert.equal(M.human(g),false);
  assert.equal(M.tap(g,E.idx('f6')),false);
  M.commit(g,M.recommend(g));
  assert.equal(M.current(g).side,'r');
  assert.ok(M.undo(g));assert.equal(g.log.length,0);
  taps(g,'c3 e5 c7');
  M.commit(g,M.recommend(g));
  taps(g,'f4 d6');
  assert.equal(M.result(g),'r');assert.equal(M.undo(g),false);
  assert.equal(M.result(M.restore(json(M.pack(g)),'rush')),'r');
  assert.equal(M.create('rush').part.length,0);
  assert.equal(M.create('rush').log.length,0);
});

test('red loses on move budget, failed line cannot be presented as forced win',()=>{
  const g=M.create('rush');
  taps(g,'c3 e5 g7');
  M.commit(g,M.recommend(g));
  assert.equal(M.recommend(g,true),null);
  M.commit(g,M.current(g).legal[0]);
  assert.equal(M.result(g),'limit');
  assert.equal(M.human(g),false);
  assert.equal(M.recommend(g),null);
  assert.throws(()=>M.commit(g,M.current(g).legal[0]));
});

test('all 15 authored positions have verified solutions against every legal reply',()=>{
  assert.equal(M.problems.length,12);
  assert.equal(M.rushes.length,3);
  for(const [mode,list] of [['rush',M.rushes],['problem',M.problems]])for(let i=0;i<list.length;i++){
    const g=M.create(mode,i),s=M.current(g),ply=g.cfg.limit*2-1;
    const winners=s.legal.filter(m=>E.force(E.next(s,m),ply-1).win);
    assert.equal(winners.length,g.cfg.title==='绕月'?2:1,g.cfg.title);
    assert.equal(E.force(s,ply-1).win,false,g.cfg.title);
    while(!M.result(g)){
      const m=M.recommend(g,M.human(g),rng(91));
      assert.ok(m,g.cfg.title);
      if(M.human(g)) taps(g,m.path.map(x=>E.names[x]).join(' '));
      else M.commit(g,m);
    }
    assert.equal(M.result(g),'r',g.cfg.title);
    if(g.cfg.title==='绕月')assert.equal(g.log[0].taken.length,5);
  }
});

test('solo AI at all levels plays legal moves, same-screen undo and white-seat undo respect turn order',()=>{
  const s=E.state();
  for(let i=0;i<4;i++){
    assert.ok(s.legal.includes(E.choose(s,i,'guard',rng(71))));
    const tactical=pos('Rc3 wd4 wf4 wf2 wd2 wb4');
    assert.equal(E.choose(tactical,i,'race',rng(96)).taken.length,5);
  }
  const g=M.create('solo',4);
  assert.equal(M.human(g),false);M.commit(g,M.recommend(g,false,rng(20)));assert.equal(M.undo(g),false);
  M.commit(g,M.current(g).legal[0]);assert.ok(M.undo(g));assert.equal(g.log.length,1);
  const d=M.create('duo');
  taps(d,'c3 d4 b6 c5');assert.ok(M.undo(d));assert.equal(d.log.length,1);assert.ok(M.human(d));
});

test('five original simulated league scores survive an engine upgrade and legal replay',()=>{
  // Complete notation from the previous version's seeded season. Storing
  // actual paths makes this independent of search, RNG and move ordering.
  const lines=[
    'g3h4 d6c5 e3d4 c5e3 f2d4 b6c5 d4b6 c7a5 c3b4 a5c3 d2b4 b8c7 e1d2 c7d6 b4c5 d6b4 a3c5 e7d6 c5e7 f8d6 d2c3 d6c5 g1f2 a7b6 h2g3 f6e5 f2e3 d8e7 c3d4 e5c3 b2d4 g7f6 g3f4 e7d6 c1b2 h8g7 b2c3 d6e5 f4d6 h6g5 d6c7 g7h6 c7b8 f6e5 h4f6 h6g5 b8c7 c5b4 c3a5 e5c3 c7d6 g5f4 e3g5 c3d2 a5c7 d2c1 f6g7 c1d2 c7b8 d2e3 g5f6 e3f4 g7h8 f4g3 f6g7 g3f2 g7f8 f2e3 f8e7 e3f4 e7f6 f4g3 f6e5 g3h2 h8g7 h2g3 e5f4 g3e5c7 b8d6',
    'f2e3 f6e5 c3d4 e5c3 b2d4 b6c5 d4b6 c7a5 g3f4 g7f6 c1d2 f6g5 f4e5 g5f4 e3g5 h6f4 e5d6 f4g3 a3b4 a5c3 d2b4 g3h2 b4a5 h2g1 d6c7 d8b6 a5c7 g1h2 c7b8 h2g3 b8c7 f8e7 e1d2 g3f4 d2c3 f4e5 c7b6 e7d6 b6a5 d6c5 a5b6 c5d4 b6c7 d4b2 a1c3 h8g7 c7b6 e5d6 c3d4 d6c5 b6a5 c5e3 a5b6 e3d4 b6c7 d4c5 c7b8 c5d6 b8a7 g7f6 a7b8 f6g5 b8a7 d6c5 a7b8 c5d6 b8a7 d6e5 a7b6 e5d4 b6c7 d4c5 c7d8 c5d6 d8e7 d6f8',
    'h2g3 a7b6 c3d4 d6e5 d2c3 e7d6 g1h2 d6c5 g3f4 e5g3 h2f4 b8a7 c1d2 b6a5 d4b6 a7c5 c3d4 c5b4 d4c5 b4c3 d2b4 a5c3 e3d4 c3d2 c5d6 d2e1 d6c7 e1f2 f4e5 f2e3 e5g7 f8h6 d4e5 e3f4 e5d6 f4e3 c7b8 h6g5 d6c7 g5f4 c7d8 e3d4 d8e7 d4e5 e7d6 e5c7 b8d6 f4e3 d6e5 e3d2 e5f6 d2c1 f6e7 c1b2 e7d6 b2c3 d6e5 c3b2 e5d4 b2a1 d4c3 a1b2 c3a1',
    'e3d4 c7b6 f2e3 b6c5 d4b6 a5c7 b2c3 g7f6 h4g3 d6e5 e3f4 c7d6 g3h2 e5g3 h2f4 f6e5 f4e3 e5f4 e3g5 h6f4 a3b4 f4g3 b4a5 d6c5 c3b4 c5a3 a5b6 g3h2 b6c7 h2g1 c7b8 g1f2 b8a7 a3b2 a7b6 f2e3 b6c5 b2c3 c5d6 e3d4 d6e7 d4e5 e7d8 e5d6 d8c7 d6b8',
    'd2c3 e7f6 f2e3 h6g5 g3f4 g5h4 f4g5 f6e5 e3d4 e5d6 g5f6 h4g3 f6g7 g3f2 c3b4 f2e1 b4c5 d6b4 a3c5a7 e1d2 a7b8 c7d6 g7f8 d2e1 f8g7 e1d2 b8a7 d6e7 a7b6 d2c1 b6c5 e7d8 c5d6 c1b2 g7f6 b2c1 d4c3 c1d2 c3e1 d8e7 d6f8',
  ];
  const archive=[];
  for(let stage=0;stage<M.rounds.length;stage++){
    const id=stage*2+(stage%2),g=M.create('league',id);
    assert.equal(M.setup('league',stage*2).level+1,M.setup('league',stage*2+1).level);
    assert.equal(g.cfg.seat,stage%2?'w':'r');
    assert.equal([...g.cfg.board].filter(p=>p!=='.').length,[24,16,12,10,8][stage]);
    M.commit(g,M.current(g).legal[0]);
    const pending=M.season(json([...archive,M.pack(g)]));
    assert.equal(pending.stage,stage);
    assert.equal(M.current(pending.games.at(-1)).board,M.current(g).board);
    const save=M.pack(M.create('league',id));
    save.paths=lines[stage].split(' ').map(line=>line.match(/../g).map(E.idx));
    const run=M.restore(save,'league');
    assert.equal(M.result(run),run.cfg.seat);
    assert.equal(M.points(run),stage%2?5:3);
    archive.push(M.pack(run));
  }
  const end=M.season(json(archive));
  assert.equal(end.score,19);assert.equal(end.stage,5);
  assert.equal(M.season([]).score,0);
  assert.throws(()=>M.season(archive.slice(1)));
  assert.throws(()=>M.season([M.pack(M.create('league',0)),archive[1]]));
});

test('bad save paths, forged terminal state, wrong slots and unavailable storage are safe',()=>{
  const g=M.create('rush'),data=M.pack(g);
  for(const bad of [null,[],{...data,id:99},{...data,part:[-1]},{...data,paths:[[9,18]]},
      {...data,part:[9,18,25]},{...data,paths:Array(2601).fill([2,6])},{...data,mode:'__proto__'}])
    assert.throws(()=>M.restore(bad,'rush'));
  assert.equal(M.result(M.restore({...data,winner:'r',board:'X'},'rush')),null);
  assert.throws(()=>M.restore(data,'duo'));
  assert.deepEqual(M.records({chain:42,league:-5,rush:100,problem:'x',muted:'1'}),M.records());
  assert.equal(M.write(null,'rush',data),false);
  assert.equal(M.read({getItem:()=>'{bad'},'rush',v=>v),false);
  const map=new Map(),store={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v)};
  assert.equal(M.write(store,'rush',data),true);
  assert.ok(map.has('draughts.v1.rush'));
  assert.equal(M.read(store,'rush',v=>M.restore(v,'rush')).cfg.title,'岔路');
});

test('isolated browser assets, exact title, deferred integration scripts and text-free cover',()=>{
  const files=fs.readdirSync(root);
  for(const file of files)assert.match(file,/^[a-z]+\.(js|css|html|svg)$/);
  const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
  assert.match(html,/<title>西洋跳棋<\/title>/);
  assert.match(html,/<a href="\/"/);
  assert.doesNotMatch(html,/\son\w+=|<style|<script(?! defer src=)/);
  assert.deepEqual([...html.matchAll(/<script defer src="([^"]+)"/g)].map(m=>m[1]),['/chat.js','/solo.js','engine.js','match.js','table.js']);
  for(const file of files){
    const text=fs.readFileSync(path.join(root,file),'utf8');
    assert.doesNotMatch(text,/https:\/\/|fetch\(|XMLHttpRequest|WebSocket\(/);
    for(const [,src] of text.matchAll(/(?:src="|href="|url\()([a-z]+\.[a-z]+)/g))assert.ok(files.includes(src),src);
  }
  const cover=fs.readFileSync(path.join(root,'cover.svg'),'utf8');
  assert.match(cover,/viewBox="0 0 800 600"/);assert.doesNotMatch(cover,/<text|<image/);
});

// Exercise our event handlers in Node only. No browser, socket or user storage.
function tableHarness(Worker){
  class Target {
    listeners={};children=[];dataset={};innerHTML='';open=false;hidden=false;
    addEventListener(type,fn){this.listeners[type]=fn;}
    send(type,extra={}){this.listeners[type]({target:this,preventDefault(){},...extra});}
    setAttribute(key,value){this[key]=value;}
    getAnimations(){return [];}
    getBoundingClientRect(){return {left:0,top:0,height:50};}
    append(child){this.children.push(child);}
    replaceChildren(){this.children=[];}
    contains(){return false;}
    closest(){return null;}
    showModal(){this.open=true;}
    close(){this.open=false;}
  }
  const el={},window=new Target(),document=new Target(),tasks=new Map(),memory=new Map(),active=[];
  document.createElement=()=>new Target();
  document.querySelector=s=>s==='dialog[open]'?null:el[s]??=new Target();
  window.ArcadeSolo={active:v=>active.push(v)};
  window.Worker=Worker;
  window.localStorage={getItem:k=>memory.get(k)??null,setItem:(k,v)=>memory.set(k,v)};
  let id=0;
  const ctx=vm.createContext({window,document,matchMedia:()=>({matches:true}),
    setTimeout:(fn,ms)=>{tasks.set(++id,{fn,ms});return id;},clearTimeout:i=>tasks.delete(i)});
  ctx.window=window;
  window.Draughts=E;window.DraughtsMatch=M;
  vm.runInContext(fs.readFileSync(path.join(root,'table.js'),'utf8'),ctx);
  function click(cmd,inSheet=false){
    const from=el[inSheet?'#sheet':'#panel'];
    assert.ok(from.innerHTML.includes('data-do="'+cmd+'"'),cmd+' missing in '+from.innerHTML);
    from.send('click',{target:{closest:()=>({dataset:{do:cmd}})}});
  }
  function square(name){
    const t=el['#grid'].children.find(v=>v.dataset.i===E.idx(name));
    assert.ok(t,name);
    el['#grid'].send('click',{target:{closest:()=>t}});
  }
  const tick=()=>{const match=[...tasks].find(([,task])=>task.ms===470);if(!match)return false;tasks.delete(match[0]);match[1].fn();return true;};
  return {el,window,document,click,square,tick,active:()=>active.at(-1),html:()=>el['#panel'].innerHTML,read:k=>JSON.parse(memory.get('draughts.v1.'+k))};
}
test('table controller resumes mid-jump, pauses for notes, delays AI, completes and reviews the first challenge',()=>{
  const h=tableHarness();
  assert.equal(h.active(),false);assert.match(h.html(),/短局挑战/);
  h.click('rush');assert.equal(h.active(),true);
  h.square('c3');h.square('e5');assert.equal(h.read('rush').part.length,2);
  h.click('menu');h.click('yes',true);h.click('rush');assert.match(h.html(),/同一枚/);
  h.square('c7');h.window.send('arcade-pause');
  assert.equal(h.active(),false);assert.equal(h.el['#sheet']?.open||false,false);
  assert.equal(h.tick(),false);h.click('close');assert.ok(h.tick());
  h.square('f4');h.square('d6');
  assert.match(h.html(),/挑战成功/);assert.equal(h.read('records').chain,2);assert.equal(h.read('records').clean,1);
  assert.equal(h.active(),false);h.click('review');h.click('first');assert.match(h.html(),/开局阵形/);
  h.click('next');assert.match(h.html(),/c3×e5×c7/);h.click('return');h.click('new-rush-1');
  assert.match(h.html(),/封岸/);
});
test('invalid destination retains selection and cancelled exits preserve the pause and seat',()=>{
  const h=tableHarness();
  h.click('duo');h.click('new-duo-0');h.square('c3');h.square('a1');
  assert.deepEqual(h.read('duo').part,[E.idx('c3')]);
  h.square('d4');h.click('pause');
  h.click('menu');assert.ok(h.el['#sheet'].open);
  h.el['#sheet'].send('cancel');assert.match(h.html(),/对局暂停/);
  h.click('help');h.click('close',true);assert.match(h.html(),/对局暂停/);
  h.click('close');assert.equal(h.active(),true);
  h.el['.rail a'].send('click');h.click('close',true);
  assert.equal(h.active(),true);assert.equal(h.read('duo').paths.length,1);
});

test('illegal move messages stay in the turn panel and disappear on correction or exit',()=>{
  const h=tableHarness();
  h.click('rush');h.square('c3');h.square('a1');
  assert.match(h.html(),/这里不能落子/);
  h.square('e5');assert.doesNotMatch(h.html(),/这里不能落子/);
  h.square('a1');assert.match(h.html(),/连跳尚未结束/);
  assert.deepEqual(h.read('rush').part,[E.idx('c3'),E.idx('e5')]);
  h.click('menu');h.click('yes',true);h.click('duo');
  assert.doesNotMatch(h.html(),/连跳尚未结束/);
  assert.notEqual(h.el['#notice']?.hidden,false);
});

test('assisted clears unlock the next challenge but do not award crowns',()=>{
  const h=tableHarness();
  h.click('levels');h.click('new-rush-0');h.click('hint');
  for(const p of ['c3','e5','c7'])h.square(p);
  assert.ok(h.tick());h.square('f4');h.square('d6');
  assert.equal(h.read('records').rush,1);assert.equal(h.read('records').clean,0);
  h.click('menu');h.click('rush');assert.match(h.html(),/封岸/);
});
test('table controller covers league choice, restart, solo, same-screen, puzzles, blur and visibility',()=>{
  const h=tableHarness();
  h.click('league');h.click('new-league-1');assert.equal(h.read('league')[0].id,1);
  h.window.send('blur');assert.equal(h.tick(),false);h.click('close');assert.ok(h.tick());
  h.click('league');h.click('yes',true);h.click('resume-league');h.click('league');h.click('yes',true);h.click('season');h.click('yes',true);
  assert.deepEqual(h.read('league'),[]);
  h.click('menu');h.click('solo');h.click('level-0');h.click('seat-w');h.click('new-solo-4');
  assert.ok(h.tick());h.click('menu');h.click('yes',true);h.click('duo');h.click('new-duo-0');h.square('c3');h.square('d4');
  assert.equal(h.read('duo').paths.length,1);h.click('undo');assert.equal(h.read('duo').paths.length,0);
  h.click('menu');h.click('yes',true);h.click('problem');h.click('new-problem-0');
  h.document.hidden=true;h.document.send('visibilitychange');assert.equal(h.active(),false);
  h.document.hidden=false;h.click('close');h.click('hint');assert.match(h.html(),/a1×c3×e5×g7/);
  h.click('restart');h.click('yes',true);assert.equal(h.read('problem').assisted,false);
  h.el['#help'].send('click');assert.equal(h.active(),false);h.click('close',true);assert.equal(h.active(),true);
});

// A second solver deliberately doesn't call force(), recommend() or evaluate().
function canFinish(s,left){
  if(s.winner||left<=0)return s.winner==='r';
  const branch=m=>canFinish(E.next(s,m),left-1);
  return s.side==='r'?s.legal.some(branch):s.legal.every(branch);
}
test('puzzles have tight budgets, real replies and a search difficulty gradient',()=>{
  const won=[0,0,0,0];
  for(const [kind,list] of [['problem',M.problems],['rush',M.rushes]])for(let id=0;id<list.length;id++){
    const g=M.create(kind,id),s=M.current(g),left=g.cfg.limit*2-1;
    assert.equal(canFinish(s,left-2),false,g.cfg.title);
    const wins=s.legal.filter(m=>canFinish(E.next(s,m),left-1));
    assert.equal(wins.length,g.cfg.title==='绕月'?2:1);
    for(let lv=0;lv<4;lv++){
      if(wins.includes(E.choose(s,lv,'balanced',rng(71))))won[lv]++;
    }
  }
  assert.ok(won[0]<won[1]&&won[1]<won[2],won.join(','));
  assert.deepEqual(won.slice(2),[15,15]);
  const g=M.create('problem',1);
  taps(g,'e5 d6');
  const a=M.recommend(g,false,()=>0),b=M.recommend(g,false,()=>.999);
  assert.notEqual(a,b);
  for(const reply of [a,b])assert.equal(canFinish(E.next(M.current(g),reply),1),true);
});
test('a lone king can force a win across single corners, while a double corner can draw',()=>{
  // a1 / h8 only have one exit each. Against longest defence the first
  // player corners the other king and completes the jump on ply eleven.
  let t=pos('Ra1 Wh8');
  const line=['a1 b2','h8 g7','b2 c3','g7 f6','c3 d4','f6 e7',
    'd4 e5','e7 d8','e5 d6','d8 c7','d6 b8'];
  for(const [i,step] of line.entries()){
    assert.equal(E.kingScore(t.board,t.side),(i%2?-1:1)*(line.length+1-i));
    assert.ok(paths(t).includes(step));
    t=play(t,step);
  }
  assert.equal(t.winner,'r');
  assert.equal(E.kingScore(pos('Ra1 Wb8').board,'r'),0);
  assert.equal(E.kingScore(pos('Wa1 Rb8','w').board,'w'),0);
});
test('two kings close out a lone defender in a double corner, even against longest defence',()=>{
  const start=pos('Re3 Rf6 Wb8');
  assert.equal(E.kingScore(start.board,'r'),24);
  assert.equal(E.kingScore(pos('We3 Wf6 Rb8','w').board,'w'),24);
  assert.equal(E.kingScore(pos('ra1 Rc3 Wh8').board,'r'),null);
  assert.equal(E.kingScore(pos('Ra1 Rc3 Wh8 Wb8').board,'r'),null);
  for(const lv of [1,2,3]){
    let t=start;
    for(let i=0;i<23;i++){
      const m=E.choose(t,lv,'balanced',rng(130+i));
      const child=E.next(t,m);
      if(!child.winner)assert.equal(E.kingScore(child.board,child.side),(i%2?1:-1)*(23-i));
      t=child;
    }
    assert.equal(t.winner,'r');
  }
});
test('actual league schedule uses symmetric positions, progressively stronger rivals and reachable awards',()=>{
  const levels=[0,0,1,1,2];
  for(let id=0;id<10;id++){
    const g=M.create('league',id),s=M.current(g);
    assert.equal(g.cfg.level,levels[id>>1]+id%2);
    assert.equal(E.evaluate(s.board,'r',g.cfg.style),0);
    assert.equal(s.board,[...s.board].reverse().map(p=>({r:'w',w:'r',R:'W',W:'R','.':'.'})[p]).join(''));
    assert.equal(s.legal[0].taken.length,0);
    assert.equal(canFinish(s,3),false);
    if(M.human(g))M.commit(g,s.legal[0]);
    const request=M.searchRequest(g);
    assert.equal(request.level,g.cfg.level);
    assert.equal(request.style,g.cfg.style);
    const move=M.recommend(g,false,rng(123+id));
    assert.ok(M.current(g).legal.includes(move));M.commit(g,move);
    assert.ok(M.human(g));assert.equal(M.restore(json(M.pack(g)),'league').cfg.level,g.cfg.level);
  }
  for(const [n,award] of [[5,''],[6,'铜冠'],[10,'银冠'],[15,'金冠'],[25,'金冠']]){
    assert.equal(M.standings(n,5).earned,award);
  }
  assert.match(M.standings(10,4).goal,/赢 1 场后手/);
  assert.doesNotMatch(M.standings(12,4).goal,/后手/);
  assert.match(M.standings(0,4).goal,/最高可得 5 分/);
});
test('original matched strategy sample finishes within 160 plies, draws are scored and replayed',()=>{
  const archive=[];
  let wins=0,score=0;
  for(const id of [0,3,4,7,8]){
    const g=M.create('league',id),random=rng(30+id);
    while(!M.result(g)&&g.log.length<160){
      M.commit(g,E.choose(M.current(g),M.human(g)?1:0,g.cfg.style,random));
    }
    assert.ok(M.result(g),'unfinished round '+id);
    if(M.result(g)===g.cfg.seat)wins++;
    const points=M.result(g)==='draw'?1:M.result(g)===g.cfg.seat?(id%2?5:3):0;
    assert.equal(M.points(g),points);score+=points;archive.push(M.pack(g));
  }
  assert.ok(wins>=3);
  assert.equal(M.season(json(archive)).score,score);
});
test('advanced collection, blockade, sacrifice and high progress bits work across saves',()=>{
  const h=tableHarness();
  h.click('problem');h.click('advanced');h.click('new-problem-8');
  for(const p of ['f4','d2'])h.square(p);
  h.tick();h.square('d2');h.square('c1');
  assert.match(h.html(),/已困住对手/);
  assert.equal(M.records(h.read('records')).problem,256);
  h.click('new-problem-9');h.square('a7');h.click('hint');
  assert.match(h.html(),/f2–e3/);
  assert.deepEqual(h.read('problem').part,[]);
  h.square('f2');h.square('e3');h.tick();h.square('c1');h.square('e3');h.tick();
  h.square('a7');h.square('b8');h.tick();
  // This diversion fails after the second forced exchange. Checkpoint must
  // come after the sacrifice rather than resetting the whole puzzle.
  const g=M.restore(h.read('problem'),'problem');
  assert.equal(M.turningPoint(g),4);
  assert.ok(M.retryTurn(g));assert.equal(g.log.length,4);assert.equal(g.assisted,true);
  assert.equal(M.records({problem:4095}).problem,4095);
});
test('guided jumps retain every highlight, and a failed attempt can rewind without earning a crown',()=>{
  const h=tableHarness();h.click('rush');
  h.square('c3');h.square('c3');assert.deepEqual(h.read('rush').part,[]);
  h.click('hint');h.square('c3');h.square('e5');
  assert.match(h.html(),/建议 c3×e5×c7/);
  const target=h.el['#grid'].children.find(t=>t.dataset.i===E.idx('c7'));
  assert.match(target.className,/hint/);
  h.square('g7');h.tick();h.click('hint');
  assert.ok(h.el['#sheet'].open);h.click('rewind',true);
  assert.equal(h.el['#sheet'].open,false);
  assert.deepEqual(h.read('rush').paths,[]);
  h.square('c3');h.square('e5');h.square('g7');h.tick();h.square('g7');h.square('f8');
  assert.match(h.html(),/手数用尽/);h.click('rewind');
  assert.deepEqual(h.read('rush').paths,[]);
  h.square('c3');h.square('e5');h.square('c7');h.tick();h.square('f4');h.square('d6');
  assert.equal(h.read('records').clean,0);assert.match(h.html(),/挑战成功/);
});
test('dedicated engine worker returns a legal path, stale replies cannot move after pause or input',()=>{
  const tasks=[];
  class FakeWorker{
    constructor(url){assert.equal(url,'engine.js');}
    postMessage(data){tasks.push({worker:this,data:json(data),reply:this.onmessage});}
    terminate(){this.stopped=true;}
  }
  const h=tableHarness(FakeWorker);
  h.click('solo');h.click('seat-w');h.click('new-solo-5');
  const old=tasks.shift();h.window.send('arcade-pause');
  assert.equal(old.worker.stopped,true);
  h.click('close');const live=tasks.shift();
  old.reply({data:old.data.s.legal[0].path});assert.equal(h.read('solo').paths.length,0);
  assert.ok(h.tick());assert.equal(h.read('solo').paths.length,0);
  const ctx=vm.createContext({
    WorkerGlobalScope:{[Symbol.hasInstance]:()=>true},
    postMessage:data=>live.reply({data:json(data)})
  });
  vm.runInContext(fs.readFileSync(path.join(root,'engine.js'),'utf8'),ctx);
  ctx.onmessage({data:live.data});
  assert.equal(h.read('solo').paths.length,1);
  h.click('hint');
  const hint=tasks.shift();
  const move=hint.data.s.legal[0];
  h.square(E.names[move.path[0]]);
  hint.reply({data:move.path});
  assert.equal(hint.worker.stopped,true);
  assert.equal(h.read('solo').assisted,false);
});
test('worker unavailable or invalid reply falls back to the same legal move generator',()=>{
  for(const mode of ['throw','bad']){
    class Broken {
      constructor(){if(mode==='throw')throw Error('denied');}
      postMessage(){this.onmessage({data:[100,-40]});}
      terminate(){}
    }
    const h=tableHarness(Broken);
    h.click('solo');h.click('seat-w');h.click('new-solo-5');h.tick();
    const g=M.restore(h.read('solo'),'solo');
    assert.equal(g.log.length,1);assert.ok(M.human(g));
  }
});
