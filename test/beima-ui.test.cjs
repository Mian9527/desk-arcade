'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const E=require('../release/public/beima/engine.js');
const source=fs.readFileSync(require.resolve('../release/public/beima/game.js'),'utf8');

function setup(){
  const listeners={},nodes={},message={};
  const document={
    addEventListener(type,fn){listeners[type]=fn},
    getElementById(id){
      return nodes[id]??={firstElementChild:{},contains:()=>true,
        querySelector:sel=>sel==='.message span'?message:{focus(){}}};
    }
  };
  const window={addEventListener(){},MJTiles:{face:()=>''}};
  const localStorage={getItem:k=>k==='beima.sound'?'off':null,setItem(){}};
  const Beima={...E,start:(mode,total)=>E.start(mode,total,2)};
  vm.runInNewContext(source,{Beima,window,document,localStorage,clearTimeout});
  const click=act=>listeners.click({target:{closest:()=>({dataset:{act}})}});
  return {nodes,message,click};
}

test('北京麻将 · 暂停回菜单可取消并保留选牌，确认后才退出',()=>{
  const {nodes,click}=setup();
  click('quick');
  click('pick0');
  const hand=nodes.main.innerHTML;
  click('pause');
  click('menu');
  assert.match(nodes.layer.innerHTML,/短局尚未结束/);
  click('cancel');
  click('continue');
  assert.equal(nodes.main.innerHTML,hand);
  click('pause');
  click('menu');
  click('leave');
  assert.match(nodes.main.innerHTML,/class="lobby"/);
});

test('北京麻将 · 误选混儿给出原因，原选牌不变',()=>{
  const {nodes,message,click}=setup();
  click('mode1');
  click('quick');
  const hand=nodes.main.innerHTML;
  const pick=attr=>hand.match(new RegExp('data-act="(pick[0-9]+)"[^>]*'+attr+'>'))[1];
  const normal=pick('aria-label="[^" ]+" '),wild=pick('aria-disabled="true"');
  click(normal);
  const selected=nodes.main.innerHTML;
  assert.match(selected,/piece picked/);
  click(wild);
  assert.match(message.textContent,/混儿不能打出/);
  assert.equal(nodes.main.innerHTML,selected);
});
