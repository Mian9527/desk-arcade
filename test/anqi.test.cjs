'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const E=require('../release/public/anqi/engine.js');
const AI=require('../release/public/anqi/brain.js');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const rng=seed=>()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
function setup(mode,pieces,turn=1){
  const g=E.newGame(mode,false,0,rng(8));
  Object.assign(g.s.board.fill(0),pieces);
  g.s.firstColor=1;g.s.turn=turn;
  g.s.history=[{key:E.key(g.s),check:0}];
  return g;
}
const can=(g,from,to)=>E.legal(g.s).some(m=>m.from===from&&m.to===to);
const move=(g,from,to)=>assert.ok(E.play(g,{from,to}),from+' → '+to);
test('纯 Node 控制器 · 损坏和拒写、暂停撤销电脑定时器、手动恢复、重开与结算',()=>{
  const read=file=>fs.readFileSync(path.join(__dirname,'../release/public/anqi',file),'utf8');
  const html=read('index.html'),nodes={},listeners={},buttons={};
  function node(){
    return {children:[],dataset:{},classList:{add(){},toggle(){}},focus(){},
      setAttribute(k,v){if(k==='open')this.open=true;},addEventListener(){},
      append(el){this.children.push(el);},replaceChildren(){this.children=[];},
      get firstChild(){return this.children[0];},get childElementCount(){return this.children.length;},
      close(){this.open=false;},showModal(){this.open=true;}};
  }
  for(const [,id] of html.matchAll(/ id="(\w+)"/g))nodes[id]=node();
  for(const [,attr,val] of html.matchAll(/data-(mode|start|vs)="(\w+)"/g)){
    const el=node();el.dataset[attr]=val;
    (buttons['[data-'+attr+']']??=[]).push(el);
  }
  let active,task;
  const ctx=vm.createContext({
    document:{getElementById:id=>nodes[id],querySelectorAll:k=>buttons[k],createElement:node,
      addEventListener(k,fn){listeners[k]=fn;}},
    window:{ArcadeSolo:{active(v){active=v;}},addEventListener(k,fn){listeners[k]=fn;}},
    setTimeout(fn){task=fn;return 1;},clearTimeout(){task=null;},
    localStorage:{getItem(){return '{';},setItem(){throw Error('拒写');}}
  });
  for(const file of ['engine.js','brain.js','game.js'])vm.runInContext(read(file),ctx);
  const choose=label=>nodes.choices.children.find(x=>x.textContent===label).onclick();
  assert.match(nodes.warning.textContent,/损坏/);
  buttons['[data-start]'][0].onclick();
  assert.equal(nodes.board.children.length,32);assert.ok(active);
  nodes.board.children[0].onclick();
  assert.match(nodes.warning.textContent,/仅本次/);assert.ok(task);
  listeners['arcade-pause']();assert.ok(!active&&!task);
  choose('返回菜单');assert.match(nodes.heading.textContent,/返回菜单/);
  choose('取消');assert.equal(nodes.heading.textContent,'暂停中');assert.ok(!active&&!task);
  choose('继续对局');task();assert.match(nodes.step.textContent,/第 2 手/);
  listeners.blur();assert.ok(!active);choose('继续对局');
  nodes.restart.onclick();choose('重开本局');assert.match(nodes.step.textContent,/第 0 手/);
  nodes.giveup.onclick();choose('确认认输');assert.ok(!active);
  choose('返回菜单');buttons['[data-mode]'][2].onclick();buttons['[data-vs]'][1].onclick();
  buttons['[data-start]'][2].onclick();
  assert.equal(nodes.board.children.length,90);nodes.board.children[54].onclick();
  nodes.board.children[45].onclick();assert.match(nodes.step.textContent,/第 1 手/);
  ctx.document.hidden=true;listeners.visibilitychange();assert.ok(!active);
  ctx.document.hidden=false;listeners.visibilitychange();assert.ok(!active);
  choose('返回菜单');choose('取消');choose('继续对局');
  assert.ok(active);assert.match(nodes.step.textContent,/第 1 手/);
  let prevented=false;
  nodes.back.onclick({preventDefault(){prevented=true;}});
  assert.ok(prevented&&!active);choose('取消');choose('继续对局');
  nodes.pause.onclick();choose('返回菜单');choose('确认返回');
  assert.ok(!active&&!nodes.home.hidden&&!nodes.resume.hidden);
  nodes.resume.onclick();assert.ok(active);assert.match(nodes.step.textContent,/第 1 手/);
});
test('首翻定色，即使先手是乙方且翻到黑棋也正确轮换',()=>{
  const g=E.newGame('taiwan',false,1,()=>.999);
  assert.equal(E.legal(g.s).length,32);
  assert.equal(E.seat(g.s),1);
  assert.equal(E.play(g,{from:0,to:1}),false);
  move(g,0,0);
  assert.equal(g.s.firstColor,-1);assert.equal(g.s.turn,1);
  assert.equal(E.seat(g.s),0);
  assert.equal(can(g,0,0),false);
});
test('半盘直邻、同级与兵将特例',()=>{
  for(const k of ['folk','taiwan']){
    const g=setup(k,{0:7,1:-1,8:-7,9:-6,7:1,6:-7,15:-2});
    assert.ok(can(g,0,1)&&can(g,0,8)&&can(g,7,15));
    assert.ok(!can(g,0,9)&&!can(g,7,6)&&!can(g,7,8));
    g.s.board[1]=-6;assert.ok(!can(g,0,1));
  }
});
test('炮架可暗，民间炮不能空走且可误伤，台湾炮能空走且禁盲打',()=>{
  for(const k of ['folk','taiwan']){
    const g=setup(k,{0:6,2:8,5:8,7:-2,8:-7,16:-1});
    assert.equal(can(g,0,1),k==='taiwan');assert.equal(can(g,0,5),k==='folk');
    assert.ok(!can(g,0,7)&&!can(g,0,8)&&can(g,0,16));
    if(k==='folk'){
      g.stock[0]=[4];move(g,0,5);
      assert.deepEqual(g.s.lost,[[4],[]]);assert.match(g.s.log[0].text,/误伤/);
    }
  }
});
test('粤式初阵、暗炮取暗马、双方库存与公开记录',()=>{
  const g=E.newGame('yue');
  assert.equal(E.legal(g.s).length,44);
  assert.ok(!can(g,64,64)&&can(g,64,1)&&can(g,54,45));
  const revealed=g.stock[0].at(-1);
  move(g,64,1);
  assert.equal(g.s.board[1],revealed);
  assert.deepEqual(g.s.lost,[[],[-10]]);
  assert.deepEqual(g.stock.map(d=>d.length),[14,14]);
  assert.match(g.s.log[0].text,/取暗子/);
});
test('粤式仕相揭后可越河，塞眼、蹩腿、兵过河、将帅照面',()=>{
  const g=setup('yue',{4:-1,85:1,49:4,47:3,54:5,36:7,48:2});
  assert.ok(!can(g,49,50));
  assert.ok(can(g,48,38)&&can(g,47,27)&&can(g,54,37));
  assert.ok(can(g,36,37)&&!can(g,36,45));
  g.s.board[37]=7;g.s.board[45]=7;
  assert.ok(!can(g,47,27)&&!can(g,54,37));
  g.s.board[48]=12;g.s.board[47]=13;g.s.board[37]=0;
  assert.ok(!can(g,48,38)&&!can(g,47,27)&&!can(g,45,46));
});
test('全盘将能吃无保护的兵，兵可将军，暗车按原位形成将军',()=>{
  const g=setup('yue',{3:-1,85:1,76:-7});
  assert.ok(E.check(g.s)&&can(g,85,76));
  g.s.board[76]=0;g.s.board[81]=-14;
  assert.ok(E.check(g.s)&&!can(g,85,86));
});
test('困毙、将死、吃光及尚有暗子可翻',()=>{
  const g=setup('folk',{0:6,31:-7});
  assert.equal(E.adjudicate(g.s).reason,'困毙');
  g.s.board[1]=8;assert.equal(E.adjudicate(g.s),null);
  g.s.lost[0]=Array(16).fill(1);assert.equal(E.adjudicate(g.s).winner,-1);
  const y=setup('yue',{4:-1,84:1,12:4,14:4,22:7},-1);
  assert.equal(E.adjudicate(y.s).reason,'困毙');
  y.s.board[22]=4;assert.equal(E.adjudicate(y.s).reason,'将死');
});
test('实走循环判和与粤式单方长将判负',()=>{
  const g=setup('taiwan',{0:4,31:-4});
  for(let i=0;i<2;i++){move(g,0,1);move(g,31,30);move(g,1,0);move(g,30,31);}
  assert.equal(g.s.result.winner,0);
  const y=setup('yue',{4:-1,86:1,21:4});
  for(let i=0;i<2;i++){move(y,21,22);move(y,4,3);move(y,22,21);move(y,3,4);}
  assert.deepEqual(y.s.result,{winner:-1,reason:'单方长将判负'});
});
test('静手、快局取三及四十手比子、各桌积分',()=>{
  for(const [k,n,w,d] of [['folk',50,3,1],['taiwan',60,4,1],['yue',120,6,2]]){
    const s=E.newGame(k).s;
    s.quiet=n-1;assert.equal(E.adjudicate(s),null);
    s.quiet++;assert.equal(E.adjudicate(s).winner,0);
    assert.deepEqual(E.points(k,0),[w,0]);assert.deepEqual(E.points(k,-1),[d,d]);
  }
  const s=E.newGame('folk',true).s;
  s.ply=40;assert.equal(E.adjudicate(s).winner,0);
  s.lost[0]=[7];assert.equal(E.adjudicate(s).winner,-1);
  s.ply=7;s.lost[1]=[-7,-7,-7];assert.equal(E.adjudicate(s).winner,1);
});
test('四局轮先、重开、认输结算不重复，非法和损坏存档拒绝',()=>{
  let a=E.series('folk','cup','local',rng(54));
  for(let i=0;i<4;i++){
    assert.equal(a.game.s.first,i%2);
    move(a.game,0,0);
    a.game=E.newGame('folk',false,a.game.s.first,rng(9));
    assert.equal(a.game.s.ply,0);assert.equal(a.rounds.length,i);
    assert.ok(E.resign(a.game));assert.ok(!E.resign(a.game));
    a=E.restore(E.save(a));
    assert.equal(E.next(a),i<3);
  }
  assert.deepEqual(E.total(a),[6,6]);
  const raw=JSON.parse(E.save(a));
  for(const broken of ['{','null',JSON.stringify({...raw,actions:[[1,4]]}),JSON.stringify({...raw,order:[[8]]}),JSON.stringify({...raw,rounds:[9]})])
    assert.equal(E.restore(broken),null);
});
for(const k of Object.keys(E.tables)){
  test(k+' 电脑仅凭公开状态选合法着法，不受秘密顺序影响',()=>{
    const g=E.newGame(k,false,0,rng(13)),h=E.newGame(k,false,0,rng(66));
    assert.notDeepEqual(g.order,h.order);
    assert.deepEqual(AI.suggest(g.s,rng(9)),AI.suggest(h.s,rng(9)));
    assert.equal('stock' in g.s,false);
    const quick=E.newGame(k,true,0,rng(2)),r=rng(7);
    while(!quick.s.result&&quick.s.ply<40)assert.ok(E.play(quick,AI.suggest(quick.s,r)));
    assert.ok(quick.s.result);
  });
  test(k+' 随机合法完整局、续玩回放、穷尽后不能继续走',()=>{
    const r=rng(127),a=E.series(k,'single','ai',r),g=a.game,s=g.s;
    while(!s.result&&s.ply<7500){
      const legal=E.legal(s);
      assert.ok(legal.length);
      assert.ok(E.play(g,legal[Math.floor(r()*legal.length)]));
      assert.equal(s.board.filter(Boolean).length+s.lost.flat().length,32);
      assert.equal(s.board.filter(E.dark).length,g.stock.flat().length);
      if(s.ply===7)assert.deepEqual(E.restore(E.save(a)),a);
    }
    assert.ok(s.result);assert.deepEqual(E.legal(s),[]);
    assert.deepEqual(E.restore(E.save(a)),a);
  });
}
