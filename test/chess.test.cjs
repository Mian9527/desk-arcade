'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.join(__dirname,'../release/public/chess');
const src=name=>fs.readFileSync(path.join(root,name),'utf8');
const C=require('../release/public/chess/engine.js');
const Match=require('../release/public/chess/match.js');
const Brain=require('../release/public/chess/brain.js');
const codes=g=>C.moves(g).map(C.coord);
const move=(g,code)=>C.apply(g,C.moves(g).find(m=>C.coord(m)===code));
function line(game,str){
  for(const code of str.split(' '))assert.ok(game.play(code),code);
  return game;
}
function count(g,depth){
  const legal=C.moves(g);
  return depth===1?legal.length:legal.reduce((n,m)=>n+count(C.apply(g,m),depth-1),0);
}

test('交叉核对初始局面与包含四项易位权的复杂局面，枚举不改动棋盘',()=>{
  const g=C.position(),original=structuredClone(g);
  assert.equal(count(g,3),8902);
  assert.deepEqual(g,original);
  const rich=C.position('r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq -');
  assert.equal(count(rich,2),2039);
  assert.equal(count(C.position('8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - -'),3),2812);
});
test('王不可接触，牵制不能解除，双将只可动王',()=>{
  assert.ok(!codes(C.position('8/8/8/8/8/4k3/8/4K3 w - -')).includes('e1e2'));
  assert.ok(!codes(C.position('4r2k/8/8/8/8/8/4R3/4K3 w - -')).includes('e2a2'));
  const g=C.position('4r2k/8/8/8/1b6/8/8/4K2R w K -');
  assert.ok(C.check(g));assert.ok(C.moves(g).every(m=>m.a===4&&!m.castle));
});
test('易位检查经过格、起止格、车位置和返程后的易位权',()=>{
  const g=C.position('r3k2r/8/8/8/8/8/8/R3K2R w KQkq -');
  assert.deepEqual(C.moves(g).filter(m=>m.castle).map(C.coord).sort(),['e1c1','e1g1']);
  const after=move(move(g,'e1g1'),'e8c8');
  assert.equal(after.rights,0);assert.equal(after.board[5],4);assert.equal(after.board[59],-4);
  assert.equal(move(g,'a1a8').rights,5);
  assert.equal(move(move(move(g,'h1h2'),'h8h7'),'h2h1').rights,10);
  for(const row of ['4r2k','5r1k','6rk']){
    assert.ok(!codes(C.position(row+'/8/8/8/8/8/8/4K2R w K -')).includes('e1g1'));
  }
  assert.ok(!codes(C.position('7k/8/8/8/8/8/8/4K3 w K -')).includes('e1g1'));
  assert.ok(codes(C.position('1r5k/8/8/8/8/8/8/R3K3 w Q -')).includes('e1c1'));
});
test('吃过路兵只限紧接一手，横向暴露王时非法，重复判定只考虑有效过路权',()=>{
  const m=line(new Match(),'e2e4 a7a6 e4e5 d7d5');
  const g=m.last.g;
  assert.notEqual(C.key(g),C.key({...g,ep:-1}));
  assert.equal(move(g,'e5d6').board[C.at('d5')],0);
  line(m,'a2a3 a6a5');assert.ok(!codes(m.last.g).includes('e5d6'));
  const pinned=C.position('4k3/8/8/KPp4r/8/8/8/8 w - c6');
  assert.ok(!codes(pinned).includes('b5c6'));
  assert.equal(C.key(pinned),C.key({...pinned,ep:-1}));
});
test('直升、吃子升变都必须从四子选一；指定题需升马',()=>{
  const g=C.position('1r5k/P7/8/8/8/8/8/4K3 w - -');
  for(const b of ['a8','b8'])for(const t of ['r','n','q','b'])assert.ok(codes(g).includes('a7'+b+t));
  const m=new Match({mode:'puzzle',id:3});
  assert.equal(m.play('f7f8'),false);assert.equal(m.hint(),'f7f8n');
  line(m,'f7f8n');assert.equal(m.last.san,'f8=N#');assert.equal(m.over.winner,1);
});
test('将死不可续走，逼和、同色象、单马、五十回合和重复局面',()=>{
  const m=line(new Match(),'f2f3 e7e5 g2g4 d8h4');
  assert.equal(m.last.san,'Qh4#');assert.equal(m.over.winner,-1);assert.ok(!m.play('e1e2'));
  const ending=fen=>{const g=C.position(fen);return C.result(g,C.moves(g))?.reason};
  assert.equal(ending('7k/5Q2/6K1/8/8/8/8/8 b - -'),'逼和');
  assert.equal(ending('7k/8/6K1/8/8/8/8/2N5 b - -'),'子力不足');
  assert.equal(ending('7k/8/6K1/8/8/8/3b4/2B5 b - -'),'子力不足');
  assert.equal(ending('7k/8/6K1/8/8/8/4b3/2B5 b - -'),undefined);
  assert.equal(ending('7k/8/6K1/8/8/8/8/2NN4 b - -'),undefined);
  assert.match(ending('7k/8/6K1/8/8/8/8/2R5 b - - 100 66'),/五十/);
  assert.equal(ending('7k/6Q1/6K1/8/8/8/8/8 b - - 100 66'),'将死');
  const r=line(new Match(),'g1f3 g8f6 f3g1 f6g8 g1f3 g8f6 f3g1 f6g8');
  assert.equal(Match.load(r.save()).over.reason,'三次重复');
});
test('九道题按所有合法防守求解，进度可续，失败不阻止重开',()=>{
  for(const [id,p] of C.puzzles.entries()){
    let m=new Match({mode:'puzzle',id});
    assert.ok(!C.check(m.last.g,-m.options.side));
    assert.equal(C.force(m.last.g,m.options.side,p.limit-1),null);
    while(!m.over&&m.ply<2*p.limit){
      const code=m.hint();assert.ok(code);assert.ok(m.play(code));
      if(m.ply===1)m=Match.load(m.save());
    }
    assert.equal(m.over.winner,m.options.side,p.title);assert.equal(m.over.reason,'将死');
  }
  const bad=line(new Match({mode:'puzzle'}),'e1e2');
  assert.equal(bad.over.winner,-1);
  const fresh=new Match(bad.options);assert.equal(fresh.ply,0);
  assert.equal(line(fresh,'e1e8').over.winner,1);
});
test('快棋加秒、超时结算、同屏悔棋、电脑悔棋及续盘还原',()=>{
  const m=new Match({mode:'quick',level:0});
  m.tick(1600);line(m,'e2e4');m.tick(5200);
  const r=Match.load(m.save());
  assert.deepEqual(r.clocks,[59400,54800]);assert.deepEqual(r.last.g,m.last.g);
  line(r,'c7c5');assert.ok(r.undo());assert.equal(r.ply,1);
  assert.deepEqual(r.clocks,[59400,60000]);
  r.tick(60001);assert.deepEqual(Match.load(r.save()).over,{winner:1,reason:'超时'});
  const a=line(new Match({time:600,side:-1}),'e2e4');
  assert.ok(!a.undo());
  line(a,'c7c5 g1f3');assert.ok(a.undo());assert.equal(a.ply,1);
  assert.deepEqual(a.clocks,[605000,600000]);
  line(a,'e7e5');assert.ok(a.auto);assert.ok(a.undo());assert.equal(a.ply,1);
  a.resign();assert.equal(Match.load(a.save()).over.winner,1);
});
test('非法棋谱、伪造用时、未知选项、损坏及过长存档拒绝恢复',()=>{
  const good=JSON.parse(line(new Match({time:180}),'e2e4').save());
  for(const diff of [{moves:[['e2e5',182000,180000]]},{clocks:[0,100]},{clocks:[182000,199999]},
    {options:{...good.options,level:9}},{options:{...good.options,id:-2}},{options:{...good.options,side:0}},
    {moves:[['e2e4',182001,180000]]},{moves:[['e2e4',2000,180000]]},{v:4}]){
    assert.throws(()=>Match.load(JSON.stringify({...good,...diff})));
  }
  for(const raw of ['{','null',' '.repeat(600001)])assert.throws(()=>Match.load(raw));
});
test('电脑三档找到一步杀，进阶找到二步杀，模拟双方完整开局可回放',()=>{
  for(const level of [1,2,3]){
    const g=C.position(C.puzzles[0].fen);
    assert.equal(Brain.choose(g,level,[],()=>.5),'e1e8');
  }
  const g=C.position(C.puzzles[6].fen);
  assert.equal(Brain.choose(g,2,[],()=>.5),'c5h5');
  const m=new Match({level:0});
  for(let i=0;i<14&&!m.over;i++){
    assert.ok(m.play(Brain.choose(m.last.g,1,m.frames.map(f=>f.key),()=>.5)));
  }
  assert.equal(Match.load(m.save()).last.key,m.last.key);
});
test('页面入口、资源、共享脚本、封面与 CSP',()=>{
  const html=src('index.html');
  assert.match(html,/<title>国际象棋<\/title>/);
  assert.match(html,/<a href="\/"/);
  assert.doesNotMatch(html,/\son\w+\s*=|https?:|<script[^>]*>[^<]+/);
  const scripts=[...html.matchAll(/<script defer src="([^"]+)"[^>]*><\/script>/g)].map(m=>m[1]);
  assert.deepEqual(scripts.slice(0,2),['/chat.js','/solo.js']);
  for(const name of [...scripts.slice(2),'worker.js','style.css','tide.svg','cover.svg']){
    assert.match(name,/^[a-z]+\.(js|css|svg)$/);assert.ok(src(name).length>60);
  }
  assert.match(src('cover.svg'),/viewBox="0 0 960 720"/);
  assert.doesNotMatch(src('cover.svg'),/<text|<image|<script/);
  assert.doesNotMatch(src('game.js'),/fetch\(|WebSocket|XMLHttpRequest/);
});

// 用最小事件替身检查外部脚本连接，不启动浏览器或服务。
function page(storage=new Map()){
  const listeners={},jobs=new Map(),active=[],all={};
  let sequence=0;
  class Element{
    constructor(){
      this.children=[];this.dataset={};this.attrs={};this.selectors={};
      this.classList={add(){},remove(){}};
    }
    addEventListener(type,fn){this[type]=fn}
    append(child){this.children.push(child)}
    replaceChildren(){this.children=[]}
    setAttribute(k,v){this.attrs[k]=v}
    querySelector(s){return this.selectors[s]??=new Element()}
    closest(s){return s==='button'?this:null}
    showModal(){this.open=true}
    close(){this.open=false}
  }
  const html=src('index.html');
  for(const match of html.matchAll(/ id="(\w+)"/g))all[match[1]]=new Element();
  const doc={body:new Element(),createElement:()=>new Element(),getElementById:id=>all[id],
    addEventListener:(k,v)=>listeners[k]=v,querySelector:()=>all.sheet.open?all.sheet:null};
  const context=vm.createContext({
    document:doc,window:{ArcadeSolo:{active:on=>active.push(on)},scrollTo(){},addEventListener:doc.addEventListener},
    localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)},
    performance:{now:()=>100},setTimeout(fn){jobs.set(++sequence,fn);return sequence},
    clearTimeout:id=>jobs.delete(id),setInterval(){}
  });
  for(const [,script] of html.matchAll(/<script defer src="([a-z]+\.js)"/g))vm.runInContext(src(script),context);
  const click=(id,data)=>{
    const el=new Element();el.dataset=typeof data==='string'?{act:data}:data;
    all[id].onclick({target:el});
  };
  const cell=s=>all.board.children.find(el=>el.attrs['aria-label'].startsWith(s+' '));
  const tap=s=>{const b=cell(s);assert.ok(!b.disabled,s);b.onclick()};
  const flush=()=>{for(const [k,fn] of [...jobs]){jobs.delete(k);fn()}};
  return {all,click,cell,tap,flush,listeners,active,storage};
}
test('按钮走通首题、升马、随手记暂停、复盘、电脑应手、撤回与重载',()=>{
  const {all,click,cell,tap,flush,listeners,active,storage}=page();
  assert.equal(all.board.children.length,64);
  assert.match(all.menu.innerHTML,/战术残局/);
  click('menu','puzzle');click('menu','go');
  assert.equal(active.at(-1),true);
  tap('e1');assert.match(cell('e8').className,/target/);tap('e8');
  assert.equal(all.turn.textContent,'挑战成功');assert.equal(active.at(-1),false);
  all.home.onclick();click('menu','puzzle');click('menu',{id:'3'});click('menu','go');
  tap('f7');tap('f8');assert.ok(all.sheet.open);
  assert.equal(all.answers.children.length,4);all.answers.children[3].onclick();
  assert.equal(all.turn.textContent,'挑战成功');
  all.home.onclick();click('menu','classic');click('menu','go');
  tap('e2');tap('e4');listeners['arcade-pause']();flush();
  assert.equal(active.at(-1),false);assert.equal(all.turn.textContent,'对局暂停');
  assert.equal(all.count.textContent,'1 / 1 手');
  all.pause.onclick();flush();assert.equal(all.count.textContent,'2 / 2 手');
  click('review',{step:'prev'});assert.equal(all.count.textContent,'1 / 2 手');
  assert.equal(active.at(-1),false);
  click('actions','return');assert.equal(active.at(-1),true);
  listeners.blur();const restored=page(storage);
  restored.click('menu','classic');restored.click('menu','resume');
  assert.equal(restored.all.count.textContent,'2 / 2 手');
  restored.click('actions','undo');assert.equal(restored.all.count.textContent,'0 / 0 手');
  assert.ok([...storage.keys()].every(k=>k.startsWith('chess.')));
});
test('禁用本机存储仍能开始同屏快棋并结算，弹窗期间失焦取消升变',()=>{
  const {all,click,tap,listeners}=page({get(){throw Error()},set(){throw Error()}});
  assert.match(all.storage.textContent,/存储不可用/);
  click('menu','quick');click('menu',{k:'level',v:'0'});click('menu','go');
  for(const s of 'f2 f3 e7 e5 g2 g4 d8 h4'.split(' '))tap(s);
  assert.equal(all.turn.textContent,'黑方获胜');
  click('actions','again');assert.equal(all.count.textContent,'0 / 0 手');
  all.home.onclick();all.answers.children[1].onclick();
  click('menu','puzzle');click('menu',{id:'3'});click('menu','go');
  tap('f7');tap('f8');listeners.blur();
  assert.equal(all.sheet.open,false);assert.equal(all.turn.textContent,'对局暂停');
});

