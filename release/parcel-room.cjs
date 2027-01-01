'use strict';
const {roomFace}=require('./online-utils.cjs');
const {sendSharedFrame,sendRoom}=require('./transport.cjs');
const {randomInt,randomUUID}=require('node:crypto');
const P=require('./public/parcel/engine.js');
const send=(ws,msg)=>{if(ws.readyState===1)ws.send(JSON.stringify(msg))};
const clean=value=>Array.from(String(value??'').normalize('NFKC').replace(/[\p{Cc}\p{Cf}<>]/gu,'').trim()).slice(0,10).join('');
class ParcelRooms{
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
  let r=ws.parcel;
  if(!msg||typeof msg.op!=='string')return;
  if(msg.op==='leave'){this.logout(ws,true);return}
  if(!r&&msg.op==='state'&&typeof msg.active==='boolean'){
    if(msg.active)this.rooms.set(ws,{solo:true,game:{phase:'play'}});
    else this.rooms.delete(ws);
    this.onActivity();return;
  }
  if(!r){
   if(msg.op==='bind'){
    r=this.rooms.get(String(msg.code));
    const i=r?.clients.findIndex(c=>c.parcelKey===msg.ticket && !!msg.ticket)??-1;
    if(i<0)throw Error('座位已失效，请重新进入房间');
    const old=r.clients[i];
    clearTimeout(old.hold);old.parcel=null;
    this.rooms.delete(ws);
    Object.assign(ws,{parcel:r,nick:old.nick,face:old.face,seat:old.seat,parcelKey:randomUUID()});
    r.clients[i]=ws;
    if(old.readyState===1)old.close?.(4001,'replaced');
    sendRoom(ws,{type:'seat',code:r.code,ticket:ws.parcelKey});
    this.sync(r);this.onActivity();return;
   }
   if(!['create','join'].includes(msg.op))return;
   const name=clean(msg.name);
   if(!name)throw Error('先填一个昵称');
   if(msg.op==='create'){
    r={code:this.code(),clients:[],game:null,map:this.map(msg.map),size:msg.size===4?4:0,turn:0};
    this.rooms.set(r.code,r);
   }else{
    r=this.rooms.get(String(msg.code));
    if(!r)throw Error('没找到这个房间');
    if(r.game)throw Error('请等房主回到房间再加入');
    if(r.pausedAt!=null)throw Error('请等待同事重连');
    if(r.clients.length>=4)throw Error('房间已经坐满了');
    if(r.clients.some(c=>c.nick===name))throw Error('房间里有同名同事，换个昵称试试');
   }
   this.rooms.delete(ws);ws.parcelKey=randomUUID();ws.nick=name;ws.face=roomFace(msg.face,r.clients.length);ws.parcel=r;r.clients.push(ws);
   this.lobby(r);this.onActivity();return;
  }
  if(r.pausedAt!=null)throw Error('对局已暂停，等待同事重连');
  if(msg.op==='control'){
   if(r.game&&r.game.phase!=='end'){
    const error=P.issue(r.game,ws.seat,msg.cmd);
    if(error)throw Error(error);
   }
   return;
  }
  if(r.clients[0]!==ws)return;
  if(msg.op==='again'&&r.game?.phase==='end'){
    r.game=null;
    this.lobby(r);this.onActivity();return;
  }
  if(r.game)return;
  if(msg.op==='map'){r.map=this.map(msg.map);this.lobby(r);return}
  if(msg.op==='size'){r.size=msg.size===4?4:0;this.lobby(r);return}
  if(msg.op==='start'){
    if(r.clients.length<2)throw Error('还差一名同事');
    const names=r.clients.map((c,i)=>{c.seat=i;return c.nick});
    r.game=P.make(randomInt(1,0x100000000),r.map,names,r.size,1);r.turn++;
    r.sentEvents=new WeakMap();r.started=performance.now();this.frame(r);this.onActivity();
    r.timer=setInterval(()=>this.step(r),1000*P.DT);
    r.timer.unref();
  }
 }
 map(id){return Number.isInteger(id)&&P.maps[id]?id:0}
 lobby(r){
  const names=r.clients.map(c=>c.nick);
  r.clients.forEach((c,me)=>sendRoom(c,{type:'lobby',ticket:c.parcelKey,code:r.code,names,faces:r.clients.map(c=>c.face),me,map:r.map,size:r.size}));
 }
 frame(r){sendSharedFrame(r,P.view(r.game))}
 step(r){
  const g=r.game;if(r.pausedAt!=null||!g||g.phase==='end')return;
  const target=Math.min(g.tick+6,Math.floor((performance.now()-r.started)/1000/P.DT)),before=g.tick;
  while(g.tick<target&&g.phase!=='end')P.step(g);
  if(g.phase==='end'){
   clearInterval(r.timer);r.timer=null;this.frame(r);this.onActivity();
  }else if((g.tick>>1)!==(before>>1))this.frame(r);
 }
 sync(r){
  const waiting=r.clients.some(c=>c.hold);
  if(waiting)r.pausedAt??=performance.now();
  else if(r.pausedAt!=null){
   if(r.game)r.started+=performance.now()-r.pausedAt;
   r.pausedAt=null;
  }
  if(r.game)this.frame(r);else this.lobby(r);
  for(const c of r.clients)send(c,{type:'waiting',paused:waiting});
 }
 logout(ws,leave=false){
  if(this.rooms.delete(ws)){this.onActivity();return}
  const r=ws.parcel;if(!r)return;
  ws.parcel=null;
  if(!leave){
   ws.hold=setTimeout(()=>this.remove(r,ws),30000);
   ws.hold.unref?.();
   this.sync(r);this.onActivity();return;
  }
  this.remove(r,ws);
 }
 remove(r,ws){
  const i=r.clients.indexOf(ws);if(i<0)return;
  r.clients.splice(i,1);
  if(!r.clients.length){
   clearInterval(r.timer);this.rooms.delete(r.code);
  }else{
   if(r.game){
    // Keep the old seat numbers until the next round. An AI fills the vacancy.
    const a=r.game.players[ws.seat];
    a.bot=true;a.ai.act=r.game.time+.4;
   }
   this.sync(r);
  }
  this.onActivity();
 }
 close(){
  for(const room of this.rooms.values()){
   clearInterval(room.timer);
   for(const c of room.clients||[])clearTimeout(c.hold);
  }
  this.rooms.clear();
 }
}
module.exports={ParcelRooms};
