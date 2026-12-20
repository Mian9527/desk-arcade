'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const T=require('../release/public/tenpin/engine.js');
function throwN(s,n){
 let mask=s.rack;
 assert.ok(n<=T.count(mask));
 for(let i=0;i<n;i++)mask&=mask-1;
 assert.equal(T.roll(s,mask),n)
}
function play(ns,mode='tour'){
 const s=T.fresh(mode);
 for(const n of ns)throwN(s,n);
 return s
}
const zero=Array(18).fill(0);
test('延迟计分，连续全中、补中及普通格',()=>{
 const s=play([10,10,7]);
 assert.deepEqual(T.score(s.fs[0]).sums,[27,null,null]);
 throwN(s,3);assert.deepEqual(T.score(s.fs[0]).sums,[27,47,null]);
 throwN(s,4);throwN(s,1);
 assert.deepEqual(T.score(s.fs[0]).sums,[27,47,61,66])
});
test('满分、全补中、全失及终局禁止加投',()=>{
 for(const [ns,total] of [[Array(12).fill(10),300],[Array(21).fill(5),150],[Array(20).fill(0),0]]){
   const s=play(ns);
   assert.equal(s.done,true);assert.equal(T.score(s.fs[0]).total,total);
   assert.equal(T.result(s),total>=120?1:-1);
   assert.throws(()=>T.roll(s,0))
 }
});
test('第十格奖励球的剩瓶、重摆与标记',()=>{
 for(const [balls,total,mark] of [[[10,10,10],30,'X X X'],[[10,0,10],20,'X – /'],[[10,4,5],19,'X 4 5'],[[7,3,10],20,'7 / X'],[[4,5],9,'4 5']]){
   const s=play([...zero,...balls]);
   assert.equal(s.done,true);assert.equal(T.marks(s.fs[0][9]),mark);
   assert.equal(T.score(s.fs[0]).total,total)
 }
 const s=play([...zero,10,4]);
 assert.equal(T.count(s.rack),6);assert.equal(s.done,false);
 assert.throws(()=>T.roll(s,1023));
 assert.deepEqual(T.load(T.save(s)),s)
});
test('双人完成一格才轮换，胜负和平局',()=>{
 for(const diff of [-1,0,1]){
   const s=play(Array(36).fill(0),'duo');
   throwN(s,10);throwN(s,10);assert.equal(s.turn,0);
   throwN(s,5+diff);assert.equal(s.turn,1);
   for(const n of [10,10,5])throwN(s,n);
   assert.equal(T.result(s),diff)
 }
});
test('油区、磨损、力度改变线路，入沟无击倒，连锁能清台',()=>{
 const x=(oil,p,w=0)=>T.simulate(1023,oil,[0,0,4,p],true,w).frames.find(f=>f.y>=22).x;
 assert.ok(x(0,1)>x(2,1));assert.ok(x(1,1)>x(1,3));assert.notEqual(x(1,2),x(1,2,3));
 const g=T.simulate(1023,0,[4,4,4,1]);assert.ok(g.gutter);assert.equal(g.left,1023);
 for(const [o,i] of [0,-.5,-1,-.5].entries()){
   const b=T.simulate(1023,o,[0,i,0,2]);assert.equal(b.left,0);assert.ok(new Set(b.hits).size>3)
 }
});
test('八关均有可操作解，含四关锁定准星，失败后可重开',()=>{
 const moves=[[2.5,0,2],[-2,0,2],[.5,0,2],[-3,0,2],[2,-2,1],[2,-2,2],[-2,4,1],[-3,3,1]];
 moves.forEach(([aim,r,v],i)=>{
   const s=T.fresh('short',i);T.roll(s,s.rack);assert.equal(T.result(s),-1);
   const next=T.fresh('short',i);
   if(i>=4)assert.equal(T.puzzles[i].lock,aim);
   const b=T.simulate(next.rack,next.oil,[0,aim,r,v]);T.roll(next,b.left);assert.equal(T.result(next),1)
 })
});
test('存档只回放合法投球，损坏及越界拒绝',()=>{
 for(const bad of ['{','null','{}','[1,"tour",0,1,[1,2]]','[1,"short",8,1,[]]','[1,"cpu",0,4,[]]','[1,"duo",0,1,[-1]]','[1,"tour",0,1,[0.5]]'])assert.equal(T.load(bad),null);
 const s=play([10,4,5,7],'cpu');
 assert.deepEqual(T.load(T.save(s)),s);assert.equal(T.fresh('cpu').log.length,0)
});
test('三站巡回用实际参数达到目标，电脑对战按球读档直至完成',()=>{
 let seed=51;
 function random(){seed=seed*16807%2147483647;return seed/2147483647}
 for(const i of [0,1,2,3]){
   let s=i===3?T.fresh('cpu'):T.fresh('tour',i);
   while(!s.done){
     assert.ok(s.log.length<42);
     const a=s.turn?T.cpu(s,random):[-1,-.5,0,.5,1].map(x=>[0,x,0,2]).sort((a,b)=>left(a)-left(b))[0];
     function left(move){return T.count(T.simulate(s.rack,s.oil,move,false,T.wear(s)).left)}
     T.roll(s,T.simulate(s.rack,s.oil,a,false,T.wear(s)).left);
     s=T.load(T.save(s))
   }
   for(const f of s.fs)assert.equal(f.length,10);
   if(i<3)assert.equal(T.result(s),1)
 }
});
