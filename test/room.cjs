'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const Ws=require('../release/vendor/ws');
const {once}=require('node:events');
const origin=require('./test-origin.cjs');
const stamp=Date.now().toString(36);
const sockets=[];
async function connect(link){
  const ws=new Ws(origin.replace('http:','ws:')+'/arena/play',{origin});
  const a={ws,events:[],user:null,state:null};
  sockets.push(a);
  a.send=(op,data={})=>ws.send(JSON.stringify({op,...data}));
  a.act=(action,value)=>a.send('action',{action,value,phase:a.state.game.phase,round:a.state.game.round});
  a.wait=fn=>new Promise((ok,no)=>{
    const born=Date.now();
    function check(){
      if(fn(a))return ok(a);
      if(Date.now()-born>5600)return no(Error('timeout '+a.state?.game?.round+' '+a.state?.game?.phase+' '+a.events.at(-1)?.type+' '+(a.events.at(-1)?.message||'')));
      setTimeout(check,5);
    }
    check();
  });
  ws.on('message',data=>{
    const e=JSON.parse(data);a.events.push(e);
    if(e.type==='room')a.state=e;
    if(e.type==='user')a.user=e;
  });
  await once(ws,'open');a.send('hello',{link});await a.wait(x=>x.user);
  return a;
}
const all=(clients,fn)=>Promise.all(clients.map(c=>c.wait(fn)));
test('4 pilots, private aim, replay, reconnect and settlement',async t=>{
  t.after(()=>sockets.forEach(s=>s.ws.terminate()));
  const ps=await Promise.all(Array.from({length:5},()=>connect()));
  ps.forEach((c,i)=>c.send('bind',{name:'验'+stamp+i,face:i%4}));
  await all(ps,a=>a.user.bound);
  ps[0].send('create');await ps[0].wait(x=>x.state?.code);
  const code=ps[0].state.code;
  for(let j=1;j<4;j++){ps[j].send('join',{code});await ps[j].wait(a=>a.state?.members.length===j+1);}
  const extra=ps.pop();
  extra.send('join',{code});await extra.wait(x=>x.events.at(-1)?.message==='房间已满');
  ps[0].send('start');await all(ps,x=>x.state?.game?.phase==='aim');
  assert.equal(new Set(ps.map(p=>p.state.game.you)).size,4);
  const starts=c=>c.state.game.players.map(p=>p.x+','+p.y);
  const initial=starts(ps[0]);
  for(const c of ps)assert.deepEqual(starts(c),initial);
  assert.equal(ps[0].state.game.players.filter(p=>p.bot).length,0);
  assert.ok(ps[0].state.game.until>Date.now());
  ps[0].act('shoot',{x:2,y:8});await ps[0].wait(p=>p.events.at(-1)?.type==='error');
  const v={x:.7,y:.1};
  ps[0].act('shoot',v);
  await all(ps,p=>p.state.game.players[0].locked);
  assert.deepEqual(ps[0].state.game.own,v);
  for(const c of ps.slice(1)){
    assert.equal(c.state.game.own,null);assert.equal(c.state.game.replay,null);
    assert.ok(!JSON.stringify(c.state.game).includes(JSON.stringify(v)));
  }
  ps[0].act('brace');await ps[0].wait(p=>p.events.at(-1)?.type==='error');
  const old=ps[0];old.ws.close();await once(old.ws,'close');
  ps[0]=await connect(old.user.link);await ps[0].wait(p=>p.state?.game);
  assert.equal(ps[0].state.code,code);
  assert.deepEqual(ps[0].state.game.own,v);
  for(let round=1;round<=10;round++){
    const g=ps[0].state.game;
    if(g.phase==='end')break;
    assert.equal(g.round,round);assert.equal(g.phase,'aim');
    for(const [i,c] of ps.entries()){
      const p=g.players[i];
      if(!p.hp||p.locked)continue;
      const d=Math.hypot(p.x,p.y);
      c.act('shoot',d?{x:p.x/d,y:p.y/d}:{x:0,y:1});
    }
    await all(ps,a=>a.state.game.phase==='fly');
    const replay=ps[0].state.game.replay;
    assert.ok(replay.frames.length>10);
    if(round===1)assert.deepEqual(replay.aims[0],v);
    for(const c of ps.slice(1))assert.deepEqual(c.state.game.replay,replay);
    await all(ps,a=>a.state.game.phase!=='fly');
  }
  const g=ps[0].state.game;
  assert.equal(g.phase,'end');assert.equal(g.ranked.length,4);
  for(const c of ps){
    assert.deepEqual(c.state.game.ranked,g.ranked);
    c.send('again');
  }
  await all(ps,a=>!a.state.game);
  ps[0].send('start');await all(ps,c=>c.state.game?.phase==='aim');
  const second=starts(ps[0]);
  for(const c of ps)assert.deepEqual(starts(c),second);
  assert.ok(second.every(pos=>!initial.includes(pos)));
  ps[0].send('leave');await ps[1].wait(a=>a.state.host);
  ps[1].send('board',{solo:false});await ps[1].wait(a=>a.events.at(-1)?.type==='board');
  assert.ok(ps[1].events.at(-1).rows.length>=4);
  for(const p of ps.slice(1))p.send('leave');
  await all(ps,a=>a.events.at(-1)?.type==='home');
});
test('live held pull auto-locks after 5 seconds without leaking the vector',async t=>{
  const ps=await Promise.all([connect(),connect()]);
  t.after(()=>ps.forEach(s=>s.ws.terminate()));
  ps.forEach((p,i)=>p.send('bind',{name:'弓'+stamp+i,face:i}));
  await all(ps,x=>x.user.bound);
  const [a,b]=ps;
  a.send('create');await a.wait(x=>x.state?.code);
  b.send('join',{code:a.state.code});await a.wait(x=>x.state.members.length===2);
  a.send('start');await all(ps,x=>x.state?.game?.phase==='aim');
  const from={x:-.47,y:.58},to={x:.63,y:.42},start=Date.now(),count=b.events.length;
  const update=value=>a.send('pull',{value,phase:'aim',round:1});
  update(from);await new Promise(done=>setTimeout(done,380));update(to);
  await new Promise(done=>setTimeout(done,450));
  assert.equal(b.events.length,count);
  await all(ps,x=>x.state.game.players[0].locked);
  const delay=Date.now()-start;
  assert.ok(delay>=4980&&delay<5360,'server lock took '+delay+' ms');
  assert.deepEqual(a.state.game.own,to);assert.equal(b.state.game.own,null);
  a.send('action',{action:'shoot',value:from,phase:'aim',round:1,pulled:true});
  b.act('brace');await all(ps,x=>x.state.game.phase==='fly');
  assert.deepEqual(b.state.game.replay.aims[0],to);
  assert.ok(!a.events.some(e=>e.type==='error'));
  for(const c of ps)c.send('leave');
  await all(ps,a=>a.events.at(-1)?.type==='home');
});