test('局面扰动偏向王步时也优先走唯一一步杀而非延长将杀',()=>{
  const g=C.position(C.puzzles[3].fen);
  let i=0;
  assert.equal(Brain.choose(g,2,[C.key(g)],()=>i++===7?.999:0),'f7f8n');
});
test('独立电脑线程加载本地引擎并返回合法应手',()=>{
  let response=null;
  const context=vm.createContext({
    self:{postMessage:m=>{response=m}},
    importScripts(...scripts){for(const script of scripts)vm.runInContext(src(script),context)}
  });
  vm.runInContext(src('worker.js'),context);
  const g=C.position(C.puzzles[3].fen);
  context.self.onmessage({data:{g,level:2,history:[C.key(g)]}});
  assert.equal(response,'f7f8n');
});
test('棋谱处理同型子消歧、易位、过路兵和将军',()=>{
  const san=(g,code)=>{
    const legal=C.moves(g),m=legal.find(m=>C.coord(m)===code),n=C.apply(g,m);
    return C.notation(g,m,legal,n,C.moves(n));
  };
  assert.equal(san(C.position('7k/8/8/8/8/8/8/1N2KN2 w - -'),'b1d2'),'Nbd2');
  assert.equal(san(C.position('4k3/8/8/8/8/R7/8/R3K3 w - -'),'a3a2'),'R3a2');
  assert.equal(san(C.position('5k2/8/8/8/8/8/8/4K2R w K -'),'e1g1'),'O-O+');
  assert.equal(san(C.position('4k3/8/8/1Pp5/8/8/8/4K3 w - c6'),'b5c6'),'bxc6');
});

test('设置返回、无效落点保留选择、暂停离场可取消',()=>{
  const {all,click,tap,cell}=page();
  click('menu','quick');
  all.parentLink.onclick({preventDefault(){}});
  assert.doesNotMatch(all.menu.innerHTML,/data-act="go"/);
  click('menu','classic');click('menu','go');
  tap('e5');assert.match(all.message.textContent,/先选/);
  tap('e2');tap('e5');
  assert.match(all.message.textContent,/不能/);
  assert.match(cell('e4').className,/target/);
  all.pause.onclick();
  all.parentLink.onclick({preventDefault(){}});
  assert.ok(all.sheet.open);
  all.answers.children[0].onclick();
  assert.equal(all.turn.textContent,'对局暂停');
  all.home.onclick();
  assert.ok(all.sheet.open);
  all.answers.children[1].onclick();
  assert.equal(all.menu.hidden,false);
});
