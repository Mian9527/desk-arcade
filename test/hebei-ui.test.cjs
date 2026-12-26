'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const Hebei=require('../release/public/hebei/engine.js');
const source=fs.readFileSync(require.resolve('../release/public/hebei/game.js'),'utf8');

function deal(seed){
 return Hebei.start('shi',false,1,()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296));
}

function setup(engine=Hebei){
 const elements=new Map();
 function element(key){
  if(!elements.has(key))elements.set(key,{
   dataset:{},setAttribute(){},addEventListener(name,fn){this[name]=fn}
  });
  return elements.get(key);
 }
 const main=element('main'),panel=element('dialog'),link=element('header a');
 main.querySelector=()=>main.innerHTML.includes('data-do="continue"');
 link.href='/hebei/';
 panel.showModal=()=>{panel.open=true};
 const listeners={};
 panel.addEventListener=(name,fn)=>{listeners[name]=fn};
 panel.close=()=>{panel.open=false;listeners.close()};
 const window={addEventListener(){},MJTiles:{face:()=>''}};
 const document={querySelector:element,createElement:element,body:{append(){}}};
 const visits=[];
 vm.runInNewContext(source,{Hebei:engine,window,document,clearTimeout,localStorage:{getItem(){},setItem(){}},
  location:{assign:url=>visits.push(url)}});
 const click=(cmd,root=main)=>(root===panel?listeners.click:root.click)({target:{closest:()=>({dataset:{do:cmd}})}});
 const back=()=>{
  let prevented=false;
  link.click({button:0,preventDefault(){prevented=true}});
  return prevented;
 };
 click('start:1');
 return {click,back,main,panel,visits};
}

test('河北 · 普通局由共用牌桌确认，暂停返回取消后保留手牌和选牌',()=>{
 const {click,back,main,panel,visits}=setup();
 assert.equal(back(),false);
 click('pick:0');
 const before=main.innerHTML;
 click('pause');
 assert.equal(back(),true);
 assert.match(panel.innerHTML,/确认离开/);
 click('close',panel);
 assert.doesNotMatch(main.innerHTML,/class="rack"/);
 assert.match(main.innerHTML,/继续对局/);
 click('continue');
 assert.equal(main.innerHTML,before);
 assert.deepEqual(visits,[]);
 click('pause');
 back();
 click('leave',panel);
 assert.deepEqual(visits,['/hebei/']);
});

test('河北 · 暂停返回菜单可取消，确认后能续局',()=>{
 const {click,main,panel}=setup();
 click('pause');
 click('askHome');
 assert.equal(panel.open,true);
 panel.close();
 assert.match(main.innerHTML,/对局暂停/);
 click('askHome');
 click('home',panel);
 assert.match(main.innerHTML,/继续石家庄/);
 click('resume:1');
 assert.match(main.innerHTML,/class="rack"/);
});

test('河北 · 新摸只标重排后的那一张，重开后按新局重算',()=>{
 let game,seed=0;
 const {main,click}=setup({...Hebei,start(){return game=deal(++seed)}});
 for(let i=0;i<2;i++){
  assert.equal(game.round.players[0].h.filter(t=>t===game.round.drawn).length,2);
  const marked=main.innerHTML.match(/<button [^>]*class="drawn"[^>]*>/g)||[];
  assert.equal(marked.length,1);
  assert.ok(marked[0].includes('第14张 '+Hebei.label(game.round.drawn)+' · 新摸'));
  if(!i)click('again');
 }
});

for(const kind of ['吃','碰'])test('河北 · 应答及'+kind+'后未摸不标末张',()=>{
 const game=deal(2);
 const s=game.round;
 let claim;
 while(!s.result){
  const moves=Hebei.choices(s);
  if(s.turn===0&&(claim=moves.find(m=>m.kind===kind)))break;
  Hebei.move(game,(moves.find(m=>m.kind==='过')||moves[0]).key);
 }
 assert.ok(claim);
 const {main,click}=setup({...Hebei,start:()=>game});
 assert.doesNotMatch(main.innerHTML,/class="drawn"/);
 click('move:'+claim.key);
 assert.equal(s.drawn,-1);
 assert.doesNotMatch(main.innerHTML,/class="drawn"/);
});
