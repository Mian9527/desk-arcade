'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const E=require('../release/public/tiaoqi/engine.js');
const {at,legal,play,create}=E;
function rng(seed){return ()=>((seed=seed*16807%2147483647)/2147483647)}
function empty(table='bay'){
  const s=create({table});s.board.fill(-1);return s;
}
function checkCount(s){
  for(const c of s.seats)assert.equal(s.board.filter(k=>k===c).length,s.size);
}
test('星盘 121 孔、六向对称与二三四六人座次',()=>{
  assert.equal(E.holes.length,121);
  assert.equal(new Set(E.camps.flat()).size,60);
  for(const [i,h] of E.holes.entries()){
    assert.equal(at(h.q,h.r),i);
    if(h.c>=0)assert.equal(E.holes[at(-h.q,-h.r)].c,E.goal(h.c));
  }
  for(const [n,seats] of [[2,[0,3]],[3,[0,2,4]],[4,[0,1,3,4]],[6,[0,1,2,3,4,5]]]){
    const s=create({count:n});assert.deepEqual(s.seats,seats);checkCount(s);
    checkCount(create({count:n,mode:'quick'}));
  }
  for(const options of [{count:5},{count:3,table:'school'},{table:'reply',mode:'quick'},{humans:3},{table:'toString'}])assert.throws(()=>create(options));
});
test('等距跳只越过正中一子，不能越过障碍、连走或冒走对手',()=>{
  const a=at(-2,0),b=at(2,0),m=at(0,0),s=empty();
  s.board[a]=0;s.board[m]=3;
  assert.ok(legal(s,[a,b]));assert.ok(!legal(s,[a,at(1,0)]));
  s.config.table='near';assert.ok(!legal(s,[a,b]));
  s.config.table='bay';
  for(const i of [at(-1,0),at(1,0),b]){
    s.board[i]=0;assert.ok(!legal(s,[a,b]));s.board[i]=-1;
  }
  for(const p of [[m,b],[a,at(-1,0),at(1,0)],[a,b,a],[a,121],[a],null])assert.throws(()=>play(s,p));
  assert.equal(s.history.length,0);
});
test('借己子和异色子转向连跳，分段和终点路径一致，目标营锁定',()=>{
  const s=empty('near'),a=at(-2,0),b=at(0,0),c=at(0,-2);
  s.board[a]=s.board[at(-1,0)]=0;s.board[at(0,-1)]=3;
  assert.ok(legal(s,[a,b]));assert.ok(E.next(s,[a,b]).includes(c));
  assert.deepEqual(E.routes(s,a).find(p=>p.at(-1)===c),[a,b,c]);
  play(s,[a,b,c]);assert.equal(s.best[0],2);assert.equal(s.turn,3);
  assert.equal(s.board[at(-1,0)],0);assert.equal(s.board[at(0,-1)],3);
  const t=empty();t.board[at(2,-5)]=0;
  assert.ok(!legal(t,[at(2,-5),at(2,-4)]));
  assert.ok(legal(t,[at(2,-5),at(3,-5)]));
});
test('侧营在应手桌可借道，不能停靠',()=>{
  const s=empty('reply'),a=at(3,-2),b=at(5,-2),c=at(3,0);
  s.board[a]=0;s.board[at(4,-2)]=s.board[at(4,-1)]=3;
  assert.ok(!legal(s,[a,b]));assert.ok(legal(s,[a,b,c]));
  assert.ok(E.next(s,[a]).includes(b));
  assert.ok(E.routes(s,a).some(p=>p.at(-1)===c));
});
function finishSetup(table){
  const s=empty(table);
  for(const c of [0,3])for(const i of E.camps[E.goal(c)])s.board[i]=c;
  for(const sign of [1,-1]){
    s.board[at(2*sign,-5*sign)]=-1;s.board[at(2*sign,-4*sign)]=sign===1?0:3;
  }
  return s;
}
const top=[at(2,-4),at(2,-5)],bottom=[at(-2,4),at(-2,5)];
test('满营才能反堵换位，交换后胜负、计分和终局锁定',()=>{
  const s=finishSetup('near');s.board[top[1]]=3;s.board[bottom[0]]=-1;
  const vacant=E.camps[3][0];s.board[vacant]=-1;assert.ok(!legal(s,top));s.board[vacant]=0;
  s.best[0]=6;play(s,top);checkCount(s);
  assert.equal(s.board[top[0]],3);assert.equal(s.history[0].swap,true);
  assert.equal(s.end.winner,0);assert.equal(E.score(s)[0].total,23);
  assert.throws(()=>play(s,bottom));
});
test('应手追和、错失追和与校赛出营判负',()=>{
  const s=finishSetup('reply');play(s,top);assert.equal(s.waiting,0);
  play(s,bottom);assert.equal(s.end.winner,null);assert.equal(E.score(s)[0].award,3);
  const away=finishSetup('reply');play(away,top);play(away,[bottom[0],at(-2,3)]);
  assert.equal(away.end.winner,0);assert.equal(E.score(away)[0].award,12);
  for(const [n,k] of [[20,5],[25,8],[30,10]]){
    const t=create({table:'school'});t.steps[0]=n-1;assert.equal(E.deadline(t,n),k);
    play(t,E.moves(t)[0]);assert.equal(t.end.winner,3);assert.equal(t.end.reason,'出营未达标');
  }
});
test('随机合法走法推进至封顶，有限轮数无死循环',()=>{
  const r=rng(52),s=create({count:3});
  while(!s.end){
    const moves=E.moves(s);assert.ok(moves.length&&s.history.length<450);
    play(s,moves[Math.floor(r()*moves.length)]);
  }
  assert.equal(s.history.length,450);assert.equal(s.end.winner,null);checkCount(s);
});
test('多色电脑自走、三子快局、十子全局与不同棋力',()=>{
  const r=rng(123);
  for(const table of ['bay','near'])for(const count of [2,3,4,6])for(const mode of ['quick','single']){
    const s=create({table,count,mode});
    while(!s.end){
      assert.ok(s.history.length<count*150);
      play(s,E.choose(s,r));
    }
    checkCount(s);assert.notEqual(s.end.winner,null,table+count+mode);
    assert.equal(E.inside(s,s.end.winner),s.size);
  }
  for(const level of [0,2]){
    const s=create({level,mode:'quick'});
    while(!s.end)play(s,E.choose(s,r));
    assert.notEqual(s.end.winner,null);
  }
});
test('星杯三局先手轮转，逐手回放、重开与坏档隔离',()=>{
  const games=[],r=rng(44);
  for(let i=0;i<3;i++){
    const s=create({mode:'cup',table:'school'},i);
    assert.equal(s.turn,i%2?3:0);games.push(s);
    while(!s.end)play(s,E.choose(s,r));
    assert.deepEqual(E.restore(E.pack(games)),games);
    const again=create(s.config,i);assert.equal(again.history.length,0);
    assert.equal(again.end,null);checkCount(again);
  }
  const t=create({mode:'quick'});play(t,[at(-3,6),at(-3,4)]);
  assert.deepEqual(E.restore(E.pack([t])),[t]);
  const invalid=JSON.parse(E.pack([t]));invalid.rounds[0].push([0,999]);
  for(const raw of ['{','{}',JSON.stringify(invalid),E.pack([t,t]),'{"version":1,"rounds":[[]]}'])assert.throws(()=>E.restore(raw));
});

