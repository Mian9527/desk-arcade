'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.join(__dirname,'../release/public/morris');
const E = require(path.join(root,'engine.js'));
const read = name => fs.readFileSync(path.join(root,name),'utf8');
const fresh = (human=1,id=-1) => E.restore({id,human,level:1,actions:[]});
const normal = id => ({...E.initial(id),id:-1});
const playAll = (s,moves) => moves.reduce(E.step,s);
function board(white,bronze,turn=1,stock=[0,0,0]) {
  const s = {...E.initial(),turn,stock};
  assert.equal(new Set([...white,...bronze]).size,white.length+bronze.length);
  white.forEach(i=>s.board[i]=1);
  bronze.forEach(i=>s.board[i]=2);
  return s;
}

test('三方环、十六条磨线、三十二条双向边，中心不相连',()=>{
  assert.equal(new Set(E.names).size,24);
  assert.equal(E.lines.length,16);
  assert.equal(E.links.flat().length,64);
  E.links.forEach((neighbors,i)=>neighbors.forEach(j=>assert.ok(E.links[j].includes(i))));
  assert.deepEqual(E.links[9].slice().sort((a,b)=>a-b),[1,8,10,17]);
  assert.ok(!E.links[17].includes(21));
  assert.equal(E.names[4],'G1');
  const expected = [
    'A7 D7 G7','B6 D6 F6','C5 D5 E5','A4 B4 C4','E4 F4 G4','C3 D3 E3','B2 D2 F2','A1 D1 G1',
    'A7 A4 A1','B6 B4 B2','C5 C4 C3','D7 D6 D5','D3 D2 D1','E5 E4 E3','F6 F4 F2','G7 G4 G1'
  ];
  const actual = E.lines.map(row=>row.map(i=>E.names[i]).sort().join(' '));
  assert.deepEqual(actual.sort(),expected.map(row=>row.split(' ').sort().join(' ')).sort());
});

test('各九枚布子，布完转移子，禁止抢走、占点与跳格',()=>{
  const s = E.initial();
  assert.deepEqual(s.stock,[0,9,9]);
  assert.throws(()=>E.step(s,[0,1]));
  const n = E.step(s,[-1,0]);
  assert.throws(()=>E.step(n,[-1,0]));
  assert.equal(s.board[0],0);
  const moved = playAll(s,[0,1,2,3,4,5,6,7,9,8,11,10,13,12,15,14,16,17].map(i=>[-1,i]));
  assert.equal(E.phase(moved),'move');
  assert.throws(()=>E.step(moved,[-1,20]));
  assert.throws(()=>E.step(moved,[0,22]));
  assert.equal(E.step(moved,[16,23]).turn,2);
});

test('单磨先提磨外，全部受保护时允许任选，双磨只提一枚',()=>{
  let s = E.step(normal(1),[3,2]);
  assert.equal(s.turn,1);
  assert.equal(E.phase(s),'take');
  assert.deepEqual(E.targets(s),[4,6]);
  assert.throws(()=>E.step(s,[-2,9]));
  assert.equal(E.step(s,[-2,4]).turn,2);
  s = E.step(normal(2),[22,10]);
  assert.deepEqual(E.targets(s),[4,5,6]);
  s = E.step(normal(3),[-1,1]);
  assert.equal(s.last.rows.length,2);
  s = E.step(s,[-2,3]);
  assert.equal(s.turn,2);
  assert.equal(s.pending,false);
  assert.throws(()=>E.step(s,[-2,5]));
});

test('三子可飞且提子取胜，四子被完全封堵判负',()=>{
  const s = normal(2);
  assert.equal(E.phase(s),'fly');
  assert.equal(E.legal(s).length,54);
  const win = playAll(s,[[22,10],[-2,6]]);
  assert.deepEqual(win.result,{winner:1,reason:'不足三子'});
  assert.deepEqual(E.legal(win),[]);
  assert.equal(E.choose(win),null);
  assert.deepEqual(E.step(normal(4),[15,7]).result,{winner:1,reason:'无路可走'});
});

