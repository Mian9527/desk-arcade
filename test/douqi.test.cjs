'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const E=require('../release/public/douqi/engine.js');
const AI=require('../release/public/douqi/mind.js');
const r=E.rules('taipei');
const config={format:'league',mode:'pair',level:2,table:'taipei'};
function position(pieces,rules=r,format='classic'){
  const g=E.start(format,rules);
  g.board=Object.assign(Array(63).fill(0),pieces);
  return g;
}
const has=(g,a,b)=>E.legal(g).some(m=>m.from===a&&m.to===b);
function rng(seed){
  return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
}
test('八兽旋转对称、仅横竖、禁止自穴和越界',()=>{
  const g=E.start('classic',r);
  assert.equal(E.legal(g).length,24);
  for(let a=1;a<=8;a++)assert.equal(g.board.indexOf(a)+g.board.indexOf(-a),62);
  assert.ok(!has(g,42,36)&&!has(g,48,49)&&!has(g,0,1));
  assert.ok(!has(position({52:2}),52,59));
  const copy=structuredClone(g);
  assert.equal(E.play(g,0,1),false);assert.deepEqual(g,copy);
});
test('同级、鼠象、水陆分隔、双鼠水战',()=>{
  for(const [p,q,ok] of [[3,-3,true],[2,-3,false],[1,-8,true],[8,-1,false]]){
    assert.equal(has(position({14:p,15:q}),14,15),ok);
  }
  assert.ok(has(position({22:1,23:-1}),22,23));
  assert.ok(!has(position({22:1,21:-8}),22,21));
  assert.ok(!has(position({21:1,22:-1}),21,22));
  assert.ok(!has(position({21:8}),21,22));
});
test('狮虎双向直跳、敌我鼠阻河、落点比强弱',()=>{
  for(const a of [6,7]){
    assert.ok(has(position({15:a,43:-5}),15,43));
    assert.ok(has(position({21:a}),21,24));
    assert.ok(!has(position({21:a,24:-8}),21,24));
    for(const rat of [1,-1]) for(const i of [22,29,36])assert.ok(!has(position({15:a,[i]:rat}),15,43));
  }
});
test('陷阱内降零、己阱保护、空走恢复、攻穴立即封盘',()=>{
  assert.ok(has(position({51:1,52:-8}),51,52));
  assert.ok(has(position({52:8,51:-7}),52,51));
  const g=position({10:8,9:-2});
  assert.ok(!has(g,10,9)&&has(g,10,11));
  assert.equal(E.caught(8,11,r),false);
  assert.ok(E.play(g,10,3));assert.equal(g.result.reason,'攻入兽穴');
  assert.equal(g.result.who,1);assert.deepEqual(E.legal(g),[]);
  const last=position({0:2,1:-1});E.play(last,0,1);
  assert.equal(last.result.reason,'吃光对手');
});
test('预设和自由桌规实际改变行动及猎分',()=>{
  const l=E.rules('leiden'),d=E.rules('delta'),mix=E.rules('mix',['equal','wild','lock']);
  assert.equal(has(position({7:3,8:-4},l),7,8),true);
  assert.equal(has(position({7:3,8:-4}),7,8),false);
  assert.ok(has(position({7:8,8:-1},l),7,8));
  assert.ok(has(position({21:3,22:0},d),21,22));
  assert.ok(has(position({21:5},d),21,24));
  assert.ok(!has(position({21:7},d),21,24));
  assert.ok(!has(position({21:6,22:-3},d),21,24));
  assert.ok(has(position({7:6,8:-7},mix),7,8));
  assert.ok(E.caught(8,52,mix));
  const b=E.setup();b[b.indexOf(-3)]=0;
  assert.equal(E.tally(b,1,l).points,4);assert.equal(E.tally(b,1,r).points,3);
  const blocked={0:2,1:-3,7:-4};
  assert.equal(E.outcome(position(blocked)).who,0);
  assert.equal(E.outcome(position(blocked,mix)).who,-1);
});
test('快局第三猎、限手猎分、完整局限手',()=>{
  const g=E.start('quick',r);
  g.board[0]=g.board[6]=0;
  g.board[35]=-5;g.board[16]=0;
  assert.ok(E.play(g,42,35));
  assert.equal(g.result.reason,'先吃三兽');assert.equal(g.result.red.points,18);
  assert.equal(g.result.red.score,3);assert.equal(g.result.blue.score,0);
  for(const format of ['quick','classic']){
    const s=E.start(format,r);s.log.length=E.cap(format)-1;s.board[0]=0;
    E.play(s,42,35);assert.equal(s.result.who,format==='quick'?1:0);
  }
});
test('三次同局面、五局换先、回退、局间续玩、拒绝破损棋谱',()=>{
  const t=E.series(config);
  for(let i=0;i<5;i++){
    let g=E.current(t);
    assert.equal(g.side,i%2?-1:1);
    const round=i%2?[[0,7],[62,55],[7,0],[55,62]]:[[62,55],[0,7],[55,62],[7,0]];
    E.play(g,...round[0]);g=E.rewind(t);assert.equal(g.log.length,0);
    for(const m of [...round,...round])assert.ok(E.play(g,...m));
    assert.equal(g.result.reason,'三次同局面');assert.equal(g.result.red.score,1);
    assert.deepEqual(E.load(E.save(t)),t);
    assert.equal(E.advance(t),i<4);
  }
  assert.equal(E.totals(t).red.score,5);assert.equal(E.totals(t).who,0);
  for(const raw of ['bad','{}',JSON.stringify({v:1,config,lines:[[[1,55]]]}),JSON.stringify({v:1,config,lines:[[],[]]})])assert.throws(()=>E.load(raw));
});
test('电脑找攻穴、救穴，分析不改盘',()=>{
  for(const lv of [1,2,3]){
    const g=position({2:1,8:-3}),copy=structuredClone(g);
    assert.equal(AI.choose(g,lv,rng(2)).to,3);assert.deepEqual(g,copy);
    assert.equal(AI.choose(position({51:2,52:-8,0:7,1:-6}),lv,rng(3)).to,52);
  }
});
test('各桌三种赛制随机合法对局全部收束并可重放',()=>{
  const rand=rng(127);
  for(const table of Object.keys(E.presets)) for(const format of Object.keys(E.formats)){
    const t=E.series({...config,table,format,flags:Object.keys(E.options)}),g=E.current(t);
    while(!g.result){
      const choices=E.legal(g),m=choices[Math.floor(rand()*choices.length)];
      assert.ok(m&&E.play(g,m.from,m.to));assert.ok(g.log.length<=E.cap(format));
      assert.equal(new Set(g.board.filter(Boolean)).size,g.board.filter(Boolean).length);
    }
    assert.deepEqual(E.load(E.save(t)),t);
  }
});
test('电脑双方快局合法走完',()=>{
  const g=E.start('quick',r),rand=rng(37);
  while(!g.result&&g.log.length<60){
    const m=AI.choose(g,2,rand);assert.ok(E.play(g,m.from,m.to));
  }
  assert.ok(g.result);
});

