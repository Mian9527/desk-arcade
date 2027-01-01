'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const dir = path.join(__dirname, '../release/public/ur');
const U = require(path.join(dir, 'engine.js'));
const source = file => fs.readFileSync(path.join(dir,file),'utf8');
function apply(g,...steps){
  for(const code of steps)assert.equal(U.act(g,code),true,'unexpected refusal: '+code);
}
function reject(g,...steps){
  const before=structuredClone(g);
  for(const code of steps)assert.equal(U.act(g,code),false,'unexpected acceptance: '+code);
  assert.deepEqual(g,before);
}

test('ur: four binary dice, forced play, zeros and roll resume',()=>{
  const histogram=[0,0,0,0,0];
  for(let i=0;i<16;i++)histogram[U.bitCount(i)]++;
  assert.deepEqual(histogram,[1,4,6,4,1]);
  assert.deepEqual(histogram,U.weights);
  const g=U.game();
  reject(g,-1,16,1.4,'2',33,31);
  apply(g,0);
  assert.deepEqual(U.moves(g),[]);
  reject(g,16,1,32);
  apply(g,31,7);
  assert.equal(g.side,1);
  assert.deepEqual(U.moves(g),[{from:0,to:3,again:false,hit:false}]);
  assert.deepEqual(U.load(U.save(g)),g);
  reject(g,7,31,17,32);
});
test('ur: private paths, blockade, capture, center safety and bonus rolls',()=>{
  const g=U.game();
  apply(g,15,16);
  assert.equal(g.side,0);
  apply(g,15);
  assert.deepEqual(U.moves(g).map(m=>m.from),[4]);
  apply(g,20);
  assert.equal(g.stats[0].bonus,2);
  apply(g,3,24,15,16,15,20,3,24);
  assert.deepEqual(g.board,[[0,0,0],[10,0,0]]);
  assert.equal(g.stats[1].hits,1);
  apply(g,15,16,15,20,1,16,15,16,15);
  assert.deepEqual(g.board,[[8,1,0],[10,4,0]]);
  assert.deepEqual(U.moves(g).map(m=>m.from),[10]);
  reject(g,20);
  apply(g,26);
  assert.equal(g.side,1);
  assert.equal(g.stats[1].bonus,4);
  assert.deepEqual(U.load(U.save(g)),g);
});
test('ur: exact exit, no legal moves, final victory and reset',()=>{
  const g=U.game();
  g.board=[[14,15,15],[14,0,0]];
  apply(g,3);
  assert.deepEqual(U.moves(g),[]);
  apply(g,31,1,30,1,30);
  assert.equal(g.phase,'done');
  assert.equal(g.results[0].win,0);
  assert.deepEqual(g.results[0].out,[3,1]);
  reject(g,0,31,35);
  const fresh=U.game();
  assert.equal(fresh.phase,'roll');
  assert.deepEqual(fresh.history,[]);
  assert.equal(U.count(fresh,0,0),3);
});
test('ur: route modifiers work for both sides and wind cannot be reused',()=>{
  const g=U.game('tour');
  reject(g,0,16,35);
  apply(g,34,0,32,0);
  reject(g,32);
  apply(g,31,7,32,7,16);
  assert.deepEqual(g.wind,[false,false]);
  assert.deepEqual(U.load(U.save(g)),g);
  const b=U.game('tour');
  apply(b,33,15,16,3,20);
  assert.equal(b.side,0);
  assert.equal(b.stats[0].bonus,2);
  assert.equal(U.safe(b,6),false);
  const f=U.game('full');
  f.route='fort';f.board[0][0]=7;f.board[1][0]=11;
  assert.equal(U.moves(f,4).some(m=>m.to===11),false);
  assert.equal(U.safe(f,8),true);
  f.route='tide';
  assert.equal(U.moves(f,3)[0].again,true);
  assert.equal(U.moves(f,4)[0].hit,true);
});
function simulate(mode,seed,style=1,n=3){
  const g=U.game(mode,style,0,n);
  let rolls=0;
  while(g.phase!=='done'){
    if(g.phase==='break')apply(g,35);
    if(g.phase==='camp'){
      assert.deepEqual(U.load(U.save(g)),g);
      apply(g,33+g.results.length%2);
      assert.equal(g.size,3+g.results.length);
      assert.equal(g.side,g.results.length%2);
    }
    assert.equal(g.phase,'roll');
    assert.ok(++rolls<1600);
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    apply(g,seed>>>28);
    apply(g,U.choose(g,g.side?g.ai:2));
    for(const row of g.board){
      const on=row.filter(p=>p>0&&p<15);
      assert.equal(on.length,new Set(on).size);
      assert.equal(row.length,g.size);
    }
    assert.equal(g.board[0].some(p=>U.shared(p)&&g.board[1].includes(p)),false);
  }
  assert.deepEqual(U.load(U.save(g)),g);
  assert.equal(U.count(g,g.side,15),g.size);
  return g;
}
test('ur: seeded AI games cover three styles, both game sizes, and local play',()=>{
  for(let i=0;i<3;i++){
    assert.equal(simulate('quick',47+i,i).size,3);
    assert.equal(simulate('full',92+i,i).size,7);
  }
  assert.equal(simulate('duo',317,1,7).size,7);
});
test('ur: expedition can reach the fifth leg and ends as soon as one player wins three',()=>{
  const g=simulate('tour',4);
  assert.deepEqual(g.results.map(r=>r.size),[3,4,5,6,7]);
  assert.deepEqual(U.score(g),[3,2]);
  reject(g,35,33,34);
  assert.equal(simulate('tour',3).results.length,3);
});
test('ur: corrupt journal, invalid setup and malicious values are rejected',()=>{
  for(const raw of [undefined,'{','[]','null','0'.repeat(130000),
    '[1,"quick",0,1,3,[0,16]]','[1,"tour",1,0,3,[34,35]]',
    '[1,"quick",1,0,3,[1,1]]','[1,"__proto__",1,0,3,[]]',
    '[1,"duo",0,0,8,[]]','[1,"quick",1,0,3,[null]]',
    '[1,"quick",1,0,3,[{}]]','[2,"quick",1,0,3,[]]'])assert.equal(U.load(raw),null);
});
test('ur: local page and dependencies',()=>{
  const html=source('index.html');
  assert.match(html,/<title>乌尔王棋<\/title>/);
  assert.match(html,/<script defer src="\/chat.js" data-chat="public" data-collapse="all"><\/script><script defer src="\/solo.js"><\/script>/);
  assert.doesNotMatch(html,/\son\w+=|<script(?! defer src=)|https?:/i);
  assert.match(html,/href="\/"/);
  for(const f of fs.readdirSync(dir))assert.match(f,/^[a-z]+\.(html|css|js|svg)$/);
  for(const m of (source('style.css')+html).matchAll(/(?:url\(|(?:src|href)=")([a-z]+\.[a-z]+)/g))assert.ok(fs.existsSync(path.join(dir,m[1])));
  assert.doesNotMatch(source('cover.svg'),/<text|<image|<script/);
  assert.doesNotMatch(source('game.js')+source('engine.js'),/\b(fetch|WebSocket|XMLHttpRequest|eval)\b/);
});

// This small event harness exercises the controller without a browser or real storage.
function harness(blocked=false,random=()=>0.12){
  const make=()=>({
    events:{},classList:{toggle(){}},focus(){},setAttribute(){},
    querySelector(){return null},getBoundingClientRect(){return {x:0,y:0}},
    addEventListener(key,fn){this.events[key]=fn}
  });
  const nodes=Object.fromEntries([...source('index.html').matchAll(/id="(\w+)"/g)].map(m=>[m[1],make()]));
  const document=make(),window=make(),logs=[],store=new Map(),queue=new Map();
  let id=0;
  window.ArcadeSolo={active:on=>logs.push(on)};
  document.body=make();
  document.getElementById=key=>{
    if(/^c\d-\d+$/.test(key))return make();
    assert.ok(nodes[key],key);return nodes[key];
  };
  function check(){if(blocked)throw Error('storage disabled')}
  const context=vm.createContext({document,window,matchMedia:()=>({matches:false}),
    Math:Object.assign(Object.create(Math),{random}),
    setTimeout:fn=>{queue.set(++id,fn);return id},clearTimeout:k=>queue.delete(k),
    localStorage:{getItem:k=>{check();return store.get(k)??null},
      setItem:(k,v)=>{check();store.set(k,v)},removeItem:k=>store.delete(k)}});
  for(const file of ['engine.js','game.js'])vm.runInContext(source(file),context);
  const click=key=>{
    const root=nodes.veil.hidden?'page':'panel';
    const markup=root==='panel'?nodes.panel.innerHTML:
      [source('index.html'),...Object.values(nodes).map(node=>node.innerHTML)].join('');
    assert.ok(markup.includes('data-do="'+key+'"'),'button '+key+' absent');
    nodes[root].events.click({target:{closest:()=>({dataset:{do:key}})}});
  };
  const tick=()=>{
    assert.equal(queue.size,1);
    const [[key,fn]]=queue;queue.delete(key);fn();
  };
  return {click,tick,nodes,store,queue,logs,window,document};
}
test('ur: invalid shortcuts and cancelled exits keep the pending turn',()=>{
  const {click,tick,nodes,window,store,queue}=harness();
  click('quick');click('roll');tick();
  const before=store.get('ur.round');
  window.events.keydown({key:'8',target:{}});
  assert.match(nodes.guide.textContent,/没有第 8/);
  click('pause');click('rules');click('backPause');
  assert.match(nodes.panel.innerHTML,/已暂停/);
  click('leave');click('backPause');click('resume');
  let prevented=false;
  nodes.page.events.click({target:{closest:()=>({dataset:{do:'exit'}})},preventDefault(){prevented=true}});
  assert.ok(prevented);
  assert.match(nodes.panel.innerHTML,/离开/);
  click('resume');
  assert.equal(queue.size,0);
  assert.equal(store.get('ur.round'),before);
  assert.match(nodes.actions.innerHTML,/营 → 1/);
});
test('ur: pause in mid-throw, preserve pending dice, stop AI callback, resume exactly once',()=>{
  const {click,tick,nodes,store,queue,logs,window,document}=harness();
  click('quick');assert.equal(logs.at(-1),true);
  assert.equal((nodes.board.innerHTML.match(/class="cell /g)||[]).length,24);
  click('roll');
  window.events['arcade-pause']();
  assert.equal(logs.at(-1),false);assert.equal(queue.size,0);
  assert.match(nodes.panel.innerHTML,/已经掷出 1 点/);
  click('leave');click('home');click('round');
  assert.match(nodes.actions.innerHTML,/营 → 1/);
  click('move0');
  window.events.blur();
  assert.equal(queue.size,0);
  click('resume');tick();tick();tick();
  assert.equal(queue.size,0);
  const g=U.load(store.get('ur.round'));
  assert.deepEqual(g.board,[[1,0,0],[1,0,0]]);
  document.hidden=true;document.events.visibilitychange();
  assert.match(nodes.panel.innerHTML,/已暂停/);
  click('restart');click('again');
  assert.equal(U.load(store.get('ur.round')).history.length,0);
});
test('ur: slots coexist, multi-leg route and opponent settings work, storage denial stays playable',()=>{
  for(const blocked of [true,false]){
    const {click,tick,nodes,window}=harness(blocked);
    click('style');click('ai2');
    click('full');click('pause');click('leave');click('home');
    click('tour');click('rules');click('resume');click('leg1');
    assert.match(nodes.white.innerHTML,/风印/);
    click('roll');tick();click('wind');
    assert.doesNotMatch(nodes.white.innerHTML,/风印/);
    window.events.blur();click('leave');click('home');
    assert.match(nodes.continue.innerHTML,/继续七子正局/);
    assert.match(nodes.continue.innerHTML,/继续双河远征/);
    click('journey');assert.doesNotMatch(nodes.white.innerHTML,/风印/);
    if(blocked)assert.equal(nodes.warning.hidden,false);
  }
});
test('ur: UI win, record and replay from a known three-piece route',()=>{
  const pathToExit=[15,15,15,0,7];
  const script=[0,...pathToExit,0,...pathToExit,0,...pathToExit,0];
  const {click,tick,nodes,store,queue,logs}=harness(false,()=>script.shift()/16);
  click('quick');
  function advance(){click('roll');tick();click('move0')}
  function skipAI(){tick();tick();tick()}
  for(let i=0;i<3;i++){
    advance();advance();advance();skipAI();advance();
    if(i<2)skipAI();
  }
  assert.match(nodes.panel.innerHTML,/贝母获胜/);
  assert.deepEqual(JSON.parse(store.get('ur.records')).quick,[1,1,12]);
  assert.equal(store.has('ur.round'),false);
  assert.equal(queue.size,0);
  assert.equal(logs.at(-1),false);
  click('again');
  assert.equal(logs.at(-1),true);
  assert.equal(U.load(store.get('ur.round')).history.length,0);
});
test('ur: exposure estimates match exhaustive four-dice capture chances',()=>{
  const g=U.game('full');
  for(const p of [4,5,6,7,8,9,10,11,12,13]){
    g.board[0]=[0,0,0,0,0,0,p];
    g.board[1]=[p-1,p-2,p-4,0,0,0,0];
    let hits=0;
    for(let mask=0;mask<16;mask++){
      if(U.moves(g,U.bitCount(mask),1).some(m=>m.hit&&m.to===p))hits++;
    }
    assert.equal(U.exposure(g,0,p),hits/16);
  }
});
