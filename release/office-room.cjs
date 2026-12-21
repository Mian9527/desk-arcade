'use strict';
const {roomFace}=require('./online-utils.cjs');
const {randomInt}=require('node:crypto');
const O=require('./public/office/logic.js');
const send=(ws,msg)=>{if(ws.readyState===1)ws.send(JSON.stringify(msg))};
const clean=value=>Array.from(String(value??'').normalize('NFKC').replace(/[\p{Cc}\p{Cf}<>]/gu,'').trim()).slice(0,10).join('');
class OfficeRooms{
 constructor(){
  this.rooms=new Map();this.onActivity=()=>{};
  this.busy=code=>this.rooms.has(code);
 }
 code(){
  const start=randomInt(9000);
  for(let i=0;i<9000;i++){
   const code=String(1000+((start+i)%9000));
   if(!this.busy(code))return code;
  }
  throw Error('房间已满');
 }
 message(ws,msg){
  let r=ws.office;
  if(!msg||typeof msg.op!=='string')return;
  if(msg.op==='leave'){this.logout(ws);return}
  if(!r){
   if(!['create','join'].includes(msg.op))return;
   const name=clean(msg.name);
   if(!name)throw Error('先填一个昵称');
   if(msg.op==='create'){
    r={code:this.code(),clients:[],game:null,chief:ws,turn:0};
    this.rooms.set(r.code,r);
   }else{
    r=this.rooms.get(String(msg.code));
    if(!r)throw Error('没找到这个房间');
    if(r.game)throw Error('请等房主回到房间再加入');
    if(r.clients.length>=8)throw Error('房间已经坐满了');
    if(r.clients.some(c=>c.nick===name))throw Error('房间里有同名同事，换个昵称试试');
   }
   ws.nick=name;ws.face=roomFace(msg.face,r.clients.length);ws.office=r;r.clients.push(ws);
   this.lobby(r);this.onActivity();return;
  }
  if(msg.op==='control'){
   if(r.game?.round==='play'){
     O.input(r.game,ws.seat,msg.cmd);
     // A close-range check can end the round immediately, between timer ticks.
     if(r.game.round==='end')this.finish(r);
    }
   return;
  }
  if(r.clients[0]!==ws)return;
  if(msg.op==='again'&&r.game?.round==='end'){
    r.game=null;
    r.chief=r.clients[(r.clients.indexOf(r.chief)+1)%r.clients.length];
    this.lobby(r);this.onActivity();return;
  }
  if(r.game)return;
  if(msg.op==='chief'&&Number.isInteger(msg.index)&&r.clients[msg.index]){
    r.chief=r.clients[msg.index];this.lobby(r);
  }
  if(msg.op==='start'){
    if(r.clients.length<2)throw Error('还差一名同事');
    const roles=r.clients.map((c,i)=>{c.seat=i;return c===r.chief?'chief':'staff'});
    r.game=O.make(randomInt(1,0x100000000),roles);
    r.game.phase='play';r.turn++;
    r.started=performance.now();this.frame(r);this.onActivity();
    r.timer=setInterval(()=>this.step(r),1000*O.DT);
    r.timer.unref();
  }
 }
 lobby(r){
  const names=r.clients.map(c=>c.nick),chief=r.clients.indexOf(r.chief);
  r.clients.forEach((c,me)=>send(c,{type:'lobby',code:r.code,names,faces:r.clients.map(c=>c.face),me,chief}));
 }
 frame(r){
  const g=r.game;
  for(const ws of r.clients){
   if(ws.bufferedAmount>135000&&g.round==='play')continue;
   send(ws,{type:'frame',host:ws===r.clients[0],turn:r.turn,view:O.view(g,ws.seat)});
  }
 }
 finish(r){
  if(r.game.phase==='end')return;
  clearInterval(r.timer);r.timer=null;r.game.phase='end';this.frame(r);this.onActivity();
 }
 step(r){
  const g=r.game;if(!g||g.round!=='play')return;
  const target=Math.min(g.tick+6,Math.floor((performance.now()-r.started)/1000/O.DT)),before=g.tick;
  while(g.tick<target&&g.round==='play')O.step(g);
  if(g.round==='end'){
   this.finish(r);
  }else if((g.tick>>1)!==(before>>1))this.frame(r);
 }
 logout(ws){
  const r=ws.office;if(!r)return;
  ws.office=null;r.clients.splice(r.clients.indexOf(ws),1);
  if(!r.clients.length){
   clearInterval(r.timer);this.rooms.delete(r.code);
  }else{
   if(r.chief===ws)r.chief=r.clients[0];
   if(!r.game)this.lobby(r);
   else{
    // Keep the old seat numbers until the next round. An AI fills the vacancy.
    const a=r.game.actors[r.game.seats[ws.seat]];
    a.seat=-1;a.moveX=a.moveY=0;a.wait=.6;a.watch=-1;a.path=[];
    if(r.game.round==='end')this.frame(r);
   }
  }
  this.onActivity();
 }
 close(){
  for(const room of this.rooms.values())clearInterval(room.timer);
  this.rooms.clear();
 }
}
module.exports={OfficeRooms};
