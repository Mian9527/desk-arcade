'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const E=require('../release/public/yunma/engine.js');
const {playHand,rng}=require('./mahjong-scenarios.cjs');
const step=s=>{const v=E.view(s);E.step(s,v.legal.indexOf(E.recommend(v)))};
const play=s=>playHand(s,{save:E.save,load:E.load,step,score:q=>q.result?.delta});
const normal=[0,1,2,9,10,11,21,22,23,24,25,26,31,31];
test('云南 · 昆明平胡可接炮，七星、双龙七对和天胡取最高',()=>{
 assert.equal(E.evaluate('spring',normal.slice(0,-1),[],{out:31}).fan,0);
 assert.equal(E.evaluate('spring',[0,3,6,10,13,18,21,27,28,29,30,31,32,33]).fan,2);
 const h=[0,0,0,0,3,3,3,3,6,6,7,7,8,8];
 assert.equal(E.evaluate('spring',h).fan,8);
 assert.equal(E.evaluate('spring',h,[],{first:true}).fan,12);
});
test('云南 · 曲靖飞小鸡、飞白板百搭补边张，打出按本牌',()=>{
 for(const [m,w]of [['bird',18],['snow',33]]){
  const edge=[w,7,8,...normal.slice(3)];
  assert.ok(E.evaluate(m,edge));assert.equal(E.evaluate(m,edge.slice(1),[],{out:w}),null);
  assert.equal(E.evaluate(m,[w,w,w,w,0,2,6,9,10,17,22,27,28,30]).fan,3);
  assert.equal(E.evaluate(m,normal).fan,2);
 }
 assert.equal(E.tables.bird.eat,false);assert.equal(E.tables.snow.eat,true);
});
test('云南 · 双明补杠入手前不会消耗，飞小鸡和混合桌的留牌线不同',()=>{
 for(const [mode,n]of [['bird',63],['snow',63],['mix',81],['spring',83]]){
  const s=E.fresh(mode,1,false,E.shuffled(rng(22)));
  assert.equal(E.left(s),n);assert.equal(s.tail.length,mode==='spring'?0:2);
  assert.deepEqual(E.view(s).tail,s.tail);
 }
 assert.throws(()=>E.fresh('snow',1,true));
});
test('云南 · 公开视角屏蔽电脑手牌和墙序，损坏牌墙和非法选择不可续局',()=>{
 const s=E.fresh('spring',8,false,E.shuffled(rng(8))),v=E.view(s);
 s.wall.reverse();s.hands[1].reverse();assert.deepEqual(E.view(s),v);
 const o=JSON.parse(E.save(s));o.records[0].moves=[77];assert.equal(E.load(JSON.stringify(o)),null);
 o.records[0].moves=[];o.records[0].deck[0]=-1;assert.equal(E.load(JSON.stringify(o)),null);
});
for(const k of Object.keys(E.tables))test('云南 · '+k+' 完整单局、输赢和续局回放',()=>{
 const r=rng(116),s=play(E.fresh(k,8,k==='bird',E.shuffled(r)));
 const next=E.next(s,E.shuffled(r));
 assert.deepEqual(next.books,[s.result.delta]);assert.equal(next.dealer,s.result.next);
 assert.deepEqual(E.load(E.save(next)),next);
});
test('云南 · 曲靖点鸡按各家已抓张数逐笔收付，不改变出牌次序',()=>{
 const deck=E.shuffled(rng(25)),a=play(E.fresh('bird',1,false,deck)),b=play(E.fresh('bird',1,true,deck));
 assert.deepEqual(a.records,b.records);
 const total=b.owned.reduce((x,n)=>x+n,0);assert.ok(total);
 b.scores.forEach((v,i)=>assert.equal(v-a.scores[i],4*b.owned[i]-total));
});
test('云南 · 八局总账和逐步恢复，终局不能继续开第九局',()=>{
 const r=rng(1116);let s=E.fresh('spring',8,false,E.shuffled(r));
 for(let j=0;j<8;j++){
  if(j)s=E.next(s,E.shuffled(r));
  s=play(s);
  assert.deepEqual(s.scores,s.books.reduce((a,b)=>a.map((n,i)=>n+b[i]),[0,0,0,0]));
 }
 assert.throws(()=>E.next(s));
});
function mount(engine=E){
 const fs=require('node:fs'),vm=require('node:vm'),handlers={},notes={addEventListener:(k,f)=>handlers[k]=f};
 const make=()=>({addEventListener(k,f){this[k]=f},innerHTML:'',querySelectorAll:()=>[]});
 let showing=false;
 const nodes={game:make(),sheet:{...make(),showModal(){this.open=true},close(){this.open=false}},pause:make(),notice:make(),sound:make(),header:make()};
 const document={getElementById:id=>nodes[id],querySelector:q=>q.includes('header')?nodes.header:showing?notes:null,addEventListener(){}};
 const window={MJTiles:require('./helpers/mahjong-faces.cjs'),Yunma:engine,addEventListener:(k,f)=>handlers[k]=f};
 const localStorage={getItem:k=>k==='yunma.sound'?'off':null,setItem(){}};
 vm.runInNewContext(fs.readFileSync(require.resolve('../release/public/yunma/game.js'),'utf8'),{document,window,localStorage,clearTimeout});
 const click=(p,act)=>p.click({target:{closest:()=>({dataset:{act}})}});
 return {click,nodes,handlers,notesOpen(value){showing=value}};
}
test('云南 · B 随手记先保持最上层，关闭后才显示暂停并等手动继续',()=>{
 const {click,nodes,handlers,notesOpen}=mount();
 click(nodes.game,'quick');notesOpen(true);handlers['arcade-pause']();assert.ok(!nodes.sheet.open);
 notesOpen(false);handlers.close();assert.ok(nodes.sheet.open);assert.match(nodes.sheet.innerHTML,/继续对局/);
 click(nodes.sheet,'home');assert.match(nodes.sheet.innerHTML,/取消/);
 click(nodes.sheet,'back');assert.match(nodes.sheet.innerHTML,/继续对局/);
 click(nodes.sheet,'continue');assert.equal(nodes.sheet.open,false);
 const rack=nodes.game.innerHTML;
 assert.equal((rack.match(/piece drawn/g)||[]).length,1);
 click(nodes.game,'tile-0');assert.match(nodes.game.innerHTML,/piece chosen/);
 handlers.keydown({key:'Escape',target:{}});
 assert.equal(nodes.game.innerHTML,rack);
 click(nodes.header,'pause');click(nodes.sheet,'home');click(nodes.sheet,'leave');
 assert.match(nodes.game.innerHTML,/快速开局/);
});

