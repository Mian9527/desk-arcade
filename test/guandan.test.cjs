'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const G=require('../release/public/guandan/engine.js');
function seed(x){return ()=>((x=Math.imul(x,1664525)+1013904223>>>0)/4294967296)}
const card=(r,s=0)=>r>14?r+37:(r-2)*4+s;
const many=(r,n)=>Array.from({length:n},(_,i)=>card(r,i%4)+54*Math.floor(i/4));
const types=(cards,l=7)=>G.options(cards,l,null,true);
const red=card(7,1);
test('108 distinct cards, independent restart and clean opening',()=>{
 const a=G.fresh(),b=G.fresh();
 assert.equal(new Set(a.hands.flat()).size,108);
 assert.deepEqual(a.hands.map(h=>h.length),[27,27,27,27]);
 G.bot(a);
 assert.deepEqual(b.actions,[]);
 assert.throws(()=>G.act(b,[]));
 assert.throws(()=>G.act(b,[b.hands[(b.turn+1)%4][0]]));
 assert.throws(()=>G.act(b,[b.hands[b.turn][0],b.hands[b.turn][0]]));
 assert.deepEqual(b.levels,[2,2]);
});
test('heart level stands for ordinary ranks only, ambiguous full houses, pairs of jokers',()=>{
 assert.equal(types([red])[0].main,7);
 assert.equal(types([red,red+54])[0].main,7);
 assert.equal(types([card(15),red]).length,0);
 assert.equal(types([card(15),card(16)]).length,0);
 assert.deepEqual(types([...many(4,2),...many(5,2),red]).map(m=>m.main),[4,5]);
 assert.equal(types([...many(3,3),52,106])[0].kind,'full');
 assert.ok(G.beats(types([red])[0],types([card(14)])[0]));
 assert.ok(G.beats(types([52])[0],types([red])[0]));
});
test('ace low and high runs, no wrap, consecutive pairs and plates ignore level',()=>{
 const run=a=>types(a.map((r,i)=>card(r,i%2?2:0)));
 assert.equal(run([14,2,3,4,5])[0].value,5);
 assert.equal(run([10,11,12,13,14])[0].value,14);
 assert.equal(run([11,12,13,14,2]).length,0);
 assert.equal(types([14,2,3].flatMap(r=>many(r,2)))[0].kind,'pairs');
 assert.equal(types([14,2].flatMap(r=>many(r,3)))[0].kind,'plate');
 assert.equal(types([7,8].flatMap(r=>many(r,3)))[0].value,8);
 assert.equal(types([3,4,5,6,7,8].map(r=>card(r))).length,0);
});
test('strict follow and bomb ladder to ten and four jokers',()=>{
 const flush=types([card(4),card(5),card(6),card(8),red]).find(m=>m.kind==='flush');
 const ladder=[types(many(7,3))[0],types(many(7,4))[0],types(many(2,5))[0],flush,
  types(many(2,6))[0],types([...many(9,8),red,red+54])[0],types([52,53,106,107])[0]];
 ladder.forEach((m,i)=>ladder.forEach((t,j)=>assert.equal(G.beats(m,t),i>j)));
 assert.equal(G.beats(types([53])[0],types(many(2,2))[0]),false);
 assert.equal(types([2,3,4,5,6].map(r=>card(r)))[0].kind,'flush');
});
test('passing is temporary, unfinished partner takes the wind, double down stops immediately',()=>{
 const s=G.fresh();
 Object.assign(s,{turn:0,hands:[[0],[4,5],[8],[12]]});
 G.act(s,[0]);G.act(s);G.act(s);G.act(s);
 assert.equal(s.turn,2);assert.equal(s.wind,true);
 G.act(s,[8]);assert.equal(s.phase,'end');assert.deepEqual(s.order,[0,2]);
 assert.equal(s.result.step,3);assert.equal(s.result.winner,0);
 const t=G.fresh();
 Object.assign(t,{turn:0,level:10,hands:[[0,1],[4,15],[8,9],[12]]});
 G.act(t,[0]);G.act(t);G.act(t,[8]);G.act(t);G.act(t);G.act(t,[15]);
 assert.equal(t.owner,1);
});
function tribute(order,table,hands){
 const s=G.fresh(table,false,false,seed(6));
 const pack=hands.flat();
 const rest=s.pack.filter(c=>!pack.includes(c));
 const full=hands.flatMap(h=>h.concat(rest.splice(0,27-h.length)));
 return G.load(JSON.stringify({...JSON.parse(G.save(s)),history:[order],pack:full}));
}
test('resistance with both red jokers in one hand or split across double donors',()=>{
 for(const s of [tribute([0,1,2,3],'sport',[[],[],[],[53,107]]),tribute([0,2],'classic',[[],[53],[],[107]])]){
  assert.equal(s.phase,'play');assert.equal(s.turn,0);assert.equal(s.log[0].type,'resist');
 }
});
test('equal double tribute, clockwise assignment, exchange and restored hands',()=>{
 const s=tribute([0,2],'sport',[[0,53],[52],[1,107],[106]]);
 assert.equal(s.phase,'give');
 G.bot(s);G.bot(s);
 assert.equal(s.trades[0].from,1);assert.equal(s.turn,0);
 G.act(s,[0]);G.act(s,[1]);
 assert.equal(s.turn,1);assert.ok(s.hands[0].includes(52));assert.ok(s.hands[1].includes(0));
 assert.equal(new Set(s.hands.flat()).size,108);
 assert.deepEqual(G.load(G.save(s)),s);
});
test('exclude heart level from gift, enforce table-specific return limits',()=>{
 for(const table of ['classic','sport']){
  const s=tribute([0,1,2,3],table,[[53,107,card(13),0],[],[],[card(4,1),52]]);
  assert.ok(!G.exchangeChoices(s).includes(card(4,1)));
  G.bot(s);
  assert.equal(G.exchangeChoices(s).includes(53),table==='classic');
  assert.ok(G.exchangeChoices(s).includes(0));
  if(table==='sport')assert.throws(()=>G.act(s,[53]));
 }
});
test('scoring, level cap, failed A, reset, A pass, eight-deal draw',()=>{
 const s=G.fresh('classic',false);
 assert.equal(G.score(s,[0,1,3,2]).step,1);
 assert.equal(G.score(s,[0,1,2,3]).step,2);
 s.levels[0]=13;
 assert.equal(G.score(s,[0,2]).winner,null);assert.equal(s.levels[0],14);
 for(let i=0;i<3;i++)G.score(s,[0,1,3,2]);
 assert.equal(s.levels[0],2);
 s.levels[0]=14;
 assert.equal(G.score(s,[0,1,2,3]).winner,0);
 const t=G.fresh('sport',false);
 for(let i=0;i<4;i++){G.score(t,[0,2]);G.score(t,[1,3])}
 assert.equal(t.history.at(-1).winner,-1);
});
test('AI only sees own hand and public counts, damaged saves rejected',()=>{
 const s=G.fresh('sport',false,false,seed(77)),v=G.view(s);
 assert.deepEqual(Object.keys(v).sort(),['available','counts','hand','level','owner','p','phase','target']);
 const i=(s.turn+1)%4,j=(s.turn+2)%4;
 [s.hands[i],s.hands[j]]=[s.hands[j],s.hands[i]];
 assert.deepEqual(G.decide(v),G.decide(G.view(s)));
 const a=JSON.parse(G.save(s));
 for(const raw of ['{','null','{}',JSON.stringify({...a,pack:Array(108).fill(1)}),JSON.stringify({...a,actions:[[[],'',0]]})])
  assert.equal(G.load(raw),null);
});
test('seeded random legal games plus complete AI campaigns with save replay',()=>{
 for(const table of ['sport','classic']){
  const random=seed(403);
  let s=G.fresh(table,false,table==='classic',random);
  for(let round=0;round<60;round++){
   while(s.phase!=='end'){
    assert.ok(s.actions.length<450);
    if(round<2&&s.phase==='play'){
     const a=G.suggestions(G.view(s));
     const m=(s.target&&random()<.35)?null:a[Math.floor(random()*a.length)];
     G.act(s,m?.cards,m?.kind,m?.main);
    }else G.bot(s);
    if(s.actions.length===25)s=G.load(G.save(s));
   }
   const played=s.log.flatMap(t=>t.m?.cards||[]);
   assert.equal(new Set([...s.hands.flat(),...played]).size,108);
   assert.deepEqual(G.load(G.save(s)),s);
   if(s.result.winner!==null)break;
   G.next(s,random);
  }
  assert.notEqual(s.result.winner,null);
 }
});

