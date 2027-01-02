'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const T=require('../release/public/rummikub/tutorial.js');
test('星桥教学逐步摆牌、刷新、校验、结业和重学隔离',()=>{
 let l=T.start('a');
 const g=[];
 assert.throws(()=>T.add(l,[[30,34,38]],true));
 assert.throws(()=>T.add(l,[[18,18]],false));
 for(const ids of [[18,20,22],[30,34,38],[14,40,66],[24]]){
  if(ids.length===1)g[0].push(24);else g.push(ids);
  l=T.add(l,g,false);l=JSON.parse(JSON.stringify(l));
  assert.deepEqual(T.restore(l).draft,g);
  l=T.add(l,g,true);
 }
 assert.equal(T.restore(l).step,4);
 assert.equal(T.restore(l,1).step,0);
 assert.equal(T.restore(T.start('b')).step,0);
 assert.throws(()=>T.add(l,g,true));
 l.events.splice(1,1);assert.throws(()=>T.restore(l));
});
