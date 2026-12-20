'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const source=path.resolve(__dirname,'../release/public/fifteen');
const F=require(path.join(source,'engine.js'));
const file=name=>fs.readFileSync(path.join(source,name),'utf8');

function verifyRoute(g,route) {
  const trial=F.decode(F.encode(g));
  assert.ok(route.length);
  for(const p of route) {
    const n=g.n,z=trial.board.indexOf(0);
    assert.ok(z!==p && (z%n===p%n || Math.floor(z/n)===Math.floor(p/n)));
    assert.equal(F.move(trial,p),true);
    if(trial.status==='won') break;
  }
  assert.equal(trial.status,'won');
  assert.ok(g.targets.every(t=>trial.board[t-1]===t));
  return trial;
}

test('十五拼图 · 三步启程只验顶行，结算后禁止继续移动',()=>{
  const g=F.create('quick');
  assert.deepEqual(g.board,[1,5,2,4,0,3,7,8,6]);
  for(const t of [5,2,3]) assert.ok(F.move(g,g.board.indexOf(t)));
  assert.equal(g.status,'won');
  assert.notDeepEqual(g.board,F.solved(3));
  assert.equal(F.undo(g),false);
  assert.equal(F.move(g,5),false);
});

test('十五拼图 · 左右上下整排各计一步，禁止斜移、越界、跨行',()=>{
  for(const p of [-1,4,9,2,0,'5',null,NaN,1.5]) {
    const g=F.create('quick');
    assert.equal(F.move(g,p),false);
    assert.deepEqual(g.board,g.initial);
  }
  const g=F.create('quick');
  assert.ok(F.move(g,3));
  assert.equal(F.move(g,2),false);
  assert.ok(F.move(g,5));assert.deepEqual(g.board.slice(3,6),[4,3,0]);
  assert.equal(g.moves.length,2);
  assert.ok(F.move(g,3));assert.ok(F.move(g,0));assert.ok(F.move(g,6));
  assert.deepEqual([g.board[0],g.board[3],g.board[6]],[1,7,0]);
  while(g.moves.length) assert.ok(F.undo(g));
  assert.deepEqual(g.board,g.initial);
  assert.equal(F.undo(g),false);
});

test('十五拼图 · 12 站的目标和限额可达',()=>{
  assert.equal(F.stops.length,12);
  for(const i of F.stops.keys()) {
    const g=F.create('tour',4,1,i);
    assert.ok(!F.hit(g.board,g.targets));
    assert.equal(g.n,3+Math.floor(i/4));
    assert.equal(new Set(g.targets).size,g.targets.length);
    assert.ok(!g.limit||g.path.length<=g.limit);
    verifyRoute(g,g.path);
    verifyRoute(g,F.plan(g));
  }
});

test('十五拼图 · 三种尺寸多种种子均可复原，重开一致',()=>{
  for(const mode of ['limit','race']) for(const n of [3,4,5]) {
    const boards=new Set();
    for(const seed of [1,2,78219,999999999]) {
      const g=F.create(mode,n,seed);
      assert.deepEqual(g,F.create(mode,n,seed));
      boards.add(g.board.join());
      assert.deepEqual(g.board.slice().sort((a,b)=>a-b),[0,...F.solved(n).slice(0,-1)]);
      assert.ok(!F.hit(g.board,g.targets));
      assert.deepEqual(verifyRoute(g,g.path).board,F.solved(n));
      verifyRoute(g,F.plan(g));
    }
    assert.equal(boards.size,4);
  }
});

test('十五拼图 · 限步末步优先判胜，耗尽失败，重开清零',()=>{
  const g=F.create('limit',4,21);
  function detour() {
    const z=g.board.indexOf(0);
    F.move(g,F.neighbors(g.n,z)[0]);F.move(g,z);
  }
  detour();
  const trial=verifyRoute(g,g.path);
  assert.equal(trial.moves.length,g.limit);
  while(g.status==='play') detour();
  assert.equal(g.status,'lost');
  assert.equal(F.undo(g),false);
  assert.deepEqual(F.decode(F.encode(g)),g);
  const restart=F.create('limit',4,21);
  assert.deepEqual(restart.board,g.initial);assert.equal(restart.events,'');
});

