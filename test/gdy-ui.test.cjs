'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const vm=require('node:vm');
const Gdy=require('../release/public/gdy/rules.js');
const script=name=>readFileSync(require.resolve('../release/public/gdy/'+name+'.js'),'utf8');
test('干瞪眼 · 两副牌共用 54 张牌面和九个头像',()=>{
  const cards=vm.runInNewContext(script('cards')+'\nCards',{Gdy});
  const faces=Array.from({length:54},(_,i)=>cards.front(i));
  assert.equal(new Set(faces).size,54);
  faces.forEach((face,i)=>assert.equal(cards.front(i+54),face));
  assert.equal(new Set(Array.from({length:9},(_,i)=>cards.avatar(i))).size,9);
});
test('干瞪眼 · 结算标明本局分与累计分，重复渲染不改变得分',()=>{
  const final={},ops={},state={me:0,seatStates:['player','bot'],solo:true,host:true,canAgain:true,handNo:2,
    game:{log:[],turn:1,winner:0,bombs:0,top:Gdy.forms([0])[0],players:[
      {name:'我',hand:[],delta:1,total:-2},{name:'对手',hand:[1],delta:-1,total:2}]}};
  const ctx={state,final,ops,R:Gdy,$:()=>({}),play:{addEventListener(){}},
    ResizeObserver:class{observe(){}},read(){},boot(){},esc:String,btn:String,icon:String};
  const {resultView:render,renderSeat}=vm.runInNewContext(script('cards')+'\nconst C=Cards;\n'+script('table')+'\n({resultView,renderSeat})',{...ctx,Gdy});
  render();
  const first=final.innerHTML;
  assert.ok(first.includes("本局分</span><span>累计分"));
  assert.ok(first.includes("+1</b><b>-2</b>"));
  render();
  assert.equal(final.innerHTML,first);
  for(const [mode,label] of Object.entries({
    bot:'电脑',auto:'托管',offline:'离线待回',offlineAuto:'离线 · 托管',
    takenOver:'已离开 · 电脑接手',expired:'已超时 · 电脑接手'
  })){
    state.seatStates[1]=mode;
    assert.ok(renderSeat(1,'north').includes('class="tag">'+label+'</small>'));
  }
  state.seatStates[1]='takenOver';render();
  assert.ok(final.innerHTML.includes('已离开 · 电脑接手'));
  state.seatStates[1]='left';render();
  assert.ok(final.innerHTML.includes('已离席'));
  assert.ok(!final.innerHTML.includes('电脑接手'));
});
