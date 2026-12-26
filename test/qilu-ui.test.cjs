'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const Qilu=require('../release/public/qilu/engine.js');

function table(){
  const nodes={},events={},saves=new Map();
  let focused;
  const el=id=>nodes[id]??={
    addEventListener(k,fn){events[k]=fn},
    contains(){return true},focus(){focused=id}
  };
  el('shade').firstElementChild=el('panel');
  const document={getElementById:el,querySelector:s=>s==='dialog[open]'?null:el(s),addEventListener(){}};
  const window={MJTiles:{face:t=>t},addEventListener(k,fn){events[k]=fn}};
  const localStorage={getItem:k=>saves.get(k),setItem:(k,v)=>saves.set(k,v)};
  vm.runInNewContext(fs.readFileSync(require.resolve('../release/public/qilu/game.js'),'utf8'),
    {Qilu,window,document,localStorage,crypto,clearTimeout,setTimeout});
  const click=cmd=>events.click({target:{closest:()=>({dataset:{do:cmd},blur(){}})}});
  click('new-1');
  return {el,click,focus:()=>focused,save:()=>saves.get('qilu.table.v1.1'),
    key:code=>events.keydown({code,key:code,target:{},preventDefault(){}})};
}

test('山东 · 关闭玩法保留选牌并返回玩法入口，不再弹暂停',()=>{
  const t=table();
  t.click('tile-0');
  t.click('help');
  t.click('back');
  assert.equal(t.el('shade').hidden,true);
  assert.match(t.el('play').innerHTML,/chosen/);
  assert.equal(t.focus(),'[data-do="help"]');
});
test('山东 · 暂停离桌和重新开局均可取消，续局不重置进度',()=>{
  const t=table(),save=t.save();
  t.click('pause');
  for(const cmd of ['leave','restart']){
    t.click(cmd);
    assert.match(t.el('panel').innerHTML,/取消/);
    t.click('back');
    assert.match(t.el('panel').innerHTML,/牌局已暂停/);
  }
  t.click('leave');t.click('menu');t.click('load-1');
  assert.equal(t.save(),save);
});
test('山东 · 无效快捷键显示原因，取消选牌不出牌',()=>{
  const t=table(),save=t.save();
  t.key('Enter');
  assert.match(t.el('controls').innerHTML,/先选择/);
  t.click('tile-0');t.key('Space');
  assert.match(t.el('controls').innerHTML,/当前不能过.*选中/);
  t.click('clear');
  assert.doesNotMatch(t.el('controls').innerHTML,/chosen/);
  assert.equal(t.save(),save);
});