test('十五拼图 · 偏离初始路线后仍能按提示完成，存档含撤销并逐步验证',()=>{
  for(const n of [3,4,5]) {
    const g=F.create('race',n,1374);
    for(let i=0;i<18;i++) {
      const choices=F.neighbors(n,g.board.indexOf(0));
      F.move(g,choices[(i*5+2)%choices.length]);
    }
    F.undo(g);F.undo(g);g.elapsed=18293;g.hints=3;
    const resumed=F.decode(JSON.parse(JSON.stringify(F.encode(g))));
    assert.deepEqual(resumed,g);
    const before=F.encode(resumed);
    verifyRoute(resumed,F.plan(resumed));
    assert.deepEqual(F.encode(resumed),before);
  }
});

test('十五拼图 · 对非法存档和参数安全失败',()=>{
  const g=F.create('quick'), ok=F.encode(g);
  assert.equal(F.decode({}),null);
  for(const bad of [null,false,'bad',{v:5},{seed:null},{n:4},{mode:'constructor'},
    {elapsed:NaN},{hints:-2},{level:20},{events:'-'},{events:'4'},{events:'12!'},
    {events:'1234'},{events:'1'.repeat(500001)}]) {
    assert.equal(F.decode(bad&&typeof bad==='object'?{...ok,...bad}:bad),null);
  }
  for(const n of [2,6,null,'3']) assert.throws(()=>F.create('race',n));
  for(const seed of [-1,0,1000000000,1.1]) assert.throws(()=>F.create('limit',4,seed));
});

