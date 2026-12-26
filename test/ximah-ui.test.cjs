'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const E=require('../release/public/ximah/engine.js');
const app=fs.readFileSync(require.resolve('../release/public/ximah/app.js'),'utf8');

function mount(seed=12){
  const nodes={};
  const get=id=>nodes[id]??={close(){this.open=false},showModal(){this.open=true},focus(){}};
  const game=E.start(1,1,{},seed);
  const context={
    Ximah:{...E,start:()=>game},document:{getElementById:get,addEventListener(){}},
    window:{addEventListener(){},MJTiles:{face:t=>t}},
    localStorage:{getItem(){return null},setItem(){}},clearTimeout(){},setTimeout(){}
  };
  vm.runInNewContext(app,context);
  nodes.quick.onclick();
  const click=(id,act)=>nodes[id].onclick({target:{closest:()=>({dataset:{act}})}});
  return {game,nodes,click};
}

test('西安 · 原序、花色、成组都只标记真实摸牌',()=>{
  const {game,nodes,click}=mount();
  click('actions','p0');
  const h=game.p[0].h;
  for(let i=0;i<3;i++){
    nodes.sort.onclick();
    const marked=[...nodes.hand.innerHTML.matchAll(/aria-label="([^"]+) 新摸" data-index="(\d+)" [^>]*class="drawn"/g)];
    assert.deepEqual(marked.map(m=>[m[1],+m[2]]),[[E.label(h.at(-1)),h.length-1]]);
  }
});

for(const action of ['chi','pong','open'])test('西安 · 上家弃牌后按真实动作标记补摸 '+action,()=>{
  for(let seed=1400;seed<3000;seed++){
    const state=E.start(1,1,{},seed);
    if(state.dealer!==3)continue;
    E.tableStep(state,['p0','p0','p0','p0']);
    for(const discard of E.legal(state,3).filter(a=>/^d[0-9]/.test(a))){
      const copy=structuredClone(state);
      E.tableStep(copy,[null,null,null,discard]);
      const claim=E.legal(copy).find(a=>a.startsWith(action));
      if(!claim)continue;
      const {game,nodes}=mount(seed);
      E.tableStep(game,['p0','p0','p0','p0']);
      E.tableStep(game,[null,null,null,discard]);
      const tail=game.deck[0];
      E.tableStep(game,[claim,...[1,2,3].map(i=>E.legal(game,i).length?'pass':null)]);
      assert.equal(game.turn,0);
      nodes.sort.onclick();
      if(action==='open'){
        assert.equal(game.p[0].h.at(-1),tail);
        assert.ok(nodes.hand.innerHTML.includes(E.label(tail)+' 新摸'));
      }else assert.doesNotMatch(nodes.hand.innerHTML,/drawn|新摸/);
      return;
    }
  }
  assert.fail('未找到可响应的牌局');
});

test('西安 · 取消预选和暂停离开不推进对局',()=>{
  const {game,nodes,click}=mount();
  click('actions','p0');
  const before=E.pack(game);
  nodes.hand.onclick({target:{closest:()=>({dataset:{index:'0'}})}});
  assert.match(nodes.hand.innerHTML,/chosen/);
  click('actions','cancel');
  assert.doesNotMatch(nodes.hand.innerHTML,/chosen/);
  nodes.pause.onclick();
  click('sheet','leave');
  assert.match(nodes.sheet.innerHTML,/确认离开/);
  click('sheet','back');
  assert.match(nodes.sheet.innerHTML,/牌局暂停/);
  click('sheet','back');
  assert.equal(nodes.sheet.open,false);
  assert.equal(E.pack(game),before);
});
