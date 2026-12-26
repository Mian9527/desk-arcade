
'use strict';
// The server still owns collision, pickup and scoring. Every network frame
// can be decoded in isolation. Only the private rewind preview is sent once.
const EchoNet=(()=>{
 const E=typeof module==='undefined'?TimeEcho:require('./engine.js');
 const ms=1000/E.HZ,scale=x=>Math.round(x*1000);
 const eventKeys=['owner','src','loser','victim','points','kind','loop','angle','echo','x','z','tx','tz','ox','oz'];
 function packEvent(e){
  const a=[e.i,e.t,e.type];
  let mask=0;
  for(let i=0;i<eventKeys.length;i++){
   const val=e[eventKeys[i]];if(val===undefined)continue;
   mask|=1<<i;a.push(i>=9||i===7?scale(val):val);
  }
  a.push(mask);return a;
 }
 function unpackEvent(a){
  const e={i:a[0],t:a[1],type:a[2]},mask=a[a.length-1];
  let k=3;
  for(let i=0;i<eventKeys.length;i++)if(mask&(1<<i)){
   const v=a[k++];e[eventKeys[i]]=i>=9||i===7?v/1000:v;
  }
  return e;
 }
 function pack(s){
  const players=s.players.map(p=>[p.name,+p.bot,p.score,p.rank,p.delta,p.kills,p.cores,p.erased,p.falls,p.echoScore,
   p.gun,p.hp,p.cd,p.dead,+p.used,p.back?[scale(p.back.x),scale(p.back.z)]:null,p.backIn,p.guard,p.speed,p.rapid]);
  // Actor IDs encode the owner in the low two bits. The remaining bits
  // distinguish an original from each recorded loop. Positions are in mm.
  const bodies=s.bodies.map(a=>[a.id,scale(a.x),scale(a.z),scale(a.angle),scale(a.vx),scale(a.vz),a.hp,
   a.gun|(+a.shot<<2)|(+a.warp<<3)|(a.dash<<4)|(a.blink<<8)|(a.shield<<11)]);
  const shots=s.bullets.map(b=>[b.id,b.src,scale(b.x),scale(b.z),scale(b.vx),scale(b.vz),b.gun]);
  return [s.map,s.tick,s.phase,s.frame,s.countdown,s.loop,s.winner,players,bodies,shots,s.core,s.drops,s.events.map(packEvent)];
 }
 function unpack(row){
  const [map,tick,phase,frame,countdown,loop,winner,rows,units,shots,core,drops,fx]=row;
  const players=rows.map((a,id)=>({id,name:a[0],bot:!!a[1],score:a[2],rank:a[3],delta:a[4],kills:a[5],cores:a[6],
   erased:a[7],falls:a[8],echoScore:a[9],gun:a[10],hp:a[11],cd:a[12],dead:a[13],used:!!a[14],
   back:a[15]?{x:a[15][0]/1000,z:a[15][1]/1000}:null,backIn:a[16],guard:a[17],speed:a[18],rapid:a[19]}));
  const bodies=units.map(([id,x,z,angle,vx,vz,hp,f])=>({id,owner:id&3,echo:(id>>2)-1,x:x/1000,z:z/1000,angle:angle/1000,
   vx:vx/1000,vz:vz/1000,hp,max:id<4?100:74,gun:f&3,shot:!!(f&4),warp:!!(f&8),dash:f>>4&15,blink:f>>8&7,shield:f>>11}));
  const bullets=shots.map(([id,src,x,z,vx,vz,gun])=>({id,src,owner:src&3,x:x/1000,z:z/1000,vx:vx/1000,vz:vz/1000,gun}));
  return {map,tick,phase,frame,countdown,loop,winner,players,bodies,bullets,core,drops,events:fx.map(unpackEvent),trails:null};
 }
 function packet(msg,previous){
  const s=unpack(msg.snap);
  if(s.phase==='rewind'){
   s.path=msg.path??(previous?.loop===s.loop?previous.path:null);
   if(msg.last)s.lastRound=unpack(msg.last);
  }
  return s;
 }
 // A snapshot can be used for many animation frames and for the end-game
 // replay. Interpolate into scratch objects; never overwrite recorded poses.
 class Blend{
  constructor(){this.index=new Map();this.units=[];this.shots=[];this.tmp={}}
  move(old,list,out,limit,t){
   const prev=this.index;prev.clear();
   for(const a of old)prev.set(a.id,a);
   for(let i=0;i<list.length;i++){
    const v=list[i],a=prev.get(v.id);
    const p=out[i]??={};Object.assign(p,v);
    if(!a||v.warp||E.sq(a,v)>limit)continue;
    p.x=E.mix(a.x,v.x,t);p.z=E.mix(a.z,v.z,t);
   }
   out.length=list.length;return out;
  }
  // For one late packet only, continue recent motion for at most one tick.
  // Apply the same world bounds as the simulation. Never predict a hit,
  // pickup, teleport, dash start or score, and never touch the source view.
  ahead(a,b,t){
   const tr=E.board(b.map),dt=Math.min(1,t)/E.HZ;
   const result=Object.assign(this.tmp,b);
   const prev=this.index;prev.clear();
   for(const u of a.bodies)prev.set(u.id,u);
   for(let i=0;i<b.bodies.length;i++){
    const v=b.bodies[i],p=this.units[i]??={},old=prev.get(v.id);
    Object.assign(p,v);
    if(!old||v.warp||v.dash===1||E.sq(old,v)>3.8||!Number.isFinite(v.vx+v.vz))continue;
    E.move(tr,p,E.clamp(v.vx*dt,-.47,.47),E.clamp(v.vz*dt,-.47,.47));
   }
   this.units.length=b.bodies.length;result.bodies=this.units;
   for(let i=0;i<b.bullets.length;i++){
    const v=b.bullets[i],p=this.shots[i]??={},dx=v.vx*dt,dz=v.vz*dt;
    const k=E.clip(tr,v.x,v.z,dx,dz,.047);
    Object.assign(p,v);
    p.x=E.clamp(v.x+dx*k,-E.W,E.W);p.z=E.clamp(v.z+dz*k,-E.H,E.H);
   }
   this.shots.length=b.bullets.length;result.bullets=this.shots;
   return result;
  }
  at(a,b,t){
   if(!a||!b||a.loop!==b.loop||a.phase!==b.phase||a.tick>=b.tick||b.tick-a.tick>5||t>=1)return b;
   if(t<=0)return a;
   const result=Object.assign(this.tmp,b);
   result.bodies=this.move(a.bodies,b.bodies,this.units,3.8,t);
   result.bullets=this.move(a.bullets,b.bullets,this.shots,12,t);
   return result;
  }
 }
 // Use the simulation clock instead of restarting a tween on each arrival.
 // A short queue absorbs jitter. A stall cannot advance the simulation.
 class Playout{
  constructor(){this.blend=new Blend();this.reset()}
  reset(){this.frames=[];this.origin=0;this.cursor=-1}
  push(s,t){
   const last=this.frames.at(-1),epoch=t-s.tick*ms;
   if(!last||s.phase!==last.phase||s.loop!==last.loop||s.tick>last.tick+5||Math.abs(epoch-this.origin)>175){
    this.reset();this.origin=epoch;
   }else{
    if(s.tick<last.tick)return;
    if(s.tick===last.tick)this.frames.pop();
    this.origin+=E.clamp(epoch-this.origin,-1.4,.105);
   }
   this.frames.push(s);if(this.frames.length>6)this.frames.shift();
  }
  sample(t){
   const list=this.frames,last=list.at(-1);
   if(!last)return null;
   if(last.phase!=='play'||list.length<2)return last;
   this.cursor=Math.max(this.cursor,Math.min(last.tick+1,(t-this.origin)/ms-1.38));
   while(list.length>2&&list[1].tick<=this.cursor)list.shift();
   const [a,b]=list;
   if(this.cursor>b.tick)return this.blend.ahead(a,b,this.cursor-b.tick);
   return this.blend.at(a,b,(this.cursor-a.tick)/(b.tick-a.tick));
  }
 }
 function sample(tape,frame,blend){
  const i=tape.findIndex(s=>s.frame>=frame);
  if(i<=0)return i===0?tape[0]:tape.at(-1);
  const a=tape[i-1],b=tape[i];
  return blend.at(a,b,(frame-a.frame)/(b.frame-a.frame));
 }
 // Only pair complete rounds on the same match clock. A projectile can
 // score after its shooter disappears, so check the preceding second too.
 function canPair(records,m,me){
  const old=records[m.clone-1],now=records[m.round];
  if(!m.clone||m.clone>m.round||m.src!==4*m.clone+me||!old?.length||!now?.length)return false;
  const map=now[0].map;
  function complete(tape,loop){
   const start=tape[0].tick-tape[0].frame;
   return tape[0].frame<=2&&tape.at(-1).frame===E.LENGTH&&tape.every((s,i)=>
    s.loop===loop&&s.map===map&&s.tick-s.frame===start&&s.players[me]?.id===me&&
    (!i||s.frame>tape[i-1].frame&&s.frame-tape[i-1].frame<=5));
  }
  if(!complete(old,m.clone)||!complete(now,m.round+1)||
   now.at(-1).tick-old.at(-1).tick!==(m.round+1-m.clone)*(E.LENGTH+E.GAP))return false;
  let matches=0;
  for(const s of now){
   if(s.frame>m.frame||s.frame<m.frame-E.HZ)continue;
   const b=s.bodies.find(v=>v.id===m.src),a=old.find(v=>v.frame===s.frame)?.bodies.find(v=>v.id===me);
   if(!a||!b)continue;
   if(a.owner!==me||b.owner!==me||a.echo!==-1||b.echo!==m.clone-1||a.x!==b.x||a.z!==b.z||a.gun!==b.gun)return false;
   matches++;
  }
  return matches>=2;
 }
 function momentsFor(records,me){
  const out=[],seen=new Set();
  for(const [round,tape] of records.entries())for(const s of tape)for(const e of s.events){
   if(e.owner!==me||!e.points||seen.has(e.i))continue;
   seen.add(e.i);
   const frame=s.frame-(s.tick-e.t),clone=e.src>=4?Math.floor(e.src/4):0;
   const who=clone?`第 ${clone} 轮分身`:'本体';
   const reason=e.type==='core'?'夺取核心':e.loser>=4?'打散分身':'击倒对手';
   const m={round,frame,points:e.points,clone,src:e.src,desc:`${who}${reason} +${e.points}`};
   m.paired=e.type==='kill'&&frame>0&&frame<=E.LENGTH&&canPair(records,m,me);
   out.push(m);
  }
  return out;
 }
 return {pack,unpack,packet,Blend,Playout,sample,momentsFor,canPair};
})();
if(typeof module!=='undefined')module.exports=EchoNet;