test('十五拼图 · 静态入口和资源自包含',()=>{
  const html=file('index.html');
  assert.match(html,/<title>十五拼图<\/title>/);
  assert.match(html,/<script defer src="\/chat.js" data-chat="public" data-collapse="all"><\/script><script defer src="\/solo.js"><\/script>/);
  assert.doesNotMatch(html,/\son[a-z]+=|<script(?! defer src=)|https?:/i);
  assert.doesNotMatch(file('game.js'),/fetch\(|WebSocket|https?:/);
  for(const link of html.matchAll(/(?:src|href)="([a-z]+\.[a-z]+)"/g)) assert.ok(file(link[1]));
  for(const name of ['lake.svg','cover.svg']) {
    assert.match(file(name),/viewBox="0 0 1600 1200"/);
    assert.doesNotMatch(file(name),/<text|<image|<script|href="(?!#)/i);
  }
});

// Small event harness for the page controller. No browser or real storage.
function fixture(deny=false) {
  class Element {
    children=[]; events={};style={setProperty(){}};classList={toggle(){}};
    dataset={};hidden=false;
    constructor(tag){this.tag=tag;}
    append(...items){this.children.push(...items);}
    replaceChildren(...items){this.children=[...items];}
    setAttribute(){} setPointerCapture(){} focus(){}
    closest(q){return q==='.tile'&&this.dataset.tile?this:null;}
    addEventListener(k,fn){this.events[k]=fn;}
    click(){if(!this.disabled) this.onclick?.();}
  }
  const nodes={};
  for(const [,id] of file('index.html').matchAll(/ id="([^"]+)"/g)) nodes[id]=new Element(id);
  nodes.progress.firstElementChild=new Element('div');
  const data=new Map(),active=[];
  const context={
    document:Object.assign(new Element('document'),{
      body:new Element('body'),documentElement:{},createElement:t=>new Element(t),
      getElementById:id=>nodes[id],querySelector:()=>null
    }),
    window:Object.assign(new Element('window'),{ArcadeSolo:{active:v=>active.push(v)},scrollTo(){}}),
    localStorage:{getItem:k=>deny?'{':data.get(k),setItem(k,v){if(deny) throw Error();data.set(k,v);}},
    setInterval:()=>1,clearInterval(){},performance:{now:()=>183}
  };
  vm.runInNewContext(file('engine.js')+'\n'+file('game.js'),context);
  const key=k=>context.window.events.keydown({target:nodes.board,key:k,code:k,preventDefault(){}});
  const press=text=>{
    const btn=nodes.sheet.children.flatMap(x=>[x,...x.children]).find(x=>x.textContent===text);
    assert.ok(btn,text);btn.click();
  };
  return {nodes,active,key,press,context,data};
}

test('十五拼图 · 模拟拖动、热键、暂停、续玩、结算与回放',()=>{
  const {nodes:b,active,key,press,context,data}=fixture();
  b.quick.click();assert.equal(active.at(-1),true);
  const target=b.board.children.find(x=>x.dataset.tile===5);
  b.board.events.pointerdown({target,button:0,clientX:20,clientY:20,pointerId:1});
  b.board.events.pointerup({clientX:20,clientY:80,pointerId:1});
  assert.equal(b.steps.textContent,1);
  key('KeyZ');key('KeyH');assert.equal(b.steps.textContent,0);
  key('ArrowUp');context.window.events['arcade-pause']();
  assert.equal(active.at(-1),false);press('继续拼图');
  b.leave.click();b.continue.click();assert.equal(b.steps.textContent,1);
  context.window.events.blur();key('Escape');
  key('ArrowRight');key('ArrowDown');
  assert.equal(active.at(-1),false);
  assert.equal(F.decode(JSON.parse(data.get('fifteen.replay'))).status,'won');
  press('棋谱回放');b.next.click();b.next.click();assert.equal(b.steps.textContent,0);
  b.prev.click();assert.equal(b.steps.textContent,1);
  b.endReplay.click();press('返回菜单');b.tour.click();press('1 出站信号');
  assert.equal(active.at(-1),true);
});

test('十五拼图 · 禁写仍可创建随机局、切换显示及重开',()=>{
  const {nodes:b,active,key,press}=fixture(true);
  b.limit.click();press('5×5');press('开始拼图');
  assert.equal(b.notice.hidden,false);assert.equal(b.count.textContent,34);
  b.art.click();b.reference.click();key('ArrowUp');assert.equal(b.steps.textContent,0);
  b.digits.click();b.retry.click();press('确认重开');assert.equal(active.at(-1),true);
  b.leave.click();b.race.click();press('开始拼图');
  assert.equal(b.board.children.length,30);
});

test('十五拼图 · 经典入口与全盘竞速共享存档，短局不覆盖',()=>{
  const {nodes:b,press,data}=fixture();
  b.classic.click();
  const g=F.decode(JSON.parse(data.get('fifteen.save.race')));
  assert.equal(g.n,4);
  const p=g.path[0];
  const target=b.board.children.find(x=>x.dataset.tile===g.board[p]);
  b.board.events.click({detail:0,target});
  b.leave.click();b.quick.click();b.leave.click();
  b.classic.click();press('继续原局');
  assert.equal(b.steps.textContent,1);
  assert.equal(F.decode(JSON.parse(data.get('fifteen.save.race'))).seed,g.seed);
  assert.equal(F.decode(JSON.parse(data.get('fifteen.save.quick'))).mode,'quick');
});

test('十五拼图 · 逐站走完整条旅程，包括中途保存与解锁',()=>{
  const {nodes:b,press,data,active}=fixture();
  b.tour.click();press('1 出站信号');
  for(const i of F.stops.keys()) {
    const g=F.create('tour',4,1,i);
    const route=F.plan(g);
    for(const p of route) {
      const target=b.board.children.find(x=>x.dataset.tile===g.board[p]);
      b.board.events.click({detail:0,target});
      F.move(g,p);
      if(g.status==='won') break;
      if(g.moves.length===2) {
        b.leave.click();b.continue.click();
        assert.equal(b.steps.textContent,2);
      }
    }
    assert.equal(active.at(-1),false);
    assert.equal(Number(data.get('fifteen.stations')),i+1);
    if(i<11) press('下一站 · '+F.stops[i+1][0]);
  }
  assert.ok(b.sheet.children.some(x=>x.textContent==='全线通车'));
});