// A tiny in-memory event harness. No browser, network, real storage or real timers.
test('菜单、人机停表、同屏续局、拒写提示与实走攻穴',()=>{
  const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
  const source=file=>fs.readFileSync(path.join(__dirname,'../release/public/douqi',file),'utf8');
  class Element {
    children=[];
    set textContent(s){this.text=s;this.children=[]}
    get textContent(){return this.text||''}
    append(el){this.children.push(el)}
    replaceChildren(){this.children=[]}
    addEventListener(type,handler){this['on'+type]=handler}
    setAttribute(k,v){this[k]=v}
    close(){this.open=false}
    showModal(){this.open=true}
  }
  const ui=Object.fromEntries([...source('index.html').matchAll(/id="(\w+)"/g)].map(m=>[m[1],new Element()]));
  const document={getElementById:id=>ui[id],createElement:()=>new Element(),addEventListener(){}};
  let active=false,scheduled=null;
  const window={ArcadeSolo:{active:value=>active=value},scrollTo(){},addEventListener(type,fn){this[type]=fn}};
  const storage={getItem:k=>k==='douqi.quick'?'invalid':null,setItem(){throw Error('denied')}};
  vm.runInNewContext(source('game.js'),{window,document,localStorage:storage,Douqi:E,DouqiMind:AI,
    setTimeout(fn){scheduled=fn;return 1},clearTimeout(){scheduled=null}});
  assert.match(ui.warning.textContent,/损坏/);
  ui.start.onclick();assert.ok(active);assert.match(ui.warning.textContent,/写入失败/);
  const click=i=>ui.board.children[i].onclick();
  click(48);click(41);assert.ok(scheduled);
  window.blur();assert.ok(!active&&!scheduled);
  ui.resume.onclick();assert.ok(active&&scheduled);
  window['arcade-pause']();assert.ok(!active&&!scheduled);
  ui.leave.onclick();assert.ok(ui.sheet.open&&ui.home.hidden);
  ui.actions.children[0].onclick();assert.ok(!ui.sheet.open&&!ui.veil.hidden&&!scheduled);
  ui.leave.onclick();ui.actions.children[1].onclick();assert.ok(!ui.home.hidden);
  ui.mode.children[1].onclick();ui.format.children[1].onclick();
  ui.start.onclick();click(48);click(41);assert.ok(!scheduled);
  let blocked=false;
  ui.parentLink.onclick({preventDefault(){blocked=true}});
  assert.ok(blocked&&ui.sheet.open&&!active);
  ui.actions.children[0].onclick();ui.resume.onclick();
  assert.ok(active);assert.equal(ui.log.children.length,1);
  ui.back.onclick();assert.ok(ui.sheet.open&&!active);
  ui.actions.children[1].onclick();ui.saves.children[1].children[1].onclick();
  assert.ok(active);assert.equal(ui.log.children.length,1);
  ui.undo.onclick();assert.equal(ui.log.children.length,0);
  // Red wolf runs up the middle, blue tiger shuttles.
  for(const [a,b] of [[44,45],[45,38],[38,31],[31,24],[24,17],[17,10],[10,3]].entries()){
    click(b[0]);click(b[1]);
    if(a<6){click(a%2?13:6);click(a%2?6:13)}
  }
  assert.ok(!active);assert.equal(ui.title.textContent,'红方胜');
  ui.actions.children[0].onclick();assert.ok(active);assert.equal(ui.log.children.length,0);
});
