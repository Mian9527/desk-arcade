'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {engine}=require('./tatham-harness.cjs'),configs=require('../release/public/tatham/config.js'),L=require('../release/public/tatham/log.js');
module.exports=function suite(id){
 test(id+' 固定题逐手输入至正常通关，再从日志逐步加载到结算',async()=>{
  const e=await engine(id), replay=await engine(id);
  e.newGame(configs[id].levels.easy+'#12345');e.resize(720,720);
  let log=L.create(id,e.save(),{matchId:'win-test',level:'easy',engine:'fixture',now:100});
  // Fixed solution paths for seed 12345, in board coordinates. No solve command during play.
  const paths={
   bridges:'00601 00022 60621 02222 02062 22621 24541 54562 06562',
   net:'003 101 201 303 402 013 023 121 323 421 031 233 333 243 341',
   lightup:'02 06 13 20 24 31 33 40 46 55 62 64',
   galaxies:'14 18 29 34 41 43 45 49 56 58 61 65 69 72 74 81 85 96',
   loopy:'21 61 a1 12 32 52 72 92 b2 43 83 14 b4 45 85 a5 16 36 56 76 27 87 a7 58 b8 29 49 89 a9 1a 7a 2b 4b 6b'
  };
  const unit=e.canvas.width/({net:5,lightup:8,bridges:8,galaxies:14,loopy:12}[id]);
  const px=n=>Math.round((n+(id==='net' ? 0.5 : id==='loopy' ? 0 : id==='galaxies' ? 2 : 1))*unit);
  for(const move of paths[id].split(' ')){
   const [x,y,u,v,count]=Array.from(move,c=>parseInt(c,16)),drag=id==='bridges';
   for(let k=0;k<(drag?count:id==='net'?u:1);k++){
    e.pointer('down',px(x),px(y),0);
    if(drag)e.pointer('move',px(u),px(v),1);
    e.pointer('up',px(drag?u:x),px(drag?v:y),0);e.tick();
    log=L.append(log,{type:'pointer',label:move},e.save(),e.status(),110+log.events.length);
   }
  }
  assert.equal(e.status(),1);assert.equal(log.events.at(-1).result,'won');
  L.validate(log);
  for(let i=0;i<=log.events.length;i++){
   const frame=L.at(log,i);replay.load(frame.save);assert.equal(replay.save(),frame.save);assert.equal(replay.status(),i===log.events.length?1:0);
  }
 });
 test(id+' 上游实际引擎：三档确定性开局、无效操作、鼠标/键盘、撤销和重做',async()=>{
  const e=await engine(id),C=configs[id];
  for(const params of Object.values(C.levels)){
   e.newGame(params+'#12345');const a=e.save();assert.equal(e.status(),0);e.newGame(params+'#12345');assert.equal(e.save(),a);
  }
  e.newGame(C.levels.easy+'#12345');const initial=e.save();
  e.pointer('down',-1000,-1000,0);e.pointer('up',-1000,-1000,0);assert.equal(e.status(),0);assert.equal(e.save(),initial);
  // A real board input must affect at least one legal location.
  let changed=false;
  for(let y=10;y<200&&!changed;y+=10)for(let x=10;x<200&&!changed;x+=10){
   e.pointer('down',x,y,0);e.pointer('up',x,y,0);if(e.save()!==initial)changed=true;
  }
  if(!changed){e.key(39,'ArrowRight','',false,false);e.key(13,'Enter','',false,false);changed=e.save()!==initial;}
  assert.ok(changed,'有效棋盘输入被保留');
  e.load(initial);e.command(9);assert.equal(e.status(),1);const solved=e.save();e.command(7);assert.equal(e.status(),0);e.command(8);assert.equal(e.status(),1);assert.equal(e.save(),solved);
  e.load(initial);e.key(39,'ArrowRight','',false,false);assert.equal(e.status(),0);
  assert.throws(()=>e.newGame('1x0bad'));assert.throws(()=>e.load('broken'));
 });
 test(id+' 完整步骤记录持久化后由全新引擎逐步还原，断步拒绝，新局独立',async()=>{
  const e=await engine(id),C=configs[id];e.newGame(C.levels.easy+'#82736');
  let log=L.create(id,e.save(),{matchId:'test-round',level:'easy',engine:'fixture',now:100});
  for(let y=10;y<200&&!log.events.length;y+=10)for(let x=10;x<200&&!log.events.length;x+=10){
   e.pointer('down',x,y,0);e.pointer('up',x,y,0);
   log=L.append(log,{type:'pointer',x,y,button:0},e.save(),e.status(),120);
  }
  assert.equal(log.events.length,1);
  for(const [type,n] of [['undo',7],['redo',8]]){e.command(n);log=L.append(log,{type},e.save(),e.status(),130+n);}
  assert.equal(log.events.length,3);
  e.command(9);log=L.append(log,{type:'solve'},e.save(),e.status(),150);
  const storage=new Map(),s={getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v)};L.persist(s,log);const loaded=L.read(s,id,'test-round',{engine:'fixture'});
  const replay=await engine(id);
  for(let step=0;step<=loaded.events.length;step++){const frame=L.at(loaded,step);replay.load(frame.save);assert.equal(replay.status(),frame.status);assert.equal(replay.save(),frame.save);}
  assert.equal(L.at(loaded,loaded.events.length).result,'assisted');
  const damaged=structuredClone(loaded);damaged.events[0].seq++;assert.throws(()=>L.validate(damaged));
  const next=L.create(id,loaded.initial.save,{matchId:'next-round',level:'easy',engine:'fixture',now:200});assert.equal(next.events.length,0);assert.ok(loaded.events.length>0);
 });
 test(id+' 已发布引擎与构建清单摘要一致，来源和本地依赖完整',()=>{
  const dir=path.join(__dirname,'../release/public/tatham/vendor'),m=JSON.parse(fs.readFileSync(path.join(dir,'manifest.json')));
  for(const suffix of ['.js','.wasm']){const name=id+suffix;assert.equal(crypto.createHash('sha256').update(fs.readFileSync(path.join(dir,name))).digest('hex'),m.files[name]);}
  assert.equal(m.upstream,'452591b64bd16486d92839bcf2a5be337dd7e54a');assert.ok(fs.existsSync(path.join(dir,'LICENSE')));
 });
};
