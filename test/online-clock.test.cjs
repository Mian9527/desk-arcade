'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const source=fs.readFileSync(require.resolve('../release/public/online-clock.js'),'utf8');

// Drive the production clock without a DOM. Extra draws between steps model
// cosmetic work that doesn't run at the same time during replay.
function seat(seed){
 const ctx=vm.createContext({location:{hash:'#'+seed},performance:{},document:{},samples:[]});
 vm.runInContext(`
   const window=globalThis;
   function addEventListener(){}
   class Element{}
   ${source}
   function record(ms){
     samples.push([ms,Date.now(),Math.random(),Math.random()]);
     requestAnimationFrame(record);
   }
   requestAnimationFrame(record);
   function extra(){Math.random();Math.random();Math.random()}
 `,ctx);
 return ctx;
}
test('双人协作：帧外随机调用、积压补帧和断线重放不改变局内随机序列',()=>{
 const a=seat(314159),b=seat(314159),replay=seat(314159),other=seat(314160);
 for(let i=2;i<=240;i+=2){
  a.sharedStep(i,[]);
  if(i%12===0){b.extra();b.sharedStep(i,[])}
 }
 replay.sharedStep(240,[]);other.sharedStep(240,[]);
 const data=s=>JSON.stringify(s.samples);
 assert.equal(a.samples.length,240);
 assert.equal(data(a),data(b));
 assert.equal(data(a),data(replay));
 assert.notEqual(a.samples[0][2],other.samples[0][2]);
 assert.equal(new Set(a.samples.flatMap(row=>row.slice(2))).size,480);
});