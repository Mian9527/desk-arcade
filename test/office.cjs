'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),{once}=require('node:events');
const WS=require('./protocol-peer.cjs');
const origin=require('./test-origin.cjs');
async function peer(t){
 const ws=new WS(origin.replace('http:','ws:')+'/office/play',{origin});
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
test('8 office clients share a room, private roles and actions survive a host disconnect',async t=>{
 const players=await Promise.all(Array.from({length:9},()=>peer(t)));
 const [a,b]=players;
 a.send('create',{name:'熊经理',face:134});const {code,ticket:hostTicket}=await a.wait('lobby');
 assert.match(code,/^\d{4}$/);
 const link=await fetch(origin+'/?room='+code);assert.equal(link.url,origin+'/office/?room='+code);
 a.send('start');await a.wait('error',v=>v.message.includes('还差'));
 b.send('join',{code,name:'熊经理'});await b.wait('error',v=>v.message.includes('同名'));
 for(let i=1;i<8;i++){
  const p=players[i];p.send('join',{code,name:'同事'+i,face:135});
  const view=await p.wait('lobby',v=>v.me===i&&v.names.length===i+1&&v.code===code);
  assert.equal(view.faces[0],134);assert.equal(view.faces[i],i);
 }
 const extra=players[8];extra.send('join',{code,name:'旁听'});
 await extra.wait('error',v=>v.message.includes('坐满'));
 a.send('chief',{index:1});await b.wait('lobby',v=>v.chief===1);
 a.send('start');const frames=await Promise.all(players.slice(0,8).map(c=>c.wait('frame')));
 assert.equal(new Set(frames.map(f=>f.view.id)).size,8);
 assert.equal(frames[1].view.id,0);assert.equal(frames[1].view.total,7);assert.ok(frames.every(e=>e.view.tasks===4));
 assert.equal(frames[1].view.goal,-1);assert.ok(frames[1].view.people.every(actor=>!actor.secret));
 for(const p of frames.filter(f=>f.view.id))assert.ok(p.view.goal>=0);
 const id=frames[2].view.id;players[2].send('control',{cmd:{type:'use'}});
 await players[2].wait('frame',f=>f.view.people[id].acting&&f.view.cd>5);
 const v=await b.wait('frame',f=>f.view.t>.25);assert.ok(!v.view.people[id].acting);
 extra.send('join',{code,name:'临时'});await extra.wait('error',v=>v.message.includes('房主'));
 players[2].send('control',{cmd:{type:'scan'}});
 await b.wait('frame',f=>f.view.t>v.view.t+.12&&f.view.scanCd===0);
 b.send('control',{cmd:{type:'scan'}});
 const scans=await Promise.all(players.slice(0,8).map(c=>c.wait('frame',f=>f.view.scanCd>10&&f.view.scanLeft>0)));
 assert.ok(scans.every(({view})=>view.scanLeft<=2.4&&view.scanCd<=12));
 const before=frames[1].view.people[0];
 b.send('control',{cmd:{type:'axis',x:0,y:-1}});
 await b.wait('frame',f=>f.view.people[0].y<before.y-.42);
 b.send('control',{cmd:{type:'axis',x:0,y:0}});
 a.ws.close();await once(a.ws,'close');
 await b.wait('frame',f=>f.paused);
 extra.send('resume',{code,ticket:hostTicket});
 await extra.wait('frame',f=>f.host&&!f.paused&&f.view.id===frames[0].view.id);
 extra.send('leave');
 await b.wait('frame',f=>f.host===true);
 b.send('leave');b.ws.close();await once(b.ws,'close');
 await players[2].wait('frame',f=>f.host===true&&f.view.auto);
});
