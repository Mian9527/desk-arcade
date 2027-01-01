'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),{once}=require('node:events');
const WS=require('../release/vendor/ws');
const origin=require('./test-origin.cjs');
async function peer(t){
 const ws=new WS(origin.replace('http:','ws:')+'/cart/play',{origin});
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

test('cart lobby, capacity, map selection, server controls, host migration and seat takeover',async t=>{
 const players=await Promise.all(Array.from({length:9},()=>peer(t)));
 const [a,b,c]=players;
 a.send('create',{name:'车手甲',map:1});const {code}=await a.wait('lobby');
 assert.match(code,/^\d{4}$/);
 const link=await fetch(origin+'/?room='+code);assert.equal(link.url,origin+'/cart/?room='+code);
 a.send('start');await a.wait('error',v=>v.message.includes('还差'));
 b.send('join',{code,name:'车手甲'});await b.wait('error',v=>v.message.includes('同名'));
 for(let i=1;i<8;i++){
  const p=players[i];p.send('join',{code,name:'车手'+i});
  await p.wait('lobby',v=>v.me===i&&v.map===1&&v.names.length===i+1&&v.code===code);
 }
 const extra=players[8];extra.send('join',{code,name:'候补'});
 await extra.wait('error',v=>v.message.includes('坐满'));
 b.send('map',{map:0});b.send('start');a.send('map',{map:2});
 await b.wait('lobby',v=>v.map===2);
 a.send('start');
 const frames=await Promise.all(players.slice(0,8).map(c=>c.wait('frame')));
 assert.deepEqual(frames.map(v=>v.me),[0,1,2,3,4,5,6,7]);
 for(const f of frames){
  assert.deepEqual(f.view,frames[0].view);
  assert.equal(f.view.phase,'countdown');assert.equal(f.view.map,2);
  assert.equal(f.view.cars.length,8);assert.ok(!f.view.cars.some(a=>a.bot));
 }
 extra.send('join',{code,name:'迟到'});await extra.wait('error',v=>v.message.includes('房主'));
 b.send('control',{cmd:{s:13000,rank:1,v:9999,finish:1,gear:'jet',trap:true}});
 const start=await c.wait('frame',f=>f.view.time>.09,5800);
 assert.ok(start.view.cars[1].s<0&&!start.view.cars[1].gear&&!start.view.cars[1].finish);
 const x=start.view.cars[1].x;
 b.send('control',{cmd:{steer:x>0?-1:1}});
 await a.wait('frame',f=>Math.abs(f.view.cars[1].x-x)>1);
 b.send('control',{cmd:{steer:0}});
 a.send('leave');a.ws.close();await once(a.ws,'close');
 const migrated=await b.wait('frame',f=>f.host&&f.view.cars[0].bot);
 assert.equal(migrated.me,1);assert.equal(migrated.view.cars[1].name,'车手1');
 await b.wait('frame',f=>f.view.time>3.3);
 b.send('control',{cmd:{trap:true}});
 await c.wait('frame',f=>f.view.mines.some(a=>a.owner===1));
 for(const p of players.slice(1,8))p.send('leave');
 await Promise.all(players.slice(1,8).map(async p=>{p.ws.close();await once(p.ws,'close')}));
 const res=await fetch(origin+'/?room='+code,{redirect:'manual'});
 assert.notEqual(res.headers.get('location'),'/cart/?room='+code);
});
