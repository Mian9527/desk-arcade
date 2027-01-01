'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const E=require('../release/public/twmah/engine.js'),{rng,playHand}=require('./mahjong-scenarios.cjs');
const run=s=>playHand(s,{save:E.encode,load:E.decode,step:q=>E.act(q,E.auto(q)),score:q=>q.result?.delta});
const h=[0,1,2,3,4,5,9,10,11,18,19,20,12,13,27,27];
function bill(rule,hand=h,ctx={},flowers=[34]){
 return E.score({hand,flowers,melds:[]},11,{wind:0,round:0,rule,self:false,...ctx});
}
test('台湾十六张 · 五顺加眼，两面听口，宽平允正花与字眼但不计花台',()=>{
 assert.deepEqual(E.waits(h),[11,14]);
 assert.deepEqual(bill('south').lines,[['门清',1],['正花',1]]);
 assert.deepEqual(bill('open').lines,[['门清',1],['平胡',2]]);
 assert.equal(bill('north',h,{first:'early'}).tai,10);
 assert.equal(bill('south',h,{first:'early'}).tai,18);
 assert.equal(bill('south',[...h,11],{first:'heaven',self:true}).tai,28);
 assert.equal(bill('north',[...h,11],{first:'heaven',self:true}).tai,20);
});
test('台湾十六张 · 大四喜替代风刻，三元刻不重复收牌台',()=>{
 const score=arr=>Object.fromEntries(E.score({hand:arr.flatMap(t=>[t,t,t]).concat(9,9),melds:[],flowers:[]},9,{rule:'south',self:true,wind:0,round:0}).lines);
 const wind=score([27,28,29,30,31]);assert.equal(wind.大四喜,16);
 assert.equal(wind.五暗刻,8);assert.equal(wind.圈风,undefined);assert.equal(wind.门风,undefined);
 const dragon=score([27,28,31,32,33]);assert.equal(dragon.大三元,8);assert.equal(dragon.红中,undefined);
});
test('台湾十六张 · 连二拉二只在涉及庄家时加五，放铳仅付一笔',()=>{
 assert.deepEqual(E.pay(0,2,1,1,0).delta,[-8,14,-3,-3]);
 assert.deepEqual(E.pay(0,2,1,2,2).delta,[0,5,-5,0]);
 assert.deepEqual(E.pay(0,2,0,3,1).delta,[9,0,0,-9]);
});
test('台湾十六张 · 144 张补花后庄 17 闲 16，电脑不读他人手牌',()=>{
 const g=E.start('open',1,rng(104)),v=E.view(g,0);
 assert.deepEqual(g.players.map(p=>p.hand.length),[17,16,16,16]);
 assert.equal(g.wall.length+g.players.flatMap(p=>p.flowers).length,79);
 g.wall.reverse();g.players[2].hand.reverse();assert.deepEqual(E.view(g,0),v);
});
test('台湾十六张 · 加杠只询问抢胡，抢杠不叠河底',()=>{
 const s=E.start('south',4,rng(30));s.players[0].melds=[{k:'pong',t:11}];
 s.players[0].hand=[11,...h.slice(0,13)];s.players[1].hand=h.slice();
 E.act(s,{k:'add',t:11});assert.equal(s.phase,'rob');
 assert.deepEqual(E.legal(s).map(a=>a.k),['win','pass']);
 E.act(s,{k:'win',t:11});assert.ok(s.result.rob);
 assert.equal(s.result.from,0);assert.equal(s.result.winner,1);
 assert.ok(s.result.lines.some(a=>a[0]==='抢杠'));
});
test('台湾十六张 · 尾牌保留十六张，荒庄不轮转',()=>{
 const s=E.start('south',4,rng(71));s.wall.length=16;
 E.act(s,E.legal(s).find(a=>a.k==='drop'));
 while(!s.result){assert.ok(E.legal(s).every(m=>['win','pass'].includes(m.k)));E.act(s,{k:'pass'})}
 assert.equal(s.result.winner,-1);E.next(s,rng(72));assert.equal(s.streak,1);assert.equal(s.dealer,0);
});
test('台湾十六张 · 缺牌、错误阶段和损坏账单均拒读',()=>{
 const g=E.start('south',1,rng(119));
 assert.equal(E.decode(E.encode({...g,wall:g.wall.slice(1)})),null);
 assert.equal(E.decode(E.encode({...g,phase:'claim'})),null);
 assert.equal(E.decode(E.encode({...g,result:{},phase:'over'})),null);
 assert.equal(E.decode(E.encode({...g,handNo:'1'})),null);
});
for(const [i,rule]of ['south','north','open'].entries())test('台湾十六张 · '+rule+' 逐手打完、存档校验与终局封盘',()=>{
 const g=run(E.start(rule,1,rng(104+i)));assert.ok(g.result.done);assert.throws(()=>E.next(g));
});
test('台湾十六张 · 一圈小聚四次换庄，连庄不扣局数',()=>{
 const random=rng(8);let g=run(E.start('north',4,random));
 while(!g.result.done){
  assert.ok(g.handNo<30);
  const rotate=g.result.rotate,n=g.rotation;
  E.next(g,random);assert.equal(g.rotation,n+Number(rotate));g=run(g);
 }
 assert.equal(g.rotation,3);assert.ok(g.result.rotate);
});
test('台湾十六张 · 三档独立、聊天不抢快捷键、随手记暂停和继续',()=>{
 const fs=require('node:fs'),vm=require('node:vm'),nodes={},events={},data=new Map();
 const el=id=>nodes[id]??={addEventListener(k,f){this[k]=f},querySelectorAll:()=>[],innerHTML:''};
 let modal,destination;
 const buttons=[{},{}],location={assign(url){destination=url}};
 const document={getElementById:el,querySelector:()=>modal,body:{append(d){modal=d}},
   createElement:()=>({setAttribute(){},querySelectorAll:()=>buttons,showModal(){},
     close(){this.onclose()},remove(){modal=null}})};
 const localStorage={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)};
 const window={MJTiles:require('./helpers/mahjong-faces.cjs'),addEventListener:(k,f)=>events[k]=f};
 const TwMah={...E,start:(r,n)=>E.start(r,n,rng(104))};
 const boot=()=>vm.runInNewContext(fs.readFileSync(require.resolve('../release/public/twmah/app.js'),'utf8'),
   {TwMah,document,location,localStorage,window,clearTimeout,setTimeout:()=>1});
 const click=op=>nodes.stage.click({target:{closest:()=>({dataset:{op}})}});
 const home=()=>{click('home');assert.equal(modal.id,'arc-table-leave');buttons[1].onclick()};
 function back(){
  let prevented=false;
  const link={href:'./',hasAttribute:()=>false};
  events.click({button:0,target:{closest:()=>link},preventDefault(){prevented=true}});
  return prevented;
 }
 boot();click('region:open');click('start:4');
 const page=nodes.stage.innerHTML;
 assert.equal(back(),false);
 nodes.pause.onclick();
 assert.equal(back(),true);
 buttons[0].onclick();
 assert.equal(destination,undefined);
 assert.doesNotMatch(nodes.stage.innerHTML,/data-op="pick:/);
 click('continue');assert.equal(nodes.stage.innerHTML,page);
 events.keydown({code:'KeyH',target:{closest:()=>true}});
 assert.equal(page,nodes.stage.innerHTML);
 click('hint');assert.match(nodes.stage.innerHTML,/建议打出/);click('drop');
 events['arcade-pause']();assert.match(nodes.stage.innerHTML,/茶歇一下/);
 click('continue');click('record');assert.match(nodes.stage.innerHTML,/你 打出/);
 assert.equal(back(),true);buttons[0].onclick();home();
 click('start:1');events['arcade-pause']();home();
 click('start:16');events['arcade-pause']();home();boot();
 for(const n of [1,4,16])assert.ok(E.decode(data.get('twmah.v1.'+n)));
 click('load:4');assert.match(nodes.stage.innerHTML,/北部宽平桌 · 一圈小聚/);
 nodes.pause.onclick();assert.equal(back(),true);buttons[1].onclick();assert.equal(destination,'./');
});
