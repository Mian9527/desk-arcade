'use strict';
// Server and solo share a 30 Hz clock. Tapes store resolved positions, aim
// and exact shot ticks. A new target cannot redirect a previous run's fire.
const TimeEcho=(()=>{
 const HZ=30,DT=1/HZ,LENGTH=10*HZ,LOOPS=6,PREP=90,GAP=96;
 const W=13,H=7.15,R=.43,DASH=8,DASH_CD=74,BACK=60,SPAWN=32;
 const PI=Math.PI,TAU=PI*2;
 const colors=['#4ce8ff','#ff637c','#ffbc3d','#ac91ff'];
 const levels=['新手','标准','高手'];
 const guns=[
  {name:'脉冲双枪',short:'双枪',delay:7,speed:23,range:22,damage:11,count:1,spread:0,desc:'持续连射，适合边跑边打'},
  {name:'碎星霰弹',short:'霰弹',delay:20,speed:19.5,range:9.6,damage:10,count:5,spread:.149,desc:'一次五发，贴身爆发'},
  {name:'贯时光束',short:'光束',delay:35,speed:0,range:34,damage:31,count:1,spread:0,desc:'瞬间贯穿同一直线上的敌人'}
 ];
 const maps=[
  {name:'日晷天台',walls:[[-5.33,-2.8,1.28,2.72],[5.33,-2.8,1.28,2.72],[-5.33,2.8,1.28,2.72],[5.33,2.8,1.28,2.72],[-8.53,0,2.25,.91],[8.53,0,2.25,.91]]},
  {name:'流光车站',walls:[[-5.7,0,1.02,3.61],[5.7,0,1.02,3.61],[-3.7,-3.87,3.64,.94],[3.7,-3.87,3.64,.94],[-3.7,3.87,3.64,.94],[3.7,3.87,3.64,.94],[-9.43,0,1,.97],[9.43,0,1,.97]]},
  {name:'绯月回廊',walls:[[-2.7,-2.09,2.78,1.1],[2.7,2.09,2.78,1.1],[-2.7,2.09,2.78,1.1],[2.7,-2.09,2.78,1.1],[-7.25,0,1.04,2.53],[7.25,0,1.04,2.53],[-7.25,-4.74,1.05,1.43],[7.25,4.74,1.05,1.43],[-7.25,4.74,1.05,1.43],[7.25,-4.74,1.05,1.43]]}
 ];
 const botNames=['零刻','弧光','暮鸦','星火','希瓦','岚','十七','阿秒'];
 const clamp=(v,l,h)=>Math.min(h,Math.max(l,v)),mix=(a,b,u)=>a+(b-a)*u;
 const sq=(a,b)=>(a.x-b.x)**2+(a.z-b.z)**2;
 const diff=(u,v)=>Math.atan2(Math.sin(v-u),Math.cos(v-u));
 const angle=(a,b)=>Math.atan2(b.z-a.z,b.x-a.x);
 function random(seed){let v=(seed>>>0)||78547;return ()=>{v^=v<<13;v^=v>>>17;v^=v<<5;return (v>>>0)/4294967296}}
 const cache=new Map();
 // Parametric segment against all obstructions, for line-of-sight, weapons and steering.
 function clip(tr,x,z,dx,dz,r=0){
  let end=1;
  for(const b of tr.walls){
   const l=b.l-r,u=b.u+r,f=b.f-r,k=b.k+r;
   if((x<l&&x+dx<l)||(x>u&&x+dx>u)||(z<f&&z+dz<f)||(z>k&&z+dz>k))continue;
   const a=dx===0?-Infinity:((dx>0?l:u)-x)/dx,c=dx===0?Infinity:((dx>0?u:l)-x)/dx;
   const d=dz===0?-Infinity:((dz>0?f:k)-z)/dz,e=dz===0?Infinity:((dz>0?k:f)-z)/dz;
   const near=Math.max(0,a,d),far=Math.min(c,e,end);
   if(near<=far)end=near;
  }
  return end;
 }
 function clear(tr,p,q,r=0){return clip(tr,p.x,p.z,q.x-p.x,q.z-p.z,r)>=.999999}
 function board(id=0){
  if(!Number.isInteger(id)||!maps[id])id=0;
  if(cache.has(id))return cache.get(id);
  const m=maps[id],walls=m.walls.map(([x,z,w,h])=>({x,z,w,h,l:x-w/2,u:x+w/2,f:z-h/2,k:z+h/2}));
  const tr={id,walls,nav:[]};
  for(const b of walls)for(const x of [b.l-R-.16,b.u+R+.16])for(const z of [b.f-R-.16,b.k+R+.16]){
   if(Math.abs(x)<W-R&&Math.abs(z)<H-R&&clip(tr,x,z,0,0,R+.02)===1)tr.nav.push({x,z});
  }
  const n=tr.nav.length;
  tr.cost=tr.nav.map(a=>tr.nav.map(b=>clear(tr,a,b,R+.021)?Math.sqrt(sq(a,b)):Infinity));
  for(let k=0;k<n;k++)for(let i=0;i<n;i++)for(let j=0;j<n;j++)tr.cost[i][j]=Math.min(tr.cost[i][j],tr.cost[i][k]+tr.cost[k][j]);
  cache.set(id,tr);return tr;
 }
 function toward(tr,a,b){
  if(clear(tr,a,b,R-.001))return b;
  return detour(tr,a,b).next;
 }
 function detour(tr,a,b){
  const to=[],from=[];
  for(let i=0;i<tr.nav.length;i++){
   const v=tr.nav[i],ad=sq(a,v);
   if(ad>.045&&clear(tr,a,v,R-.001))from.push([i,Math.sqrt(ad)]);
   if(clear(tr,b,v,R-.001))to.push([i,Math.sqrt(sq(b,v))]);
  }
  let best=Infinity,next=b;
  for(const [i,d] of from)for(const [j,e] of to){
   const val=d+tr.cost[i][j]+e;if(val<best){best=val;next=tr.nav[i]}
  }
  return {next,distance:best};
 }
 function move(tr,a,dx,dz){
  a.x=clamp(a.x+dx,-W+R,W-R);
  for(const b of tr.walls)if(a.x>b.l-R&&a.x<b.u+R&&a.z>b.f-R&&a.z<b.k+R)a.x=dx>0?b.l-R:b.u+R;
  a.z=clamp(a.z+dz,-H+R,H-R);
  for(const b of tr.walls)if(a.x>b.l-R&&a.x<b.u+R&&a.z>b.f-R&&a.z<b.k+R)a.z=dz>0?b.f-R:b.k+R;
 }
 function spawnPoint(id,n){
  if(n===2)return {x:id?10.85:-10.85,z:id?-2.09:2.09};
  if(n===3)return [{x:-4.85,z:5.19},{x:4.85,z:5.19},{x:0,z:-6.36}][id];
  return {x:[-10.52,10.52,10.52,-10.52][id],z:[4.68,-4.68,4.68,-4.68][id]};
 }
 function actor(p,echo=-1){
  const max=echo<0?100:74,v=p.base;
  return {id:p.id+4*(echo+1),owner:p.id,echo,x:v.x,z:v.z,angle:Math.atan2(-v.z,-v.x),
   gun:p.gun,hp:max,max,vx:0,vz:0,up:true,shield:0,guard:0,dash:0,shot:false,warp:false,out:0,
   dx:0,dz:0,hit:new Set(),blink:0};
 }
 const neutral=()=>({x:0,z:0,manual:false,angle:0,dash:false,back:false});
 function make(seed=1,map=0,names=['我'],size=2,level=1){
  const tr=board(map),rng=random(seed),count=Math.min(4,Math.max(2,names.length,size===4?4:2));
  const offset=Math.floor(rng()*botNames.length);
  const players=Array.from({length:count},(_,id)=>({
   id,base:spawnPoint(id,count),bot:!names[id],name:names[id]||botNames[(id+offset)%botNames.length],
   score:0,delta:0,rank:1,kills:0,erased:0,cores:0,echoScore:0,falls:0,gun:0,
   ready:0,cd:0,dead:0,reborn:0,used:false,tape:[],tapes:[],input:neutral(),
   ai:{next:0,gun:0,side:rng()<.5?-1:1,bias:rng(),fire:0,goal:null}
  }));
  const g={seed,rng,tr,map:tr.id,players,level:[0,1,2].includes(level)?level:1,
   phase:'prep',tick:0,loop:1,frame:0,countdown:PREP,bodies:[],bullets:[],seq:0,events:[],core:null,winner:-1};
  arrange(g);return g;
 }
 function emit(g,type,data){g.events.push({i:++g.seq,t:g.tick,type,...data})}

 const items=[
  {id:'guard',name:'护盾',color:'#51dcff',desc:'获得 36 点护甲，先抵消伤害。'},
  {id:'heal',name:'急救',color:'#65f3a5',desc:'恢复 36 点生命，溢出部分转成最多 18 点护甲。'},
  {id:'speed',name:'疾跑',color:'#ffe36a',desc:'刷新冲刺，3 秒内移动加快 32%。'},
  {id:'rapid',name:'连射',color:'#ff8776',desc:'3 秒内射击间隔缩短约 40%。'},
  {id:'pulse',name:'脉冲',color:'#d6a2ff',desc:'清除附近的敌方子弹，短暂无敌 1 秒。'}
 ];
 // A whole circle must fit. Cache the safe areas, not the order of spawns.
 function spawnPool(tr,r){
  const spots=[];
  for(let i=-25;i<=25;i++)for(let j=-16;j<=16;j++){
   const x=i*.35,z=j*.35;
   if(tr.walls.some(b=>(clamp(x,b.l,b.u)-x)**2+(clamp(z,b.f,b.k)-z)**2<(r+.055)**2))continue;
   spots.push({x:Math.round(x*100)/100,z:Math.round(z*100)/100});
  }
  return spots;
 }
 function newPlan(g){
  const tr=g.tr;
  tr.zones??=spawnPool(tr,1.31);tr.supply??=spawnPool(tr,.65);
  // Isolate map randomness from AI decisions and from the order of joins.
  const rand=random((g.seed^Math.imul(g.loop,0x9e3779b1)^Math.imul(g.map+1,0x51ed270b))>>>0);
  for(let i=0;i<4;i++)rand();
  const pick=n=>Math.floor(rand()*n);
  const as=g.players.map(p=>p.base),prev=g.plan?.cores,cores=[],drops=[];
  // Three starts form a triangle. The two lower seats share one side,
  // and the station walls make some short straight lines long detours.
  const triangle=as.length===3;
  function routes(v){
   if(!triangle)return as.map(a=>Math.sqrt(sq(v,a)));
   const cache=tr.triangleRoutes??=new WeakMap();
   if(!cache.has(v))cache.set(v,as.map(a=>clear(tr,a,v,R-.001)?Math.sqrt(sq(a,v)):detour(tr,a,v).distance));
   return cache.get(v);
  }
  const times=[54+pick(19),139+pick(23),222+pick(26)];
  const totals=g.distances??=as.map(()=>0);
  for(let i=0;i<3;i++){
   let best=Infinity,choice=null;
   const last=cores.at(-1)||prev?.at(-1);
   // Shuffle among viable routes. Account for cumulative travel from each
   // spawn so a sequence of draws cannot camp on one side of the arena.
   const start=pick(tr.zones.length);let found=0;
   for(let j=0;j<tr.zones.length&&found<18;j++){
    const v=tr.zones[(start+j*37)%tr.zones.length];
    if(last&&sq(last,v)<3.35**2||cores.some(c=>sq(v,c)<2.86**2))continue;
    if(as.some(a=>sq(v,a)<3.23**2))continue;
    const dist=routes(v);
    const d=dist.map((x,k)=>x+totals[k]);
    const travel=last?Math.sqrt(sq(last,v)):0;
    let cost=(Math.max(...d)-Math.min(...d))*(g.loop>4?.63:.29);
    if(i===0)cost+=(Math.max(...dist)-Math.min(...dist))*.23;
    if(i&&travel>8)cost+=(travel-8)*1.85;
    if(prev&&sq(prev[i],v)<2.2**2)cost+=5;
    cost+=rand()*9;
    if(cost<best){best=cost;choice=v}
    found++;
   }
   const pos=choice||tr.zones.find(v=>as.every(a=>sq(a,v)>10)&&cores.every(c=>sq(c,v)>11));
   const travel=routes(pos);
   for(let j=0;j<as.length;j++)totals[j]+=travel[j];
   cores.push({...pos,index:i,open:times[i],until:i===2?LENGTH:times[i+1]-21});
  }
  const slots=as.length===4?[21+pick(15),111+pick(17),203+pick(18)]:[28+pick(24),157+pick(32)];
  const bag=items.map((_,k)=>k);
  for(const [id,at] of slots.entries()){
   // Shuffle nearby seats separately for early and late supplies. A safe
   // point elsewhere remains eligible if no sampled point fits that seat.
   let favored=-1;
   if(triangle){
    const seats=(g.supplySeats??=[])[id]??=[];
    if(!seats.length)seats.push(0,1,2);
    favored=seats.splice(pick(seats.length),1)[0];
   }
   const ok=v=>as.every(a=>sq(v,a)>2.78**2)&&cores.every(c=>sq(v,c)>2.44**2)&&drops.every(d=>sq(v,d)>3**2);
   let loc=null,best=Infinity;
   for(let j=0;j<56;j++){
    const v=tr.supply[pick(tr.supply.length)];if(!ok(v))continue;
    const imbalance=Math.abs(v.x+drops.reduce((s,p)=>s+p.x,0))+.64*Math.abs(v.z+drops.reduce((s,p)=>s+p.z,0));
    let cost=rand()*8+imbalance*.31+Math.max(0,Math.abs(v.x)-6)*.63;
    if(triangle){
     const dist=routes(v);
     if(dist[favored]>Math.min(...dist)+.001)cost+=32;
    }
    if(cost<best){best=cost;loc=v}
   }
   // Skip an opening heal before anyone has taken damage. The other
   // four kinds retain equal odds.
   let idx=pick(bag.length-(id===0?1:0));
   if(id===0&&idx>=1)idx++;
   const kind=bag.splice(idx,1)[0];
   drops.push({...(loc||tr.supply.find(ok)),kind,id,at,until:Math.min(LENGTH,at+102)});
  }
  return {cores,drops};
 }
 function newCore(g,index){
  const v=g.plan.cores[index];
  return v?{...v,owner:-1,hold:0,contest:false}:null;
 }
 function supply(g){
  for(const v of g.plan.drops)if(v.at===g.frame)g.drops.push(v);
  for(let i=g.drops.length-1;i>=0;i--){
   const d=g.drops[i];
   if(d.until<=g.frame){g.drops.splice(i,1);continue}
   let p=null,dist=.918**2;
   for(const q of g.players){
    const r=sq(q.actor,d);
    if(q.actor.up&&r<dist&&clear(g.tr,q.actor,d)){p=q;dist=r}
   }
   if(!p)continue;
   g.drops.splice(i,1);
   const a=p.actor,key=items[d.kind].id;
   if(key==='heal'){
    const total=a.hp+36;
    a.hp=Math.min(total,a.max);
    a.guard=Math.min(36,a.guard+clamp(total-a.max,0,18));
   }else if(key==='guard')a.guard=36;
   else if(key==='speed'){p.speed=90;p.cd=0}
   else if(key==='rapid'){p.rapid=90;p.ready=Math.min(p.ready,Math.round(guns[p.gun].delay*.6))}
   else if(key==='pulse'){
    g.bullets=g.bullets.filter(b=>b.owner===p.id||sq(b,a)>5.5**2);
    a.shield=Math.max(a.shield,30);
   }
   emit(g,'pickup',{owner:p.id,kind:d.kind,x:a.x,z:a.z});
  }
 }
 function arrange(g){
  g.plan=newPlan(g);g.drops=[];g.bullets=[];g.bodies=[];g.core=newCore(g,0);g.frame=0;
  for(const p of g.players){
   p.speed=p.rapid=p.ready=p.cd=p.dead=p.reborn=0;p.used=false;p.tape=[];p.ai.next=p.ai.fire=0;p.ai.goal=null;
   p.input=neutral();
   if(p.bot)p.gun=(p.id+g.loop-1)%3;
   const a=p.actor=actor(p);g.bodies.push(a);
   for(let i=0;i<p.tapes.length;i++){
    const e=actor(p,i);e.gun=p.tapes[i][0]?.gun??0;g.bodies.push(e);
   }
  }
 }
 function input(g,id,cmd){
  const p=g.players[id];if(!p||g.phase==='end'||p.bot||!cmd||typeof cmd!=='object')return;
  const v=p.input;
  if(Number.isInteger(cmd.gun)&&guns[cmd.gun])p.gun=p.actor.gun=cmd.gun;
  if(!Number.isFinite(cmd.x)||!Number.isFinite(cmd.z))return;
  const n=Math.max(1,Math.hypot(cmd.x,cmd.z));
  v.x=cmd.x/n;v.z=cmd.z/n;
  v.manual=cmd.manual===true&&Number.isFinite(cmd.angle);v.angle=v.manual?cmd.angle%TAU:0;
  if(g.phase==='play'&&!p.dead){
   v.dash=v.dash||cmd.dash===true;v.back=v.back||cmd.back===true;
  }
 }
 function start(g){
  if(g.phase==='end'||g.phase==='play')return;
  g.phase='play';g.countdown=0;
  for(const p of g.players)p.delta=0;
  emit(g,'start',{loop:g.loop});
 }

 function enemy(g,a,visible=true){
  let choice=null,best=Infinity;
  for(const b of g.bodies){
   if(!b.up||b.owner===a.owner||b.shield>0||b.dash>0)continue;
   const d=sq(a,b)*(b.echo<0?.54:1)*(b.hp<19?.7:1);
   if(d<best&&(!visible||clear(g.tr,a,b,.045))){choice=b;best=d}
  }
  return choice;
 }
 function aim(a,b,speed,lead){
  if(!speed)return angle(a,b);
  let t=Math.sqrt(sq(a,b))/speed;
  const dx=b.x-a.x,dz=b.z-a.z;
  for(let i=0;i<2;i++)t=Math.hypot(dx+b.vx*t*lead,dz+b.vz*t*lead)/speed;
  return Math.atan2(dz+b.vz*t*lead,dx+b.vx*t*lead);
 }
 function bot(g,p){
  const a=p.actor,v=p.input,ai=p.ai,r=g.rng,d=g.level,frame=g.frame;
  if(!a.up||frame<ai.next)return;
  ai.next=frame+[8,6,3][d]+Math.floor(r()*3);
  const prey=enemy(g,a),near=prey||enemy(g,a,false);
  const dest=g.core,dist=near?Math.sqrt(sq(a,near)):20;
  if(ai.goal===null||ai.goal!==dest?.index){
   ai.goal=dest?.index??-1;
   ai.seek=r()<[.706,.79,.94][d];
   ai.side=r()<.5?-1:1;
   ai.offset=(r()-.5)*[1.53,1.04,.57][d];
  }
  let gx=0,gz=0;
  const grab=g.drops.find(d=>sq(a,d)<(a.hp<60&&items[d.kind].id==='heal'?16:6.76)&&
   (!dest||sq(a,dest)>2.1)&&clear(g.tr,a,d,R-.001)&&d.until>g.frame+6);
  if(grab){
   gx=grab.x-a.x;gz=grab.z-a.z;
  }else if(dest&&ai.seek){
   const pt=toward(g.tr,a,dest);gx=pt.x-a.x;gz=pt.z-a.z;
   if(pt===dest){
    gx+=ai.offset;gz-=ai.offset*.5;
    if(sq(a,pt)<.63&&dest.open>g.frame){gx=(r()-.5)*.73;gz=(r()-.5)*.73}
   }
  }else if(near){
   const pt=toward(g.tr,a,near);gx=pt.x-a.x;gz=pt.z-a.z;
   if(pt===near&&dist<7.5){
    const m=dist-(ai.bias<.38?2.03:4.95);
    const a0=angle(a,near);
    gx=Math.cos(a0)*m-Math.sin(a0)*ai.side*2.73;
    gz=Math.sin(a0)*m+Math.cos(a0)*ai.side*2.73;
    if(r()<.19)ai.side=-ai.side;
   }
  }
  const reach=Math.hypot(gx,gz),jitter=[.28,.171,.07][d]*(r()-.5),dir=Math.atan2(gz,gx)+jitter;
  const speed=Math.min(1,reach*1.61)*[.81,.908,1][d];
  v.x=Math.cos(dir)*speed;v.z=Math.sin(dir)*speed;
  if(prey&&frame>=ai.fire){
   ai.fire=frame+20+Math.floor(28*r());
   if(r()<[.507,.67,.91][d])p.gun=a.gun=dist<3.12?1:dist>8.91?2:0;
  }
  if(d>0&&!p.cd&&!a.dash){
   for(const bullet of g.bullets){
    if(bullet.owner===p.id||sq(a,bullet)>16)continue;
    const dx=a.x-bullet.x,dz=a.z-bullet.z;
    const approach=dx*bullet.vx+dz*bullet.vz;
    if(approach>0&&Math.abs(dx*bullet.vz-dz*bullet.vx)<11&&r()<[0,.38,.81][d]){
     v.dash=true;if(reach<2){v.x=ai.side*bullet.vz/21;v.z=-ai.side*bullet.vx/21}break;
    }
   }
  }
  if(!p.cd&&((reach>5&&r()<[.115,.175,.39][d])||(dist<1.68&&r()<.52)))v.dash=true;
  if(!p.used&&a.hp<[23,37,50][d]&&p.tape[frame-BACK]?.hp>a.hp+9&&r()<[.29,.57,.92][d])v.back=true;
  ai.error=(r()-.5)*[.383,.21,.061][d];
  ai.hold=r()<[.10,.043,.004][d];
 }
 function backPoint(g,p){
  if(p.used||p.dead||g.frame-p.reborn<BACK)return null;
  const q=p.tape[g.frame-BACK];return q?.up?q:null;
 }
 function advance(g,p){
  const a=p.actor,v=p.input;
  a.shot=a.warp=false;a.blink=Math.max(0,a.blink-1);
  if(p.cd>0)p.cd--;
  if(p.speed)p.speed--;if(p.rapid)p.rapid--;
  if(p.ready>0)p.ready--;
  if(a.shield>0)a.shield--;
  if(a.dash>0)a.dash--;
  if(p.dead>0){
   p.dead--;
   if(!p.dead){
    a.x=p.base.x;a.z=p.base.z;a.up=true;a.hp=a.max;a.shield=24;a.dash=0;
    p.reborn=g.frame;p.ready=0;p.ai.next=0;emit(g,'revive',{owner:p.id,x:a.x,z:a.z});
   }else{v.back=v.dash=false;return}
  }
  if(p.bot)bot(g,p);
  const oldX=a.x,oldZ=a.z;
  const back=v.back&&backPoint(g,p);
  if(back){
   a.x=back.x;a.z=back.z;a.hp=Math.max(a.hp,Math.min(a.hp+36,back.hp));
   p.used=true;a.warp=true;a.dash=0;a.shield=Math.max(a.shield,9);
   emit(g,'back',{owner:p.id,x:a.x,z:a.z,ox:oldX,oz:oldZ});
  }else{
   if(v.dash&&p.cd===0){
    a.dash=DASH;p.cd=DASH_CD;a.hit.clear();
    const dir=Math.hypot(v.x,v.z)>.12?Math.atan2(v.z,v.x):v.manual?v.angle:a.angle;
    a.dx=Math.cos(dir);a.dz=Math.sin(dir);
    emit(g,'dash',{owner:p.id,x:a.x,z:a.z,angle:dir});
   }
   if(a.dash)move(g.tr,a,a.dx*.47,a.dz*.47);
   else{
    const step=6.24*DT*(p.speed?1.32:1);
    move(g.tr,a,v.x*step,v.z*step);
   }
  }
  a.vx=a.warp?0:(a.x-oldX)*HZ;a.vz=a.warp?0:(a.z-oldZ)*HZ;
  v.back=v.dash=false;
 }
 function shoot(g,p){
  const a=p.actor,v=p.input;if(!a.up)return;
  const gun=guns[a.gun],target=v.manual?null:enemy(g,a);
  let fire=v.manual;
  if(v.manual)a.angle=v.angle;
  else if(target){
   const d=Math.sqrt(sq(a,target));
   a.angle=aim(a,target,gun.speed,p.bot?[.45,.64,.87][g.level]:.89)+(p.bot?p.ai.error||0:0);
   fire=d<gun.range+.28&&(!p.bot||!p.ai.hold);
  }else if(Math.hypot(a.vx,a.vz)>.2)a.angle=Math.atan2(a.vz,a.vx);
  if(fire&&!p.ready&&!a.dash&&!a.warp){a.shot=true;p.ready=p.rapid?Math.round(gun.delay*.6):gun.delay}
 }
 function record(p){
  const a=p.actor;
  p.tape.push({x:a.x,z:a.z,angle:a.angle,gun:a.gun,shot:a.shot,dash:a.dash,warp:a.warp,up:a.up,hp:a.hp});
 }
 function replay(g,a){
  const f=g.players[a.owner].tapes[a.echo][g.frame];
  if(!f||a.out>g.frame){a.up=a.shot=false;return}
  if(a.out){a.out=0;a.hp=a.max;emit(g,'reform',{x:f.x,z:f.z,owner:a.owner})}
  const ox=a.x,oz=a.z;
  a.blink=Math.max(0,a.blink-1);
  a.vx=f.warp||!a.up?0:(f.x-a.x)*HZ;a.vz=f.warp||!a.up?0:(f.z-a.z)*HZ;
  a.x=f.x;a.z=f.z;a.angle=f.angle;a.gun=f.gun;a.shot=f.shot;a.up=f.up;a.dash=f.dash;a.warp=f.warp;
  if(a.dash===DASH)a.hit.clear();
  if(a.warp)emit(g,'back',{owner:a.owner,echo:true,x:a.x,z:a.z,ox,oz});
 }
 // Distance along a swept segment at its first contact with a circle.
 function strike(x,z,dx,dz,obj,r){
  const ox=x-obj.x,oz=z-obj.z,c=ox*ox+oz*oz-r*r;
  if(c<=0)return 0;
  const b=ox*dx+oz*dz;if(b>=0)return Infinity;
  const a=dx*dx+dz*dz,d=b*b-a*c;return d<0?Infinity:(-b-Math.sqrt(d))/a;
 }
 function able(a,b){return a.owner!==b.owner&&b.up&&!b.shield&&!b.dash}
 function fire(g,a,hits){
  const k=a.gun,w=guns[k],power=Math.round(w.damage*(a.echo>=0?.365:1));
  if(k===2){
   const dx=Math.cos(a.angle)*w.range,dz=Math.sin(a.angle)*w.range;
   const edge=Math.min(clip(g.tr,a.x,a.z,dx,dz),((dx<0?-W:W)-a.x)/(dx||.00001),((dz<0?-H:H)-a.z)/(dz||.00001));
   for(const b of g.bodies)if(able(a,b)&&strike(a.x,a.z,dx,dz,b,.538)<=edge)hits.push({b,src:a.id,owner:a.owner,power});
   emit(g,'beam',{owner:a.owner,src:a.id,x:a.x,z:a.z,tx:a.x+dx*edge,tz:a.z+dz*edge});
   return;
  }
  for(let i=0;i<w.count;i++){
   const dir=a.angle+(i-(w.count-1)/2)*w.spread,vx=Math.cos(dir)*w.speed,vz=Math.sin(dir)*w.speed;
   g.bullets.push({id:++g.seq,src:a.id,owner:a.owner,x:a.x,z:a.z,vx,vz,power,gun:k,left:w.range});
  }
 }
 function shots(g,hits){
  const keep=[];
  for(const a of g.bullets){
   const w=guns[a.gun],step=Math.min(DT,a.left/w.speed),dx=a.vx*step,dz=a.vz*step;
   const hitWall=clip(g.tr,a.x,a.z,dx,dz,.047);
   let best=hitWall,tgt=null;
   for(const b of g.bodies)if(able(a,b)){
    const t=strike(a.x,a.z,dx,dz,b,.531);if(t<best||t===best&&(!tgt||tgt.echo>=0&&b.echo<0)){best=t;tgt=b}
   }
   a.x+=dx*best;a.z+=dz*best;a.left-=w.speed*step;
   if(tgt)hits.push({b:tgt,src:a.src,owner:a.owner,power:a.power});
   else if(hitWall<1){
    if(a.src<4)emit(g,'chip',{x:a.x,z:a.z,owner:a.owner});
   }else if(a.left>.001&&Math.abs(a.x)<=W&&Math.abs(a.z)<=H)keep.push(a);
  }
  g.bullets=keep;
 }
 function award(g,seat,points,echo){
  const p=g.players[seat];p.score+=points;p.delta+=points;
  if(echo)p.echoScore+=points;
 }
 function combat(g){
  const hits=[];
  for(const a of g.bodies)if(a.up){
   if(a.shot)fire(g,a,hits);
   if(a.dash)for(const b of g.bodies)if(able(a,b)&&!a.hit.has(b.id)&&sq(a,b)<1.27&&clear(g.tr,a,b)){
    hits.push({b,owner:a.owner,src:a.id,power:a.echo<0?19:7});a.hit.add(b.id);
   }
  }
  shots(g,hits);
  // Resolve all actions before awarding knockouts. Opposing shots fired
  // in the same tick can trade, independent of who owns the room.
  for(const {b,src,owner,power} of hits){
   if(!b.up)continue;
   const blocked=Math.min(b.guard,power);
   b.guard-=blocked;b.hp=Math.max(0,b.hp-power+blocked);b.blink=4;
   if(!b.hp){
    b.up=false;const live=b.echo<0;
    if(live){
     const p=g.players[b.owner];p.dead=SPAWN;p.speed=p.rapid=0;p.falls++;p.input.back=p.input.dash=false;
     g.players[owner].kills++;
    }else{b.out=g.frame+60;g.players[owner].erased++}
    const points=live?4:1;award(g,owner,points,src>=4);
    emit(g,'kill',{owner,src,loser:b.id,victim:b.owner,x:b.x,z:b.z,points});
   }
  }
 }
 const CAPTURE=12;
 function capture(g){
  const c=g.core;if(!c)return;
  if(g.frame>=c.until){g.core=newCore(g,c.index+1);return}
  if(g.frame<c.open)return;
  const inside=g.players.filter(p=>p.actor.up&&sq(p.actor,c)<1.31**2);
  c.contest=inside.length>1;
  if(inside.length===1){
   const p=inside[0];
   if(c.owner!==p.id){c.owner=p.id;c.hold=0}
   if(++c.hold>=CAPTURE){
    award(g,p.id,3,false);p.cores++;emit(g,'core',{owner:p.id,x:c.x,z:c.z,points:3});
    g.core=newCore(g,c.index+1);
   }
  }else if(!c.contest){c.hold=0;c.owner=-1}
 }
 function rank(g){
  const order=[...g.players].sort((a,b)=>b.score-a.score||b.kills-a.kills||b.cores-a.cores||a.falls-b.falls||a.id-b.id);
  for(let i=0;i<order.length;i++){
   const p=order[i],b=order[i-1];
   p.rank=b&&p.score===b.score&&p.kills===b.kills&&p.cores===b.cores&&p.falls===b.falls?b.rank:i+1;
  }
  return order;
 }
 function step(g){
  if(g.phase==='end')return;
  g.tick++;
  g.events=g.events.filter(e=>g.tick-e.t<=21);
  if(g.phase!=='play'){
   if(--g.countdown<=0)start(g);
   return;
  }
  for(const a of g.bodies)if(a.echo>=0)replay(g,a);
  for(const p of g.players)advance(g,p);
  supply(g);
  for(const p of g.players){shoot(g,p);record(p)}
  combat(g);capture(g);const order=rank(g);
  if(++g.frame<LENGTH)return;
  for(const p of g.players)p.tapes.push(p.tape);
  if(g.loop===LOOPS){
   g.winner=order[1].rank===1?-1:order[0].id;g.phase='end';return;
  }
  // Preserve the last shot and its points before moving everybody to spawn.
  g.lastRound=view(g);
  g.phase='rewind';g.countdown=GAP;g.loop++;arrange(g);
  emit(g,'rewind',{loop:g.loop});
 }
 const q=n=>Math.round(n*1000)/1000;
 function view(g){
  const past=p=>{const b=backPoint(g,p);return b?{x:q(b.x),z:q(b.z)}:null};
  const trails=g.phase==='rewind'?g.players.map(p=>{
   const frames=p.tapes.at(-1),path=[];
   for(let k=0;k<LENGTH;k+=5){const f=frames[k];path.push(f.up?[q(f.x),q(f.z),f.shot?1:0]:null)}
   return path;
  }):null;
  return {lastRound:trails&&g.countdown>GAP-4?g.lastRound:undefined,map:g.map,tick:g.tick,phase:g.phase,countdown:g.countdown,frame:g.frame,loop:g.loop,winner:g.winner,
   core:g.core?{...g.core}:null,drops:g.drops.slice(),events:g.events.slice(),trails,
   players:g.players.map(p=>({id:p.id,name:p.name,bot:p.bot,score:p.score,rank:p.rank,delta:p.delta,kills:p.kills,cores:p.cores,erased:p.erased,
    falls:p.falls,echoScore:p.echoScore,gun:p.gun,guard:p.actor.guard,speed:p.speed,rapid:p.rapid,hp:p.actor.hp,cd:p.cd,dead:p.dead,used:p.used,back:past(p),backIn:p.dead?BACK:Math.max(0,BACK-g.frame+p.reborn)})),
   bodies:g.bodies.filter(a=>a.up).map(a=>({id:a.id,owner:a.owner,echo:a.echo,x:q(a.x),z:q(a.z),angle:q(a.angle),vx:q(a.vx),vz:q(a.vz),
    hp:a.hp,max:a.max,gun:a.gun,shot:a.shot,dash:a.dash,shield:a.shield,blink:a.blink,warp:a.warp})),
   bullets:g.bullets.map(b=>({id:b.id,owner:b.owner,x:q(b.x),z:q(b.z),vx:q(b.vx),vz:q(b.vz),src:b.src,gun:b.gun}))
  };
 }
 return {HZ,DT,LENGTH,LOOPS,PREP,GAP,W,H,R,DASH,DASH_CD,BACK,SPAWN,CAPTURE,colors,levels,guns,items,maps,board,random,clamp,mix,diff,sq,angle,clip,clear,toward,move,spawnPoint,make,input,step,rank,view};
})();
if(typeof module!=='undefined')module.exports=TimeEcho;
