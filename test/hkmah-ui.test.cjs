'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const E=require('../release/public/hkmah/engine.js');
const source=fs.readFileSync(require.resolve('../release/public/hkmah/game.js'),'utf8');

function renderSorted(state){
  const nodes=new Map(),events={};
  function get(id){
    if(!nodes.has(id))nodes.set(id,{setAttribute(){},close(){},addEventListener(){}});
    return nodes.get(id);
  }
  const document={getElementById:get,querySelector:get,addEventListener(k,fn){events[k]=fn;}};
  const window={addEventListener(){},MJTiles:{face:t=>t}};
  const localStorage={getItem:k=>k.endsWith('sound')?'off':'fixture',setItem(){}};
  vm.runInNewContext(source,{window,document,localStorage,clearTimeout,HKMah:{...E,decode:()=>state}});
  for(const action of ['resume','sort']){
    events.click({target:{closest:()=>({dataset:{do:action}})}});
  }
  return [...get('hand').innerHTML.matchAll(/<button [^>]*aria-label="([^"]+)"/g)].map(m=>m[1]);
}

test('港式麻将 · 理牌保留同牌中的新摸与杠补在最右侧，不改变手牌',()=>{
  for(const kong of [false,true]){
    const s=E.deal({seed:103,rule:'clean'});
    s.players[0].hand=[0,1,2,3,4,5,6,7,8,9,31,31,31,31];
    s.tile=31;
    if(kong){
      s.wall[s.wall.length-1]=0;
      E.advance(s,['hidden:31']);
    }else{
      s.players[0].hand[13]=s.tile=0;
    }
    const before=s.players[0].hand.slice();
    assert.deepEqual(renderSorted(s),[...before.slice(0,-1).map(t=>E.names[t]),'一万 新摸']);
    assert.deepEqual(s.players[0].hand,before);
  }
});

test('港式麻将 · 吃碰后理牌不标新摸，明杠后标补牌',()=>{
  for(const action of ['chi:0','pong:2','kong:2']){
    const s=E.deal({seed:103,rule:'clean'});
    s.players[0].hand=[0,1,2,2,2,4,5,6,7,8,9,10,11];
    s.players[3].river=[2];
    s.actor=3;s.phase='claim';s.tile=2;
    s.wall[s.wall.length-1]=0;
    E.advance(s,[action]);
    assert.equal(s.actor,0);
    const labels=renderSorted(s);
    assert.equal(labels.length,11);
    assert.deepEqual(labels.filter(t=>t.includes('新摸')),action==='kong:2'?['一万 新摸']:[]);
  }
});
