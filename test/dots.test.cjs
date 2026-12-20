'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const D=require('../release/public/dots/engine.js');
const read=name=>fs.readFileSync(path.join(__dirname,'../release/public/dots',name),'utf8');
const tiny={...D.quick,w:2,h:2};
const random=seed=>()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
function finish(s,level1=3,level2=s.cfg.level) {
  const rand=random(42);
  while(s.left) {
    const player=s.turn;
    const rec=D.choose(s,player===1?level1:level2,rand);
    const k=D.gain(s,rec.i);
    assert.ok(k>=0);
    const move=D.move(s,rec.i);
    assert.equal(move.won.length,k);
    assert.equal(s.turn,k?player:3-player);
    assert.equal(s.left,D.free(s).length);
  }
  assert.equal(D.choose(s),null);
  assert.equal(s.scores[1]+s.scores[2]+s.scores[3],s.cells.length);
  return s;
}
test('only adjacent orthogonal sides, no duplicate or invalid moves',()=>{
  const s=D.create();
  assert.equal(s.left,24);
  assert.equal(s.cells.length,9);
  assert.equal(s.edges.filter(e=>e.near.length===1).length,12);
  assert.deepEqual(s.cells[0],[0,13,3,12]);
  assert.equal(D.outcome(s),null);
  D.move(s,0);
  assert.equal(s.turn,2);
  const before=structuredClone(s);
  for (const i of [0,24,-1,1.1,NaN,Infinity,'1',null,{},undefined]) assert.equal(D.move(s,i),null);
  assert.deepEqual(s,before);
});
test('last stroke takes ownership of both boxes and keeps the turn',()=>{
  const s=D.replay(tiny,[0,1,2,3,6,8]);
  assert.equal(D.gain(s,7),2);
  assert.deepEqual(D.move(s,7),{actor:1,won:[0,1],i:7});
  assert.equal(s.turn,1);
  assert.deepEqual(s.scores,[0,2,0,0]);
  assert.deepEqual(s.owners,[1,1,0,0]);
  assert.equal(D.move(s,7),null);
});
test('2 by 2 reference win and draw, reversed starting player and clean restart',()=>{
  const win=[0,1,2,3,10,4,9,5,11,6,7,8], draw=[2,3,0,4,1,5,6,7,8,9,10,11];
  for (const first of [1,2]) {
    const cfg={...tiny,first};
    assert.equal(D.outcome(D.replay(cfg,win)),first);
    assert.equal(D.outcome(D.replay(cfg,draw)),0);
    assert.equal(D.solve(D.create(cfg)).value,2);
    assert.equal(D.outcome(finish(D.create(cfg),3,3)),first);
    assert.equal(D.create(cfg).history.length,0);
  }
});
test('single undo removes the reply including a forced capture, local undo removes just one',()=>{
  const moves=[0,2,6,7,1];
  assert.equal(D.replay(tiny,moves).scores[2],1);
  assert.deepEqual(D.undo(D.replay(tiny,moves)),D.replay(tiny,[0,2]));
  const cfg={...tiny,mode:'local'};
  assert.deepEqual(D.undo(D.replay(cfg,moves)),D.replay(cfg,moves.slice(0,4)));
  const start=D.replay({...tiny,first:2},[0]);
  assert.equal(D.undo(start),start);
});
test('six solvable studies, two and four box sacrifices beat greedy capture',()=>{
  const targets=[2,6,2,6,6,8];
  D.puzzles.forEach((p,id)=>{
    const s=D.create({mode:'puzzle',id});
    assert.equal(D.target(s),targets[id]);
    if (id===3) {D.move(s,13);D.move(s,14);}
    if (id===3 || id===5) {
      const {value,values}=D.solve(s);
      assert.equal(D.gain(s,values[0].i),0);
      assert.ok(values.filter(m=>D.gain(s,m.i)>0).every(m=>m.value<value));
    }
    finish(s);
    assert.equal(D.outcome(s),1);
    assert.equal(s.scores[1],targets[id]);
  });
  const failed=D.create({mode:'puzzle',id:5});
  D.move(failed,4);
  assert.equal(D.outcome(finish(failed)),2);
});
test('strategic handout outside the exact solver horizon',()=>{
  const s=D.replay({...D.quick,w:7,h:3},Array.from({length:34},(_,i)=>i));
  assert.equal(s.left,18);
  assert.throws(()=>D.solve(s),RangeError);
  assert.deepEqual(D.chains(s).map(c=>c.size),[2,7,7]);
  assert.deepEqual(D.choose(s,3),{i:35,reason:'handout',cost:2});
  assert.equal(D.choose(s,2).i,34);
  D.move(s,35);
  assert.equal(D.gain(s,34),2);
});
test('short and long games finish, all three computer levels make legal moves',()=>{
  for (const size of [3,5,8]) {
    const s=D.create({...D.quick,w:size,h:size});
    finish(s,2,size===3?1:3);
    assert.equal(s.history.length,2*size*(size+1));
    assert.deepEqual(D.replay(s.cfg,s.history),s);
  }
});
test('both routes each round, saved cup can resume at every station and the cup is winnable',()=>{
  const past=[];
  for (let round=0;round<4;round++) {
    const routes=[0,1].map(path=>{
      const s=D.create({mode:'cup',round,path});
      assert.equal(s.scores[3],0);
      D.move(s,D.free(s)[0]);
      const saved=JSON.parse(JSON.stringify({v:1,game:D.record(s),past}));
      assert.deepEqual(D.restore(saved),{s,past});
      return finish(D.create(s.cfg));
    });
    assert.notEqual(routes[0].w,routes[1].w);
    past.push(D.record(routes[[0,1,1,0][round]]));
  }
  assert.ok(D.points(past)>=5);
});
test('save validation reconstructs play from history and discards injected fields',()=>{
  const original=D.replay(D.quick,[1,2,3]);
  const data={v:1,game:{cfg:{...D.quick,name:'<bad>'},history:[1,2,3],turn:2,scores:[0,99]},past:[]};
  assert.deepEqual(D.restore(data).s,original);
  for(const cfg of [null,{...tiny,w:0},{...tiny,h:9},{...tiny,w:2.5},{...tiny,level:'1'},{mode:'cup',path:0,round:4},{mode:'puzzle',id:-1}]) assert.throws(()=>D.create(cfg));
  for(const history of [null,'1',[1,1],[1,-1],[2,'3'],Array(25).fill(1)]) assert.throws(()=>D.replay(D.quick,history));
  assert.throws(()=>D.restore({...data,v:2}));
  assert.throws(()=>D.restore({...data,past:[data.game]}));
  assert.throws(()=>D.restore({v:1,past:[D.record(D.create({mode:'cup',round:0,path:0}))],game:D.record(D.create({mode:'cup',round:1,path:0}))}));
});
test('isolated local page, required integration and no inline code',()=>{
  const html=read('index.html');
  assert.match(html,/<title>点格棋<\/title>/);
  assert.match(html,/<a href="\/"/);
  assert.deepEqual([...html.matchAll(/<script defer src="([^"]+)"[^>]*><\/script>/g)].map(m=>m[1]),['/chat.js','/solo.js','engine.js','game.js']);
  assert.doesNotMatch(html,/\son\w+=|<script>|https?:\/\/(?!www\.w3\.org\/)/i);
  assert.doesNotMatch(read('game.js'),/\bfetch\(|XMLHttpRequest|WebSocket/);
  assert.doesNotMatch(read('cover.svg'),/<text|<script|<image/);
});

// Tiny event doubles exercise controller transitions only. No browser or real storage.
function controller(data=new Map(),deny=false) {
  class Target {
    constructor(){this.handlers={};this.classList={toggle(){}};this.innerHTML='';}
    addEventListener(name,fn){this.handlers[name]=fn;}
    emit(name,event={}){this.handlers[name]({preventDefault(){},target:this,...event});}
    closest(){return null;}
    focus(){}
    setAttribute(k,v){this[k]=v;}
    showModal(){this.open=true;}
    close(){this.open=false;}
    setPointerCapture(){}
    getScreenCTM(){return {inverse(){return {};}};}
    querySelector(){return null;}
  }
  const elements=Object.fromEntries([...read('index.html').matchAll(/ id="(\w+)"/g)].map(m=>[m[1],new Target()]));
  elements.preview=new Target();elements.previewCells=new Target();elements.guide=new Target();
  const window=new Target(),document=new Target(),jobs=new Set();
  window.Dots=D;window.ArcadeSolo={active(v){window.active=v;}};
  document.getElementById=id=>elements[id];
  document.querySelectorAll=()=>[];
  document.hasFocus=()=>true;
  const localStorage={getItem(k){if(deny) throw Error();return data.get(k);},setItem(k,v){if(deny) throw Error();data.set(k,v);}};
  const context={window,document,localStorage,setTimeout(fn){jobs.add(fn);return fn;},clearTimeout(fn){jobs.delete(fn);},
    DOMPoint:class{constructor(x,y){this.x=x;this.y=y;}matrixTransform(){return this;}}};
  vm.runInNewContext(read('game.js'),context);
  return {window,document,jobs,e:elements,
    click(action,props={}){document.emit('click',{target:{closest:()=>({dataset:{action,...props}})}});},
    key(key,code=key){window.emit('keydown',{key,code});},
    tap(clientX,clientY) {
      for(const name of ['pointerdown','pointerup']) elements.board.emit(name,{button:0,isPrimary:true,pointerId:1,clientX,clientY});
    },
    tick(){const [fn]=jobs;jobs.delete(fn);fn();}};
}
test('quick play, preview, pause events, automatic save and resuming pending computer reply',()=>{
  const store=new Map([['dots.stats','"corrupt"'],['dots.table','{']]);
  const {window,document,jobs,click,key,e,tap}=controller(store);
  assert.equal(window.active,false);
  click('quick');
  assert.equal(window.active,true);
  key('ArrowRight');
  assert.match(e.preview.innerHTML,/path/);
  key('Enter');
  assert.equal(jobs.size,1);
  assert.deepEqual(JSON.parse(store.get('dots.table')).game.history,[0]);
  for(const name of ['blur','arcade-pause','visibilitychange']) {
    if(name==='visibilitychange') {document.hidden=true; document.emit(name);document.hidden=false;}
    else window.emit(name);
    assert.equal(window.active,false);
    assert.equal(jobs.size,0);
    click('play');
    assert.equal(jobs.size,1);
  }
  click('menu');assert.equal(jobs.size,0);
  const next=controller(store);
  next.click('resume'); next.tick();
  assert.equal(JSON.parse(store.get('dots.table')).game.history.length,2);
  next.click('menu');
  click('resume');click('undo');tap(50,0);
  assert.equal(jobs.size,1);
});
test('same-screen game via pointer, result, replay slider and restart',()=>{
  const {window,click,e,tap}=controller();
  click('local');click('set',{key:'w',n:'2'});click('launch');
  for (const i of [0,1,2,3,10,4,9,5,11,6,7,8]) {
    const {x,y,v}=D.create(tiny).edges[i];
    tap(x*100+(v?0:50),y*100+(v?50:0));
  }
  assert.equal(window.active,false);
  assert.match(e.message.innerHTML,/红星获胜/);
  click('review');e.slider.value=0;e.slider.emit('input');
  assert.match(e.advice.textContent,/最优/);
  click('next');assert.equal(e.step.textContent,'1 / 12');
  click('exit');click('restart');
  assert.equal(e.score1.textContent,0);
  assert.equal(window.active,true);
});
test('blocked storage falls back to session memory, slots stay independent',()=>{
  const {e,click,tap}=controller(new Map(),true);
  assert.equal(e.warning.hidden,false);
  click('cup');click('route0');tap(50,0);click('menu');
  click('puzzles');click('puzzle0');tap(100,50);
  assert.equal(e.score1.textContent,2);
  click('menu');click('cup');click('tour');
  assert.match(e.info.textContent,/23 条边/);
  click('menu');click('resume');
  assert.equal(e.score1.textContent,2);
});
test('four-station cup via controller with mid-cup restore, final score and replay',()=>{
  const store=new Map();
  let ui=controller(store);
  ui.click('cup');
  for (let r=0;r<4;r++) {
    ui.click('route'+(r%2));
    let s;
    for(let n=0;n<145;n++){
      const data=JSON.parse(store.get('dots.tour'));
      s=D.restore(data).s;
      assert.equal(s.cfg.round,r);
      if(!s.left)break;
      if (s.turn===1) {
        ui.click('hint');
        assert.match(ui.e.guide.innerHTML,/path/);
        ui.key('Enter');
      } else ui.tick();
    }
    assert.equal(s.left,0);
    assert.equal(ui.window.active,false);
    if (r===1) {
      ui=controller(store);ui.click('cup');ui.click('tour');
    }
    if (r<3) ui.click('advance');
  }
  assert.match(ui.e.message.innerHTML,/四站完赛|海风杯冠军/);
  const before=store.get('dots.tour');
  ui.click('review');ui.click('prev');ui.click('exit');
  assert.equal(store.get('dots.tour'),before);
});
