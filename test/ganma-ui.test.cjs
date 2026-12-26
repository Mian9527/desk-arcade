'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const G=require('../release/public/ganma/engine.js');
const source=require('node:fs').readFileSync(require.resolve('../release/public/ganma/game.js'),'utf8');

function ui(match){
  const nodes={},listeners={};
  let watch;
  const document={
    getElementById:id=>nodes[id]??={},
    addEventListener:(k,f)=>listeners[k]=f
  };
  require('node:vm').runInNewContext(source,{
    Ganma:{...G,create:()=>match},document,clearTimeout,setTimeout:()=>0,
    localStorage:{getItem:()=>null,setItem(){}},
    window:{addEventListener(){},MJTiles:{face:t=>t,back:'牌背'}},
    ArcadeTable:{watch:f=>watch=f}
  });
  const click=act=>listeners.click({target:{closest:()=>({dataset:{act}})}});
  click('new8');
  return {nodes,click,watch};
}

test('跨局累计分传给共享牌桌',()=>{
  const m=G.create(14,'nc',1,8);
  while(!m.round.result)G.play(m,G.legal(m.round).find(a=>a==='胡'||a==='过'||a.startsWith('打')));
  G.again(m,15);
  assert.ok(m.totals.some(Boolean));
  assert.deepEqual(ui(m).watch().scores,m.records[0].delta);
});

test('同屏交接清空手牌，对手暗杠不向下一位展示牌名',()=>{
  const m=G.create(7,'gz',4,8),r=m.round;
  r.players[1].melds.push({kind:'暗杠',tiles:Array(4).fill(31),from:1});
  r.log.push([1,'暗杠',31]);
  const {nodes,click}=ui(m);
  assert.equal(nodes.root.innerHTML,'');
  click('take');
  assert.equal(nodes.root.innerHTML.match(/tile mj-stone back/g)?.length,4);
  assert.ok(!nodes.root.innerHTML.includes('暗杠 '+G.names[31]));
  click('log');
  assert.match(nodes.veil.innerHTML,/终局揭晓/);
  assert.match(nodes.veil.innerHTML,/暗杠<\/li>/);
});
