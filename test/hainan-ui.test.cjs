'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const Hainan=require('../release/public/hainan/engine.js');

test('海南 · 暂停离桌可取消，确认后可恢复同一局',()=>{
  const nodes={},events={},save=new Map();
  const document={
    getElementById:id=>nodes[id]??={focus(){},querySelectorAll:()=>[],contains:b=>b.inPanel},
    addEventListener:(name,fn)=>{events[name]=fn;},
    querySelector:()=>null
  };
  const window={MJTiles:{face:name=>name},addEventListener:(name,fn)=>{events[name]=fn;}};
  const localStorage={getItem:k=>save.get(k),setItem:(k,v)=>save.set(k,v)};
  vm.runInNewContext(fs.readFileSync(require.resolve('../release/public/hainan/game.js'),'utf8'),
    {Hainan,window,document,localStorage,clearTimeout});
  const click=(key,inPanel=false)=>{
    assert.ok((inPanel?nodes.panel:nodes.app).innerHTML.includes('data-do="'+key+'"'));
    events.click({target:{closest:()=>({dataset:{do:key},inPanel})}});
  };
  click('wen');
  click('new16');
  const before=save.get('hainan.round.16');
  assert.equal(Hainan.load(before).mode,'wen');
  events.keydown({key:'Enter',target:{}});
  assert.match(nodes.app.innerHTML,/请先选择一张手牌/);
  events['arcade-pause']();
  click('leave',true);
  assert.match(nodes.panel.innerHTML,/确认返回选桌/);
  events.keydown({key:'Escape',target:{}});
  click('continue',true);
  assert.equal(nodes.shade.hidden,true);
  events['arcade-pause']();
  click('leave',true);
  click('menu',true);
  click('resume16');
  assert.match(nodes.app.innerHTML,/文昌 · 花台桌/);
  assert.equal(save.get('hainan.round.16'),before);
});
