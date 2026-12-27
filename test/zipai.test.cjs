'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const base=path.join(__dirname,'../release/public/zipai');
const E=require(path.join(base,'engine.js'));
const {actions,step,start,tables,group,win,score,save,load,view,choose}=E;
const times=(n,f)=>Array.from({length:n},(_,i)=>f(i));
const seq=a=>group('吃',a);
const triple=(kind,c)=>group(kind,[c,c,c]);
const four=(kind,c)=>group(kind,[c,c,c,c]);
const seat=(hand=[],groups=[])=>({hand,groups,stale:[],over:[]});
const sample=(p0,p1,p2,table='gui')=>({...start(table,1,false,1),players:[p0,p1,p2],phase:'打',turn:0,deck:[12,15,18]});
const type=s=>actions(s)[0]?.type;
const total=p=>p.hand.concat(p.groups.flatMap(g=>g.cards));
function check(s){
 const stock=s.deck.concat(s.players.flatMap(total),s.river.map(r=>r.c));
 if(s.offer)stock.push(s.offer.c);
 assert.deepEqual(stock.sort((a,b)=>a-b),times(80,i=>Math.floor(i/4)));
 assert.equal(s.totals.reduce((x,y)=>x+y),0);
 for(const p of s.players)assert.ok(p.hand.every(c=>p.hand.filter(n=>n===c).length<3));
 if(s.result?.who>=0){
  const r=s.result;
  const all=total(s.players[r.who]);
  if(s.offer)all.push(s.offer.c);
  assert.deepEqual(r.groups.flatMap(g=>g.cards).sort(),all.sort());
  assert.equal(r.hu,E.points(r.groups));
  assert.ok(r.hu>=tables[s.table].min);
  if(!['三拢','五坎'].includes(r.special)){
   assert.equal(r.groups.length,7);
   assert.equal(r.groups.filter(g=>g.kind==='将').length,Number(r.groups.some(g=>g.cards.length===4)));
  }
 }
}
test('八十张、三人、首局庄家与锁定坎，拒绝非法出牌且重开独立',()=>{
 const s=start('gui',6,false,4);
 assert.equal(s.deck.length,19);
 assert.deepEqual(s.players.map(p=>total(p).length),[21,20,20]);
 assert.ok(total(s.players[0]).includes(s.face));
 assert.equal(s.players[0].groups.length,2);
 assert.ok(!actions(s).some(a=>a.c===2||a.c===3));
 assert.throws(()=>step(s,100));
 step(s);
 const fresh=start('gui',6,false,4);
 assert.deepEqual(fresh.history,[]);
 assert.notEqual(save(s),save(fresh));
 assert.deepEqual(fresh.totals,[0,0,0]);
 check(s);check(fresh);
});
test('吃牌枚举同色顺、二七十、大小三搭，拒绝混顺和缺下比',()=>{
 assert.deepEqual(E.eats([0,1,8],2)[0].rest,[8]);
 assert.equal(E.eats([0,11,8],2).length,0);
 assert.equal(E.eats([1,9,8],6)[0].groups[0].hu,3);
 assert.equal(E.eats([11,19,8],16)[0].groups[0].hu,6);
 assert.equal(E.eats([17,17,0],7).length,1);
 assert.equal(E.eats([6,1,9,8],6).length,0);
 const hand=[6,6,1,9,4,5,7,8,14];
 const choices=E.eats(hand,6);
 assert.ok(choices.length>0);
 for(const a of choices){
  assert.equal(a.groups.length,3);
  assert.deepEqual(a.rest,[14]);
  assert.deepEqual(a.groups.flatMap(g=>g.cards).concat(a.rest).sort(),hand.concat(6).sort());
 }
 assert.equal(E.eats([1,9],6).length,0);
});
test('桂林可碰打牌，柳州只碰翻牌，优先碰再给下家吃，过手留痕',()=>{
 for(const t of ['gui','liu']){
  const s=sample(seat([2]),seat([0,1,4]),seat([2,2,9]),t);
  step(s);
  if(t==='gui'){
   assert.equal(type(s),'碰');assert.equal(s.turn,2);
   step(s,1);assert.deepEqual(s.players[2].over,[2]);
   assert.deepEqual(s.players[2].stale,[2]);
  }
  assert.equal(type(s),'吃');assert.equal(s.turn,1);
  step(s,1);assert.equal(s.phase,'摸');assert.equal(s.turn,1);
  assert.equal(s.river[0].c,2);assert.deepEqual(s.players[1].stale,[2]);
 }
});
test('自翻必扫，过扫归零，别人不能抢扫；开舵、扫穿与重舵免打',()=>{
 const waiting=seat([0,1],times(6,i=>triple('坎',i+3)));
 for(const over of [false,true]){
  const p=seat([2,2,4,7]);if(over)p.over=[2];
  const s=sample(p,waiting,seat());s.phase='摸';s.deck.push(2);
  step(s);assert.equal(type(s),over?'过扫':'扫');
  step(s);assert.equal(p.groups[0].hu,over?0:3);assert.equal(type(s),'打');
 }
 const p=seat([0,1,2],[triple('坎',13),four('扫穿',4)]);
 const s=sample(seat([13]),p,seat());
 step(s);assert.equal(type(s),'开舵');step(s);
 assert.equal(p.groups[0].hu,9);assert.equal(s.turn,2);assert.equal(type(s),'摸');
 const q=seat([1,4],[triple('坎',13)]);
 const u=sample(q,seat(),seat());u.phase='摸';u.deck.push(13);
 step(u);assert.equal(type(u),'扫穿');step(u);
 assert.equal(q.groups[0].hu,12);assert.equal(type(u),'打');
});
test('胡高于碰，地胡两家分担，拒绝门槛不足，四张组必须作将',()=>{
 const fixed=[triple('坎',13),triple('坎',3),seq([5,6,7]),seq([7,8,9]),seq([12,13,14]),seq([15,16,17])];
 const p=seat([0,1],fixed);
 assert.equal(win(p,2,false,false,tables.gui,false).hu,12);
 assert.equal(win(p,2,false,false,tables.high,false),null);
 const s=sample(seat([2]),seat([2,2,4]),p);
 step(s);assert.equal(type(s),'胡');assert.equal(s.turn,2);
 step(s);assert.equal(s.result.special,'地胡');assert.equal(s.result.payer,null);
 const q=seat([11],[four('开舵',0),...fixed.slice(0,5)]);
 assert.equal(win(q,11,true,true,tables.gui,false).groups.at(-1).kind,'将');
 assert.equal(win(q,10,true,true,tables.gui,false),null);
 assert.equal(win(seat([11],fixed),11,true,true,tables.gui,false),null);
});
test('成牌选最大胡数，红碰独立，过碰不计刻分',()=>{
 const p=seat([0,0,1,1,2,2,10,10],[triple('坎',4),triple('坎',5),triple('坎',7),triple('坎',8)]);
 assert.equal(win(p,10,false,true,tables.gui,false).hu,21);
 const q=seat([11,11],times(6,i=>triple('坎',i)));
 assert.equal(win(q,11,false,false,tables.gui,true).hu,24);
 assert.equal(win(q,11,false,false,tables.gui,false).hu,21);
 q.over.push(11);
 assert.equal(win(q,11,false,false,tables.gui,true).hu,18);
});
test('两地进档、醒牌循环、四醒续翻、海底与点炮分摊',()=>{
 const winning={hu:13,groups:[four('开舵',0),seq([7,8,9]),seq([10,11,12])]};
 const flags={who:1,payer:null,self:true,last:false,special:''};
 const g=score(tables.gui,winning,[10,9],flags),l=score(tables.liu,winning,[10,9],flags);
 assert.deepEqual(g.flips.map(f=>f.hits),[5,1]);
 assert.deepEqual(l.flips.map(f=>f.hits),[4,1]);
 assert.deepEqual(g.delta,[-8,16,-8]);
 assert.deepEqual(l.delta,[-9,18,-9]);
 const last=score(tables.liu,winning,[],{...flags,last:true,self:false,payer:2});
 assert.deepEqual(last.delta,[0,8,-8]);assert.equal(last.flips.length,0);
});
test('策略只读自身、牌河和公开组牌，改变暗牌与未翻牌不影响建议',()=>{
 const s=start('gui',1,false,4);
 const v=view(s),pick=choose(v);
 s.players[1].hand.reverse();s.players[2].hand=[0,1];s.deck=[19];
 s.players[1].groups.push(triple('坎',11));
 assert.deepEqual(view(s),v);
 assert.equal(choose(view(s)),pick);
 assert.deepEqual(Object.keys(v).sort(),['bonus','options','p','rule','seen']);
});
test('随机合法动作逐步守恒、能流局且无死循环',()=>{
 let seed=974201,draws=0,wins=0;
 const random=()=>seed=(Math.imul(seed,1664525)+1013904223)>>>0;
 for(const t of Object.keys(tables))for(let i=0;i<24;i++){
  const s=start(t,1,i%2===0,random());
  while(!s.result){
   check(s);
   const n=actions(s).length;
   assert.ok(n>0&&s.history.length<180);
   step(s,Math.floor(random()/4294967296*n));
  }
  check(s);assert.deepEqual(actions(s),[]);
  if(s.result.who===-1){draws++;assert.equal(s.deck.length,0)}else wins++;
 }
 assert.ok(draws&&wins);
});
test('首局从任意座位起庄，恢复时沿用首庄，之后由赛果轮庄',()=>{
 for(const dealer of [0,1,2]){
  const s=start('gui',6,true,19859,dealer);
  if(dealer===0)assert.equal(save(s),'[1,"gui",6,true,[[19859,[]]]]');
  assert.deepEqual(load(save(s)),s);
  while(!s.result){
   assert.ok(s.history.length<180);
   step(s,choose(view(s)));
   if(s.history.length===4)assert.deepEqual(load(save(s)),s);
  }
  const next=E.next(s,125);
  assert.deepEqual(load(save(next)),next);
  const extra=JSON.parse(save(next));
  extra[4][1].push(1);
  assert.equal(load(JSON.stringify(extra)),null);
 }
 assert.equal(load('[1,"gui",6,true,[[19859,[],3]]]'),null);
});
test('六局电脑自对战，逐局断点恢复、换庄、总积分与拒绝坏档',()=>{
 let s=start('liu',6,true,9756);
 let wins=0;
 for(let k=0;k<6;k++){
  while(!s.result){
   if(s.history.length===4)assert.deepEqual(load(save(s)),s);
   assert.ok(s.history.length<180);
   step(s,choose(view(s)));
  }
  check(s);
  if(s.result.who>=0)wins++;
  assert.deepEqual(load(save(s)),s);
  if(k<5){
   const old=s;s=E.next(s,97468+k);
   assert.deepEqual(old.totals,s.totals);
   assert.equal(s.dealer,old.result.who<0?(old.dealer+1)%3:old.result.who);
  }
 }
 assert.ok(wins>0);assert.throws(()=>E.next(s));
 for(const bad of [null,'','[1]','{}','{','[1,"gui",6,true,[[4,[99]]]]','[1,"gui",6,false,[[4,[]],[5,[]]]]','[1,"__proto__",1,false,[[4,[]]]]'])assert.equal(load(bad),null);
});
test('Node 事件桩验证拒写、手动恢复、菜单、随手记键与暂停取消计时',()=>{
 const slots=new Map(),handlers={},tasks=new Set(),reports=[];
 function element(id){
  if(!slots.has(id))slots.set(id,{id,open:false,addEventListener(k,f){handlers[id+k]=f},
   showModal(){this.open=true},close(){this.open=false},querySelector(){return {}}});
  return slots.get(id);
 }
 // 引擎由宿主加载，沙箱的 Math.random 不影响它。种子 1 的首个可打牌有两张。
 const Zipai={...E,start:(table,length,bonus)=>E.start(table,length,bonus,1)};
 const window=Object.assign(element('window'),{Zipai,ArcadeSolo:{active:x=>reports.push(x)}});
 const document=Object.assign(element('document'),{getElementById:element,body:{},querySelector:q=>q==='header'?element('header'):null});
 const sandbox={window,document,localStorage:{getItem:()=>null,setItem(){throw Error('拒写')}},
  setTimeout:f=>{tasks.add(f);return f},clearTimeout:f=>tasks.delete(f)};
 vm.runInNewContext(fs.readFileSync(path.join(base,'game.js'),'utf8'),sandbox);
 const click=(id,act,n='')=>handlers[id+'click']({target:{closest:()=>({dataset:{act,n}})}});
 click('game','long');
 assert.match(element('storage').textContent,/写入失败/);
 assert.equal(reports.at(-1),true);
 handlers.windowkeydown({code:'KeyB',target:{closest:()=>null},preventDefault(){assert.fail()}});
 const pressCopy=copy=>handlers.gameclick({target:{closest:()=>({dataset:{act:'select',n:'0',copy}})}});
 assert.match(element('game').innerHTML,/data-n="0" data-copy="1"/);
 pressCopy('0');pressCopy('1');
 assert.equal((element('game').innerHTML.match(/piece raised/g)||[]).length,1);
 assert.match(element('game').innerHTML,/piece raised" data-act="select" data-n="0" data-copy="1"/);
 click('game','hint');
 handlers['windowarcade-pause']();assert.equal(reports.at(-1),false);
 assert.equal(element('panel').open,true);
 click('panel','continue');assert.equal(reports.at(-1),true);
 click('game','move','0');handlers.windowblur();assert.equal(tasks.size,0);
 click('panel','menu');
 assert.match(element('panel').innerHTML,/确认离开/);
 click('panel','dismiss');assert.match(element('panel').innerHTML,/牌局暂停/);
 click('panel','menu');click('panel','leave');assert.equal(reports.at(-1),false);
 assert.match(element('game').innerHTML,/继续联赛/);
 click('game','resume');assert.equal(reports.at(-1),true);
 let blocked=false;
 handlers.headerclick({target:{closest:q=>q==='a[href]'?{}:null},preventDefault(){blocked=true}});
 assert.ok(blocked);assert.equal(tasks.size,0);
 assert.match(element('panel').innerHTML,/确认离开/);
 handlers.panelcancel({preventDefault(){}});
 assert.equal(reports.at(-1),true);assert.equal(element('panel').open,false);
});
