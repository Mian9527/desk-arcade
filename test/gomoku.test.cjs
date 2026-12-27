'use strict';

const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const E=require('../release/public/gomoku/engine.js');
const dir=path.join(__dirname,'../release/public/gomoku');
const read=name=>fs.readFileSync(path.join(dir,name),'utf8');
const advance=(g,list)=>{
  for (const name of list.split(' ')) assert.equal(E.play(g,E.point(name,g.n)),true,name);
  return g;
};
const nine=opts=>E.create({n:9,...opts});
const tactic=(black,white,exact=false)=>{
  const g=nine({exact});
  for (const [colour,line] of [[1,black],[2,white]]) {
    if (line) for (const s of line.split(' ')) g.board[E.point(s,9)]=colour;
  }
  return g;
};

test('默认自由五子，四向成五，越界、重落和终局落子无效',()=>{
  const g=E.create();
  assert.deepEqual([g.kind,g.n,g.exact,g.swap,E.turn(g)],['solo',15,false,false,1]);
  for (const p of [-1,225,'1',NaN,.5,null,{},undefined]) assert.equal(E.play(g,p),false);
  assert.ok(E.play(g,0));assert.equal(E.play(g,0),false);
  assert.deepEqual(g.moves,[0]);
  for (const diff of [1,9,10,8]) {
    const game=nine();
    const p=diff===8 ? 4 : 0;
    for (let i=0;i<5;i++) {
      assert.ok(E.play(game,p+i*diff));
      if (i!==4) assert.ok(E.play(game,80-i));
    }
    assert.equal(game.result.winner,1);
    assert.equal(game.result.line.length,5);
    assert.equal(E.play(game,70),false);
    assert.equal(E.previous(game),null);
    assert.equal(E.choose(game),null);
    assert.deepEqual(E.restore(E.pack(game)),game);
  }
  const wrap=advance(nine(),'H1 A4 I1 B4 A2 C4 B2 H5 C2');
  assert.equal(wrap.result,null);
});

test('长连按规则分别处理，精确五连可同手跨向获胜',()=>{
  const seq='A5 A1 B5 B1 C5 D1 E5 E1 F5 A2 D5';
  assert.equal(advance(nine(),seq).result.line.length,6);
  const exact=advance(nine({exact:true}),seq);
  assert.equal(exact.result,null);
  const g=tactic('A5 B5 C5 E5 F5 D1 D2 D3 D4','',true);
  const gap=E.point('D5',9);
  assert.ok(E.analyze(g,gap,1).win);
  assert.ok(E.play(g,gap));
  assert.equal(g.result.line.length,5);
  const over=tactic('A5 B5 C5 E5 F5','',true);
  assert.equal(E.analyze(over,gap,1).win,false);
  assert.notEqual(E.choose(over,2),gap);
});

test('满盘和棋，可从终局重开，不改变原棋谱',()=>{
  const g=nine({kind:'pair'}), colour=[[],[]];
  for (let p=0;p<81;p++) colour[((p%9+2*Math.floor(p/9))%4)>>1].push(p);
  for (let i=0;i<81;i++) assert.ok(E.play(g,colour[i%2].shift()));
  assert.deepEqual(g.result,{winner:0,line:[]});
  const fresh=E.create(g);
  assert.equal(fresh.moves.length,0);
  assert.ok(fresh.board.every(p=>!p));
  assert.equal(g.moves.length,81);
});

test('交换开局由后手决定，仍由白落子；悔棋退回人类选择点',()=>{
  const g=nine({swap:true,human:2});
  assert.ok(E.computer(g));
  E.play(g,40);
  assert.ok(E.pending(g));assert.ok(!E.computer(g));
  assert.equal(E.choose(g),null);
  assert.equal(E.play(g,41),false);
  assert.deepEqual(E.restore(E.pack(g)),g);
  assert.ok(E.decide(g,true));
  assert.equal(E.decide(g,false),false);
  assert.equal(E.player(g),1);
  assert.equal(E.turn(g),2);
  assert.ok(E.computer(g));
  E.play(g,41);
  const prev=E.previous(g);
  assert.ok(E.pending(prev));assert.equal(prev.moves.length,1);
  assert.ok(E.decide(prev,false));assert.ok(!E.computer(prev));
  assert.deepEqual(E.restore(E.pack(prev)),prev);
  const pair=nine({kind:'pair',swap:true});
  E.play(pair,40);E.decide(pair,false);E.play(pair,41);
  assert.equal(E.previous(pair).decision,false);
  const solo=advance(nine(),'E5 E4');
  assert.equal(E.previous(solo).moves.length,0);
});

