'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const Anhui=require('../release/public/hefei/engine.js');

function setup(saved){
  const events={},nodes={},saves=new Map();
  if(saved)saves.set("hefei.8",saved);
  const node=id=>nodes[id]??={focus(){}};
  const on=(key,fn)=>{events[key]=fn};
  const window={addEventListener:on,MJTiles:{face:label=>label}};
  const document={addEventListener:on,getElementById:node,querySelector:s=>s==='header'?node(s):null};
  const localStorage={getItem:k=>saves.get(k),setItem:(k,v)=>saves.set(k,v)};
  vm.runInNewContext(fs.readFileSync(require.resolve('../release/public/hefei/app.js'),'utf8'),
    {window,document,Anhui,localStorage,clearTimeout,setTimeout:()=>{}});
  const click=cmd=>events.click({target:{closest:()=>({dataset:{cmd}})}});
  const key=key=>events.keydown({key,target:{},preventDefault(){}});
  click(saved?'resume8':'new1');
  return {nodes,click,key,saves};
}

test('安徽麻将未选牌回车有提示，取消选牌不会出牌或改变存档',()=>{
  const {nodes,click,key,saves}=setup();
  const before=saves.get('hefei.1');
  key('Enter');
  assert.match(nodes.root.innerHTML,/请先点选手牌/);
  click('tile0');
  assert.match(nodes.root.innerHTML,/取消选牌/);
  click('clear');
  assert.doesNotMatch(nodes.root.innerHTML,/aria-pressed="true"/);
  assert.equal(saves.get('hefei.1'),before);
});

test('安徽麻将暂停离桌可取消，确认返回后续玩保留原局',()=>{
  const {nodes,click,key,saves}=setup();
  const before=saves.get('hefei.1');
  click('pause');
  click('menu');
  assert.match(nodes.sheet.innerHTML,/确认离开/);
  key('Escape');
  assert.match(nodes.sheet.innerHTML,/继续对局/);
  click('menu');
  click('leave');
  assert.match(nodes.root.innerHTML,/续玩/);
  click('resume1');
  assert.equal(saves.get('hefei.1'),before);
  assert.equal(nodes.header.inert,false);
  click('help');
  assert.match(nodes.sheet.innerHTML,/知道了/);
  assert.doesNotMatch(nodes.sheet.innerHTML,/继续对局/);
});

function replay(seed,moves){
  const s=Anhui.start('hf',8,seed);
  for(const action of moves)Anhui.step(s,typeof action==='number'?'打'+action:action);
  return s;
}

test('对方暗杠遮蔽即时消息、备用副露和牌谱，原动作仍能回放',()=>{
  const s=replay(82,[3,25,23,13,25,'暗杠11']);
  assert.equal(Anhui.view(s).visible.filter(t=>t===11).length,4);
  const saved=Anhui.save(s),{nodes,click}=setup(saved);
  assert.match(nodes.root.innerHTML,/小满 暗杠</);
  assert.doesNotMatch(nodes.root.innerHTML,/三筒/);
  click('record');
  assert.doesNotMatch(nodes.sheet.innerHTML,/三筒/);
  assert.equal(Anhui.save(Anhui.restore(saved)),saved);
  for(const t of [2,13,25])Anhui.step(s,'打'+t);
  assert.equal(s.turn,0);
  assert.ok(!Anhui.view(s).visible.includes(11));
  const later=setup(Anhui.save(s));
  later.click('record');
  assert.match(later.nodes.sheet.innerHTML,/小满 暗杠　/);
  assert.doesNotMatch(later.nodes.sheet.innerHTML,/三筒/);
});

test('本人暗杠保留牌名和已知张数',()=>{
  const s=replay(97,['暗杠14']);
  const {nodes,click}=setup(Anhui.save(s));
  assert.match(nodes.root.innerHTML,/你 暗杠 六筒/);
  click('record');
  assert.match(nodes.sheet.innerHTML,/你 暗杠 六筒/);
  assert.equal(Anhui.view(s).visible.filter(t=>t===14).length,4);
});

test('听牌和建议仅扣减自己或已公开的牌，不扣对方暗杠',()=>{
  const s=replay(2246,[3,'暗杠4',11,25,24,3,16,1,15,2,19,20,10,14,21,19,7,25,10,1,6,10,13,1,5]);
  assert.deepEqual(Anhui.view(s).visible,s.rivers.flat());
  assert.equal(Anhui.advise(Anhui.view(s)).live,7);
  const {nodes,click}=setup(Anhui.save(s));
  click('hint');
  assert.match(nodes.root.innerHTML,/未见 7 张/);
  click('clear');
  const tile=nodes.root.innerHTML.match(/aria-label="七筒" data-cmd="(tile\d+)"/);
  click(tile[1]);
  assert.match(nodes.root.innerHTML,/五万×4、八万×3/);
});