test('末次布子封锁、成磨待提、被提后转为三子飞行的先后顺序',()=>{
  const corners = [0,2,4,6];
  const last = board(corners,[1,3,5,15,14],2,[0,0,1]);
  assert.equal(E.phase(last),'drop');
  assert.deepEqual(E.step(last,[-1,7]).result,{winner:2,reason:'无路可走'});
  const mill = board(corners,[1,3,5,15,23],2,[0,0,1]);
  const pending = E.step(mill,[-1,7]);
  assert.equal(pending.result,null);
  assert.equal(E.phase(pending),'take');
  const escape = E.step(pending,[-2,2]);
  assert.equal(escape.result,null);
  assert.equal(E.phase(escape),'fly');
  assert.ok(E.legal(escape).some(([a,b])=>a===0 && b===20));
  const stillInHand = board([0,1,3],[8,9,17],1,[0,1,1]);
  const after = playAll(stillInHand,[[-1,2],[-2,9]]);
  assert.equal(E.count(after,2),2);
  assert.equal(after.result,null);
  assert.equal(E.phase(after),'drop');
});

test('交叉磨中的五枚都受保护，只有磨外子可提，全部在磨中时解除限制',()=>{
  const protectedFive = [0,1,2,9,17];
  const s = board([4,5,7,11],[...protectedFive,19]);
  const pending = E.step(s,[7,6]);
  assert.deepEqual(E.targets(pending),[19]);
  for (const i of protectedFive) assert.throws(()=>E.step(pending,[-2,i]));
  const all = E.step(board([4,5,7,11],protectedFive),[7,6]);
  assert.deepEqual(E.targets(all),protectedFive);
});

test('三次同局面同方待走和五十手未提子独立和棋，提子重置',()=>{
  const s = normal(2);
  s.board[4]=0; s.board[0]=2;
  s.seen=[s.turn+'/'+s.board.join('')];
  const loop = [[22,23],[0,3],[23,22],[3,0]];
  const twice = playAll(s,loop);
  assert.equal(twice.result,null);
  assert.deepEqual(playAll(twice,loop).result,{winner:0,reason:'三次重复'});
  assert.deepEqual(E.step({...s,quiet:49},[22,23]).result,{winner:0,reason:'连续五十手未提子'});
  const n = E.step({...normal(1),quiet:49},[3,2]);
  assert.equal(n.result,null);
  assert.equal(n.quiet,49);
  assert.equal(E.step(n,[-2,4]).quiet,0);
  assert.equal(E.step(n,[-2,4]).seen.length,1);
  const blocked = E.step({...normal(4),quiet:49},[15,7]);
  assert.deepEqual(blocked.result,{winner:1,reason:'无路可走'});
});

test('存档回放保留待提阶段、悔棋回到人类上手、重置互不污染',()=>{
  const g = fresh();
  for (const i of [0,8,1,9,2]) E.play(g,[-1,i]);
  const restored = E.restore(JSON.parse(JSON.stringify(E.record(g))));
  assert.deepEqual(restored,g);
  assert.equal(E.phase(restored.states.at(-1)),'take');
  E.play(restored,[-2,8]);
  E.play(restored,[-1,15]);
  assert.equal(E.undo(restored),true);
  assert.deepEqual(restored.actions,[[-1,0],[-1,8],[-1,1],[-1,9]]);
  assert.equal(g.states.at(-1).pending,true);
  const local = fresh(0);
  E.play(local,[-1,0]); E.play(local,[-1,1]); E.undo(local);
  assert.equal(local.actions.length,1);
  const second = fresh(2);
  E.play(second,[-1,0]);
  assert.equal(E.undo(second),false);
  assert.deepEqual(fresh().states[0],E.initial());
});

test('拒绝坏存档、异常坐标、伪造结果和终局追加动作',()=>{
  const src = E.record(fresh());
  for (const patch of [{id:99},{human:3},{level:'1'},{level:0,id:0},{id:0,human:0},
    {actions:[[-1,'1']]},{actions:[[-1,24]]},{actions:[[-2,1]]},{actions:[[-1,1],[-1,1]]},
    {actions:Array(801).fill([-1,1])},{actions:[null]},{id:0,actions:[[-1,3],[-1,2]]}])
    assert.throws(()=>E.restore({...src,...patch}));
  assert.equal(E.restore({...src,result:{winner:2},board:[]}).states[0].result,null);
});

