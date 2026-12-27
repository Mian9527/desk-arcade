'use strict';
const {roomFace}=require('./online-utils.cjs');
const {randomInt,randomUUID}=require('node:crypto');
const E=require('./public/echo/engine.js');
const Net=require('./public/echo/net.js');
const send=(ws,msg)=>{if(ws.readyState===1)ws.send(JSON.stringify(msg))};
const clean=value=>Array.from(String(value??'').normalize('NFKC').replace(/[\p{Cc}\p{Cf}<>]/gu,'').trim()).slice(0,10).join('');
class EchoRooms{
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
  let r=ws.echo;
  if(!msg||typeof msg.op!=='string')return;
  if(msg.op==='leave'){this.logout(ws,true);return}
  if(!r&&msg.op==='state'&&typeof msg.active==='boolean'){
    if(msg.active)this.rooms.set(ws,{solo:true,game:{phase:'play'}});
    else this.rooms.delete(ws);
    this.onActivity();return;
  }
  if(!r&&msg.op==='resume'){
   r=this.rooms.get(String(msg.code));
   const i=r?.clients?.findIndex(c=>c.ticket&&c.ticket===msg.ticket),old=r?.clients?.[i];
   if(!old||!r.game||r.game.phase==='end'||old.until<=Date.now())throw Error('回座凭据无效或已过期');
   clearTimeout(old.expiry);old.echo=null;
   this.rooms.delete(ws);
   Object.assign(ws,{echo:r,nick:old.nick,face:old.face,seat:old.seat,compact:msg.wire===2,preview:-1});
   r.clients[i]=ws;
   old.close?.();
   this.issue(ws);this.sync(r);this.onActivity();return;
  }
  if(!r){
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
    if(r.clients.length>=4)throw Error('房间已经坐满了');
    if(r.clients.some(c=>c.nick===name))throw Error('房间里有同名同事，换个昵称试试');
   }
   this.rooms.delete(ws);ws.compact=msg.wire===2;ws.nick=name;ws.face=roomFace(msg.face,r.clients.length);ws.echo=r;r.clients.push(ws);
   this.lobby(r);this.onActivity();return;
  }
  if(msg.op==='control'){
   if(!r.waiting&&r.game&&r.game.phase!=='end'){
    E.input(r.game,ws.seat,msg.cmd);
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
    const names=r.clients.map((c,i)=>{c.seat=i;this.issue(c);return c.nick});
    r.game=E.make(randomInt(1,0x100000000),r.map,names,r.size,1);r.turn++;
    r.started=performance.now();this.frame(r);this.onActivity();
    this.schedule(r);
  }
 }
 map(id){return Number.isInteger(id)&&E.maps[id]?id:0}
 lobby(r){
  const names=r.clients.map(c=>c.nick);
  r.clients.forEach((c,me)=>send(c,{type:'lobby',code:r.code,names,faces:r.clients.map(c=>c.face),me,map:r.map,size:r.size}));
 }
 schedule(r){
  // Always aim at the next simulation tick. A fixed 33 ms interval drifts
  // against a 30 Hz clock and periodically inserts a 66 ms gap.
  const due=r.started+(r.game.tick+1)*1000/E.HZ;
  r.timer=setTimeout(()=>this.step(r),Math.max(1,Math.ceil(due-performance.now())));
  r.timer.unref();
 }
 frame(r){
  const g=r.game,view=E.view(g),paths=view.trails;
  if(paths)view.trails=null;
  // All seats share one serialized world. Only the seat index
  // and its own rewind path vary. No earlier input tape is exposed.
  let common;
  for(const ws of r.clients){
   if(ws.bufferedAmount>48000&&g.phase!=='end'||ws.readyState!==1)continue;
   const host=ws===r.clients[0];
   if(!ws.compact){
    send(ws,{type:'frame',host,me:ws.seat,turn:r.turn,view:paths?{...view,path:paths[ws.seat]}:view});
    continue;
   }
   common??=JSON.stringify(Net.pack(view));
   let extra='';
   if(paths&&ws.preview!==g.loop){
    extra=',"path":'+JSON.stringify(paths[ws.seat])+',"last":'+JSON.stringify(Net.pack(g.lastRound));
    ws.preview=g.loop;
   }else if(!paths)ws.preview=-1;
   ws.send(`{"type":"frame","me":${ws.seat},"host":${host},"turn":${r.turn},"snap":${common}${extra}}`);
  }
 }
 step(r){
  const g=r.game;if(!g||g.phase==='end')return;
  const target=Math.min(g.tick+6,Math.floor((performance.now()-r.started)*E.HZ/1000)),before=g.tick,phase=g.phase;
  while(g.tick<target&&g.phase!=='end')E.step(g);
  if(g.phase==='end'){
   r.timer=null;this.frame(r);this.onActivity();return;
  }
  if(g.tick!==before&&(g.phase==='play'||phase!==g.phase||Math.floor(g.tick/3)!==Math.floor(before/3)))this.frame(r);
  this.schedule(r);
 }
 issue(ws){
  ws.ticket=randomUUID();
  send(ws,{type:'ticket',code:ws.echo.code,ticket:ws.ticket});
 }
 sync(r){
  const waiting=r.clients.some(c=>c.until);
  for(const p of r.game.players)if(!p.bot)p.input={x:0,z:0,manual:false,angle:0,dash:false,back:false};
  if(waiting)clearTimeout(r.timer);
  else if(r.waiting){
   r.started=performance.now()-r.game.tick*1000/E.HZ;
   this.schedule(r);
  }
  r.waiting=waiting;
  this.frame(r);
  for(const c of r.clients)send(c,{type:'waiting',waiting});
 }
 logout(ws,leave=false){
  if(this.rooms.delete(ws)){this.onActivity();return}
  const r=ws.echo;if(!r)return;
  if(!leave&&r.game&&r.game.phase!=='end'){
   ws.echo=null;
   ws.until=Date.now()+30000;
   ws.expiry=setTimeout(()=>this.remove(r,ws),30000);
   ws.expiry.unref();
   this.sync(r);this.onActivity();return;
  }
  ws.echo=null;
  this.remove(r,ws);
 }
 remove(r,ws){
  if(!r.clients.includes(ws))return;
  r.clients.splice(r.clients.indexOf(ws),1);
  if(!r.clients.length||(!ws.until&&r.clients.every(c=>c.until))){
   for(const c of r.clients)clearTimeout(c.expiry);
   clearTimeout(r.timer);this.rooms.delete(r.code);
  }else{
   if(!r.game)this.lobby(r);
   else{
    // Keep the old seat numbers until the next round. An AI fills the vacancy.
    const a=r.game.players[ws.seat];
    a.bot=true;a.ai.next=0;a.ai.goal=null;
    a.input={x:0,z:0,manual:false,angle:0,dash:false,back:false};
    if(r.waiting)this.sync(r);else this.frame(r);
   }
  }
  this.onActivity();
 }
 close(){
  for(const room of this.rooms.values()){
   clearTimeout(room.timer);
   for(const c of room.clients||[])clearTimeout(c.expiry);
  }
  this.rooms.clear();
 }
}
module.exports={EchoRooms};
