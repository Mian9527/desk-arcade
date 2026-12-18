'use strict';
const assert=require('node:assert/strict'),{test}=require('node:test');
const E=require('../release/public/dungeon/engine.js'),D=require('../release/public/dungeon/data.js'),G=E.growth;
function game(){
 const g=E.init(2917542,0,true);E.begin(g,'orbit');return g;
}
function pick(g,id,n){
 g.choices=[id];g.phase='skill';g.points=n;
 return E.choose(g,0);
}
test('100 talents have three distinct working ranks with increasing costs, no duplicate copy',()=>{
 for(const id of Object.keys(D.skills)){
  const g=game(),changes=new Set();
  for(let n=1;n<=3;n++){
   assert.equal(G.price(g,id),n);
   if(n>1){
    assert.ok(pick(g,id,n-1));assert.equal(g.points,n-1);
    assert.equal(g.ability[id],n-1);assert.equal(g.pin,id);
   }
   assert.ok(pick(g,id,n));assert.equal(g.ability[id],n);assert.equal(g.points,0);
   assert.equal(Object.keys(g.ability).length,1);
   changes.add(G.value(g,id));assert.ok(!G.describe(id,n,true).includes('@'));
   const copy=E.restore(E.save(g));assert.ok(copy,id);
   for(let i=0;i<45;i++)E.step(copy,{x:1,dash:i===1});
  }
  assert.equal(changes.size,3,id);assert.ok(!G.eligible(g,id));assert.ok(!pick(g,id,4));
 }
});
test('all attribute choices cost 1 through 5 with diminishing returns and persistent values',()=>{
 for(const id of Object.keys(G.attrs)){
  const g=game();let last=Infinity;
  for(let n=1;n<=5;n++){
   const prev=G.attr(g,id);assert.ok(pick(g,id,n));assert.equal(g.points,0);
   const gain=G.attr(g,id)-prev;assert.ok(gain>0&&gain<=last,id);last=gain;
   assert.equal(E.restore(E.save(g)).stats[id],n);
  }
  assert.ok(!G.eligible(g,id));assert.equal(G.price(g,id),6);
 }
});
test('rank reservations survive reload, may be bought on the next draft and never count twice',()=>{
 let g=game();
 assert.ok(pick(g,'meteor',1));g.p.xp=E.need(g);E.step(g);
 assert.equal(g.choices.filter(k=>G.isAttr(k)).length,2);assert.equal(g.choices.length,4);
 assert.ok(E.choose(g,g.choices.indexOf('meteor')));assert.equal(g.points,1);
 g=E.restore(E.save(g));assert.equal(g.pin,'meteor');g.p.xp=E.need(g);E.step(g);
 assert.equal(g.choices.filter(k=>k==='meteor').length,1);
 assert.ok(E.choose(g,g.choices.indexOf('meteor')));assert.equal(g.points,0);assert.equal(g.ability.meteor,2);
 assert.equal(g.pin,'');g.p.xp=E.need(g);E.step(g);assert.ok(E.choose(g,-1));assert.equal(g.points,1);
});
test('all eight skill slots replace acquisition with upgrades, never remove an existing skill',()=>{
 let g=game();for(const k of Object.keys(D.skills).slice(0,G.limit))assert.ok(pick(g,k,1));
 const known=Object.keys(g.ability);g.p.xp=E.need(g);E.step(g);
 assert.ok(g.choices.every(k=>known.includes(k)||G.isAttr(k)));
 assert.equal(g.choices.filter(k=>G.isAttr(k)).length,2);
 assert.ok(!G.eligible(g,'apex'));assert.deepEqual(Object.keys(g.ability),known);
});
test('experience keeps increasing and repeated growth, crits and attack rates cannot stack indefinitely',()=>{
 const g=game();let prev=0;
 for(let i=1;i<=500;i++){g.p.lv=i;assert.ok(E.need(g)>prev);prev=E.need(g)}
 g.gear={charm:'ruby'};g.ability={force:3,precision:3,swift:3,crit:3,apex:3};
 g.stats={strength:5,agility:5,aim:5};g.power=100;g.haste=100;
 assert.ok(G.damage(g,100)<=1.85);assert.ok(G.weapon(g)<=1.5);
 assert.ok(G.speed(g,100)<=1.92);assert.ok(G.crit(g)<=.4);assert.ok(G.critPower(g)<=2);
 for(let i=0;i<50;i++)G.addLife(g,20);
 assert.equal(g.p.max,196);assert.ok(G.curve(.5,.2,.6)-G.curve(.4,.2,.6)<.1);
});
test('bad point balances, ranks and invalid reserved cards cannot be loaded',()=>{
 const g=game();
 for(const bad of [{points:-1},{points:1.1},{stats:{aim:6}},{pin:'invalid'},{ability:{sniper:4}},{stats:{fake:1}},{choices:['force','force'],phase:'skill'}]){
  assert.equal(E.restore(E.save({...g,...bad})),null);
 }
});
