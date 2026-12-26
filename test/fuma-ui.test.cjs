'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const E=require('../release/public/fuma/engine.js');

function table(s){
  const app={addEventListener(){},contains:()=>true},panel={close(){},addEventListener(){}};
  const nodes={app,panel,audio:{},pause:{}};
  let click;
  const document={getElementById:id=>nodes[id],addEventListener(type,handler){if(type==='click')click=handler}};
  const window={Fuma:{...E,start:()=>s},MJTiles:{face:E.name},addEventListener(){}};
  vm.runInNewContext(fs.readFileSync(require.resolve('../release/public/fuma/game.js'),'utf8'),{
    window,document,clearTimeout,setTimeout:()=>0,localStorage:{getItem:()=>null,setItem(){}}
  });
  const act=act=>click({target:{closest:()=>({dataset:{act}})}});
  act('new');
  return {act,hand:()=>[...app.innerHTML.matchAll(/data-act="tile-\d+" class="([^"]*)" aria-label="([^ "]+)/g)]};
}

for(const id of Object.keys(E.rules))test('福建 '+id+' · 理牌前后只分隔真实摸牌',()=>{
  const s=E.start(id,1,113);
  while(s.phase==='open')E.step(s,E.actions(s).length-1);
  const ui=table(s);
  for(let i=0;i<2;i++){
    const tiles=ui.hand();
    assert.deepEqual(tiles.map(t=>t[2]).sort(),s.players[0].hand.map(E.name).sort());
    assert.deepEqual(tiles.filter(t=>t[1].includes('drawn')),[tiles.at(-1)]);
    assert.equal(tiles.at(-1)[2],E.name(s.draw));
    ui.act('sort');
  }
});
for(const kind of ['吃','碰','明杠'])test('福建 · '+kind+'后按实际补摸标记',()=>{
  const s=E.start('fu',1,113);
  const tiles=kind==='吃'?[0,1]:kind==='碰'?[2,2]:[2,2,2];
  s.gold=8;s.players[0].hand.splice(0,tiles.length,...tiles);
  s.players[3].river.push(2);s.phase='claim';s.last={from:3,t:2};s.actor=0;s.draw=null;
  s.queue=[{i:0,moves:[{kind,tiles}]}];
  const ui=table(s);
  ui.act('move-0');
  assert.equal(s.players[0].melds[0].kind,kind);
  assert.deepEqual(ui.hand().filter(t=>t[1].includes('drawn')).map(t=>t[2]),kind==='明杠'?[E.name(s.draw)]:[]);
});