test('三档电脑识别断四、活三、双活三和自身必胜，分析不修改棋盘',()=>{
  for (const [b,w,good] of [
    ['', 'B5 C5 E5 F5',['D5']],
    ['', 'C5 D5 F5',['E5']],
    ['', 'D5 E5 F5',['C5','G5']],
    ['', 'D5 F5 E4 E6',['E5']],
    ['A1 B1 C1 D1','A2 B2 C2 D2',['E1']]
  ]) {
    const g=tactic(b,w), copy=structuredClone(g);
    for (const level of [0,1,2]) assert.ok(good.includes(E.coord(E.choose(g,level,()=>0),9)));
    assert.deepEqual(g,copy);
  }
  const fork=tactic('D5 F5 E4 E6','');
  assert.equal(E.analyze(fork,40,1).threes,2);
  const double=tactic('B5 C5 D5 E2 E3 E4','A5 E1');
  assert.equal(E.analyze(double,40,1).fours,2);
  assert.equal(E.choose(double,2),40);
  assert.equal(E.analyze(double,E.point('A5',9),1),null);
});

test('全部原创题有解，可续玩且不能悔掉题面，手数用尽判负',()=>{
  const data=E.blank();
  E.puzzles.forEach((q,puzzle)=>{
    let g=E.create({kind:'puzzle',puzzle});
    assert.equal(g.result,null);assert.equal(E.previous(g),null);
    assert.ok(E.play(g,q.answer));
    while (!g.result) {
      g=E.restore(E.pack(g));
      assert.ok(E.play(g,E.choose(g,2)));
    }
    assert.equal(g.result.winner,1,q.name);
    assert.ok(g.moves.length-g.seed.length<=2*q.limit-1);
    assert.ok(E.finish(data,g));
  });
  assert.equal(data.solved.length,E.puzzles.length);
  const fail=E.create({kind:'puzzle',puzzle:0});
  E.play(fail,0);
  assert.equal(fail.result.limit,true);
  assert.deepEqual(E.restore(E.pack(fail)),fail);
});

test('挑战开局变化，实战连赢两局，续战墨量封顶，落败后保留纪录',()=>{
  for (let stage=0;stage<22;stage++) {
    const [a,b]=E.routes(stage);
    assert.notEqual(a.n,b.n);assert.notEqual(a.human,b.human);
    for (const o of [a,b]) {
      const g=E.create(o);
      assert.equal(g.result,null);assert.equal(E.previous(g),null);
      assert.deepEqual(E.restore(E.pack(g)),g);
    }
  }
  let data=E.blank();
  data.run={wins:0,ink:4,match:null};
  for (const stage of [0,1]) {
    let g=E.create({kind:'run',stage,route:0});
    while (!g.result) {
      const p=E.choose(g,E.computer(g)?g.level:2,()=>.65);
      assert.ok(E.play(g,p));
      if (g.moves.length===7) {
        data.run.match=E.pack(g);
        data=E.load(JSON.stringify(data));
        g=E.restore(data.run.match);
      }
    }
    assert.equal(g.result.winner,1);
    assert.ok(E.finish(data,g));
    assert.equal(data.run.wins,stage+1);
    assert.equal(data.run.ink,5);
    assert.equal(data.best,stage+1);
    data=E.load(JSON.stringify(data));
  }
  const loss=E.create({kind:'run',stage:2,route:1});
  data.run.match=E.pack(loss);
  loss.result={winner:1,line:[],resign:true};
  assert.ok(E.finish(data,loss));
  data=E.load(JSON.stringify(data));
  assert.equal(data.run,null);
  assert.equal(data.best,2);
  assert.deepEqual(E.restore(data.last),loss);
});