test('棋谱快照与外部动作数组独立，撤回不改写旧快照',()=>{
  const g=fresh(0), a=[-1,0];
  E.play(g,a); a[1]=1;
  const snapshot=E.record(g);
  E.undo(g);
  assert.deepEqual(snapshot.actions,[[-1,0]]);
  const restored=E.restore(snapshot);
  snapshot.actions[0][1]=7;
  assert.deepEqual(restored.actions,[[-1,0]]);
  assert.equal(restored.states.at(-1).board[0],1);
});

const solutions = [
  [[-1,2],[-2,4]], [[3,2],[-2,4]], [[22,10],[-2,4]], [[-1,1],[-2,3]],
  [[15,7]], [[-1,1],[-1,2],[-2,4]], [[2,3],[-2,4],[3,2],[-2,6]]
];
test('七道原创残局在实际电脑应手下可解，限手耗尽判失败',()=>{
  assert.equal(E.puzzles.length,solutions.length);
  solutions.forEach((solution,id)=>{
    const g=fresh(1,id);
    for (const a of solution) {
      while (g.states.at(-1).turn===2 && !g.states.at(-1).result)
        E.play(g,E.choose(g.states.at(-1),1));
      E.play(g,a);
    }
    const end = g.states.at(-1);
    assert.equal(end.result?.winner,1,'关卡 '+(id+1));
    assert.ok(Math.ceil(end.ply/2)<=E.puzzles[id].limit);
    assert.deepEqual(E.restore(E.record(g)),g);
  });
  assert.equal(E.step(E.initial(0),[-1,3]).result.winner,2);
});

test('残局提示覆盖所有反击和提子分支，走偏后不会继续照旧报点',()=>{
  function verify(s) {
    if (s.result) return assert.equal(s.result.winner,1);
    if (s.turn === 1) {
      const hint = E.puzzleHint(s);
      assert.ok(hint);
      return verify(E.step(s,hint));
    }
    for (const a of E.legal(s)) verify(E.step(s,a));
  }
  E.puzzles.forEach((_,i)=>verify(E.initial(i)));
  const fork = E.step(E.initial(5),[-1,3]);
  const refuted = playAll(fork,E.plan(fork,1));
  assert.equal(E.puzzleHint(refuted),null);
  const shuttle = E.step(E.initial(6),[2,3]);
  for (const at of [4,6,13]) verify(E.step(shuttle,[-2,at]));
  for (const at of [8,16]) {
    const s = E.step(shuttle,[-2,at]);
    assert.equal(E.puzzleHint(playAll(s,E.plan(s,1))),null);
  }
  assert.equal(E.puzzleHint(E.initial()),null);
});

test('双方三子飞行时，骑士与领主都先挡住唯一的一手绝杀点',()=>{
  for (const side of [1,2]) {
    const mine = [0,5,11], theirs = [1,9,20];
    const s = side===1 ? board(mine,theirs) : board(theirs,mine,2);
    const original = structuredClone(s);
    assert.equal(E.legal(s).length,54);
    for (const level of [1,2]) {
      const actions = E.plan(s,level);
      assert.equal(actions[0][1],17);
      const defended = playAll(s,actions);
      assert.ok(E.legal(defended).every(a=>!E.step(defended,a).pending));
    }
    assert.deepEqual(s,original);
  }
});

test('领主用飞子构成两处绝杀，任意防守后仍可成磨并提掉第三子',()=>{
  const s=board([0,9,22],[3,13,16]);
  const fork=playAll(s,E.plan(s,2));
  assert.equal(fork.turn,2);
  assert.equal(E.legal(fork).length,54);
  for (const reply of E.legal(fork)) {
    const n=E.step(fork,reply);
    assert.equal(n.turn,1);
    assert.ok(E.legal(n).some(a=>{
      const mill = E.step(n,a);
      return mill.pending && E.step(mill,E.legal(mill)[0]).result?.winner===1;
    }));
  }
  assert.notDeepEqual(E.plan(E.initial(),0,()=>0),E.plan(E.initial(),0,()=>.99));
});

