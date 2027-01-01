'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const W=require('../release/public/wuhan/rules.js');

function table(state){
  const nodes={}, main={addEventListener(_,fn){this.click=fn}};
  const document={
    querySelector:()=>main, addEventListener(){},
    getElementById:id=>nodes[id]??={querySelectorAll:()=>[],contains:()=>true}
  };
  vm.runInNewContext(fs.readFileSync(require.resolve('../release/public/wuhan/game.js'),'utf8'),{
    document,window:{MJTiles:{face:()=>''},addEventListener(){}},
    localStorage:{getItem:()=>null,setItem(){}},clearTimeout(){},setTimeout(){},
    Wuhan:{...W,start:()=>state}
  });
  function click(action){
    assert.ok(Object.values(nodes).some(n=>n.innerHTML?.includes('data-do="'+action+'"'))||action==='pause',action);
    main.click({target:{closest:()=>({dataset:{do:action}})}});
  }
  click('start1');
  return {nodes,click};
}
test('武汉 · 暂停离桌可取消，继续同一手牌',()=>{
  const {nodes,click}=table(W.start());
  const rack=nodes.rack.innerHTML;
  click('pause');
  click('menu');
  assert.match(nodes.layer.innerHTML,/取消/);
  click('back');
  click('continue');
  assert.equal(nodes.rack.innerHTML,rack);
  assert.equal(nodes.board.hidden,false);
});
test('武汉 · 托管和杠补仍分隔摸牌，吃碰后不标末张',()=>{
  const state=W.start(0,1,4,1);
  const {nodes,click}=table(state);
  click('auto');
  assert.match(nodes.rack.innerHTML,/class="drawn"/);
  click('auto');
  const tail=state.wall.at(-1);
  click('act4');
  assert.equal(state.drawn,tail);
  assert.equal(state.after,true);
  assert.match(nodes.rack.innerHTML,/class="drawn"/);
  for(const [seed,moves,kind] of [
    [2,[0,0,0,0,0,0,2,0,0,0,0,1,0,0],'吃'],
    [3,[0,1,0,0,0,0,1,0,0,0,0,0,0,0,0,1,0],'碰']
  ]){
    const s=W.start(0,1,4,seed);
    for(const move of moves) W.play(s,move);
    assert.equal(W.legal(s)[0].kind,kind);
    const game=table(s);
    game.click('act0');
    assert.equal(s.drawn,null);
    assert.doesNotMatch(game.nodes.rack.innerHTML,/class="drawn"/);
  }
});
