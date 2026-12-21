'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const games=require('../release/online-coop.cjs');
const {settings,act,frame}=require('../release/online-room.cjs');
for(const [id,spec] of Object.entries(games))test(id+' 双人协作通关',t=>{
 const e=require('../release/public/'+id+'/engine.js');
 let original;
 if(['fifteen','klondike'].includes(id)){
  const create=e.create;
  t.mock.method(e,'create',(...args)=>{original=create(...args);return create(...args)});
 }
 const g={driver:spec.create(settings(spec),2),step:0};
 frame(g);
 const play=data=>act(g,g.step%2,data==='.'?{op:'act',index:0}:{op:'answer',data});
 switch(id){
  case 'fifteen':e.plan(original).forEach(play);break;
  case 'hanoi':[[0,2],[0,1],[2,1],[0,2],[1,0],[1,2],[0,2]].forEach(play);break;
  case 'knight':e.quick[0].route.slice(7).forEach(play);break;
  case 'pegs':play([22,24]);break;
  case 'latin':g.frame.board.cells.forEach((v,i,a)=>{if(!v)play([i,45-a.slice(i-i%9,i-i%9+9).reduce((a,b)=>a+b)])});break;
  case 'nonogram':require('../release/public/nonogram/charts.js').catalog[0].solution.forEach((v,i)=>{if(v===1)play([i,v])});break;
  case 'klondike':while(g.phase==='play'&&g.step<500){const {code}=e.hint(original);play(code);assert.ok(e.play(original,code))}break;
  case 'cascade':e.solve(e.make(0)).history.forEach(play);break;
  case 'prism':play(0);break;
  case 'signal':play([12,'1']);break;
  case 'tangram':e.plan(0).forEach(({x,y,r,f},i)=>play([i,x,y,r,!!f,true]));break;
  case 'stack':[[0,0,7,false],[0,0,7,false],[1,1,7,true],'.'].forEach(play);break;
 }
 assert.equal(g.frame.finish,'合作通关！');
});