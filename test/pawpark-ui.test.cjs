const test=require('node:test'),assert=require('node:assert/strict');
const P=require('../release/public/pawpark/engine.js');

test('联机进度在自然结算后保留离场赢家姓名，局中和新局不用旧名单',()=>{
  const title={},field={dataset:{},querySelector:()=>null};
  const dialog={dataset:{},setAttribute(){},querySelector:key=>key==='h2'?title:{},
    showModal(){this.open=true},close(){this.open=false}};
  const document={getElementById:id=>id==='home'?null:id==='field'?field:{},
    body:{appendChild:x=>x},createElement:()=>dialog};
  const window={};
  require('node:vm').runInNewContext(require('node:fs').readFileSync(
    require.resolve('../release/public/pawpark/game.js'),'utf8'),{PawPark:P,document,window});
  const room={me:1,users:[{seat:1,name:'伙伴'}],finalNames:['赢家','伙伴']};
  const park=P.start(2,'online');
  function render(s,finish=s.finish){
    window.ArcadeRender({room,g:{park:s,finish},can:false});
    if(!dialog.open)field.onclick({target:{closest:()=>({dataset:{seat:'0'}})}});
    return title.textContent;
  }
  assert.equal(render(park),'1 号 · 进度');
  assert.equal(render(park,'对局中止'),'1 号 · 进度');
  park.finish='1 号率先计分 6 只，获胜！';
  park.winner=0;
  assert.equal(render(park),'1 号 · 赢家 · 进度');
  room.users.push({seat:0,name:'当前玩家',online:false});
  assert.equal(render(park),'1 号 · 当前玩家 · 进度');
  room.users.pop();
  assert.equal(render(P.start(2,'online')),'1 号 · 进度');
});
