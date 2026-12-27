'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),{once}=require('node:events');
const WS=require('../release/vendor/ws');
const origin=require('./test-origin.cjs');
async function peer(t){
 const ws=new WS(origin.replace('http:','ws:')+'/parcel/play',{origin});
 t.after(()=>ws.terminate());
 const q=[];
 ws.on('message',data=>{q.push(JSON.parse(data));if(q.length>100)q.shift()});
 await once(ws,'open');
 return {ws,send:(op,d={})=>ws.send(JSON.stringify({op,...d})),async wait(type,ok=()=>true,ms=4000){
   const start=Date.now();
   while(Date.now()-start<ms){
    const i=q.findIndex(v=>v.type===type&&ok(v));
    if(i>=0)return q.splice(i,1)[0];
    await new Promise(resolve=>setTimeout(resolve,14));
   }
   throw Error('Missing '+type+' last packet '+q.at(-1)?.type);
 }};
}


test('四位真人入场、房主权限、服务器核算、满员限制与主动离席接管',async t=>{
 const users=await Promise.all(Array.from({length:5},()=>peer(t)));
 const [a,b,c,d,extra]=users;
 a.send('create',{name:'邮差甲',map:1});const {code}=await a.wait('lobby');
 assert.match(code,/^\d{4}$/);
 const invite=await fetch(origin+'/?room='+code);
 assert.equal(invite.url,origin+'/parcel/?room='+code);
 a.send('start');await a.wait('error',v=>v.message.includes('还差'));
 b.send('join',{code,name:'邮差甲'});await b.wait('error',v=>v.message.includes('同名'));
 for(let i=1;i<4;i++){
  const u=users[i];u.send('join',{code,name:'快递员'+i});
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
  assert.equal(f.view.phase,'plan');assert.equal(f.view.map,2);
  assert.equal(f.view.players.length,4);assert.ok(!f.view.players.some(a=>a.bot));
 }
 extra.send('join',{code,name:'迟到'});await extra.wait('error',v=>v.message.includes('房主'));
 b.send('control',{cmd:{seat:0,op:'build',slot:7,type:3,cash:99999999,lvl:3}});
 const f=await c.wait('frame',m=>m.view.players[1].towers[7]);
 assert.equal(f.view.players[0].cash,200);
 assert.equal(f.view.players[1].cash,95);assert.equal(f.view.players[1].towers[7].lvl,1);
 b.send('control',{cmd:{op:'build',slot:7,type:1}});await b.wait('error',v=>v.message.includes('已有'));
 b.send('control',{cmd:{op:'post',type:0,to:0}});await b.wait('error',v=>v.message.includes('发车'));
 d.send('control',{cmd:{op:'target',to:2}});
 await c.wait('frame',m=>m.view.players[3].target===2);
 c.send('control',{cmd:{op:'build',type:2,slot:0}});
 c.send('control',{cmd:{op:'build',type:3,slot:3}});
 await c.wait('frame',f=>f.view.players[2].cash===25);
 a.send('leave');a.ws.close();await once(a.ws,'close');
 const migrated=await b.wait('frame',f=>f.host&&f.view.players[0].bot);
 assert.equal(migrated.me,1);assert.equal(migrated.view.players[1].name,'快递员1');
 await d.wait('frame',f=>f.view.phase==='play',18000);
 d.send('control',{cmd:{op:'post',type:1,to:2}});
 const flight=await c.wait('frame',f=>f.view.q.some(a=>a.from===3&&a.to===2&&a.pack===1));
 assert.equal(flight.view.players[3].income,31);
 const boxId=flight.view.q.find(a=>a.from===3&&a.to===2&&a.pack===1).id;
 const refuse={op:'return',boxId,fee:0,cash:999999,pack:0,seat:1};
 c.send('control',{cmd:refuse});
 await c.wait('error',e=>e.message.includes('还差 8 金币'));
 c.send('control',{cmd:{op:'sell',slot:0}});
 const ready=await c.wait('frame',f=>f.view.players[2].cash===77);
 assert.equal(ready.view.players[2].returned,0);
 c.send('control',{cmd:refuse});
 const back=await d.wait('frame',f=>f.view.q.some(a=>a.from===2&&a.to===3&&a.back));
 assert.equal(back.view.players[2].returned,1);
 assert.equal(back.view.players[2].cash,44);
 assert.equal(back.view.players[3].cash,134);
 assert.equal(back.view.events.find(a=>a.type==='return'&&a.seat===2).fee,33);
 b.send('control',{cmd:{op:'post',type:0,to:2}});
 const extraPost=await c.wait('frame',f=>f.view.q.some(a=>a.from===1&&a.to===2&&a.pack===0));
 const nextId=extraPost.view.q.find(a=>a.from===1&&a.to===2&&a.pack===0).id;
 c.send('control',{cmd:refuse});await c.wait('error',e=>e.message.includes('在途包裹已变化'));
 c.send('control',{cmd:{op:'return',boxId:nextId}});
 const twice=await b.wait('frame',f=>f.view.players[2].returned===2);
 assert.equal(twice.view.players[2].cash,23);
 assert.ok(twice.view.q.some(a=>a.id===nextId&&a.back&&a.to===1));
 d.send('control',{cmd:{op:'return'}});await d.wait('error',v=>v.message.includes('没有可拒收'));
 await b.wait('frame',f=>f.view.players[3].enemies.some(m=>m.kind==='tank'&&m.from===2));
 for(const p of users.slice(1,4))p.send('leave');
 await Promise.all(users.slice(1,4).map(async p=>{p.ws.close();await once(p.ws,'close')}));
 const res=await fetch(origin+'/?room='+code,{redirect:'manual'});
 assert.notEqual(res.headers.get('location'),'/parcel/?room='+code);
});
test('两人直连、房主更换、补齐四人和机器人开局',async t=>{
 const [a,b,c]=await Promise.all([peer(t),peer(t),peer(t)]);
 a.send('create',{name:'小林',map:4});const {code,map}=await a.wait('lobby');
 assert.equal(map,0);
 b.send('join',{name:' 小张 ',code});await b.wait('lobby',v=>v.me===1);
 a.send('leave');await b.wait('lobby',v=>v.me===0&&v.names[0]==='小张');
 c.send('join',{name:'小朱',code});await b.wait('lobby',v=>v.names.length===2&&v.size===0);
 b.send('size',{size:4});await c.wait('lobby',v=>v.size===4);
 b.send('start');const f=await c.wait('frame');
 assert.deepEqual(f.view.players.map(p=>p.bot),[false,false,true,true]);
 assert.equal(f.view.players[0].name,'小张');assert.equal(f.view.players[1].name,'小朱');
});
