'use strict';
const {roomFace}=require('./online-utils.cjs');
const {sendSharedFrame,sendRoom}=require('./transport.cjs');
const {randomInt,randomUUID}=require('node:crypto');
const C=require('./public/cart/engine.js');
const send=(ws,msg)=>{if(ws.readyState===1)ws.send(JSON.stringify(msg))};
const clean=value=>Array.from(String(value??'').normalize('NFKC').replace(/[\p{Cc}\p{Cf}<>]/gu,'').trim()).slice(0,10).join('');
class CartRooms{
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
  let r=ws.cart;
  if(!msg||typeof msg.op!=='string')return;
  if(msg.op==='leave'){this.logout(ws,true);return}
  if(!r&&msg.op==='state'&&typeof msg.active==='boolean'){
    if(msg.active)this.rooms.set(ws,{solo:true,game:{phase:'play'}});
    else this.rooms.delete(ws);
    this.onActivity();return;
  }
  if(!r){
   if(msg.op==='resume'){
    r=this.rooms.get(String(msg.code));
    const i=r?.clients.findIndex(c=>typeof msg.ticket==='string'&&c.ticket===msg.ticket);
    if(i==null||i<0)throw Error('座位已失效，请重新加入');
    const old=r.clients[i];
    clearTimeout(old.expiry);
    old.cart=null;
    Object.assign(ws,{cart:r,nick:old.nick,face:old.face,seat:old.seat,ticket:randomUUID()});
    r.clients[i]=ws;this.rooms.delete(ws);
    old.close?.(4001);
    if(r.game){
     r.game.cars[ws.seat].control={steer:0};
     sendRoom(ws,{type:'seat',code:r.code,ticket:ws.ticket});
     this.syncPause(r);this.frame(r);
    }else this.lobby(r);
    this.onActivity();return;
   }
   if(!['create','join'].includes(msg.op))return;
   const name=clean(msg.name);
   if(!name)throw Error('先填一个昵称');
   if(msg.op==='create'){
    r={code:this.code(),clients:[],game:null,map:this.map(msg.map),turn:0};
    this.rooms.set(r.code,r);
   }else{
    r=this.rooms.get(String(msg.code));
    if(!r)throw Error('没找到这个房间');
    if(r.game)throw Error('请等房主回到房间再加入');
    if(r.clients.length>=8)throw Error('房间已经坐满了');
    if(r.clients.some(c=>c.nick===name))throw Error('房间里有同名同事，换个昵称试试');
   }
   this.rooms.delete(ws);ws.ticket=randomUUID();ws.nick=name;ws.face=roomFace(msg.face,r.clients.length);ws.cart=r;r.clients.push(ws);
   this.lobby(r);this.onActivity();return;
  }
  if(msg.op==='control'){
   if(r.pausedAt==null&&r.game&&r.game.phase!=='end')C.input(r.game,ws.seat,msg.cmd);
   return;
  }
  if(r.clients[0]!==ws)return;
  if(msg.op==='again'&&r.game?.phase==='end'){
    r.game=null;
    this.lobby(r);this.onActivity();return;
  }
  if(r.game)return;
  if(msg.op==='map'){r.map=this.map(msg.map);this.lobby(r);return}
  if(msg.op==='start'){
    if(r.clients.some(c=>c.expiry))throw Error('请等待车手重新连接');
    if(r.clients.length<2)throw Error('还差一名同事');
    const names=r.clients.map((c,i)=>{c.seat=i;return c.nick});
    r.game=C.make(randomInt(1,0x100000000),r.map,names);r.turn++;
    r.sentEvents=new WeakMap();r.started=performance.now();this.frame(r);this.onActivity();
    r.timer=setInterval(()=>this.step(r),1000*C.DT);
    r.timer.unref();
  }
 }
 map(id){return Number.isInteger(id)&&C.maps[id]?id:0}
 lobby(r){
  const names=r.clients.map(c=>c.nick);
  r.clients.forEach((c,me)=>sendRoom(c,{type:'lobby',ticket:c.ticket,code:r.code,names,faces:r.clients.map(c=>c.face),me,map:r.map}));
 }
 frame(r){sendSharedFrame(r,C.view(r.game))}
 step(r){
  const g=r.game;if(r.pausedAt!=null||!g||g.phase==='end')return;
  const target=Math.min(g.tick+6,Math.floor((performance.now()-r.started)/1000/C.DT)),before=g.tick;
  while(g.tick<target&&g.phase!=='end')C.step(g);
  if(g.phase==='end'){
   clearInterval(r.timer);r.timer=null;this.frame(r);this.onActivity();
  }else if((g.tick>>1)!==(before>>1))this.frame(r);
 }
 syncPause(r){
  if(!r.game||r.game.phase==='end')return;
  const paused=r.clients.some(c=>c.expiry);
  if(paused){
   r.pausedAt??=performance.now();
   for(const car of r.game.cars)if(!car.bot)car.control={steer:0};
  }else if(r.pausedAt!=null){
   r.started+=performance.now()-r.pausedAt;r.pausedAt=null;
  }
  for(const c of r.clients)send(c,{type:'pause',paused});
 }
 logout(ws,leave=false){
  if(this.rooms.delete(ws)){this.onActivity();return}
  const r=ws.cart;if(!r)return;
  if(!leave){
   const held={cart:r,nick:ws.nick,face:ws.face,seat:ws.seat,ticket:ws.ticket};
   ws.cart=null;r.clients[r.clients.indexOf(ws)]=held;
   held.expiry=setTimeout(()=>this.logout(held,true),30000);
   held.expiry.unref?.();
   this.syncPause(r);this.onActivity();return;
  }
  ws.cart=null;r.clients.splice(r.clients.indexOf(ws),1);
  if(!r.clients.length){
   clearInterval(r.timer);this.rooms.delete(r.code);
  }else{
   if(!r.game)this.lobby(r);
   else{
    // Keep the old seat numbers until the next round. An AI fills the vacancy.
    const a=r.game.cars[ws.seat];
    a.bot=true;a.control={steer:0};a.think=0;a.top=41;
    this.syncPause(r);this.frame(r);
   }
  }
  this.onActivity();
 }
 close(){
  for(const room of this.rooms.values()){
   clearInterval(room.timer);
   for(const c of room.clients||[])clearTimeout(c.expiry);
  }
  this.rooms.clear();
 }
}
module.exports={CartRooms};
