'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const G=require('../release/public/hangma/engine.js');
const source=require('node:fs').readFileSync(require.resolve('../release/public/hangma/game.js'),'utf8');
function client(s){
 const nodes={},events={};
 const document={getElementById:id=>nodes[id]??={focus(){},contains(){return true},querySelectorAll(){return []},querySelector:q=>nodes[q]??={}},
  addEventListener:(k,f)=>events[k]=f,querySelector:()=>null};
 const window={MJTiles:{face:t=>t},addEventListener:document.addEventListener,Hangma:{...G,deal:()=>s},document,localStorage:{getItem:()=>null,setItem(){}}};
 require('node:vm').runInNewContext(source,{...window,window,clearTimeout(){},setTimeout(){}});
 const click=op=>events.click({target:{closest:()=>({dataset:{do:op}})}});
 click('new-1');
 return {nodes,click,key:code=>{let handled=false;events.keydown({code,key:code,target:{closest:()=>null},preventDefault(){handled=true}});return handled}};
}
test('杭麻 · 暂停退出可取消，查看玩法后返回原层',()=>{
 const {nodes,click,key}=client(G.deal(0,1,1));
 key('Enter');assert.match(nodes.controls.innerHTML,/先选/);
 click('help');assert.match(nodes.card.innerHTML,/data-do="resume"/);
 click('resume');click('pause');click('help');assert.match(nodes.card.innerHTML,/data-do="paused"/);
 click('paused');click('menu');assert.match(nodes.card.innerHTML,/保留|保存/);
 click('paused');click('resume');assert.match(nodes.root.innerHTML,/class="desk"/);
});
test('杭麻 · 上家吃碰后不标摸牌，明杠牌尾补入独立，暗杠不泄露',()=>{
 for(const action of ['吃','碰','明杠']){
  const s=G.deal(0,1,1);
  Object.assign(s,{turn:3,phase:'reply',last:{i:3,t:2},draw:null});
  s.players[3].river=[2];s.players[0].h=[0,1,2,2,2,6,8,11,14,16,19,22,25];
  const tail=s.wall.at(-1);
  G.step(s,G.seats.map(i=>G.moves(s,i).findIndex(m=>m.kind===(i?'过':action))));
  assert.equal(s.turn,0);
  s.players[1].sets=[{kind:'暗杠',from:null,tiles:[30,30,30,30]}];
  const html=client(s).nodes.root.innerHTML;
  assert.equal((html.match(/mj-stone back/g)||[]).length,4);
  assert.equal((html.match(/class="drawn"/g)||[]).length,action==='明杠'?1:0);
  if(action==='明杠')assert.ok(html.includes('class="drawn" data-do="tile-10" aria-label="'+G.label(tail)));
 }
});
test('杭麻 · 空格无过时仅提示，保留选牌和牌局，有过时只响应一次',()=>{
 const s=G.deal(0,1,1),before=structuredClone(s);
 const {nodes,key,click}=client(s);
 for(const action of [()=>{},()=>key('Enter'),()=>click('tile-0')]){
  action();
  const hand=nodes.controls?.innerHTML;
  assert.equal(key('Space'),true);
  assert.match(nodes['.prompt'].textContent,/现在不能过牌/);
  assert.equal(nodes.controls?.innerHTML,hand);
  assert.deepEqual(s,before);
 }
 const reply=G.deal(0,1,12000);
 G.step(reply,[-1,-1,-1,7]);
 const pass=G.moves(reply,0).findIndex(m=>m.kind==='过');
 assert.ok(pass>=0);
 assert.equal(client(reply).key('Space'),true);
 assert.equal(reply.moves.length,2);
 assert.equal(reply.moves[1][0],pass);
});