test('云南 · 排序与原序均按真实摸牌分隔，吃碰后不标记，双明补张后重新标记',()=>{
 const seen=new Set();
 for(const mode of ['spring','bird']){
  const random=rng(72);
  for(let n=0;n<12;n++){
   const state=E.fresh(mode,1,false,E.shuffled(random));
   while(!state.result){
    if(state.actor===0&&state.phase==='play'){
     const {click,nodes}=mount({...E,fresh:()=>state});
     click(nodes.game,'quick');
     for(const action of ['原序','理牌']){
      assert.ok(nodes.game.innerHTML.includes(action));
      const marked=[...nodes.game.innerHTML.matchAll(/aria-label="([^"]+)" class="piece drawn"/g)];
      assert.deepEqual(marked.map(m=>m[1].split(' ')[0]),state.draw==null?[]:[E.tile(state.draw)]);
      click(nodes.game,'sort');
     }
     if(state.draw==null)seen.add(state.melds[0].at(-1).kind);
     if(state.after&&state.tail.length)seen.add('pick');
    }
    const legal=E.choices(state),pick=legal.findIndex(a=>['dark','kong','pong','eat','pick'].includes(a.type));
    if(pick>=0)E.step(state,pick);else step(state);
   }
   if(seen.has('eat')&&seen.has('pong')&&(mode==='spring'||seen.has('pick')))break;
  }
 }
 assert.deepEqual(seen,new Set(['eat','pong','pick']));
});
