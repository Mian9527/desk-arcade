'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const E=require('../release/public/baohuang/engine.js');

function table(game){
  const els={},events={},shows=[];
  const listen=(type,fn)=>events[type]=fn;
  const document={getElementById:id=>els[id]??={focus(){},contains(){return true;}},
    addEventListener:listen,querySelector:q=>q==='header'?{}:null};
  const window={Bao:{...E,create:()=>game},addEventListener:listen};
  vm.runInNewContext(fs.readFileSync(require.resolve('../release/public/baohuang/game.js'),'utf8'),{
    Cards:require('./deck-fixture.cjs')('baohuang',window),document,window,
    ArcadeShowdown:{solo:(...args)=>shows.push(args[3])},
    localStorage:{getItem(){},setItem(){},removeItem(){}},setTimeout:()=>1,clearTimeout(){}});
  const click=act=>events.click({target:{closest:()=>({dataset:{do:act}})}});
  click('one');
  return {click,shows,html:()=>els.scene.innerHTML};
}

test('皇侍印进入手牌可读名称，普通同点牌不冒用印记',()=>{
  const s=E.create({},10);
  Object.assign(s,{phase:'play',turn:0});
  s.hands[0]=[208,209,212,48,52,64];
  const ui=table(s);
  assert.match(ui.html(),/小王（侍印） 共 2 张/);
  assert.match(ui.html(),/大王（皇印） 共 1 张/);
  assert.match(ui.html(),/6，不分花色/);
  assert.match(ui.html(),/黑桃7/);
  ui.click('plus:16');
  assert.match(ui.html(),/小王（侍印） 共 2 张，已选 1/);
  ui.click('clear');
  assert.match(ui.html(),/小王（侍印） 共 2 张，已选 0/);
});

test('潍坊桌心老花按公开点牌显示，保留名称和张数',()=>{
  const s=E.create({table:'wf'},9);
  Object.assign(s,{phase:'play',turn:0,called:48,special:49,top:{by:1,cards:[18]}});
  const html=table(s).html();
  assert.match(html.slice(html.indexOf('class="pile"'),html.indexOf('class="ticker"')),/黑桃6.*老花.*×1/s);
});

test('结算剩牌保留花色，关牌谱不再触发亮牌',()=>{
  const s=E.create({},10);
  while(s.phase!=='done') E.auto(s);
  const ui=table(s);
  ui.click('log');ui.click('close');
  assert.equal(ui.shows.length,1);
  assert.deepEqual(ui.shows[0].hands.flat().sort(),s.hands.flat().map(E.face).sort());
});

test('旁观暗保时仅显示自己的印记，其他座位使用公开身份',()=>{
  const s=E.create({},10);
  Object.assign(s,{phase:'play',turn:0,emperor:1,guard:2,shown:false,open:false});
  s.hands[0]=[209,213];
  s.hands[1]=[212];
  s.hands[2]=[208];
  const html=table(s).html();
  assert.doesNotMatch(html,/（[侍皇]印）|<i>[皇侍]<\/i>/);
  assert.match(html,/青松<\/b> <em class="">未明<\/em>/);
});
