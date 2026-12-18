'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const Ws=require('../release/vendor/ws');
const {once}=require('node:events');
const origin=require('./test-origin.cjs');
const stamp=Date.now().toString(36);
const sockets=[];
async function connect(key){
  const ws=new Ws(origin.replace('http:','ws:')+'/auction/play',{origin});
  const a={ws,events:[],user:null,state:null};
  sockets.push(a);
  a.send=(op,data={})=>ws.send(JSON.stringify({op,...data}));
  a.act=(action,value)=>a.send('action',{action,value,phase:a.state.game.phase,round:a.state.game.round});
  a.wait=fn=>new Promise((ok,no)=>{
    const born=Date.now();
    function check(){
      if(fn(a))return ok(a);
      if(Date.now()-born>3200)return no(Error('timeout '+a.state?.game?.round+' '+a.state?.game?.phase+' '+a.events.at(-1)?.type+' '+(a.events.at(-1)?.message||'')));
      setTimeout(check,5);
    }
    check();
  });
  ws.on('message',data=>{
    const e=JSON.parse(data);a.events.push(e);
    if(e.type==='room')a.state=e;
    if(e.type==='user')a.user=e;
  });
  await once(ws,'open');a.send('hello',{key});await a.wait(x=>x.user);
  return a;
}
const all=(clients,fn)=>Promise.all(clients.map(c=>c.wait(fn)));
test('4 full seats and 1 extra connection, private appraisals, reconnect, deadlines and settlement',async t=>{
  t.after(()=>sockets.forEach(s=>s.ws.terminate()));
  const ps=await Promise.all(Array.from({length:5},()=>connect()));
  ps.forEach((c,i)=>c.send('bind',{name:'验'+stamp+i,face:i}));
  await all(ps,a=>a.user.bound);
  ps[0].send('create');await ps[0].wait(x=>x.state?.code);
  const code=ps[0].state.code;
  for(let j=1;j<4;j++){ps[j].send('join',{code});await ps[j].wait(a=>a.state?.members.length===j+1);}
  const extra=ps.pop();
  extra.send('join',{code});await extra.wait(x=>x.events.at(-1)?.message==='房间已满');
  ps[0].send('start');await all(ps,x=>x.state?.game?.phase==='bid');
  for(let round=1;round<=5;round++){
    const g=ps[0].state.game;
    assert.equal(g.round,round);
    assert.equal(new Set(ps.map(p=>p.state.game.order.id)).size,4);
    assert.equal(g.players.filter(p=>p.bot).length,0);
    assert.ok(g.until>Date.now());
    const counts=ps.map(c=>c.events.length);
    ps[0].act('inspect',0);
    await ps[0].wait(p=>p.state.game.crates[0].item);
    for(const [i,c] of ps.entries()){
      const s=c.state.game;
      assert.equal(s.you,i);
      if(i>0){assert.equal(c.events.length,counts[i]);assert.equal(s.crates.filter(c=>c.item).length,0);}
      assert.ok(!s.total&&s.order.id!==undefined);
      assert.ok(!JSON.stringify(s).includes('possible'));
    }
    if(round===1){
      const old=ps[0],ticket=old.user.key,price=old.state.game.estimate;
      old.ws.close();await once(old.ws,'close');
      ps[0]=await connect(ticket);await ps[0].wait(p=>p.state?.game);
      assert.equal(ps[0].state.game.estimate,price);
      assert.ok(ps[0].state.game.crates[0].item);
      assert.equal(ps[0].state.code,code);
      ps[0].act('bid',999999);await ps[0].wait(p=>p.events.at(-1)?.type==='error');
    }
    const buyer=(round-1)%4,runner=round%4,lead=ps[buyer];
    lead.act('bid',g.reserve+100);
    await all(ps,p=>p.state.game.players[buyer].done);
    assert.equal(ps[runner].state.game.players[buyer].bid,undefined);
    lead.act('bid',0);await lead.wait(p=>p.events.at(-1)?.type==='error');
    for(const [i,c] of ps.entries())if(i!==buyer)c.act('bid',i===runner?g.reserve+50:0);
    await all(ps,a=>a.state.game.phase==='duel');
    ps[runner].act('raise',g.reserve+110);
    await all(ps,a=>a.state.game.players[runner].done);
    assert.equal(lead.state.game.players[runner].raise,undefined);
    assert.equal(lead.state.game.players[buyer].bid,g.reserve+100);
    for(const [i,c] of ps.entries())if(i!==runner)c.act(i===buyer?'raise':'guess',i===buyer?0:i%3);
    await all(ps,a=>a.state.game.phase==='sale');
    const s=lead.state.game;assert.equal(s.winner,runner);
    assert.equal(s.crates.filter(c=>c.item).length,3);
    const prev=s.players[runner].cash;
    ps[runner].act('sell',round%2?'safe':'risk');
    await all(ps,a=>a.state.game.phase==='settle');
    const end=ps[0].state.game;
    assert.equal(end.players[runner].cash,prev+end.result.sold-end.result.bid);
    if(round%2)assert.equal(s.safe,end.result.sold);
    else assert.ok([s.high,s.low].includes(end.result.sold));
    for(const c of ps){assert.deepEqual(c.state.game.result,end.result);c.act('next');}
    await all(ps,a=>round<5?a.state.game.round===round+1:a.state.game.phase==='end');
  }
  const g=ps[0].state.game;
  assert.equal(g.history.length,5);
  for(const [i,c] of ps.entries()){
    assert.deepEqual(c.state.game.ranked,g.ranked);
    assert.equal(g.players[i].cash,3000+g.history.reduce((s,h)=>s+h.delta[i],0));
    assert.equal(c.events.filter(e=>e.type==='error').length,(i===0?3:1));
    c.send('again');
  }
  await all(ps,a=>!a.state.game);
  ps[0].send('leave');await ps[1].wait(a=>a.state.host);
  ps[1].send('board',{solo:false});await ps[1].wait(a=>a.events.at(-1)?.type==='board');
  assert.ok(ps[1].events.at(-1).rows.length>=4);
  for(const p of ps.slice(1))p.send('leave');
  await all(ps,a=>a.events.at(-1)?.type==='home');
});
