'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const G=require('../release/public/northwest/engine.js');
const {playHand}=require('./mahjong-scenarios.cjs');
const play=s=>playHand(s,{save:G.encode,load:G.decode,step:q=>G.step(q,G.advise(G.view(q))),
 score:q=>q.phase==='end'?q.delta:null});
test('西北 · 兰州软甩和中发白须在手内，接来的牌只能进常规组',()=>{
 const h=[0,8,28,31,32,33,1,2,3,12,13,14,26,26];
 const shape=G.winShape('two',h);
 assert.equal(shape.soft,1);assert.equal(shape.drag,1);
 assert.equal(G.points('two',shape,true,false,0).n,4);
 assert.equal(G.winShape('two',h,[],31),null);
 assert.equal(G.winShape('three',h,[],28),null);
 assert.ok(G.winShape('quiet',h,[],13));
 assert.equal(G.winShape('water',h),null);
 assert.ok(G.modes.three.chi&&!G.modes.two.chi&&!G.modes.quiet.ready);
});
test('西北 · 银川十三幺和豪华七对分别计分',()=>{
 const h=[0,8,9,17,18,26,27,28,29,30,31,32,33,33];
 assert.equal(G.points('water',G.winShape('water',h),false,false,0).n,32);
 const shape=G.winShape('water',[0,0,0,0,1,1,2,2,3,3,4,4,5,5]);
 assert.equal(G.points('water',shape,true,false,0).n,16);
});
test('西北 · 西宁留牌线和圈风',()=>{
 const s=G.start('wind');
 for(const n of [20,14,16,0,0]){assert.equal(G.reserve(s),n);s.players[0].m.push({tiles:[1,1,1,1]})}
 const h=G.winShape('wind',[27,27,27,0,1,2,3,4,5,9,10,11,23,23]);
 assert.equal(G.points('wind',h,true,false,0,27).n,4);
 assert.equal(G.points('wind',h,true,false,0,28).n,2);
});
test('西北 · 乌鲁木齐杠后明牌与自定血战缺门',()=>{
 const f=G.start('flower'),s=G.start('battle');
 assert.ok(f.face<27&&f.face===f.wall[0]);assert.equal(s.wall.length,55);
 assert.equal(G.points('flower',{pure:true},true,true,2).n,6);
 assert.equal(G.winShape('battle',[0,1,2,3,4,5,9,10,11,21,22,23,20,20]),null);
});
test('西北 · 电脑视角不含对家手牌、暗杠或墙序，存档损坏能降级',()=>{
 const s=G.start('quiet',1,2,22), view=G.view(s);
 s.players[1].h.reverse();s.wall.reverse();
 assert.deepEqual(G.view(s),view);
 assert.equal(G.decode(G.encode(s)+'1'),null);
 const errors=[],store=G.storage(()=>{throw Error('denied')},x=>errors.push(x));
 assert.equal(store.write(s),false);assert.equal(store.read(1),null);assert.equal(errors.length,2);
});
for(const mode of Object.keys(G.modes))test('西北 · '+mode+' 合法走完、重载和续局轮庄',()=>{
 const s=play(G.start(mode,8,2,125));
 const next=G.next(s,124);assert.equal(next.dealer,1);
 assert.deepEqual(G.totals(next),s.delta);
 assert.deepEqual(G.decode(G.encode(next)),next);
});
test('西北 · 玩家换手与同屏重载时清空牌面，主动揭示后才显示',()=>{
 const fs=require('node:fs'),vm=require('node:vm'),nodes={},events={},data=new Map();
 const element=id=>nodes[id]??={innerHTML:'',contains:b=>b.root===id,querySelector:()=>({focus(){}}),firstChild:{}};
 const document={getElementById:element,querySelector:q=>q==='header'?element(q):null,addEventListener:(k,f)=>events[k]=f};
 const localStorage={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)};
 const window={MJTiles:require('./helpers/mahjong-faces.cjs'),Northwest:{...G,start:(m,l,h)=>G.start(m,l,h,22)},addEventListener:(k,f)=>events[k]=f};
 const boot=()=>vm.runInNewContext(fs.readFileSync(require.resolve('../release/public/northwest/game.js'),'utf8'),
  {document,window,localStorage,clearTimeout,setTimeout:()=>assert.fail('同屏轮到真人')});
 const click=(op,root='app')=>events.click({target:{closest:()=>({root,dataset:{do:op}})}});
 const shield=player=>{assert.equal(nodes.app.innerHTML,'');assert.match(nodes.layer.innerHTML,new RegExp('请交给玩家'+player))};
 boot();click('human-2');click('new-1');shield(1);click('reveal','layer');
 assert.match(nodes.app.innerHTML,/第1张/);click('hint');events.keydown({target:{closest:()=>null},key:'Enter',preventDefault(){}});
 shield(2);click('menu','layer');assert.match(nodes.layer.innerHTML,/确认离开/);
 assert.equal(nodes.app.innerHTML,'');click('stay','layer');shield(2);
 boot();click('load-1');shield(2);
});

test('西北 · 重排保持摸牌身份，吃碰后不标记，暂停取消离开保留选牌',()=>{
 const fs=require('node:fs'),vm=require('node:vm'),nodes={},events={};
 const element=id=>nodes[id]??={innerHTML:'',contains:b=>b.root===id,querySelector:()=>({focus(){}}),firstChild:{}};
 const document={getElementById:element,querySelector:element,addEventListener:(k,f)=>events[k]=f};
 const state=G.start('quiet',1,1,22);
 const window={MJTiles:require('./helpers/mahjong-faces.cjs'),Northwest:{...G,start:()=>state},addEventListener(){}};
 const localStorage={getItem:()=>null,setItem(){}};
 vm.runInNewContext(fs.readFileSync(require.resolve('../release/public/northwest/game.js'),'utf8'),
  {document,window,localStorage,clearTimeout,setTimeout});
 const click=(op,root='app')=>events.click({target:{closest:()=>({root,dataset:{do:op}})}});
 state.players[0].h[0]=state.drawn;
 click('new-1');
 for(let i=0;i<2;i++){
  assert.equal(nodes.app.innerHTML.match(/pick drawn/g)?.length,1);
  assert.match(nodes.app.innerHTML,/data-do="tile-13" class="pick drawn"/);
  click('sort');
 }
 click('tile-0');click('pause');click('menu','layer');click('stay','layer');
 assert.match(nodes.layer.innerHTML,/继续游戏/);click('close','layer');
 assert.match(nodes.app.innerHTML,/pick raised/);click('clear');
 assert.doesNotMatch(nodes.app.innerHTML,/pick raised/);
 state.drawn=null;click('sort');
 assert.doesNotMatch(nodes.app.innerHTML,/pick drawn/);
});