test('selected wild interpretation survives replay and AI spares a leading partner',()=>{
 const s=G.fresh('classic',true,false,seed(332));
 const pick=[...many(4,2),...many(5,2),card(2,1)];
 const data=JSON.parse(G.save(s));
 data.first=0;data.pack=[...pick,...data.pack.filter(c=>!pick.includes(c))];
 const t=G.load(JSON.stringify(data));
 G.act(t,pick,'full',5);
 assert.equal(G.load(G.save(t)).target.main,5);
 const v={hand:[52,53],counts:[5,6,2,7],level:7,p:2,owner:0,phase:'play',target:types([8])[0]};
 assert.equal(G.decide(v),null);
 assert.ok(G.decide({...v,owner:1}));
});

test('unequal tribute assigns the bigger card to first place and its giver opens',()=>{
 const s=tribute([2,0],'classic',[[107],[53],[],[52]]);
 assert.equal(s.phase,'give');
 for(let i=0;i<4;i++)G.bot(s);
 assert.equal(s.turn,1);
 assert.equal(s.phase,'play');
 assert.ok(s.hands[2].includes(53));
 assert.ok(s.hands[0].includes(52));
});

// Drive event callbacks with plain Node objects. No browser, network or timers.
function controller(storage){
 const vm=require('node:vm'),fs=require('node:fs');
 const events={},nodes={},states=[];
 let pending,read;
 function node(id){
  return nodes[id]??={hidden:false,innerHTML:'',replaceChildren(){this.innerHTML=''},
   querySelector(){return null},contains(){return true}};
 }
 const listen=(type,fn)=>{events[type]=fn};
 const window={Guandan:{...G,fresh:(t,q,r)=>G.fresh(t,q,r,seed(307))},addEventListener:listen,
  ArcadeSolo:{active(v){states.push(v)}}};
 const document={getElementById:node,addEventListener:listen,querySelector:()=>null};
 vm.runInNewContext(fs.readFileSync(require.resolve('../release/public/guandan/game.js'),'utf8'),
  {ArcadeTable:{watch(fn){read=fn}},Cards:require('./deck-fixture.cjs')('guandan',window),window,document,localStorage:storage,setTimeout(fn){pending=fn},clearTimeout(){pending=null}});
 return {node,events,states,table:()=>read(),click(id){events.click({target:{closest:()=>({dataset:{do:id}})}})},
  advance(){if(!pending)return false;pending();return true}};
}
test('controller: pause, resume, reload, two-seat cover, restart, storage denial',()=>{
 const mem=new Map(),storage={getItem:k=>mem.get(k),setItem:(k,v)=>mem.set(k,v)};
 const a=controller(storage);
 assert.equal(a.states.at(-1),false);
 a.click('pair');a.click('sport');a.click('long');
 assert.equal(a.states.at(-1),true);
 a.events.blur();assert.equal(a.states.at(-1),false);assert.equal(a.advance(),false);
 a.click('continue');
 for(let i=0;i<4&&a.advance();i++){}
 assert.match(a.node('rack').innerHTML,/看牌/);
 a.click('show');assert.match(a.node('rack').innerHTML,/data-card/);
 a.events['arcade-pause']();assert.doesNotMatch(a.node('rack').innerHTML,/data-card/);
 const b=controller(storage);
 assert.match(b.node('app').innerHTML,/继续牌局/);
 b.click('resume');b.click('pause');b.click('restart');b.click('confirm');
 assert.equal(b.states.at(-1),true);
 const c=controller({getItem:()=>'{',setItem(){throw Error('denied')}});
 c.click('quick');
 assert.match(c.node('notice').textContent,/仅在本页/);
 for(let i=0;i<460&&c.states.at(-1);i++){
  if(!c.advance()){
   c.click('hint');
   if(c.node('controls').innerHTML.includes('没有更大牌'))c.click('pass');
   else c.click('play');
  }
 }
 assert.equal(c.states.at(-1),false);
 assert.match(c.node('app').innerHTML,/再来一场/);
});

