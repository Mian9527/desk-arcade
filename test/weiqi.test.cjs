'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const dir=path.resolve(__dirname,'../release/public/weiqi');
const source=file=>fs.readFileSync(path.join(dir,file),'utf8');
const E=require('../release/public/weiqi/engine.js');
const {PASS,RESUME}=E;
const ko=[11,20,19,28,21,30,80,38,29];

test('围棋 · 四邻与连块按共享气点去重，斜邻不连接',()=>{
  const g=E.replay(9,0,[0,80,1,79,9,78,20]);
  const block=E.group(g.board,0,E.neighbors(9));
  assert.deepEqual(block.stones,[0,1,9]);
  assert.deepEqual(block.air,new Set([2,10,18]));
  assert.equal(E.group(g.board,20,E.neighbors(9)).stones.length,1);
  assert.equal(E.neighbors(9)[8].includes(9),false);
});
test('围棋 · 先提后数气，同步提两块，禁止自杀且不污染历史',()=>{
  const g=E.puzzle(4);
  const before=g.board.slice();
  const r=E.play(g,30);
  assert.deepEqual(r.caught,[29,31]);
  assert.deepEqual(g.frames[0],before);
  assert.equal(g.taken[1],2);
  const corner=E.replay(9,0,[1,80,9]);
  const snapshot=E.serialize(corner);
  assert.match(E.play(corner,0).error,/自杀/);
  for (const p of [1,81,1.3,-3,RESUME,'3',null,NaN,Infinity]) assert.ok(E.play(corner,p).error);
  assert.equal(E.serialize(corner),snapshot);
});
test('围棋 · 提劫后寻找劫材，允许交换后回提，禁止跨停手重现旧棋形',()=>{
  const g=E.replay(9,1,ko);
  assert.equal(g.board[20],0);
  assert.match(E.play(g,20).error,/同形/);
  const threat=E.suggest(g);
  assert.ok([71,79].includes(threat.point));
  assert.match(threat.reason,/劫材/);
  E.play(g,PASS);E.play(g,PASS);
  assert.ok(E.resume(g));
  assert.match(E.play(g,20).error,/同形/);
  E.play(g,60);E.play(g,56);
  assert.deepEqual(E.play(g,20).caught,[29]);
  assert.match(E.attempt(g,29).error,/同形/);
});
test('围棋 · 双方停手、双方公气、整块标死、撤销、恢复对弈和面积计分',()=>{
  const g=E.replay(9,0,[1,79,9,71,10,70,PASS,PASS]);
  assert.equal(g.phase,'count');
  assert.ok(E.play(g,20).error);
  assert.deepEqual(E.score(g).empty,[73,1,1]);
  assert.equal(E.score(g).white,11.5);
  assert.ok(E.mark(g,79));
  assert.deepEqual(g.dead,new Set([79,70,71]));
  const copy=E.restore(E.serialize(g),9);
  assert.deepEqual(copy.dead,g.dead);
  assert.equal(E.score(g).black,81);
  assert.equal(E.score(g).white,7.5);
  assert.ok(E.mark(g,70));
  assert.equal(g.dead.size,0);
  assert.ok(E.resume(g));
  assert.equal(g.turn,1);
  E.play(g,PASS);
  assert.equal(g.phase,'play');
  E.play(g,PASS);
  assert.ok(E.finish(g));
  assert.equal(g.winner,2);
  assert.ok(E.finish(copy));
  assert.equal(copy.winner,1);
  assert.equal(E.restore(E.serialize(copy),9).winner,1);
  assert.equal(E.resume(copy),false);
  assert.equal(E.finish(copy),false);
});
test('围棋 · 电脑能保护被打吃的大块，六道原创习题各有唯一合法解',()=>{
  const g=E.replay(9,1,[40,31,41,32,42,33,PASS,39,PASS,43,PASS,49,PASS,50]);
  assert.equal(E.suggest(g).point,51);
  for (const [i,l] of E.lessons.entries()) {
    const position=E.puzzle(i);
    assert.equal(E.solved(i,position.board),false);
    assert.equal(E.suggest(position).point,l.answer);
    const good=[];
    for(let p=0;p<81;p++) {
      const r=E.attempt(position,p);
      if (!r.error&&E.solved(i,r.board)) good.push(p);
    }
    assert.deepEqual(good,[l.answer]);
    E.play(position,l.answer);
    assert.equal(E.solved(i,position.board),true);
    assert.equal(E.solved(i,E.puzzle(i).board),false);
  }
});
test('围棋 · 九路模拟自弈能正常收官，十三路和十九路有合法开局，续局恢复历史',()=>{
  for(const n of E.sizes) {
    const g=E.create(n,2);
    for(let k=0;k<(n===9?150:12)&&g.phase==='play';k++) {
      const m=E.suggest(g);
      assert.equal(E.play(g,m.point).error,undefined);
    }
    if(n===9) {
      assert.equal(g.phase,'count');
      assert.ok(g.moves.length>20);
      assert.ok(E.score(g).empty[0]<10);
    } else assert.equal(g.phase,'play');
    assert.deepEqual(E.restore(E.serialize(g),n),g);
    assert.equal(E.create(n).board.every(p=>p===0),true);
    assert.equal(E.coordinate(n,n*n-1),({9:'J1',13:'N1',19:'T1'})[n]);
  }
});
test('围棋 · 悔棋按对手模式回退，悔棋后可重新提劫，认输保存胜者',()=>{
  const g=E.replay(9,0,ko);
  const prev=E.undo(g);
  assert.equal(prev.moves.length,8);
  assert.deepEqual(E.play(prev,29).caught,[20]);
  assert.deepEqual(E.undo(E.replay(9,1,[0,1])).moves,[]);
  assert.deepEqual(E.undo(E.replay(9,2,[0,1,2])).moves,[0]);
  assert.deepEqual(E.undo(E.replay(9,0,[0,1,PASS,PASS,RESUME])).moves,[0,1]);
  assert.ok(E.finish(g,true));
  assert.equal(g.winner,1);
  assert.equal(E.restore(E.serialize(g),9).winner,1);
});
test('围棋 · 坏档、非法标记、超长记录、异盘存档拒绝恢复',()=>{
  const g=JSON.parse(E.serialize(E.create(9)));
  const bad=[{moves:[1,1]},{moves:['3']},{moves:[-2]},{moves:[PASS,PASS,0]},
    {moves:[-1,-1],phase:'play'},{moves:[1,80,2,PASS,PASS],phase:'count',dead:[1]},
    {phase:'done'},{phase:'x'},{dead:[3]},{human:8},{v:0},{n:13},{moves:Array(8193).fill(0)}];
  for(const data of bad) assert.equal(E.restore(JSON.stringify({...g,...data}),9),null);
  for(const v of [undefined,'','null','{',0,{},' '.repeat(100001)]) assert.equal(E.restore(v,9),null);
  assert.throws(()=>E.create(21));
});
test('围棋 · 入口和资源独立，公共脚本先行，封面无文字',()=>{
  const html=source('index.html');
  assert.match(html,/<title>围棋<\/title>/);
  assert.match(html,/<a href="\/"/);
  assert.match(html,/<script defer src="\/chat.js" data-chat="public" data-collapse="all"><\/script><script defer src="\/solo.js"><\/script>/);
  assert.doesNotMatch(html,/\son\w+\s*=|<script(?! defer src=)|https?:/i);
  assert.deepEqual([...html.matchAll(/script defer src="(.*?)"/g)].map(m=>m[1]),['/chat.js','/solo.js','engine.js','paint.js','game.js']);
  for (const file of ['game.js','paint.js','engine.js','style.css']) assert.doesNotMatch(source(file),/fetch\(|XMLHttpRequest|https?:|WebSocket/);
  for (const file of ['cover.svg','scene.svg']) {
    const svg=source(file);
    assert.match(svg,/viewBox="0 0 1200 900"/);
    assert.doesNotMatch(svg,/<text|<image|<script|href="(?!#)/);
  }
});

// In-memory DOM doubles exercise local event wiring without a browser or a service.
function sandbox(noStorage=false) {
  let timer=null,active=false;
  const noop=()=>{};
  const ctx=new Proxy({createLinearGradient:()=>({addColorStop:noop}),createRadialGradient:()=>({addColorStop:noop})},
    {get:(obj,p)=>obj[p]||noop});
  function element(dataset={}) {
    return {dataset,children:[],parentNode:{classList:{toggle:noop}},classList:{add:noop,remove:noop,toggle:noop},
      getContext:()=>ctx,addEventListener(k,fn){this[k]=fn;},focus:noop,closest:()=>null,
      setAttribute:noop,append(el){this.children.push(el);},replaceChildren(){this.children=[];},
      showModal(){this.open=true;},close(){this.open=false;},setPointerCapture:noop,
      getBoundingClientRect:()=>({left:0,top:0,width:1000,height:1000})};
  }
  const html=source('index.html');
  const ids=Object.fromEntries([...html.matchAll(/ id="(.*?)"/g)].map(m=>[m[1],element()]));
  const buttons={};
  for (const k of ['size','side']) buttons['[data-'+k+']']=[...html.matchAll(new RegExp(' data-'+k+'="(.*?)"','g'))].map(m=>element({[k]:m[1]}));
  const document={...element(),body:element(),createElement:()=>element(),getElementById:id=>ids[id],querySelectorAll:k=>buttons[k]};
  const data=new Map();
  const s=vm.createContext({...element(),document,scrollTo:noop,matchMedia:()=>({matches:false}),ArcadeSolo:{active:v=>{active=v;}},
    setTimeout:fn=>{timer=fn;return 1;},clearTimeout:()=>{timer=null;},
    localStorage:{
      getItem(k){if(noStorage)throw Error('禁用');return data.get(k);},
      setItem(k,v){if(noStorage)throw Error('拒绝写入');assert.match(k,/^weiqi\./);data.set(k,v);}
    }});
  s.window=s;
  for (const file of ['engine.js','paint.js','game.js']) vm.runInContext(source(file),s);
  function click(text) {
    const list=ids.modal.open ? ids.buttons : ids.actions;
    const el=list.children.find(el=>el.textContent===text&&!el.disabled);
    assert.ok(el,'找不到按钮 '+text);
    el.onclick();
  }
  function tap(x,y,pointerType='mouse') {
    const ev={clientX:x,clientY:y,isPrimary:true,pointerType,button:0,pointerId:1};
    ids.board.pointerdown(ev);
    ids.board.pointerup(ev);
  }
  return {s,ids,click,tap,data,active:()=>active,job:()=>timer,
    start:i=>buttons['[data-size]'][i].onclick(),mode:i=>buttons['[data-side]'].find(b=>b.dataset.side===String(i)).onclick()};
}
test('围棋 · 模拟事件，暂停中无电脑落子，复盘不改棋谱，认输和重开',()=>{
  const a=sandbox();
  assert.equal(a.active(),false);
  a.start(0);
  a.tap(300,300);
  assert.equal(a.active(),true);
  assert.equal(typeof a.job(),'function');
  a.s['arcade-pause']();
  assert.equal(a.job(),null);
  assert.equal(a.active(),false);
  a.click('继续');
  a.job()();
  assert.equal(a.job(),null);
  const saved=a.data.get('weiqi.board9');
  assert.equal(E.restore(saved,9).moves.length,2);
  a.click('复盘');a.click('上一步');a.click('回到开局');a.click('退出复盘');
  assert.equal(a.data.get('weiqi.board9'),saved);
  a.click('悔棋');a.click('认输');a.click('确认认输');
  assert.equal(a.active(),false);
  assert.equal(a.data.get('weiqi.games'),'1');
  a.click('再来一局');a.click('另开新局');
  assert.equal(a.active(),true);
  a.s.blur();
  assert.equal(a.active(),false);
});
test('围棋 · 禁用存储仍可完成触屏习题、同屏数子和当页续局',()=>{
  const a=sandbox(true);
  a.ids.learn.onclick();
  a.click('1　最后一气');
  a.tap(400,600,'touch');
  assert.match(a.ids.turnNote.textContent,/已选 D4/);
  a.tap(400,600,'touch');
  assert.equal(a.ids.status.textContent,'解对了');
  a.click('回主菜单');
  a.mode(0);a.start(2);
  a.tap(200,200,'touch');
  a.click('落子 D16');
  a.click('停一手');a.click('停一手');
  a.tap(200,200);
  assert.match(a.ids.count.textContent,/标记死子 1/);
  a.ids.home.onclick();a.click('确认离开');a.ids.saved.onclick();
  a.click('十九路长局 · 同屏双人 · 3 手 · 续局');
  a.click('继续对弈');a.click('停一手');a.click('停一手');a.click('确认结算');
  assert.match(a.ids.status.textContent,/黑胜/);
  assert.equal(a.active(),false);
  assert.equal(a.ids.notice.hidden,false);
});

test('围棋 · 执白开局，方向键和回车可落子，聊天输入与 B 键不干扰棋局',()=>{
  const a=sandbox();
  a.mode(2);a.start(1);
  assert.equal(typeof a.job(),'function');
  a.ids.help.onclick();
  assert.equal(a.job(),null);
  a.click('知道了');a.job()();
  const press=(key,target=a.ids.board)=>a.s.keydown({key,target,preventDefault(){}});
  press('b');
  press('ArrowUp',{closest:()=>true});
  press('Enter');
  assert.equal(E.restore(a.data.get('weiqi.board13'),13).moves.length,1);
  press('ArrowUp');press('Enter');
  assert.equal(E.restore(a.data.get('weiqi.board13'),13).moves[1],84);
  a.s.document.hidden=true;
  a.s.document.visibilitychange();
  assert.equal(a.job(),null);
  assert.equal(a.active(),false);
});

test('围棋 · 取消离场保留暂停和棋谱，返回上一级须确认，终局可直接退出',()=>{
  const a=sandbox();
  a.mode(0);a.start(0);a.click('停一手');
  const saved=a.data.get('weiqi.board9');
  a.ids.pause.onclick();a.click('返回主菜单');
  assert.equal(a.ids.modal.open,true);
  a.click('取消');
  assert.equal(a.ids.status.textContent,'已暂停');
  assert.equal(a.data.get('weiqi.board9'),saved);
  a.click('继续');
  let prevented=false;
  a.ids.back.href='./';
  a.s.location={assign:url=>{a.destination=url;}};
  a.ids.back.onclick({preventDefault(){prevented=true;}});
  assert.ok(prevented);
  assert.equal(a.destination,undefined);
  a.ids.modal.cancel({preventDefault(){}});
  a.click('停一手');a.click('确认结算');
  a.ids.home.onclick();
  assert.equal(a.ids.menu.hidden,false);
  assert.equal(a.ids.modal.open,false);
  a.start(1);a.ids.back.onclick({preventDefault(){}});
  a.click('确认离开');
  assert.equal(a.destination,'./');
});
