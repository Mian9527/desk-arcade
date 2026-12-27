'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const G=require('../release/public/nanjing/engine.js');

function mount(state){
  const nodes={},handlers={};
  const get=id=>nodes[id]??={setAttribute(){},showModal(){this.open=true},close(){this.open=false},addEventListener(){}};
  const document={getElementById:get,addEventListener(k,fn){handlers[k]=fn}};
  const window={addEventListener(){},MJTiles:{face:()=>''}};
  const localStorage={getItem:k=>k==='nanjing.game.v1.1'?'test':null,setItem(){}};
  vm.runInNewContext(fs.readFileSync(require.resolve('../release/public/nanjing/game.js'),'utf8'),
    {document,window,localStorage,Nanjing:{...G,restore:()=>state},clearTimeout,setTimeout:()=>0});
  get('modal').contains=()=>true;
  const click=action=>handlers.click({target:{closest:()=>({dataset:{do:action}})}});
  click('resume1');
  return {click,board:()=>nodes.scene.innerHTML,popup:()=>nodes.modal.innerHTML};
}

test('南京 · 对手暗杠在明牌簿、隐藏牌桌和消息中均不带牌值',()=>{
  const s=G.newGame('south',1,2);
  s.players[2].melds.push({type:'dark',from:-1,t:27});
  s.log.unshift({seat:2,msg:'暗杠 · 东风'});
  const ui=mount(s);
  ui.click('details');
  for(const html of [ui.board(),ui.popup()]){
    assert.match(html,/暗杠/);
    assert.doesNotMatch(html,/暗杠(?: · )?东风/);
  }
});
test('南京 · 实摸与杠补靠右，碰后无标，暂停可取消离场',()=>{
  const s=G.newGame('south',1,3);
  s.players[0].hand=[0,1,2,3,4,5,6,7,8,9,10,11,12,0];
  for(const event of ['self','kong','flower']){
    s.draw={t:0,event};
    const ui=mount(s);
    assert.match(ui.board(),/pick13" class="piece [^"]*fresh/);
    assert.equal(ui.board().match(/fresh/g).length,1);
    ui.click('pause');ui.click('home');
    assert.match(ui.popup(),/取消/);
    ui.click('close');
    assert.match(ui.board(),/pick13/);
  }
  s.draw=null;
  assert.doesNotMatch(mount(s).board(),/fresh/);
});