test('纯 Node 模拟控件：拒写仍能开局、落子、手动恢复和悔棋',()=>{
  const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
  const read=file=>fs.readFileSync(path.join(__dirname,'../release/public/tiaoqi',file),'utf8');
  const elements={},events={},active=[];
  class Element {
    constructor(){this.children=[];this.style={};this.dataset={};this.classList={add(){},remove(){}}}
    setAttribute(k,v){this[k]=v}
    append(child){this.children.push(child)}
    replaceChildren(){this.children=[]}
    insertAdjacentHTML(where,html){this.innerHTML=(this.innerHTML||'')+html}
    addEventListener(){}
    showModal(){this.open=true}
    close(){this.open=false}
    click(){if(!this.disabled)this.onclick()}
  }
  const html=read('index.html');
  for(const match of html.matchAll(/\bid="(\w+)"/g))elements[match[1]]=new Element();
  elements.moving=new Element();
  let notes=false;
  const document={getElementById:id=>elements[id],createElement:()=>new Element(),body:new Element(),addEventListener(){},
    querySelector:sel=>sel==='dialog[open]'?notes:new Element()};
  let frame;
  const window={ArcadeSolo:{active:v=>active.push(v)},addEventListener:(k,v)=>events[k]=v};
  const localStorage={getItem:()=>'{',setItem(){throw Error('denied')}};
  const context=vm.createContext({window,document,localStorage,performance,clearTimeout,setTimeout,
    matchMedia:()=>({matches:true}),requestAnimationFrame:f=>{frame=f},cancelAnimationFrame:()=>{frame=null}});
  for(const file of ['engine.js','game.js'])vm.runInContext(read(file),context);
  const el=elements;
  el.live.parentElement={scrollTop:180};
  assert.equal(active.at(-1),false);
  el.humans.children[1].click();el.quick.click();
  assert.equal(el.live.parentElement.scrollTop,0,'开局后先显示棋盘上方的轮次和操作');
  assert.equal(active.at(-1),true);assert.match(el.storage.textContent,/无法写入/);
  const choose=i=>el.hits.onclick({target:{dataset:{id:String(i)}}});
  choose(at(-3,6));choose(at(-3,4));frame(performance.now()+1000);
  assert.match(el.turn.textContent,/天青/);
  events.blur();assert.equal(active.at(-1),false);assert.ok(el.sheet.open);
  el.buttons.children[0].click();assert.equal(active.at(-1),true);
  el.undo.click();assert.match(el.turn.textContent,/朱砂/);
  el.hint.click();assert.match(el.guidance.textContent,/建议/);
  events['arcade-pause']();assert.equal(active.at(-1),false);
  el.buttons.children[2].click();assert.equal(el.title.textContent,'离开棋局');
  el.buttons.children[0].click();assert.equal(el.title.textContent,'棋局暂停');
  el.buttons.children[0].click();assert.equal(el.cancel.disabled,false);
  el.home.click();assert.equal(active.at(-1),false);
  el.buttons.children[0].click();assert.equal(active.at(-1),true);
  assert.equal(el.cancel.disabled,false);
  el.home.click();el.buttons.children[1].click();assert.equal(el.menu.hidden,false);
  el.resume.click();assert.equal(active.at(-1),true);
  notes=true;events['arcade-pause']();
  assert.ok(!el.sheet.open&&!el.rest.hidden&&!active.at(-1));
  notes=false;el.continue.click();assert.equal(active.at(-1),true);
});