test('三档电脑着法合法，常规局可结束且整局能复盘',()=>{
  const g=fresh();
  let seed=756;
  const random=()=>((seed=(seed*16807)%2147483647)/2147483647);
  let s=g.states[0];
  for(let i=0;i<125 && !s.result;i++) {
    const level=i===0 ? 2 : s.turn===1?1:0;
    for (const a of E.plan(s,level,random)) s=E.play(g,a);
  }
  assert.ok(s.ply>18);
  assert.ok(s.result);
  assert.deepEqual(E.restore(E.record(g)),g);
  for (const level of [0,1,2]) {
    const pos=normal(2);
    const actions=E.plan(pos,level,random);
    assert.equal(actions.length,2);
    const n=E.step(pos,actions[0]);
    assert.equal(n.pending,true);
    assert.equal(E.step(n,actions[1]).result.winner,1);
  }
});

test('页面独立资源、脚本顺序、封面与入口符合约定',()=>{
  const html=read('index.html');
  assert.match(html,/<title>九子棋<\/title>/);
  assert.match(html,/<a href="\/"/);
  assert.match(html,/<script defer src="\/chat.js" data-chat="public" data-collapse="all"><\/script><script defer src="\/solo.js"><\/script>/);
  assert.deepEqual([...html.matchAll(/<script defer src="([^"]+)"/g)].map(m=>m[1]),['/chat.js','/solo.js','engine.js','game.js']);
  assert.doesNotMatch(html,/\son[a-z]+=|<script(?! defer)|https?:/i);
  assert.doesNotMatch(read('game.js'),/fetch\(|XMLHttpRequest|WebSocket|https:\/\//);
  for(const f of fs.readdirSync(root)) assert.match(f,/^[a-z]+\.(html|css|svg|js)$/);
  for(const f of ['board','ivory','bronze','castle','cover']) {
    const data=read(f+'.svg');
    assert.doesNotMatch(data,/<image|<script|href="(?!#)/i);
    const ids=[...data.matchAll(/ id="([^"]+)"/g)].map(m=>m[1]);
    assert.equal(new Set(ids).size,ids.length);
    for(const ref of data.matchAll(/(?:href="#|url\(#)([\w-]+)/g)) assert.ok(ids.includes(ref[1]),f+' '+ref[1]);
  }
  assert.match(read('cover.svg'),/viewBox="0 0 1440 1080"/);
  assert.doesNotMatch(read('cover.svg'),/<text/);
});

// Exercise the controller with in-memory event targets only. No browser or player storage.
function harness(data=new Map(),blocked=false,engine=E) {
  class Target {
    children=[]; listeners={}; style={}; dataset={}; open=false;
    append(child){ child.parent=this; this.children.push(child); }
    remove(){ this.parent.children=this.parent.children.filter(c=>c!==this); }
    replaceChildren(){ this.children=[]; }
    setAttribute(k,v){ this[k]=v; }
    getAttribute(k){ return this[k]; }
    addEventListener(k,f){ this.listeners[k]=f; }
    fire(k,event){ this.listeners[k](event); }
    showModal(){this.open=true;}
    close(){this.open=false;}
    focus(){
      document.activeElement?.listeners.blur?.();
      document.activeElement=this;
      this.listeners.focus?.();
    }
    querySelector(){return new Target();}
  }
  const nodes={};
  const node=id=>nodes[id] ||= new Target();
  const document=Object.assign(new Target(),{
    getElementById:node,createElement:()=>new Target(),createElementNS:()=>new Target(),body:new Target()
  });
  let pending,active=false;
  const window=Object.assign(new Target(),{scrollTo(){},Morris:engine,ArcadeSolo:{active(on){active=on;}}});
  vm.runInNewContext(read('game.js'),{
    window,document,localStorage:{
      getItem:k=>data.get(k),
      setItem:(k,v)=>{if(blocked)throw Error('full');data.set(k,v);}
    },
    setTimeout:f=>{pending=f;return 1;},clearTimeout:()=>{pending=null;}
  });
  const act=act=>{
    assert.ok(node('panel').innerHTML.includes('data-act="'+act+'"'),act);
    node('panel').fire('click',{target:{closest:()=>({dataset:{act}})}});
  };
  const cell=i=>node('grid').children[i].fire('click');
  const key=(key,code='',other={})=>window.fire('keydown',{
    key,code,target:document.activeElement || document.body,preventDefault(){},...other
  });
  const tick=()=>{const run=pending;pending=null;run?.();};
  return {node,act,cell,key,tick,window,document,active:()=>active,page:()=>document.body.dataset.page,
    html:()=>node('panel').innerHTML};
}
test('控制器模拟：菜单、待提续玩、关卡提示、胜利复盘与重开',()=>{
  const data=new Map();
  let h=harness(data);
  assert.equal(h.active(),false);
  h.act('list'); h.act('p0');
  assert.equal(h.active(),true);
  h.node('grid').children[2].fire('pointerenter');
  assert.ok(h.node('beams').children.some(line=>line.class==='future'));
  h.act('hint'); assert.match(h.html(),/G7/);
  h.cell(2);
  assert.match(h.html(),/提子/);
  h=harness(data);
  h.act('list');h.act('p0');
  assert.match(h.html(),/提子/);
  h.cell(4);
  assert.equal(h.page(),'over');
  assert.equal(h.active(),false);
  h.act('replay');h.act('prev');assert.match(h.html(),/待提子/);
  h.act('first');h.act('last');h.act('back');
  h.act('again');
  assert.equal(h.page(),'play');
  assert.equal(JSON.parse(data.get('morris.v1.slot0')).actions.length,0);
  h.act('restart');h.act('again');h.act('leave');h.node('confirmLeave').fire('click');
  for(let i=1;i<solutions.length;i++) {
    h.act('p'+i);
    for(const [from,to] of solutions[i]) {
      h.tick();h.tick();h.act('hint');
      assert.ok(h.html().includes(E.names[to]));
      if(from>=0) assert.ok(h.html().includes(E.names[from]));
      h.cell(to);
    }
    assert.equal(h.page(),'over');
    assert.match(h.html(),/破阵成功/);
    h.act('leave');
  }
  assert.match(h.html(),/已破 7 \/ 7/);
  assert.ok([...data.keys()].every(k=>k.startsWith('morris.')));
});

test('控制器模拟：失焦与随手记拦截电脑定时器，规则、续局、同屏与存储禁写',()=>{
  const data=new Map([['morris.v1.slot-1','{']]);
  const h=harness(data,true);
  h.act('setup');h.act('level0');h.act('human2');h.act('begin');
  assert.match(h.node('notice').textContent,/禁止写入/);
  h.window.fire('arcade-pause');
  h.tick(); assert.equal(h.page(),'paused');assert.equal(h.active(),false);
  h.act('continue');h.window.fire('blur');h.tick();assert.equal(h.page(),'paused');
  h.act('continue');h.document.hidden=true;h.document.fire('visibilitychange');
  h.tick();h.document.hidden=false;h.act('continue');h.tick();
  assert.match(h.html(),/第 2 手/);
  h.node('guide').fire('click');assert.equal(h.page(),'paused');
  h.node('closebook').fire('click');h.act('leave');h.node('confirmLeave').fire('click');h.act('resume');
  assert.match(h.html(),/第 2 手/);
  h.act('leave');h.node('confirmLeave').fire('click');h.act('local');h.act('begin');h.cell(0);h.cell(1);
  h.act('undo');assert.match(h.html(),/第 2 手/);
  h.act('pause');assert.equal(h.active(),false);
});

test('控制器模拟：方向键、提示焦点、随手记和输入框隔离、暂停与复盘还原选子',()=>{
  const h=harness(), cells=h.node('grid').children;
  h.act('list');h.act('p6');
  h.key('ArrowRight');
  assert.equal(h.document.activeElement,cells[0]);
  h.key('ArrowRight');
  assert.equal(h.document.activeElement,cells[1]);
  for (const extra of [{target:{closest:()=>true}},{repeat:true},{ctrlKey:true},{isComposing:true}])
    h.key('h','KeyH',extra);
  h.key('b','KeyB');
  assert.equal(h.document.activeElement,cells[1]);
  h.key('h','KeyH');
  assert.equal(h.document.activeElement,cells[3]);
  assert.match(cells[2].className,/chosen/);
  assert.match(cells[3].className,/hint/);
  assert.equal(cells.filter(c=>c.tabIndex===0).length,1);
  h.window.fire('arcade-pause');
  h.act('continue');
  assert.match(cells[2].className,/chosen/);
  assert.match(cells[3].className,/hint/);
  h.key('Escape');
  assert.equal(h.page(),'play');
  assert.doesNotMatch(cells[2].className,/chosen/);
  h.cell(2);h.cell(3);h.cell(4);
  assert.match(cells[2].className,/origin/);
  assert.match(cells[4].className,/removed/);
  assert.match(h.html(),/剩余 1 手/);
  h.tick();
  h.cell(3);
  assert.match(cells[3].className,/chosen/);
  h.act('replay');h.key('ArrowLeft');h.key('Escape');
  assert.equal(h.page(),'play');
  assert.match(cells[3].className,/chosen/);
  h.cell(2);h.key('h','KeyH');
  assert.equal(h.document.activeElement,cells[6]);
  h.document.activeElement.fire('click');
  assert.match(h.html(),/破阵成功/);
});

test('控制器模拟：走偏后提示悔棋，撤回同时取消电脑尚未执行的应手',()=>{
  const data=new Map(), h=harness(data);
  const actions=()=>JSON.parse(data.get('morris.v1.slot5')).actions;
  h.act('list');h.act('p5');h.cell(3);h.tick();h.act('hint');
  assert.match(h.html(),/建议悔棋/);
  assert.ok(!h.node('grid').children.some(c=>c.className.includes('hint')));
  h.key('z','KeyZ');
  assert.deepEqual(actions(),[]);
  h.cell(1);h.act('undo');h.tick();
  assert.deepEqual(actions(),[]);
  h.act('hint');assert.match(h.html(),/D7/);
});

test('控制器模拟：电脑的落子和提子来自同一次搜索，暂停不丢计划，重开不残留旧动作',()=>{
  const g = fresh(2);
  for(const i of [0,8,1,9]) E.play(g,[-1,i]);
  const key='morris.v1.slot-1', data=new Map([[key,JSON.stringify(E.record(g))]]);
  let plans=0;
  const engine={...E,plan(...args){plans++;return E.plan(...args);}};
  const h=harness(data,false,engine);
  h.act('resume');h.tick();
  assert.match(h.html(),/提子/);
  h.act('pause');h.tick();h.act('continue');h.tick();
  assert.equal(plans,1);
  assert.deepEqual(JSON.parse(data.get(key)).actions.slice(-2),E.plan(g.states.at(-1),1));
  h.act('undo');
  assert.deepEqual(JSON.parse(data.get(key)).actions,g.actions.slice(0,3));
  h.cell(9);h.tick();h.act('restart');h.act('again');
  h.tick();
  const actions=JSON.parse(data.get(key)).actions;
  assert.equal(actions.length,1);
  assert.equal(actions[0][0],-1);
});

test('控制器模拟：刷新后侍从沿用待提目标，旧版或非法目标回退到合法选择',()=>{
  const key='morris.v1.slot-1';
  const raw={id:-1,human:2,level:0,actions:[0,8,1,9].map(i=>[-1,i])};
  const data=new Map([[key,JSON.stringify(raw)]]);
  let h=harness(data,false,{...E,plan:s=>E.plan(s,0,()=>0)});
  h.act('resume');h.tick();
  const saved=JSON.parse(data.get(key));
  assert.equal(saved.aiTake,9);
  for(const value of [9,undefined,2,30,'9']) {
    data.set(key,JSON.stringify({...saved,aiTake:value}));
    h=harness(data,false,{...E,plan:s=>E.plan(s,0,()=>.99)});
    h.act('resume');h.tick();
    const after=JSON.parse(data.get(key));
    assert.deepEqual(after.actions.at(-1),[-2,value===9?9:8]);
    assert.ok(!('aiTake' in after));
    assert.equal(E.restore(after).states.at(-1).turn,2);
  }
});

test('设置返回、同屏离场取消与暂停返回保护',()=>{
  const h=harness();
  const back=()=>h.node('parent').fire('click',{preventDefault(){}});
  h.act('setup');back();assert.equal(h.page(),'home');
  h.act('local');h.act('begin');h.cell(0);h.cell(0);
  assert.match(h.html(),/已有棋子/);
  h.act('leave');assert.equal(h.node('exit').open,true);
  h.node('stay').fire('click');assert.equal(h.page(),'play');
  assert.match(h.html(),/第 2 手/);
  h.act('pause');back();assert.equal(h.node('exit').open,true);
  h.node('exit').fire('cancel',{preventDefault(){}});
  assert.equal(h.page(),'paused');
  h.act('leave');h.node('confirmLeave').fire('click');
  assert.equal(h.page(),'home');h.act('resume');assert.match(h.html(),/第 2 手/);
});
