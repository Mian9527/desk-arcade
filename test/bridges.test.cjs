'use strict';
require('./tatham-suite.cjs')('bridges');
const test=require('node:test'),assert=require('node:assert/strict');
const {engine}=require('./tatham-harness.cjs');
const L=require('../release/public/tatham/log.js'),frame=require('../release/public/bridges/frame.js');
const {openJournal}=require('../release/journal.cjs');
test('连桥后台按步还原，包含无桥标记、撤销、重做、双桥与结算',async t=>{
 const e=await engine('bridges');
 e.newGame('7x7i30e10m2d0#12345');e.resize(720,720);
 let log=L.create('bridges',e.save(),{matchId:'test-round',level:'easy',engine:'test'});
 const add=type=>{e.tick();log=L.append(log,{type},e.save(),e.status())};
 function drag(b){
  e.pointer('down',90,90,b);e.pointer('move',630,90,1<<b);e.pointer('up',630,90,b);add('pointer');
 }
 drag(2);e.command(7);add('undo');e.command(8);add('redo');drag(2);drag(0);drag(0);
 e.command(9);add('solve');
 const frames=Array.from({length:log.events.length+1},(_,i)=>frame(log,i));
 assert.deepEqual(frames.slice(0,7).map(x=>x.grid[2]),['0','3','0','3','0','1','2']);
 assert.equal(frames.at(-1).status,'assisted');
 const db=openJournal(':memory:','test');t.after(()=>db.close());
 const room={solo:true,game:{}},service={rooms:new Map([[{},room]])};
 db.scan('bridges',service);
 db.bridgeSteps(room,frames.slice(0,4));db.bridgeSteps(room,frames.slice(4));
 const [row]=db.history(new URLSearchParams()).rows;
 assert.equal(row.replay,1);assert.equal(row.result,'已查看答案');
 const data=db.replay({id:row.id,seat:0});
 const packets=data.blocks.flatMap(b=>JSON.parse(require('node:zlib').inflateSync(Buffer.from(b.data,'base64')).toString()));
 assert.deepEqual(packets.map(([,f])=>f),frames.map(f=>({type:'table',...f})));
});
