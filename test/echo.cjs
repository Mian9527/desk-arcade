'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),{once}=require('node:events');
const WS=require('../release/vendor/ws'),Net=require('../release/public/echo/net.js');
const origin=require('./test-origin.cjs');
async function peer(t){
 const ws=new WS(origin.replace('http:','ws:')+'/echo/play',{origin});
 t.after(()=>ws.terminate());
 const q=[];let last=null;
 ws.on('message',data=>{const m=JSON.parse(data);if(m.snap){m.view=last=Net.packet(m,last);delete m.snap}q.push(m);if(q.length>180)q.shift()});
 await once(ws,'open');
 return {ws,send:(op,d={})=>ws.send(JSON.stringify({op,wire:2,...d})),async wait(type,ok=()=>true,ms=4000){
   const start=Date.now();
   while(Date.now()-start<ms){
    const i=q.findIndex(v=>v.type===type&&ok(v));
    if(i>=0)return q.splice(i,1)[0];
    await new Promise(resolve=>setTimeout(resolve,14));
   }
   throw Error('Missing '+type+' last packet '+q.at(-1)?.type);
 }};
}


test('四位真人入场、房主权限、服务器判定与分身同步、满员限制与主动离开接管',async t=>{
 const users=await Promise.all(Array.from({length:5},()=>peer(t)));
 const [a,b,c,d,extra]=users;
 a.send('create',{name:'白昼',map:1});const {code}=await a.wait('lobby');
 assert.match(code,/^\d{4}$/);
 const invite=await fetch(origin+'/?room='+code);
 assert.equal(invite.url,origin+'/echo/?room='+code);
 a.send('start');await a.wait('error',v=>v.message.includes('还差'));
 b.send('join',{code,name:'白昼'});await b.wait('error',v=>v.message.includes('同名'));
 for(let i=1;i<4;i++){
  const u=users[i];u.send('join',{code,name:'影子'+i});
  assert.equal((await u.wait('lobby',v=>v.me===i&&v.map===1&&v.code===code)).names.length,i+1);
 }
 extra.send('join',{code,name:'候补'});
 await extra.wait('error',v=>v.message.includes('坐满'));
 b.send('map',{map:0});b.send('start');a.send('map',{map:2});
 await b.wait('lobby',v=>v.map===2);
 a.send('start');
 const frames=await Promise.all(users.slice(0,4).map(c=>c.wait('frame')));
 assert.deepEqual(frames.map(v=>v.me),[0,1,2,3]);
 for(const f of frames){
  assert.deepEqual(f.view,frames[0].view);
  assert.equal(f.view.phase,'prep');assert.equal(f.view.map,2);
  assert.equal(f.view.players.length,4);assert.ok(!f.view.players.some(a=>a.bot));
 }
 extra.send('join',{code,name:'迟到'});await extra.wait('error',v=>v.message.includes('房主'));
 b.send('control',{cmd:{seat:0,x:-900,z:0,gun:2,score:9999,hp:999,used:true,manual:true,angle:Math.PI}});
 c.send('control',{cmd:{x:null,z:'bad',gun:77}});
 const c1=await c.wait('frame',m=>m.view.players[1].gun===2);
 assert.equal(c1.view.players[0].gun,0);
 assert.equal(c1.view.players[1].score,0);
 assert.equal(c1.view.players[1].hp,100);
 assert.equal(c1.view.players[1].used,false);
 assert.equal(c1.view.players[2].gun,0);
 const moving=await b.wait('frame',m=>m.view.phase==='play'&&m.view.frame>=6,6200);
 assert.ok(moving.view.bodies.find(v=>v.id===1).x<10);
 const base=await d.wait('frame',m=>m.view.tick===moving.view.tick);
 assert.deepEqual(base.view,moving.view);
 b.send('control',{cmd:{x:0,z:1,dash:true}});
 await c.wait('frame',f=>f.view.players[1].cd>0);
 await b.wait('frame',f=>!!f.view.players[1].back,6000);
 b.send('control',{cmd:{x:0,z:0,back:true}});
 await b.wait('frame',f=>f.view.players[1].used);
 const start=await c.wait('frame',f=>f.view.phase==='rewind',13500);
 const back=await b.wait('frame',f=>f.view.tick===start.view.tick);
 assert.equal(back.view.loop,2);
 assert.equal(back.view.trails,null);
 assert.equal(back.view.path.length,60);assert.notDeepEqual(start.view.path,back.view.path);
 const play=await b.wait('frame',f=>f.view.loop===2&&f.view.phase==='play'&&f.view.frame>1,6200);
 assert.equal(play.view.players[1].used,false);assert.equal(play.view.bodies.length,8);
 assert.ok(play.view.bodies.find(a=>a.id===5).x<play.view.bodies.find(a=>a.id===1).x);
 a.send('leave');a.ws.close();await once(a.ws,'close');
 const migrated=await b.wait('frame',f=>f.host&&f.view.players[0].bot);
 assert.equal(migrated.me,1);assert.equal(migrated.view.players[1].name,'影子1');
 d.send('again');
 if(process.env.ECHO_FULL==='1'){
  const winner=await b.wait('frame',f=>f.view.phase==='end',80000);
  const twin=await d.wait('frame',f=>f.view.phase==='end');
  assert.deepEqual(winner.view,twin.view);
  assert.equal(twin.view.loop,6);assert.equal(twin.view.frame,300);
  for(const p of twin.view.players)assert.equal(p.score,p.kills*4+p.cores*3+p.erased);
  b.send('again');const lobby=await b.wait('lobby',v=>v.me===0&&v.names.length===3&&v.names[0]==='影子1');
  assert.equal(lobby.code,code);
  b.send('start');const next=await d.wait('frame',v=>v.turn===2);
  assert.equal(next.me,2);assert.equal(next.view.players.length,3);
  assert.ok(next.view.players.every(p=>p.score===0&&!p.bot));
 }
});
test('房间内切换补位、无效房号、等待区接任与真人开局门槛',async t=>{
 const [a,b,c]=await Promise.all([peer(t),peer(t),peer(t)]);
 a.send('create',{name:'<>'});await a.wait('error',v=>v.message.includes('昵称'));
 a.send('create',{name:'清晨',map:999});const {code,map}=await a.wait('lobby');
 assert.equal(map,0);
 c.send('join',{code:'00',name:'未加入'});await c.wait('error',v=>v.message.includes('房间'));
 a.send('size',{size:4});await a.wait('lobby',v=>v.size===4);
 a.send('start');await a.wait('error',v=>v.message.includes('还差'));
 b.send('join',{code,name:'正午'});await b.wait('lobby');
 a.ws.close();await once(a.ws,'close');await b.wait('lobby',m=>m.me===0);
 c.send('join',{code,name:'薄暮'});await c.wait('lobby',m=>m.me===1);
 b.send('start');
 const seats=(await b.wait('frame')).view.players;
 assert.deepEqual(seats.map(p=>p.bot),[false,false,true,true]);
});

test('时间分身断线冻结并恢复原座，拒绝冒名和旧票',async t=>{
 const [a,b,c]=await Promise.all([peer(t),peer(t),peer(t)]);
 a.send('create',{name:'白昼'});
 const {code}=await a.wait('lobby');
 b.send('join',{name:'夜晚',code});await b.wait('lobby');
 a.send('start');
 const {ticket}=await b.wait('ticket');
 await b.wait('frame');
 b.ws.close();await once(b.ws,'close');
 await a.wait('waiting',m=>m.waiting);
 c.send('join',{name:'夜晚',code});await c.wait('error');
 c.send('resume',{code,ticket});
 const f=await c.wait('frame');
 assert.equal(f.me,1);
 assert.equal(f.view.players[1].bot,false);
 await a.wait('waiting',m=>!m.waiting);
 await c.wait('frame',m=>m.view.tick>f.view.tick);
 const d=await peer(t);
 d.send('resume',{code,ticket});await d.wait('error');
 c.send('leave');await a.wait('frame',m=>m.view.players[1].bot);
 a.send('leave');
});
