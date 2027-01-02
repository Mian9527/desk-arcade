'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {engine}=require('./tatham-harness.cjs'),L=require('../release/public/tatham/log.js');
const F=require('../release/public/tatham/frames.js'),C=require('../release/public/tatham/config.js');
const {openJournal}=require('../release/journal.cjs');
const {inflateSync}=require('node:zlib');
for(const id of F.games)test(id+' 管理员三档逐步还原，含撤销、重做和结算',async t=>{
 const live=await engine(id),viewer=await engine(id),db=openJournal(':memory:','test');
 t.after(()=>db.close());
 const room={game:{},solo:true};
 db.scan(id,{rooms:new Map([[{},room]])});
 for(const [level,param] of Object.entries(C[id].levels)){
  live.newGame(param+'#82736');live.resize(720,720);
  let log=L.create(id,live.save(),{matchId:'admin-'+level,level,engine:'fixture'});
  const record=type=>{live.tick();log=L.append(log,{type},live.save(),live.status())};
  for(let y=20;y<420&&!log.events.length;y+=10)for(let x=20;x<420&&!log.events.length;x+=10){
   live.pointer('down',x,y,0);live.pointer('up',x,y,0);record('pointer');
  }
  assert.equal(log.events.length,1);
  for(const [key,action] of [[7,'undo'],[8,'redo'],[9,'solve']]){live.command(key);record(action)}
  const frames=Array.from({length:log.events.length+1},(_,i)=>F.project(log,i));
  assert.equal(frames.length,5);
  for(const frame of frames)assert.ok(F.valid(id,frame),JSON.stringify(frame));
  db.bridgeSteps(room,frames.slice(0,2));db.bridgeSteps(room,frames.slice(2));
  const row=db.history(new URLSearchParams()).rows[0];
  assert.equal(row.replay,1);assert.equal(row.result,'已查看答案');
  const data=db.replay({id:row.id,seat:0});
  const packets=data.blocks.flatMap(b=>JSON.parse(inflateSync(Buffer.from(b.data,'base64')).toString()));
  assert.equal(packets.length,5);
  viewer.newGame(param+'#'+packets[0][1].seed);
  const base=viewer.save();
  for(const i of [0,1,2,3,4,3,0]){
   const f=packets[i][1];
   F.restore(viewer,base,f.moves);
   assert.equal(viewer.status(),L.at(log,i).status);
   const expected=L.at(log,i).save;
   assert.equal(viewer.save().match(/^DESC.+/m)[0],expected.match(/^DESC.+/m)[0]);
   assert.deepEqual(viewer.save().match(/^(MOVE|SOLVE).+/gm)||[],(expected.match(/^(MOVE|SOLVE).+/gm)||[]).slice(0,frames[i].pos));
  }
 }
});

test('对称分区保留取消归属标记及答案中的清除动作',()=>{
 const f={seed:'12345',level:'easy',seq:2,pos:2};
 for(const move of ['U9,5','A1,5,1,4','S;E1,2;U1,7;E3,4'])assert.ok(F.valid('galaxies',{...f,move}));
});
