'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const P = require('../release/public/prism/engine.js');
const W = require('../release/public/prism/wild.js');
const Art = require('../release/public/prism/art.js');
const read = file => fs.readFileSync(path.join(__dirname,'../release/public/prism',file),'utf8');

test('Prism: the entrance uses local deferred scripts in arcade order',()=>{
  const html=read('index.html');
  assert.match(html,/<title>棱镜花园<\/title>/);
  assert.match(html,/<a href="\/"/);
  assert.deepEqual(Array.from(html.matchAll(/<script defer src="([^"]+)"/g),m=>m[1]),['/chat.js','/solo.js','engine.js','wild.js','art.js','garden.js']);
  assert.match(html,/data-chat="public"/);
  assert.doesNotMatch(read('cover.svg'),/<text\b/);
});

test('Prism: reflection, boundary and rock absorption',()=>{
  const board=P.parse(['..1','>./','..2'],'1');
  assert.equal(P.trace(board,[0]).won,false);
  assert.equal(P.trace(board,[0]).lit,1);
  assert.equal(P.trace(board,[1]).received[8],1);
  const rock=P.parse(['>#1'],'1');
  assert.equal(P.trace(rock,[]).received[2],0);
  assert.equal(P.solve(rock,[]),null);
  assert.equal(P.trace(P.parse(['<.1'],'1'),[]).beams[0].outside,true);
});

test('Prism: splitters transmit and reflect while a dye replaces the incoming channel',()=>{
  const board=P.parse(['.1..','>Ab4'],'1');
  assert.equal(P.trace(board,board.initial).won,true);
  assert.equal(P.trace(board,[1,2]).lit,1);
  assert.equal(P.trace(board,[0,1]).received[7],2);
  assert.equal(P.solve(board,[1,0]).distance,3);
});

test('Prism: rays cross independently, flowers require an exact additive match',()=>{
  const cross=P.parse(['.v.','>.4','.1.'],'14');
  assert.ok(P.trace(cross,[]).won);
  for (const [src,want] of [['12',3],['14',5],['42',6],['11',1]]) {
    const b=P.parse(['>'+want+'<'],src);
    assert.ok(P.trace(b,[]).won);
  }
  assert.ok(P.trace(P.parse(['.v.','>7<'],'124'),[]).won);
  assert.ok(!P.trace(P.parse(['.v.','>3<'],'124'),[]).won);
  assert.equal(P.trace(P.parse(['>11'],'1'),[]).received[2],0);
});

test('Prism: a closed optical loop terminates and preserves the transmitted ray',()=>{
  const board=P.parse(['./..\\','>A.1.','.\\../'],'1');
  const result=P.trace(board,board.initial);
  assert.ok(result.loops);
  assert.ok(result.won);
  assert.ok(result.beams.length<30);
});

function playOptimal(game) {
  let remaining=game.par;
  while (remaining>0) {
    const solution=P.solve(game.board,game.state);
    assert.equal(solution.distance,remaining);
    assert.equal(game.status,'playing');
    assert.ok(P.turn(game,solution.hint.k));
    remaining--;
  }
  assert.equal(game.status,'won');
  assert.equal(P.grade(game),3);
  assert.equal(P.turn(game,0),false);
}

test('Prism: all 60 authored solutions work and adaptive hints always reach par',()=>{
  assert.equal(P.stages.length,60);
  assert.equal(new Set(P.stages.map(s=>s[0])).size,60);
  for (const [index] of P.stages.entries()) {
    const puzzle=P.campaign(index);
    const {board,start,par}=puzzle;
    assert.ok(P.trace(board,board.initial).won,board.title);
    assert.equal(start.length,board.pieces.length);
    for (const a of board.axes) for (const p of a.members) {
      assert.equal(start[p.k],(start[a.k]+p.offset)%a.n,board.title);
    }
    assert.ok(par>0);
    assert.equal(P.trace(board,start).won,false);
    playOptimal(P.create(puzzle));
  }
});

test('Prism: original campaign saves and streak seeds still match their layouts',()=>{
  const originals=['1','101','1111','00001','1','00100','011101','1010000','01','0100',
    '120021','10212011','01','1010','0002','11011001','00010211','10112012100','111100011','1002100210'];
  originals.forEach((key,i)=>assert.equal(P.campaign(i).start.join(''),key));
  assert.equal(P.challenge(17,5).start.join(''),'1110000102');
  assert.equal(P.challenge(556,6).start.join(''),'1101001100');
});

test('Prism: paired gates preserve color and direction and support both directions at once',()=>{
  const board=P.parse(['>U#4','1#U<'],'41');
  const result=P.trace(board,[]);
  assert.equal(result.jumps.length,2);
  assert.deepEqual(result.jumps.map(j=>[j.i,j.exit,j.d,j.c]),[[1,6,0,4],[6,1,2,1]]);
  assert.equal(result.received[0],1);
  assert.equal(result.received[7],4);
  assert.ok(!result.won);
  assert.ok(P.trace(P.parse(['>U..','..U4'],'4'),[]).won);
  assert.throws(()=>P.parse(['>U1'],'1'),/Unpaired/);
});

test('Prism: a linked turn updates both mirror angles for one step and undoes together',()=>{
  const puzzle=P.campaign(24), g=P.create(puzzle);
  const pair=g.board.axes.find(a=>a.members.length>1).members;
  assert.notEqual(g.state[pair[0].k],g.state[pair[1].k]);
  for (const selected of pair) {
    assert.ok(P.turn(g,selected.k));
    assert.equal(g.history.length,1);
    for (const p of pair) assert.equal(g.state[p.k],1-g.start[p.k]);
    assert.ok(P.undo(g));
    assert.deepEqual(g.state,g.start);
  }
});

test('Prism: a frozen mirror still reflects light, but only red can turn it',()=>{
  const g=P.create(P.campaign(28));
  assert.equal(P.trace(g.board,g.state).received[g.board.pieces[2].i],2);
  assert.equal(P.turn(g,2),false);
  assert.equal(g.history.length,0);
  assert.equal(P.solve(g.board,g.state).distance,5);
  assert.ok(P.turn(g,1)); // blue
  assert.equal(P.turn(g,2),false);
  assert.ok(P.turn(g,1)); // red
  assert.ok(P.turn(g,2));
  assert.ok(P.turn(g,1)); // back to green
  assert.equal(P.turn(g,2),false);
  assert.ok(P.undo(g));
  assert.ok(P.undo(g));
  assert.deepEqual(g.state,[1,0,1]);
});

test('Prism: a beam thaws the whole linked pair, including the unlit member',()=>{
  const board=P.parse(['>/..','..\\1'],'1',{links:[[0,1]],ice:[0]});
  const g=P.create({board,start:[0,1],par:1});
  assert.ok(P.turn(g,1));
  assert.deepEqual(g.state,[1,0]);
  assert.ok(P.undo(g));
  assert.deepEqual(g.state,[0,1]);
});

test('Prism: all 12 frost levels require real detours, aurora chapter takes 14–18 turns',()=>{
  for (let i=28;i<40;i++) {
    const {start,par}=P.campaign(i);
    const [name,src,,rows,options]=P.stages[i];
    const thawed=P.parse(rows.map(r=>r.replaceAll('|','\\')),src,{links:options.links});
    assert.ok(P.solve(thawed,start).distance<par,name);
    if (i>=36) assert.ok(par>=14 && par<=18,name);
  }
});

test('Prism: challenge seeds replay, support long streaks and start solvable',()=>{
  const seen=new Set();
  for (const seed of [0,5,17,38,127,6580,99991,4294967295]) {
    const puzzle=P.challenge(seed,seed%13);
    assert.ok(puzzle.board.flowers.length>=2);
    assert.ok(puzzle.par>=4);
    seen.add(JSON.stringify(puzzle.board.tiles));
    playOptimal(P.create(puzzle,true));
  }
  assert.ok(seen.size>=7);
  assert.deepEqual(P.challenge(556,6),P.challenge(556,6));
});

test('Prism: undo restores a dye, consumes no moves, grading accounts for hints',()=>{
  const game=P.create({board:P.parse(['>b4'],'1'),start:[0],par:2});
  assert.equal(P.undo(game),false);
  assert.equal(P.turn(game,5),false);
  assert.ok(P.turn(game,0));
  assert.equal(game.state[0],1);
  assert.ok(P.undo(game));
  assert.deepEqual(game.state,[0]);
  assert.equal(game.history.length,0);
  game.hints=1;
  P.turn(game,0);
  P.turn(game,0);
  assert.equal(P.grade(game),2);
  assert.equal(P.undo(game),false);
});

test('Prism: challenge loss freezes the board, reset and last-turn victory',()=>{
  const game=P.create(P.campaign(2),true);
  for (let i=0;i<game.limit;i++) assert.ok(P.turn(game,0));
  assert.equal(game.status,'lost');
  assert.equal(P.grade(game),0);
  assert.equal(P.turn(game,0),false);
  P.restart(game);
  assert.equal(game.status,'playing');
  assert.equal(game.history.length,0);
  assert.deepEqual(game.state,game.start);
  assert.equal(game.limit,game.par+3);
  game.limit=game.par;
  playOptimal(game);
});

// Minimal event surface for testing the controller without launching a browser.
function controller(storage,Clock=Date,loadScripts=false) {
  const ids={},events={},active=[];
  function element() {
    const children=[], classes=new Set();
    return {children,dataset:{},classList:{add:k=>classes.add(k),remove:k=>classes.delete(k),
        contains:k=>classes.has(k),toggle(k,on){if(on) classes.add(k);else classes.delete(k);}},style:{setProperty(){}},
      append(node){children.push(node);},replaceChildren(){children.length=0;},
      setAttribute(key,val){this[key]=val;},querySelector(){return element();},querySelectorAll(){return [];},focus(){},closest(){return null;},
      get firstElementChild(){return children[0];}, get lastElementChild(){return children.at(-1);}};
  }
  for (const [,id] of read('index.html').matchAll(/id="([^"]+)"/g)) ids[id]=element();
  for (const id of ['begin','random','daily','choose','overlay']) {ids[id].append(element()); ids[id].append(element());}
  ids.content.querySelectorAll=selector=>{
    const key=selector==='[data-page]'?'page':'index';
    const matches=ids.content.innerHTML.matchAll(new RegExp('data-'+key+'="(\\d+)"','g'));
    const buttons=Array.from(matches,([,n])=>({dataset:{[key]:n}}));
    ids.content[key]=buttons;
    return buttons;
  };
  const document={body:element(),getElementById:id=>ids[id],createElement:element,querySelector:()=>element(),addEventListener:(name,f)=>{events[name]=f;}};
  const window={scrollTo(){},ArcadeSolo:{active:on=>active.push(on)},addEventListener:document.addEventListener};
  const localStorage={setItem:(k,v)=>storage.set(k,v),getItem:k=>storage.get(k)};
  const sandbox={document,window,localStorage,Date:Clock};
  if (loadScripts) {
    vm.createContext(sandbox);
    for (const [,file] of read('index.html').matchAll(/<script defer src="([a-z]+\.js)"/g)) {
      vm.runInContext(read(file),sandbox,{filename:file});
    }
  } else vm.runInNewContext(read('garden.js'),{...sandbox,Prism:P,PrismArt:Art,PrismWild:W});
  return {ids,events,active};
}

test('Prism: menu, settlement, save and resume, pause and chat isolation',()=>{
  const storage=new Map();
  const {ids,events,active}=controller(storage);
  ids.begin.onclick();
  assert.equal(active.at(-1),true);
  ids.cells.children.find(c=>c.dataset.optic).onclick();
  assert.equal(active.at(-1),false);
  assert.equal(ids.heading.textContent,'花朵盛开');
  ids.buttons.children[0].onclick();
  ids.cells.children.find(c=>c.dataset.optic).onclick();
  assert.equal(ids.steps.textContent,'已用 1 步');
  events.keydown({code:'KeyZ',target:{closest:()=>true}});
  assert.equal(ids.steps.textContent,'已用 1 步');
  events['arcade-pause']();
  assert.equal(active.at(-1),false);
  assert.equal(ids.heading.textContent,'花园小憩');
  ids.buttons.children[0].onclick();
  assert.equal(active.at(-1),true);
  const loaded=controller(storage);
  loaded.ids.begin.onclick();
  assert.equal(loaded.ids.steps.textContent,'已用 1 步');
  loaded.ids.undo.onclick();
  assert.equal(loaded.ids.steps.textContent,'已用 0 步');
  loaded.ids.random.onclick();
  loaded.ids.hint.onclick();
  assert.equal(loaded.ids.hint.disabled,true);
  const random=controller(storage);
  random.ids.random.onclick();
  assert.equal(random.ids.hint.disabled,true);
  assert.equal(random.ids.beams.innerHTML,loaded.ids.beams.innerHTML);
  random.events.blur();
  assert.equal(random.active.at(-1),false);
  assert.deepEqual([...storage.keys()],['prism.garden.v1']);
});

test('Prism: challenge continues after closing the page and resets its streak on replay',()=>{
  const storage=new Map(), key='prism.garden.v1';
  storage.set(key,JSON.stringify({random:{seed:17,round:5,difficulty:5},record:5}));
  const {ids,active}=controller(storage);
  ids.random.onclick();
  const game=P.create(P.challenge(17,5),true);
  while (game.status==='playing') {
    const p=P.solve(game.board,game.state).hint;
    ids.cells.children[p.i].onclick();
    P.turn(game,p.k);
  }
  assert.equal(ids.heading.textContent,'花开不息');
  assert.equal(active.at(-1),false);
  assert.equal(JSON.parse(storage.get(key)).record,6);
  const loaded=controller(storage).ids;
  loaded.random.onclick();
  assert.match(loaded.chapter.textContent,/6 连胜/);
  loaded.reset.onclick();
  loaded.buttons.children[1].onclick();
  assert.match(loaded.chapter.textContent,/0 连胜/);
  assert.equal(JSON.parse(storage.get(key)).record,6);
  const reloaded=controller(storage).ids;
  reloaded.random.onclick();
  assert.equal(reloaded.beams.innerHTML,loaded.beams.innerHTML);
  assert.equal(reloaded.steps.textContent,loaded.steps.textContent);
});
const key='prism.garden.v1';
const stored=storage=>JSON.parse(storage.get(key));
const clickText=(ids,text)=>ids.buttons.children.find(button=>button.textContent===text).onclick();

function playController(ids,puzzle,skip=0) {
  const g=P.create(puzzle);
  for (let i=0;i<g.par;i++) {
    const {hint}=P.solve(g.board,g.state);
    if (i>=skip) ids.cells.children[hint.i].onclick();
    assert.ok(P.turn(g,hint.k));
  }
  assert.equal(g.status,'won');
}

test('Prism: stage selector switches chapters, restores ice levels, never charges blocked taps',()=>{
  const storage=new Map();
  const {ids}=controller(storage);
  ids.advanced.onclick();
  assert.equal(ids.content.index.length,20);
  assert.equal(ids.content.index[0].dataset.index,'20');
  ids.content.page[0].onclick();
  assert.equal(ids.content.index[0].dataset.index,'0');
  ids.content.page[1].onclick();
  ids.content.index[8].onclick();
  assert.equal(ids.title.textContent,'融雪时分');
  const puzzle=P.campaign(28);
  const frozen=ids.cells.children[puzzle.board.pieces[2].i];
  frozen.onclick();
  assert.match(ids.tip.textContent,/冰封/);
  assert.equal(ids.steps.textContent,'已用 0 步');
  assert.equal(stored(storage).saves[28].history.length,0);
  const dye=ids.cells.children[puzzle.board.pieces[1].i];
  dye.onclick();dye.onclick();
  assert.ok(!frozen.classList.contains('locked'));
  frozen.onclick();
  const loaded=controller(storage).ids;
  loaded.begin.onclick();
  assert.equal(loaded.steps.textContent,'已用 3 步');
  assert.equal(loaded.beams.innerHTML,ids.beams.innerHTML);
  loaded.hint.onclick();
  assert.match(loaded.tip.textContent,/还需 2 步/);
  playController(loaded,puzzle,3);
  assert.equal(stored(storage).stars[28],2);
});

test('Prism: previous complete campaigns enter chapter six unless there is a pending save',()=>{
  const storage=new Map();
  const prior={stars:Array(20).fill(3),index:1,moves:[1,3]};
  storage.set(key,JSON.stringify(prior));
  let ids=controller(storage).ids;
  ids.begin.onclick();
  assert.equal(ids.title.textContent,P.stages[20][0]);
  assert.deepEqual(stored(storage).stars,prior.stars);
  const gate=ids.cells.children[P.reference(20).gates[0].i];
  gate.onclick();
  assert.match(ids.beams.innerHTML,/class="connect"/);
  gate.onclick();
  assert.doesNotMatch(ids.beams.innerHTML,/class="connect"/);
  storage.set(key,JSON.stringify({...prior,saves:[null,{history:[0],hints:0}]}));
  ids=controller(storage).ids;
  ids.begin.onclick();
  assert.equal(ids.title.textContent,P.stages[1][0]);
  assert.equal(ids.steps.textContent,'已用 1 步');
});

test('Prism: selecting a flower traces its real input branches through a gate',()=>{
  const puzzle=P.campaign(39), {board:b}=puzzle, t=P.trace(b,b.initial);
  const selected=b.flowers.find(f=>f.i===37);
  const marked=Art.branches(b,t.beams,selected.i);
  assert.ok(marked.size>3 && marked.size<t.beams.length);
  const last=t.beams.filter((m,i)=>marked.has(i) && b.next[m.i*4+m.d]===selected.i);
  assert.equal(last.reduce((c,m)=>c|m.c,0),7);
  assert.match(Art.rays(b,t,selected.i),/class="connect"/);
});

test('Prism: reverse trace keeps both equal-color sources at a merge and terminates on loops',()=>{
  const b=P.parse(['....','>A.1','.^..'],'11');
  const {beams}=P.trace(b,b.initial);
  const trace=Art.branches(b,beams,7);
  for (const light of b.lights) {
    assert.ok(beams.some((m,i)=>trace.has(i) && m.i===light.i));
  }
  assert.ok(beams.some((m,i)=>m.d===3 && m.i===5 && !trace.has(i)));
  const loop=P.parse(['./..\\','>A.1.','.\\../'],'1');
  const rays=P.trace(loop,loop.initial);
  assert.ok(Art.branches(loop,rays.beams,8).size<=rays.beams.length);
});

test('Prism: daily remix is deterministic and all twelve templates remain playable',()=>{
  const templates=new Set();
  for (let day=20799;day<20811;day++) {
    const puzzle=P.daily(day);
    assert.ok(P.trace(puzzle.board,puzzle.board.initial).won);
    assert.ok(puzzle.par>=6);
    templates.add(puzzle.index);
    playOptimal(P.create(puzzle));
  }
  assert.equal(templates.size,12);
  assert.deepEqual(P.daily(20807),P.daily(20807));
});

test('Prism: daily saves, midnight rollover and result replay are isolated from the main garden',()=>{
  const storage=new Map();
  const initial={index:5,stars:[3,2],moves:[1,4],saves:[null,null,null,null,null,{history:[0]}]};
  storage.set(key,JSON.stringify(initial));
  let time=new Date(2026,11,19,23,58);
  class Clock extends Date {
    constructor(...args) {super(...(args.length?args:[time.getTime()]));}
  }
  const day=Date.UTC(2026,11,19)/86400000, puzzle=P.daily(day);
  let {ids}=controller(storage,Clock);
  ids.daily.onclick();
  ids.cells.children[P.solve(puzzle.board,puzzle.start).hint.i].onclick();
  const resumed=controller(storage,Clock);
  ids=resumed.ids;
  ids.daily.onclick();
  assert.equal(ids.steps.textContent,'已用 1 步');
  time=new Date(2026,11,20,0,1);
  playController(ids,puzzle,1);
  assert.equal(ids.heading.textContent,'今日花阵盛开');
  const settlement=storage.get(key), daily=stored(storage).days[day];
  assert.equal(daily.stars,3);
  assert.equal(daily.best,puzzle.par);
  assert.equal(stored(storage).index,initial.index);
  assert.deepEqual(stored(storage).saves,initial.saves);
  assert.deepEqual(stored(storage).stars,initial.stars);
  clickText(ids,'光路复盘');
  assert.equal(ids.review.hidden,false);
  ids.timeline.oninput({target:{value:'0'}});
  assert.equal(ids.prev.disabled,true);
  ids.next.onclick();
  assert.equal(ids.steps.textContent,'1 / '+puzzle.par+' 步');
  ids.cells.children.find(c=>c.dataset.optic).onclick();
  assert.match(ids.tip.textContent,/复盘中/);
  ids.exit.onclick();
  assert.equal(ids.heading.textContent,'今日花阵盛开');
  assert.equal(storage.get(key),settlement);
  assert.equal(resumed.active.at(-1),false);
  clickText(ids,'返回花园');
  ids.daily.onclick();
  assert.equal(ids.title.textContent,P.daily(day+1).board.title);
  assert.equal(ids.steps.textContent,'已用 0 步');
  assert.equal(stored(storage).days[day].best,puzzle.par);
  assert.ok(stored(storage).days[day+1].save);
});

test('Prism: reviewing a streak win does not grant the reward twice or change the next seed',()=>{
  const storage=new Map([[key,JSON.stringify({random:{seed:17,round:5,difficulty:5}})]]);
  const {ids,active}=controller(storage);
  ids.random.onclick();
  playController(ids,P.challenge(17,5));
  const snapshot=storage.get(key);
  clickText(ids,'光路复盘');
  ids.prev.onclick();
  ids.next.onclick();
  ids.exit.onclick();
  assert.equal(active.at(-1),false);
  assert.equal(storage.get(key),snapshot);
  clickText(ids,'下一庭');
  assert.equal(stored(storage).random.round,6);
  assert.equal(stored(storage).random.seed,JSON.parse(snapshot).random.seed);
});
test('Prism: legacy alternating streaks retain their unlocked mechanics',()=>{
  const varied=[2,5,8,11,14,17].map(round=>P.streak(52736+round*23873,round));
  assert.ok(varied[0].board.gates.length>=2);
  assert.ok(varied[1].board.axes.some(a=>a.members.length>1));
  for (const puzzle of varied.slice(2)) assert.ok(puzzle.board.axes.some(a=>a.frozen));
  for (const puzzle of varied) playOptimal(P.create(puzzle,true));
  assert.deepEqual(P.streak(17,4),P.challenge(17,4));
});

test('Prism: losing and retrying a special streak board reuses its variant across reload',()=>{
  const initial={random:{seed:9876,round:5,difficulty:5,varied:true},record:5};
  const storage=new Map([[key,JSON.stringify(initial)]]);
  const {ids}=controller(storage);
  ids.random.onclick();
  const before=ids.beams.innerHTML, puzzle=P.streak(9876,5);
  const piece=puzzle.board.pieces.find(p=>p.n===2);
  for(let i=0;i<puzzle.par+3;i++) ids.cells.children[piece.i].onclick();
  assert.equal(ids.heading.textContent,'步数已用尽');
  clickText(ids,'重试本局');
  assert.equal(stored(storage).random.round,0);
  assert.equal(stored(storage).random.difficulty,5);
  assert.equal(stored(storage).record,5);
  const reload=controller(storage).ids;
  reload.random.onclick();
  assert.equal(reload.beams.innerHTML,before);
  assert.equal(reload.title.textContent,puzzle.board.title);
});

test('Prism: selecting a flower reports missing and extra channels without a move',()=>{
  const storage=new Map([[key,JSON.stringify({index:28})]]);
  const {ids}=controller(storage);
  ids.begin.onclick();
  const b=P.reference(28);
  const f=b.flowers[0], before=storage.get(key);
  ids.goals.children[0].onclick();
  assert.equal(ids.cells.children[f.i]['aria-pressed'],'true');
  assert.match(ids.tip.textContent,/还缺绿光/);
  assert.equal(storage.get(key),before);
  for (const k of [1,1,2,0]) ids.cells.children[b.pieces[k].i].onclick();
  assert.match(ids.tip.textContent,/移开多余的红光/);
  ids.cells.children[f.i].onclick();
  assert.equal(ids.goals.children[0]['aria-pressed'],'false');
  assert.equal(stored(storage).saves[28].history.length,4);
});

test('Prism: local scripts initialize the saved board in HTML order without CommonJS',()=>{
  const storage=new Map([[key,JSON.stringify({index:39})]]);
  const ui=controller(storage,Date,true).ids;
  ui.begin.onclick();
  assert.equal(ui.title.textContent,'永昼花园');
  assert.equal(ui.par.textContent,'最优 18 步');
  assert.match(ui.palette.innerHTML,/id="pg-brass"/);
  assert.ok(ui.cells.children.some(c=>c.innerHTML?.includes('class="swirl')));
  assert.doesNotMatch(read('index.html'),/<script(?![^>]*\bsrc=)|\son(?:load|click|input)=/);
  const ids=new Set(Array.from(read('index.html').matchAll(/id="([^"]+)"/g),m=>m[1]));
  for(const [,id] of read('garden.js').matchAll(/\$\('([^']+)'\)/g)) assert.ok(ids.has(id),id);
});
test('Prism: a selected source follows splits and merges, with no false upstream branches',()=>{
  const b=P.parse(['....','>A.1','.^..'],'11');
  const {beams}=P.trace(b,b.initial);
  for(const src of b.lights){
    const marked=Art.branches(b,beams,src.i);
    const lit=beams.filter((_,i)=>marked.has(i));
    assert.deepEqual(lit.filter(m=>m.parent===-1).map(m=>m.i),[src.i]);
    assert.ok(lit.some(m=>m.d===3 && m.i===5));
    assert.ok(lit.some(m=>m.d===0 && m.i===6));
  }
  const storage=new Map([[key,JSON.stringify({index:21})]]);
  const {ids}=controller(storage);
  ids.begin.onclick();
  const board=P.reference(21),lamp=ids.cells.children[board.lights[0].i];
  lamp.onclick();
  assert.match(ids.tip.textContent,/正在追踪/);
  ids.cells.children[board.pieces[0].i].onclick();
  assert.equal(lamp['aria-pressed'],'true');
  assert.equal(stored(storage).saves[21].history.length,1);
  lamp.onclick();
  assert.equal(lamp['aria-pressed'],'false');
});

test('Prism: end of advanced campaign plays through the controller with 18 moves and 120 stars',()=>{
  const storage=new Map([[key,JSON.stringify({index:39,stars:Array(39).fill(3)})]]);
  const {ids,active}=controller(storage);
  ids.begin.onclick();
  playController(ids,P.campaign(39));
  assert.equal(ids.heading.textContent,'本章盛放');
  assert.equal(stored(storage).index,40);
  assert.equal(stored(storage).stars.reduce((a,b)=>a+b),120);
  assert.equal(stored(storage).moves[39],18);
  assert.equal(active.at(-1),false);
  clickText(ids,'光路复盘');
  ids.timeline.oninput({target:{value:'0'}});
  for(let i=0;i<18;i++) ids.next.onclick();
  assert.equal(ids.next.disabled,true);
  assert.match(ids.goalTitle.textContent,/已开 5 \/ 5/);
  ids.exit.onclick();
  clickText(ids,'关卡图鉴');
  assert.equal(ids.content.index[19].dataset.index,'39');
});
test('Prism: complete a fresh campaign, reload at chapter boundaries and keep all awards',()=>{
  const storage=new Map();
  let {ids}=controller(storage);
  ids.begin.onclick();
  for(let i=0;i<P.stages.length;i++) {
    const puzzle=P.campaign(i);
    assert.equal(ids.title.textContent,puzzle.board.title);
    assert.equal(ids.steps.textContent,'已用 0 步');
    playController(ids,puzzle);
    assert.equal(stored(storage).stars[i],3);
    assert.equal(stored(storage).moves[i],puzzle.par);
    assert.equal(stored(storage).saves[i],null);
    if(i===P.stages.length-1) break;
    assert.equal(stored(storage).index,i+1);
    if(i%4===3) {
      assert.equal(ids.heading.textContent,'本章盛放');
      ids=controller(storage).ids;
      ids.begin.onclick();
    } else clickText(ids,'下一关');
  }
  assert.equal(ids.heading.textContent,'满园盛放');
  clickText(ids,'返回花园');
  assert.match(ids.choose.lastElementChild.textContent,/60 \/ 60.*180/);
});

test('Prism: invalid histories and unavailable storage still permit local play',()=>{
  const storage=new Map([[key,JSON.stringify({index:28,saves:Array(28).fill(null).concat({history:[2,0]})})]]);
  let {ids}=controller(storage);
  ids.begin.onclick();
  assert.equal(ids.steps.textContent,'已用 0 步');
  assert.deepEqual(stored(storage).saves[28].history,[]);
  ids=controller({get(){throw Error('blocked');},set(){throw Error('blocked');}}).ids;
  ids.begin.onclick();
  assert.equal(ids.warning.hidden,false);
  playController(ids,P.campaign(0));
  assert.equal(ids.heading.textContent,'花朵盛开');
  clickText(ids,'下一关');
  assert.equal(ids.title.textContent,P.stages[1][0]);
});
