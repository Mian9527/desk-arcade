'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const E=require('../release/public/daban/engine.js');
const group=(rank,n=1)=>Array.from({length:n},(_,i)=>rank-2+13*(i%4)+54*Math.floor(i/4));
const seq=(r,n,k=1)=>Array.from({length:n},(_,i)=>group(r+i,k)).flat();
const type=(cards,extra=false)=>E.shape(cards,0,extra);
const sum=a=>a.reduce((x,y)=>x+y,0);
const passToPlay=g=>{while(g.phase!=='play')assert.ok(E.act(g,'skip'))};
test('五人两副完整发牌，同种子可重放',()=>{
 const g=E.deal(54);
 assert.deepEqual(g.hands,E.deal(54).hands);
 assert.deepEqual(g.hands.map(h=>h.length).sort(),[21,21,22,22,22]);
 assert.equal(new Set(g.hands.flat()).size,108);
 for(let i=0;i<54;i++){
  assert.equal(E.rank(i),E.rank(i+54));
  assert.equal(E.suit(i),E.suit(i+54));
 }
 assert.deepEqual(g.hands.flat().filter(c=>E.rank(c)>14).sort((a,b)=>a-b),[52,53,106,107]);
 assert.ok(!E.act(g,'show'));
});
test('顺序和牌型边界，单双龙等长，大小王保护',()=>{
 const beats=(a,b)=>E.beats(type(a),type(b));
 assert.equal(type([0,0]),null);
 assert.equal(type([12,0,1]).key,1);
 assert.equal(type([11,12,0]),null);
 assert.ok(beats(seq(2,3),[12,0,1]));
 assert.ok(beats(seq(12,3,2),seq(4,3,2)));
 assert.ok(!beats(seq(5,4),seq(4,3)));
 assert.ok(!beats(seq(5,3,2),seq(4,3)));
 assert.ok(beats(group(4,3),seq(6,3)));
 assert.ok(!beats(group(5,3),seq(6,3,2)));
 assert.ok(beats(group(6,4),seq(6,3,2)));
 assert.ok(!beats(group(5,3),[52]));
 assert.ok(beats([53],[52]));
 assert.ok(beats([12],[53]));
 assert.ok(beats(group(4,4),[53]));
 assert.ok(!beats(group(11,4),[12]));
 assert.ok(beats(group(5,5),[12]));
 assert.ok(beats([53,107],[52,106]));
 assert.ok(beats([12,66],[52,53,106,107]));
 assert.equal(type([12,25]).name,'对子');
 assert.ok(beats(group(2,2),[12,25]));
});
test('两桌炸弹等级与提示均支持扩展连组',()=>{
 const seven=group(7,7),three=[52,53,106],eight=group(7,8);
 assert.ok(E.beats(type(three),type(eight)));
 const chain=[group(7,6),[52,53],seq(4,3,3),seq(4,2,4),seven,three,seq(4,4,3),
  seq(4,2,5),eight,seq(4,5,3),seq(4,2,6),[52,53,106,107],seq(4,2,7),[12,66]];
 for(let i=1;i<chain.length;i++){
  const top=type(chain[i-1],true),a=type(chain[i],true);
  assert.ok(E.beats(a,top),a.name);
  assert.ok(E.moves({hand:chain[i],s:0,top,extra:true}).some(x=>x.name===a.name));
 }
 for(const i of [6,7,9,10,12])assert.equal(type(chain[i]),null);
});
test('亮A、反主、默认红桃、交枪与暗独打',()=>{
 let g=E.deal(4);
 assert.ok(E.act(g,'a3'));passToPlay(g);
 assert.deepEqual(g.team,[0]);assert.equal(g.shown,false);
 assert.equal(E.view(g,1).known[2],null);
 assert.equal(E.view(g,0).known[2],false);
 g=E.deal(4);assert.ok(E.act(g,'d3'));assert.equal(g.shown,true);
 g=E.deal(32);g.hands=[[12],[25,79],[66],[],[]];
 assert.ok(E.act(g,'a0'));assert.ok(E.act(g,'d1'));
 assert.equal(g.turn,1);assert.deepEqual(g.team,[1]);
 g=E.deal(32);g.hands=[[12,66],[],[],[],[]];
 for(let i=0;i<9;i++)assert.ok(E.act(g,'skip'));
 assert.equal(g.s,0);assert.equal(g.phase,'show');assert.ok(E.act(g,'fold'));
 assert.deepEqual(g.result.points,[-4,1,1,1,1]);
});
test('明搭档先出，隐藏信息不会传给电脑或同屏旁观',()=>{
 let g=E.deal(22);g.hands=[[12],[66],[1,2],[3],[4]];
 E.act(g,'a0');for(let i=0;i<5;i++)E.act(g,'skip');
 assert.ok(E.act(g,'show'));assert.equal(g.turn,1);assert.ok(g.shown);
 g=E.deal(22);g.hands=[[12],[66],[1,2],[3],[4]];E.act(g,'a0');passToPlay(g);
 const v=E.view(g,2);
 assert.deepEqual(v.known,[true,null,false,null,null]);
 assert.equal(E.view(g,1).known[2],false);
 assert.deepEqual(E.view(g,-1).known,[true,null,null,null,null]);
 assert.deepEqual(E.view(g,-1).hand,[]);
 const alternate=structuredClone(g);
 alternate.team=[0,3];[alternate.hands[1],alternate.hands[3]]=[alternate.hands[3],alternate.hands[1]];
 assert.deepEqual(E.view(alternate,2),v);
 assert.deepEqual(E.bot(E.view(alternate,2)),E.bot(v));
});
function table(hands,team=[0,1],shown=false){
 return {...E.deal(4),hands,team,shown,host:0,seen:shown?team.slice():[0],s:0,phase:'play'};
}
test('取牌要少一张 4，取回进手，不能借取牌走完或改变原阵营',()=>{
 let g=table([[12,25,38,8],[66,9],[2,15],[3,16],[1]]);
 assert.ok(!E.act(g,[]));
 assert.ok(!E.act(g,[12,12]));assert.ok(!E.act(g,[66]));
 assert.ok(E.act(g,[12,25,38]));assert.ok(E.act(g,[]));
 assert.ok(!E.act(g,[2]));
 assert.ok(E.act(g,[2,15]));assert.deepEqual(g.hands[2],[12,25,38]);assert.deepEqual(g.finish,[]);
 assert.equal(g.top.name,'对子');assert.ok(E.act(g,[3,16]));
 assert.equal(E.takes(type(group(4,6)),type(group(7,7))),false);
 assert.equal(E.takes(type(group(4,5)),type(group(5,6))),true);
 for(let i=0;i<3;i++)assert.ok(E.act(g,[]));
 assert.equal(g.turn,2);assert.ok(E.act(g,[12,25,38]));assert.deepEqual(g.seen,[0]);
 assert.deepEqual(g.team,[0,1]);
});
test('全过重领，明搭档接风，暗搭档实际打出后公开',()=>{
 let g=table([[12],[2,66],[4],[5],[6]],[0,1],true);
 assert.ok(E.act(g,[12]));for(let i=0;i<4;i++)assert.ok(E.act(g,[]));
 assert.equal(g.turn,1);assert.equal(g.top,null);
 assert.ok(E.act(g,[2,66])===false);
 assert.ok(E.act(g,[66]));for(let i=0;i<3;i++)assert.ok(E.act(g,[]));
 assert.ok(E.act(g,[2]));assert.equal(g.phase,'end');
 assert.deepEqual(g.result.points,[9,9,-6,-6,-6]);
 assert.ok(!E.act(g,[]));
 g=table([[3,12],[66,4],[9],[8],[7]]);
 E.act(g,[3]);E.act(g,[66]);assert.deepEqual(E.view(g,3).known,[true,true,false,false,false]);
});
test('头游、和局、明暗分账、独打与打方胜负',()=>{
 const p=(order,open=false,extra=false)=>E.score([0,1],0,order,open,extra).points;
 assert.deepEqual(p([1,0]),[6,3,-3,-3,-3]);
 assert.deepEqual(p([0,2,1]),[4,2,-2,-2,-2]);
 assert.deepEqual(p([0,2,3,1]),[2,1,-1,-1,-1]);
 assert.deepEqual(p([0,1],true,true),[12,6,-6,-6,-6]);
 assert.deepEqual(p([2,1,0]),[0,0,0,0,0]);
 assert.deepEqual(p([2,3,4]),[-6,-3,3,3,3]);
 assert.deepEqual(p([2,1,3,4]),[-4,-2,2,2,2]);
 assert.deepEqual(p([2,0,3,4]),[-2,-1,1,1,1]);
 for(const [order,open,points] of [[[0],true,64],[[0],false,32],[[2,0],true,0],[[1,2,3,4],false,-32]]){
  const result=E.score([0],0,order,open,false);
  assert.equal(result.points[0],points);assert.equal(sum(result.points),0);
 }
});
function simulate(g,random){
 let state=g.seed+19;
 const pick=n=>{state=(Math.imul(state,22695477)+1)>>>0;return state%n};
 while(!g.result){
  assert.ok(g.history.length<720,'走牌应有界');
  const v=E.view(g);
  let a;
  if(!random)a=E.bot(v);
  else if(g.phase!=='play'){const bids=E.bids(v);a=bids[pick(bids.length)]}
  else{
   const options=E.moves(v);
   a=g.top&&(!options.length||pick(4)===0)?[]:options[pick(options.length)].cards;
  }
  assert.ok(E.act(g,a));
  assert.equal(g.hands.flat().length,new Set(g.hands.flat()).size);
 }
 assert.equal(sum(g.result.points),0);
}
test('两桌随机合法走牌及电脑整局推进，含过牌和取牌',()=>{
 for(let i=0;i<32;i++)simulate(E.deal(i*123987,!!(i%2)),i<24);
});
test('五局巡游中途恢复、损坏拒绝、完整重放与另开',()=>{
 const tour=E.create(42,true,2,5);
 assert.equal(E.next(tour,17),false);
 for(let i=0;i<5;i++){
  const g=tour.games.at(-1);
  for(let n=0;n<18;n++)E.act(g,E.bot(E.view(g)));
  assert.deepEqual(E.restore(E.save(tour)),tour);
  simulate(g,false);assert.equal(E.next(tour,43+i),i<4);
 }
 assert.deepEqual(E.restore(E.save(tour)),tour);
 for(const bad of ['[','{}',null,'[1,1,1,true,[[5,[[777]]]]]','[1,1,5,false,[[3,[]],[4,[]]]]'])assert.equal(E.restore(bad),null);
 assert.deepEqual(E.create(9).games[0].history,[]);
});
test('无浏览器事件冒烟，拒绝存储仍能开局、暂停、恢复、重开',()=>{
 const handlers={},elements={},bind=(key,cb)=>{handlers[key]=cb};
 const el=id=>elements[id]??={hidden:false,textContent:'',innerHTML:'',querySelectorAll:()=>[]};
 const window={Daban:E,scrollTo(){},addEventListener:bind,ArcadeSolo:{active(x){window.active=x}}};
 const document={getElementById:el,addEventListener:bind,querySelector:()=>null};
 const sandbox={window,document,localStorage:{getItem(){throw Error()},setItem(){throw Error()}},clearTimeout(){},setTimeout(){}};
 sandbox.Cards=require('./deck-fixture.cjs')('daban',sandbox.window);
 vm.runInNewContext(fs.readFileSync(require.resolve('../release/public/daban/game.js'),'utf8'),sandbox);
 const press=key=>handlers.click({target:{closest:selector=>selector==='button[data-do]'?{dataset:{do:key}}:null}});
 assert.match(el('app').innerHTML,/快速一局/);
 press('new1');assert.equal(window.active,true);assert.match(el('warning').textContent,/未写入/);
 press('bidskip');handlers.blur();assert.equal(window.active,false);
 press('resume');assert.equal(window.active,true);
 handlers['arcade-pause']();press('restart');press('redo');
 assert.equal(window.active,true);assert.match(el('app').innerHTML,/亮哪一门/);
 handlers.visibilitychange();document.hidden=true;handlers.visibilitychange();assert.equal(window.active,false);
 press('menu');press('duo');press('new5');assert.match(el('app').innerHTML,/请交给玩家1/);
 press('reveal');press('bidskip');assert.match(el('app').innerHTML,/请交给玩家2/);
 assert.doesNotMatch(el('app').innerHTML,/data-do="card/);
});
test('巡游累计分、牌迹返回与取消重开，单局结算再来一轮',()=>{
 const handlers={},elements={},data=new Map();
 const el=id=>elements[id]??={innerHTML:'',querySelectorAll:()=>[]};
 const bind=(key,cb)=>{handlers[key]=cb};
 const window={Daban:E,scrollTo(){},addEventListener:bind,ArcadeSolo:{active(x){window.active=x}}};
 const document={getElementById:el,addEventListener:bind,querySelector:()=>null};
 const localStorage={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)};
 let timer,readTable,showdowns=0,shownTotals;
 const sandbox={window,document,localStorage,ArcadeShowdown:{solo(g,engine,names,options){showdowns++;shownTotals=options?.totals}},ArcadeTable:{watch(fn){readTable=fn}},Math:Object.assign(Object.create(Math),{random:()=>4/4294967296}),
  clearTimeout(){timer=null},setTimeout(cb){timer=cb;return 1}};
 sandbox.Cards=require('./deck-fixture.cjs')('daban',sandbox.window);
 // Replay a tour with different round and running scores, including a draw.
 const tour=E.create(4,false,1,5);
 for(const seed of [4,1,3]){
  if(tour.games.at(-1).result)E.next(tour,seed);
  simulate(tour.games.at(-1),false);
 }
 const expected=tour.games[0].result.points.map((_,i)=>tour.games.reduce((n,g)=>n+g.result.points[i],0));
 data.set('daban.tour5',E.save(tour));
 vm.runInNewContext(fs.readFileSync(require.resolve('../release/public/daban/game.js'),'utf8'),sandbox);
 const press=key=>handlers.click({target:{closest:selector=>selector==='button[data-do]'?{dataset:{do:key}}:null}});
 function finishRound(){
  for(let i=0;i<500&&window.active;i++){
   if(timer){timer();continue}
   el('bar').innerHTML='';press('hint');
   if(!el('bar').innerHTML||el('bar').innerHTML.includes('data-do="play" class="gold" disabled'))press('pass');
   else press('play');
  }
 }
 press('load5');
 assert.deepEqual(Array.from(shownTotals),expected);
 press('next');assert.deepEqual(Array.from(readTable().scores),expected);
 press('pause');press('menu');press('new5');press('confirm');showdowns=0;
 assert.deepEqual(Array.from(readTable().scores),[0,0,0,0,0]);
 assert.equal(readTable().scoreUnit,'分');
 assert.match(el('app').innerHTML,/bidd3/);press('bidd3');
 finishRound();
 assert.match(el('app').innerHTML,/下一局/);
 const points=E.restore(data.get('daban.tour5')).games[0].result.points;
 assert.ok(points.some(Boolean));
 assert.deepEqual(Array.from(shownTotals),points);
 press('record');press('back');assert.equal(showdowns,1);
 press('next');
 assert.deepEqual(Array.from(readTable().scores),points);
 press('pause');press('restart');press('cancel');press('resume');
 assert.deepEqual(Array.from(readTable().scores),points);
 press('pause');press('menu');press('new1');press('bidd3');
 finishRound();
 assert.match(el('app').innerHTML,/再来一轮/);
 assert.equal(window.active,false);
 assert.ok(E.restore(data.get('daban.tour1')).games[0].result);
 assert.equal(shownTotals,undefined);
 press('again');assert.equal(window.active,true);
 assert.equal(E.restore(data.get('daban.tour1')).games[0].history.length,0);
});
