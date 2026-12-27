'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const H = require('../release/public/hexland/engine.js');

function page(id, state) {
  const root = '../release/public/' + id + '/';
  const nodes = {}, listeners = {};
  const document = {
    querySelector(selector) {
      return selector === 'header a' ? this.getElementById('backLink') : null;
    },
    getElementById(key) {
      return nodes[key] ??= {innerHTML:'', classList:{toggle(){}}, setAttribute(){}, addEventListener(){}, querySelector(){return null}, querySelectorAll(){return []},
        contains(){return true}, showModal(){this.open=true}, close(){this.open=false}};
    },
    addEventListener(key, fn) { listeners[key]=fn; }
  };
  const store = () => ({get(){}, has(){return false}, read(){return '0'}, save(){}, write(){}});
  const window = {addEventListener(){}, Hexland:{...H,start:()=>state}, HexlandStore:store,
    RainbowCards:require('../release/public/rainbow/cards.js'), Rainbow:require('../release/public/rainbow/engine.js'), RainbowStore:store};
  vm.runInNewContext(fs.readFileSync(require.resolve(root+'game.js'),'utf8'),
    {document,window,clearTimeout,setTimeout});
  function click(act,val='') {
    listeners.click({target:{closest:()=>({dataset:{act,val:String(val)}})}});
  }
  return {click,nodes};
}
for (const [id,title] of [['rainbow','虹彩接牌'],['hexland','星屿拓荒']]) {
  test(title+'菜单可打开统一玩法并返回',()=>{
    const {click,nodes}=page(id);
    click('help');
    assert.ok(nodes.sheet.innerHTML.includes(title+' · 玩法'));
    assert.match(nodes.sheet.innerHTML,/知道了/);
    click('close');
    assert.equal(nodes.sheet.open,false);
  });
}
for(const knight of [false,true]) test((knight?'巡卫':'盗匪')+'可从多名对手中选择一人',()=>{
  const s=H.start({n:3,seed:17}), hex=(s.robber+1)%19;
  s.phase=knight?'main':'robber';
  s.turn=0;
  s.dev[0].hand[H.DEV.knight]=1;
  const around=s.verts.map((v,i)=>v.hexes.includes(hex)?i:-1).filter(i=>i>=0);
  for(const p of [1,2]){
    s.builds[around[(p-1)*3]]={owner:p,level:1};
    s.hands[p][0]=1;
  }
  const {click,nodes}=page('hexland',s);
  click('new');
  if(knight) click('dev',H.DEV.knight);
  click('hex',hex);
  assert.match(nodes.sheet.innerHTML,/抢谁/);
  click('victim',2);
  assert.equal(nodes.sheet.open,false);
  assert.equal(s.robber,hex);
  assert.equal(s.hands[1][0],1);
  assert.equal(s.hands[2][0],0);
});
test('掷骰保留两枚真实点数',()=>{
  const s=H.start({seed:7});
  s.phase='roll';
  assert.ok(H.roll(s));
  assert.equal(s.diceFaces.length,2);
  assert.equal(s.diceFaces[0]+s.diceFaces[1],s.dice);
});
test('材料不足时建设和兑换不可用，银行只允许交出持有至少四份的资源',()=>{
  const s=H.start({seed:5});
  s.phase='main';
  s.turn=0;
  const {click,nodes}=page('hexland',s);
  click('new');
  assert.match(nodes.app.innerHTML,/data-act="mode" data-val="road"[^>]*disabled/);
  assert.match(nodes.app.innerHTML,/data-act="bank"[^>]*disabled/);
  s.hands[0][1]=4;
  click('speed');
  click('bank');
  assert.match(nodes.sheet.innerHTML,/data-val="0" disabled/);
  assert.doesNotMatch(nodes.sheet.innerHTML,/data-val="1" disabled/);
});
test('开局暂停不显示第零回合，玩家资源同时显示名称与数量',()=>{
  const s=H.start({seed:9});
  const {click,nodes}=page('hexland',s);
  click('new');
  click('pause');
  assert.doesNotMatch(nodes.sheet.innerHTML,/第 0 回合/);
  assert.match(nodes.app.innerHTML,/>晶石</);
});
for(const id of ['rainbow','hexland']) test(id+'使用统一封面菜单、对局工具栏和直接返回入口',()=>{
  const {click,nodes}=page(id,id==='hexland'?H.start({seed:2}):undefined);
  assert.match(nodes.app.innerHTML,/id="home"/);
  assert.match(nodes.app.innerHTML,/class="cover"/);
  assert.match(nodes.app.innerHTML,/class="seg"/);
  click('new');
  assert.match(nodes.app.innerHTML,/class="hud panel"/);
  assert.match(nodes.app.innerHTML,/data-act="menu"/);
  click('menu');
  if (id === 'rainbow') {
    assert.equal(nodes.sheet.open,true);
    assert.match(nodes.sheet.innerHTML,/data-act="leave"/);
    assert.match(nodes.app.innerHTML,/class="hud panel"/);
    click('leave');
  }
  assert.match(nodes.app.innerHTML,/id="home"/);
});
test('虹彩整副牌具有主标记、双角标、可读名称及统一牌背',()=>{
  const R=require('../release/public/rainbow/engine.js');
  const cards=require('../release/public/rainbow/cards.js');
  const unique=new Set();
  for(let i=0;i<R.N;i++){
    const svg=cards.face(i);
    assert.match(svg,/viewBox="0 0 120 170"/);
    assert.equal((svg.match(/class="corner"/g)||[]).length,2);
    assert.ok(svg.includes(cards.label(i)));
    assert.ok(svg.includes(R.value(i)+' 分'));
    unique.add(svg);
  }
  assert.equal(unique.size,50);
  assert.doesNotMatch(cards.back,/霞红|琥珀|青岚|靛潮|虹雨|虹牌/);
});
