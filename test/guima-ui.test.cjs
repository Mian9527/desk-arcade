'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const E=require('../release/public/guima/engine.js');
const script=fs.readFileSync(require.resolve('../release/public/guima/game.js'),'utf8');
const {rng}=require('./mahjong-scenarios.cjs');

function table(s){
  const nodes={},events={};
  const document={
    getElementById:id=>nodes[id]??={querySelector:()=>null},
    querySelector:()=>null,
    addEventListener:(type,fn)=>events[type]=fn
  };
  const window={MJTiles:{face:()=>''},localStorage:{getItem:()=>null,setItem(){}},
    addEventListener:(type,fn)=>events[type]=fn};
  vm.runInNewContext(script,{Guima:{...E,start:()=>s},document,window,clearTimeout(){},setTimeout(){}});
  const click=cmd=>events.click({target:{closest:()=>({dataset:{cmd}})}});
  click('new');
  return {click,nodes,key:key=>events.keydown({key,target:{},preventDefault(){}}),
    cards:()=>nodes.stage.innerHTML.match(/<button class="card [^>]+>/g)??[]};
}

test('贵州 · 同牌理牌后只标记实际补入的那一张，报听键盘选牌也定位到它',()=>{
  const s=E.start(E.rules(),1,E.shuffle(rng(15)));
  const p=s.players[0];
  p.hand=[0,2,3,4,5,6,8,9,10,11,15,16,17,0];
  s.draw=0;p.ready=true;
  const {cards,click,key}=table(s);
  assert.match(cards()[13],/drawn/);
  click('sort');
  assert.equal(cards().filter(b=>b.includes('drawn')).length,1);
  assert.match(cards()[1],/drawn.*新摸/);
  assert.match(cards()[0],/disabled/);
  key('ArrowRight');
  assert.match(cards()[1],/selected/);
  click('clear');
  assert.ok(cards().every(b=>!b.includes('selected')));
});

test('贵州 · 应答不标摸牌，碰后不标，点豆补摸按牌尾标',()=>{
  for(const action of ['peng','kong']){
    const s=E.start(E.rules(),1,E.shuffle(rng(22)));
    s.actor=3;s.players[0].hand=[1,1,1,2,3,4,5,6,7,8,9,10,11];
    s.players[3].river=[1];s.offer={t:1,from:3};s.queue=[{i:0,moves:['peng','kong']}];
    const tail=s.wall.at(-1), {click,cards}=table(s);
    assert.ok(cards().every(b=>!b.includes('drawn')));
    click('move/'+action);
    click('sort');
    const drawn=cards().filter(b=>b.includes('drawn'));
    assert.equal(drawn.length,Number(action==='kong'));
    if(action==='kong')assert.ok(drawn[0].includes(E.tile(tail)+' · 新摸'));
  }
});

test('贵州 · 无效操作保留选择，玩法关闭和暂停离开取消返回原层',()=>{
  const s=E.start(E.rules(),1,E.shuffle(rng(17)));
  const {click,nodes,cards}=table(s);
  click('pick/0');click('move/kong');
  assert.match(nodes.stage.innerHTML,/当前不能/);
  assert.match(cards()[0],/selected/);
  click('help');click('back');
  assert.ok(nodes.sheet.hidden);
  click('pause');click('help');click('back');
  assert.match(nodes.sheet.innerHTML,/牌局暂停/);
  click('home');assert.match(nodes.sheet.innerHTML,/确认离开/);
  click('back');click('resume');
  assert.match(cards()[0],/selected/);
  assert.equal(s.actions.length,0);
});