test('table uses partnership levels and leaves the cards at the seats',()=>{
 const a=controller({getItem:()=>null,setItem(){}});
 a.click('quick');
 const {state,scores,scoreUnit}=a.table();
 state.levels=[11,14];
 assert.equal(scoreUnit,'级');
 assert.deepEqual([0,1,2,3].map(scores),['J 级','A 级','J 级','A 级']);
 state.owner=1;
 state.target={kind:'two',main:8,cards:[1,24],as:[8,8]};
 a.click('fast');
 const center=a.node('app').innerHTML.match(/<div class="center">(.*?)<\/div>/s)[1];
 assert.match(center,/东家 · 对子 8/);
 assert.match(center,/配作 8/);
 assert.doesNotMatch(center,/played|class="card|<svg/);
});

test('ordinary level cards and heart wilds keep distinct hand labels',()=>{
 const a=controller({getItem:()=>null,setItem(){}});
 a.click('quick');
 const {state}=a.table();
 state.hands[0]=[0,1,2,3,4,55];
 a.click('sort');
 const buttons=a.node('rack').innerHTML.match(/<button [^>]*data-card="[^"]+"[^>]*>.*?<\/button>/gs);
 assert.equal(buttons.length,6);
 for(const button of buttons){
  const c=Number(button.match(/data-card="(\d+)"/)[1]);
  const wild=G.wild(c,state.level),level=G.rank(c)===state.level;
  assert.ok(button.includes(`aria-label="${G.name(c)}${wild?'逢人配':level?'级牌':''}"`));
  assert.equal(button.match(/<small>(.*?)<\/small>/)?.[1],wild?'配':level?'级':undefined);
 }
});
