'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const E=require('../release/public/dungeon/engine.js');
function fresh(){
 const g=E.init(73925);E.begin(g,'sword');
 for(let i=0;i<60;i++)E.step(g,{x:1});
 assert.equal(g.phase,'play');
 return g;
}
test('damaged dog adventure checkpoints never open a broken or unplayable scene',()=>{
 const ok=fresh();assert.ok(E.restore(E.save(ok)));
 for(const changes of [
   {completed:null},{completed:['bad']},{trialOrder:['guard','chase','guard']},{energy:211},
   {energy:null},{ult:{}},{gear:{body:'fang'}},{ability:{giant:-1}},{p:{...ok.p,x:null}},
   {cool:null},{effects:null},{limit:[60]},{shots:[{kind:'arrow'}]},{mobs:[{kind:'slime'}]},
   {route:[]},{boss:'slime'},{trial:{id:'guard',progress:1,points:[]}},
   {phase:'skill',choices:['fire','swift','shield']},{phase:'skill',choices:[]},
   {phase:'chest',choices:['fang','swift','bolt']},
   {phase:'route',choices:[{area:'lake',bonus:'heart',trial:'broken'}]},
   {phase:'skill',choices:['swift','giant','echo'],awaitRoom:{area:'missing'}},
   {phase:'skill',choices:['swift','giant','echo'],awaitRoom:{area:'lake',trial:'bad'}}
 ]){
   assert.equal(E.restore(E.save({...ok,...changes})),null,JSON.stringify(changes));
 }
});
test('a paused dash and live weapon effects replay the same after loading',()=>{
 const g=fresh();E.step(g,{x:1,y:1,dash:true});assert.ok(g.p.dash>0);
 const saved=E.save(g),copy=E.restore(saved);assert.ok(copy);
 for(let i=0;i<440;i++){
   const input={x:Math.cos(i*.02),y:Math.sin(i*.02),cast:true};
   E.step(g,input);E.step(copy,input);
 }
 assert.equal(E.save(copy),E.save(g));
});
