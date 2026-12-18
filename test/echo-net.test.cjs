
'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const E=require('../release/public/echo/engine.js'),N=require('../release/public/echo/net.js');
test('four-player snapshots preserve every body, pickup, trail boundary and score at lower bandwidth',()=>{
 const g=E.make(6251198,1,[],4,1);
 let raw=0,packed=0;
 while(g.phase!=='end'){
  E.step(g);const s=E.view(g);
  const data=N.pack(s),wire=JSON.stringify(data),v=N.unpack(JSON.parse(wire));
  if(s.loop===6&&s.phase==='play'){raw+=JSON.stringify(s).length;packed+=wire.length}
  assert.deepEqual(v.players,s.players);
  assert.deepEqual(v.drops,s.drops);assert.deepEqual(v.core,s.core);
  assert.equal(v.tick,s.tick);assert.equal(v.loop,s.loop);assert.equal(v.frame,s.frame);assert.equal(v.phase,s.phase);
  assert.equal(v.winner,s.winner);assert.equal(v.countdown,s.countdown);
  for(const key of ['bodies','bullets','events']){
   assert.equal(v[key].length,s[key].length);
   v[key].forEach((a,i)=>{
    for(const k in s[key][i]){
     const old=s[key][i][k];if(typeof old==='number')assert.ok(Math.abs(old-a[k])<=.001,`${key}[${i}].${k}`);
     else assert.equal(a[k],old);
    }
   });
  }
 }
 assert.ok(packed/raw<.48,`${packed/raw} bytes per tick, expected below .48 to allow double cadence`);
});
test('four runners with five echoes move smoothly when arrival jitter reaches ±8ms',()=>{
 const stream=new N.Playout(),rng=E.random(71318),packets=[];
 const snapshot=i=>({tick:i,phase:'play',loop:6,frame:i,bullets:[],events:[],bodies:Array.from({length:24},(_,j)=>({id:j,x:i*.066-10,z:5.46,owner:j%4,echo:(j>>2)-1,angle:0,gun:0,hp:74,dash:0,vx:1.98,vz:0}))});
 for(let t=1;t<300;t++)packets.push([Math.ceil(t*1000/E.HZ)+4+rng()*16,snapshot(t)]);
 let x=null,bad=0;const lag=[];
 for(let i=0;i<580;i++){
  const now=4+i*1000/60;
  while(packets.length&&packets[0][0]<=now){
   const [at,s]=packets.shift();stream.push(s,at);
  }
  if(i<24)continue;
  const s=stream.sample(now),p=s.bodies[17].x;
  if(x!==null&&Math.abs((p-x)/.033-1)>.6)bad++;
  lag.push(now-(p+10)/.066*1000/E.HZ);x=p;
 }
 assert.ok(bad<10,`${bad} hitches in 556 frames`);assert.ok(lag.sort((a,b)=>a-b)[528]<80);
});
test('interpolation never mutates recorded frames, bridges a warp or carries actors across rounds',()=>{
 const st=new N.Playout(),s={frame:0,loop:1,tick:1,phase:'play',bodies:[{id:0,x:1,z:1}],bullets:[]};
 const b={...s,tick:2,bodies:[{id:0,x:2,z:1}]};st.push(s,10);st.push(b,44);
 const a=st.sample(70);assert.ok(a.bodies[0].x>1&&a.bodies[0].x<2);
 const c={...b,tick:3,bodies:[{id:0,x:3,z:1,warp:true}]};st.push(c,77);
 assert.ok([2,3].includes(st.sample(96).bodies[0].x));
 const d={...c,loop:2,tick:4,phase:'rewind',bodies:[]};
 st.push(d,111);assert.equal(st.sample(112).bodies.length,0);assert.equal(b.bodies[0].x,2);
 st.reset();assert.equal(st.sample(120),null);
});

test('delayed snapshot does not stop a steady runner or draw them inside a wall',()=>{
 const pipe=new N.Playout(),arr=[];
 for(let i=1;i<75;i++)if(i%13)arr.push([Math.ceil(i*1000/30)+(i*117%16)+3,{map:0,tick:i,phase:'play',loop:6,frame:i,
  bodies:[{id:1,x:-7.6+i*.208,z:-5.11,vx:6.24,vz:0}],bullets:[]}]);
 let x,breaks=0;
 for(let n=0;n<145;n++){
  const t=n*1000/60;
  while(arr.length&&arr[0][0]<=t){
   const [ms,s]=arr.shift();pipe.push(s,ms);
  }
  if(n<12)continue;
  const now=pipe.sample(t).bodies[0].x;
  if(x&&Math.abs((now-x)/.104-1)>.6)breaks++;
  x=now;
 }
 assert.ok(breaks<3,`${breaks} jumps during steady motion`);
 pipe.reset();const tr=E.board(0);
 const actor={id:0,x:tr.walls[0].l-E.R-.02,z:-2.8,vx:6.24,vz:0};
 const s={tick:2,loop:3,map:0,phase:'play',bodies:[actor],bullets:[]};
 pipe.push({...s,tick:1,bodies:[{...actor,x:actor.x-.208}]},34);pipe.push(s,67);
 const comp=pipe.sample(185).bodies[0];
 assert.ok(E.clear(tr,comp,comp,E.R-.0001));assert.ok(comp.x>=actor.x);assert.ok(comp.x-actor.x<=.02001);
});
