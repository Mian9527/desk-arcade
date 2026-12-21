'use strict';
const {roomFace}=require('./online-utils.cjs');
const {sendSharedFrame}=require('./transport.cjs');
const {randomInt}=require('node:crypto');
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
  if(msg.op==='leave'){this.logout(ws);return}
  if(!r&&msg.op==='state'&&typeof msg.active==='boolean'){
    if(msg.active)this.rooms.set(ws,{solo:true,game:{phase:'play'}});
    else this.rooms.delete(ws);
    this.onActivity();return;
  }
  if(!r){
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
   this.rooms.delete(ws);ws.nick=name;ws.face=roomFace(msg.face,r.clients.length);ws.cart=r;r.clients.push(ws);
   this.lobby(r);this.onActivity();return;
  }
  if(msg.op==='control'){
   if(r.game&&r.game.phase!=='end')C.input(r.game,ws.seat,msg.cmd);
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
  r.clients.forEach((c,me)=>send(c,{type:'lobby',code:r.code,names,faces:r.clients.map(c=>c.face),me,map:r.map}));
 }
 frame(r){sendSharedFrame(r,C.view(r.game))}
 step(r){
  const g=r.game;if(!g||g.phase==='end')return;
  const target=Math.min(g.tick+6,Math.floor((performance.now()-r.started)/1000/C.DT)),before=g.tick;
  while(g.tick<target&&g.phase!=='end')C.step(g);
  if(g.phase==='end'){
   clearInterval(r.timer);r.timer=null;this.frame(r);this.onActivity();
  }else if((g.tick>>1)!==(before>>1))this.frame(r);
 }
 logout(ws){
  if(this.rooms.delete(ws)){this.onActivity();return}
  const r=ws.cart;if(!r)return;
  ws.cart=null;r.clients.splice(r.clients.indexOf(ws),1);
  if(!r.clients.length){
   clearInterval(r.timer);this.rooms.delete(r.code);
  }else{
   if(!r.game)this.lobby(r);
   else{
    // Keep the old seat numbers until the next round. An AI fills the vacancy.
    const a=r.game.cars[ws.seat];
    a.bot=true;a.control={steer:0};a.think=0;a.top=41;
    this.frame(r);
   }
  }
  this.onActivity();
 }
 close(){
  for(const room of this.rooms.values())clearInterval(room.timer);
  this.rooms.clear();
 }
}
module.exports={CartRooms};