test('畸形、越界、提前结束与伪造开局的存档不可恢复，各模式独立',()=>{
  for (const corrupt of ['{','','null','[]','{"version":2}']) assert.deepEqual(E.load(corrupt),E.blank());
  const good=E.pack(advance(E.create(),'H8 G7'));
  for (const patch of [{n:999},{kind:'fake'},{decision:true},{moves:[0,0]},{moves:[999]},
      {moves:Array(226).fill(0)},{moves:[0,15,1,16,2,17,3,18,4,19]}])
    assert.equal(E.restore({...good,...patch}),null);
  const run=E.pack(E.create({kind:'run',route:1,stage:2}));
  run.moves[0]=0;
  assert.equal(E.restore(run),null);
  const lesson=E.pack(E.create({kind:'puzzle',puzzle:4}));
  const profile=E.load(JSON.stringify({version:1,best:-4,solved:[2,2,'2',-1,80],
    run:{wins:2,ink:7,match:run},match:good,lesson}));
  assert.equal(profile.run,null);assert.equal(profile.best,0);
  assert.deepEqual(profile.solved,[2]);assert.deepEqual(profile.match,good);assert.deepEqual(profile.lesson,lesson);
});

test('路径、标题、CSP、共享脚本顺序和资源边界',()=>{
  const html=read('index.html');
  assert.ok(html.includes('<title>五子棋</title>'));
  assert.ok(html.includes('href="/"'));
  assert.ok(html.includes('<script defer src="/chat.js" data-chat="public" data-collapse="all"></script><script defer src="/solo.js"></script>'));
  assert.doesNotMatch(html,/\son\w+=|<script(?! defer src=)|<style|https?:\/\//i);
  for (const name of fs.readdirSync(dir)) {
    assert.match(name,/^[a-z]+\.(html|js|css|svg)$/);
    if (name.endsWith('.js')) assert.doesNotMatch(read(name),/\b(fetch|WebSocket|XMLHttpRequest|eval)\s*\(/);
    if (name.endsWith('.svg')) assert.doesNotMatch(read(name),/<script|<text|href="(?!#)/i);
  }
  const ids=Array.from(html.matchAll(/ id="([^"]+)"/g),m=>m[1]);
  assert.equal(new Set(ids).size,ids.length);
  for (const m of read('game.js').matchAll(/(?:\$|click)\('([a-zA-Z]+)'/g)) assert.ok(ids.includes(m[1]),m[1]);
});

// Run the input/state controller without a browser, sockets, real timers or user storage.
function harness(blocked=false) {
  const gradient={addColorStop(){}};
  const ctx=new Proxy({}, {get:(o,key)=>o[key]??(()=>gradient)});
  class Element {
    constructor() {
      this.children=[];this.handlers={};this.hidden=false;this.dataset={};
      this.classList={toggle(){}};
    }
    set innerHTML(val) { this.children=[];this.grid=val.includes('class="grid"')?new Element():null; }
    append(el) {this.children.push(el);}
    replaceChildren(...children) {this.children=children;}
    querySelector(key) {return key==='.grid'?this.grid:key==='b'?(this.name??=new Element()):null;}
    setAttribute() {}
    focus() {}
    closest() {return null;}
    getContext() {return ctx;}
    getBoundingClientRect() {return {left:0,top:0,width:1000,height:1000};}
    addEventListener(type,fn) {(this.handlers[type]??=[]).push(fn);}
    emit(type,event={}) {
      for (const fn of this.handlers[type]||[]) fn({target:this,preventDefault(){},...event});
    }
    click() {assert.ok(!this.disabled);this.emit('click');}
  }
  const els=Object.fromEntries(Array.from(read('index.html').matchAll(/ id="([^"]+)"/g),m=>[m[1],new Element()]));
  els.shade.hidden=true;
  const window=new Element(),document=new Element();
  let saved,job,playing;
  Object.assign(document,{getElementById:id=>els[id],querySelector:s=>els[s.slice(1)],createElement:()=>new Element()});
  Object.assign(window,{Gomoku:E,scrollTo(){},ArcadeSolo:{active(v){playing=v;}}});
  const env=vm.createContext({window,document,localStorage:{
    getItem(){if(blocked)throw Error();return saved;},
    setItem(key,value){assert.equal(key,'gomoku.records.v1');if(blocked)throw Error();saved=value;}
  },setTimeout(fn){job=fn;return 1;},clearTimeout(){job=null;}});
  for (const file of ['board.js','game.js']) vm.runInContext(read(file),env,{filename:file});
  return {els,window,document,playing:()=>playing,profile:()=>E.load(saved),
    tick:()=>{const next=job;job=null;next?.();},modal:i=>els.buttons.children[i].click()};
}

test('模拟控制器落子、暂停中断电脑、悔棋、重开、聊天暂停、挑战续玩和复盘',()=>{
  const {els,window,document,playing,profile,tick,modal}=harness();
  assert.equal(playing(),false);
  els.short.click();
  assert.equal(playing(),true);
  els.board.emit('click',{clientX:500,clientY:500});
  assert.deepEqual(profile().match.moves,[40]);
  window.emit('blur');tick();
  assert.equal(playing(),false);assert.deepEqual(profile().match.moves,[40]);
  modal(0);tick();
  assert.equal(profile().match.moves.length,2);
  els.review.click();assert.equal(playing(),false);
  els.first.click();assert.match(els.count.textContent,/已落 0 手/);
  els.leave.click();assert.equal(playing(),true);
  els.undo.click();assert.equal(profile().match.moves.length,0);
  window.emit('keydown',{key:'Enter'});
  els.reset.click();modal(1);tick();assert.equal(profile().match.moves.length,0);
  window.emit('arcade-pause');assert.equal(playing(),false);
  modal(0);document.hidden=true;document.emit('visibilitychange');assert.equal(playing(),false);
  document.hidden=false;modal(2);modal(1);els.challenge.click();modal(0);
  els.hint.click();assert.equal(profile().run.ink,2);
  els.home.click();modal(1);els.challenge.click();
  assert.equal(profile().run.hint,40);assert.ok(els.hint.disabled);
  window.emit('keydown',{key:'Enter'});els.home.click();modal(1);tick();
  assert.equal(profile().run.hint,undefined);
  assert.deepEqual(profile().run.match.moves,[40]);
  els.challenge.click();tick();
  assert.equal(profile().run.match.moves.length,2);
  els.undo.click();assert.equal(profile().run.ink,1);
  els.reset.click();modal(1);
  assert.equal(profile().run,null);assert.equal(playing(),false);
  modal(1);els.leave.click();modal(2);
  els.last.click();els.leave.click();
  assert.equal(els.menu.hidden,false);
});

test('禁写时仍可解题和复盘，保留选色与键盘控制',()=>{
  const {els,window,playing,modal}=harness(true);
  assert.equal(els.storage.hidden,false);
  els.training.click();els.details.grid.children[0].click();
  els.hint.click();
  window.emit('keydown',{key:'Enter'});
  assert.equal(els.heading.textContent,'破题成功');assert.equal(playing(),false);
  modal(2);els.first.click();els.leave.click();modal(3);
  els.setup.click();els.details.children[0].children[1].click();
  els.details.children[3].children[1].click();modal(0);
  window.emit('keydown',{key:'ArrowRight'});window.emit('keydown',{key:'Enter'});
  assert.equal(els.heading.textContent,'后手选色');
  modal(1);assert.match(els.white.name.textContent,/甲方/);
  window.emit('keydown',{key:'ArrowRight'});window.emit('keydown',{key:'ArrowRight'});
  window.emit('keydown',{key:'Enter'});
  assert.match(els.recent.textContent,/白 I8/);
});

test('未结束离场可取消，暂停、复盘步数与待落子均保留',()=>{
  const {els,window,playing,profile,tick,modal}=harness();
  els.short.click();
  window.emit('keydown',{key:'Enter'});
  els.home.click();tick();
  assert.equal(els.heading.textContent,'回棋室？');
  assert.deepEqual(profile().match.moves,[40]);
  modal(0);tick();assert.equal(profile().match.moves.length,2);
  els.review.click();els.first.click();els.home.click();
  window.emit('keydown',{key:'Escape'});
  assert.equal(els.replay.hidden,false);
  assert.match(els.count.textContent,/已落 0 手/);
  els.leave.click();els.pause.click();modal(2);modal(0);
  assert.equal(els.heading.textContent,'棋局暂停');
  assert.equal(playing(),false);
  modal(2);modal(1);assert.equal(els.menu.hidden,false);
  els.resume.click();assert.equal(playing(),true);
  assert.equal(profile().match.moves.length,2);
});
