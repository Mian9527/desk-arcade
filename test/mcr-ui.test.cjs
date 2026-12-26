'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const E=require('../release/public/mcr/engine.js');
const Regional=require('../release/public/regional-tiles.js');

function table(state,resume=false){
  let read,showdown,click;
  const element={setAttribute(){}};
  const window={Mcr:E,McrScore:require('../release/public/mcr/score.js'),MJTiles:require('./helpers/mahjong-faces.cjs'),addEventListener(){}};
  vm.runInNewContext(fs.readFileSync(require.resolve('../release/public/mcr/game.js'),'utf8'),{
    window,document:{getElementById:()=>element,querySelector:()=>element,addEventListener(k,f){if(k==='click')click=f}},
    ArcadeShowdown:{solo(g,e,names,options){showdown=options}},localStorage:{setItem(){},getItem:key=>key==='mcr.table.v1'&&state?E.save(state):null},
    ArcadeTable:{watch:get=>{read=get}},clearTimeout
  });
  if(resume){
    click({target:{closest:()=>({dataset:{a:'resume'},closest:()=>true})}});
    return showdown;
  }
  return read();
}

test('国标空桌可读取视角',()=>assert.equal(table(null).me,0));
for(const [round,seat] of [0,1,3,2].entries()){
  test('国标'+E.winds[round]+'圈按真人座位显示累计分、花牌和暗杠',()=>{
    const history=Array.from({length:round*4+1},()=>[60,-44,-8,-8]);
    const g=E.start(16,'mil',42,history);
    const {state,me,names,scores}=table(g);
    assert.equal(me,seat);
    assert.equal(names(me),'你');
    const totals=E.totals(g);
    for(const [i,p] of state.players.entries()){
      assert.equal(scores[i],totals[p.id]);
      p.melds=[{k:'an',t:i}];
      p.flowers=[34+i,38+i];
    }
    const {rows}=Regional.project('mcr',state,E,E.name,me);
    rows.forEach((row,i)=>{
      assert.deepEqual(row.sets[0].list,Array(4).fill(i===seat?E.name(i):'背'));
      assert.deepEqual(row.flowers,['春夏秋冬'[i],'梅兰竹菊'[i]]);
    });
  });
}

test('国标南圈结算按当前座位亮牌和显示本盘分数',()=>{
  const g=E.start(16,'mil',1,Array.from({length:5},()=>[60,-44,-8,-8]));
  while(!g.end&&g.steps.length<550)E.play(g,E.policy(E.view(g,g.actor),E.legal(g)));
  assert.ok(g.end);
  const result=table(g,true);
  assert.equal(result.me,1);
  assert.deepEqual(result.scores,g.players.map(p=>g.end.delta[p.id]));
  assert.match(result.title,/和牌|自摸|荒牌/);
});
