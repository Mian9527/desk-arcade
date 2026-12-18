'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {Match,makeLot,estimate,GOODS,ROUNDS,START}=require('../release/auction/game.cjs');
const {Tables}=require('../release/auction/table.cjs');
function random(seed=17){
  return ()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296;};
}
const seats=Array.from({length:4},(_,j)=>({name:'玩家'+j,face:j}));
const run=(n=4,seed=19)=>new Match(seats.slice(0,n),n===1,random(seed));
function timeout(g){g.until=Date.now()-1;g.advance(true);}
test('all sites give truthful price intervals and reachable lots',()=>{
  const rng=random(),goods=new Set(),conditions=new Set();
  for(let t=0;t<4000;t++){
    const lot=makeLot(rng,t%8,1+(t%ROUNDS));
    assert.ok(lot.reserve>0&&lot.reserve<START);
    assert.equal(lot.total,lot.crates.reduce((s,c)=>s+c.item.price,0));
    assert.ok(lot.high>lot.total&&lot.low<lot.total);
    assert.equal(new Set(lot.crates.map(c=>c.info.box)).size,3);
    for(const {item,info,possible} of lot.crates){
      assert.ok(item.price>=info.low&&item.price<=info.high);
      assert.ok(info.avg>=info.low&&info.avg<=info.high);
      assert.ok(item.price%10===0&&possible.includes(item.id));
      assert.equal(item.name,GOODS[item.id][0]);
      goods.add(item.id);conditions.add(item.condition);
    }
  }
  assert.equal(goods.size,16);assert.equal(conditions.size,4);
});
test('private appraisal changes only the inspecting bidder and does not disclose hidden prices',()=>{
  let hits=0;
  for(let j=1;j<=200;j++){
    const g=run(4,j*461);
    const u=g.view(0),other=g.view(1),o=u.order,target=g.lot.crates[o.box];
    assert.equal(o.hit,null);
    assert.ok(!u.crates.some(c=>c.item||c.possible));
    const old=u.estimate;
    g.act(0,'inspect',o.box);
    const now=g.view(0);
    const hit=target.item.id===o.id;
    if(hit)hits++;
    assert.equal(now.order.hit,hit);
    assert.equal(now.estimate,old+target.item.price-target.info.avg+(hit?o.bonus:0));
    assert.deepEqual(g.view(1),other);
    assert.throws(()=>g.act(0,'inspect',o.box));
    assert.equal(now.lenses,2);
    g.act(0,'inspect',(o.box+1)%3);
    assert.equal(g.players[0].lenses,1);
    assert.throws(()=>g.act(0,'inspect',(o.box+2)%3));
    assert.equal(g.players[0].lenses,1);
    assert.equal(estimate(g.lot,g.players[0]),g.view(0).estimate);
  }
  assert.ok(hits>65&&hits<135);
});
test('stale or unaffordable offers cannot settle, ties keep the original leader, bonuses reconcile',()=>{
  const g=run(),base=g.lot.reserve;
  for(const bad of [undefined,null,-10,base-10,base+1,3010,'900',NaN,Infinity]){
    assert.throws(()=>g.act(0,'bid',bad));
  }
  g.act(0,'bid',base+20);assert.throws(()=>g.act(0,'bid',0));
  g.act(1,'bid',base+10);g.act(2,'bid',0);g.act(3,'bid',0);
  assert.deepEqual(g.leaders,[0,1]);
  assert.throws(()=>g.act(0,'raise',base+20));
  assert.throws(()=>g.act(1,'guess',1));
  assert.throws(()=>g.act(2,'raise',base+40));
  assert.throws(()=>g.act(3,'guess',-1));
  g.act(1,'raise',base+30);g.act(0,'raise',base+30);
  const best=g.lot.crates.map(c=>c.item.price);
  g.act(2,'guess',best.indexOf(Math.max(...best)));g.act(3,'guess',1);
  assert.equal(g.winner,0);assert.equal(g.players[2].delta,100);
  assert.throws(()=>g.act(1,'sell','risk'));assert.throws(()=>g.act(0,'sell',123));
  const due=g.view(0).safe;
  g.act(0,'sell','safe');
  assert.equal(g.players[0].cash,START+due-base-30);
  assert.throws(()=>g.act(0,'sell','safe'));assert.equal(g.history.length,1);
});
test('all pass, tied high crate values and multi-round timeouts',()=>{
  const g=run();g.lot.crates.forEach(c=>c.item.price=110);
  seats.forEach((_,i)=>g.act(i,'bid',0));
  seats.forEach((_,i)=>g.act(i,'guess',i%3));
  assert.equal(g.winner,null);
  assert.ok(g.players.every(p=>p.cash===START+100));
  for(let i=0;i<30&&g.phase!=='end';i++)timeout(g);
  assert.equal(g.phase,'end');assert.equal(g.history.length,5);
  assert.ok(g.ranked().every(r=>r.place===1));
  const game=run();game.act(0,'bid',game.lot.reserve);timeout(game);timeout(game);
  assert.equal(game.phase,'sale');
  timeout(game);assert.equal(game.phase,'settle');assert.equal(game.result.risk,false);
});
test('solo never races a clock and mixed human and bot games always balance',()=>{
  for(let j=0;j<800;j++){
    const n=j%4+1,g=run(n,j*407+3);
    if(n===1)assert.equal(g.until,0);
    if(n>1&&j%3===0)g.quit(1);
    for(let turn=0;turn<150&&g.phase!=='end';turn++){
      const p=g.players.find(x=>!x.bot&&!x.quit&&!g.view(x.i).players[x.i].done);
      assert.ok(p,'no missing actions or stalled phases');
      if(g.phase==='bid'){
        g.act(p.i,'inspect',p.order.box);
        g.act(p.i,'bid',p.cash>=g.lot.reserve?(turn%7===0?p.cash:g.lot.reserve):0);
      }else if(g.phase==='duel'){
        if(g.leaders.includes(p.i))g.act(p.i,'raise',0);
        else g.act(p.i,'guess',0);
      }else if(g.phase==='sale')g.act(p.i,'sell',turn%2?'risk':'safe');
      else g.act(p.i,'next');
    }
    assert.equal(g.phase,'end');assert.equal(g.history.length,ROUNDS);
    for(const p of g.players){
      assert.ok(p.cash>=0&&p.cash%10===0);
      assert.equal(p.cash,START+g.history.reduce((s,h)=>s+h.delta[p.i],0));
    }
  }
});
test('nickname uniqueness, board separation, lobby host transfer, safe reconnect and stale actions',t=>{
  const tables=new Tables(':memory:');t.after(()=>tables.close());
  const user=i=>{
    const ws={readyState:1,send(){},close(){this.readyState=3;}};
    tables.hello(ws);tables.bind(ws.user,'名字'+i,i);return ws;
  };
  const a=user(0),b=user(1),c=user(2);
  assert.throws(()=>tables.accounts.create('名字１',5));
  assert.throws(()=>tables.accounts.create('坏<名字>',0));
  assert.throws(()=>tables.accounts.create('   ',0));
  tables.open(a.user,false);const r=a.user.room;
  tables.join(b.user,r.code);tables.join(c.user,r.code);
  tables.leave(a.user);assert.equal(r.host,b.user);
  tables.start(b.user);
  tables.message(b,{op:'action',round:1,phase:'bid',action:'inspect',value:0});
  const last=b.user.key;tables.logout(b);
  const back={readyState:1,send(){}};
  tables.hello(back,last);assert.equal(back.user.room,r);
  assert.equal(r.game.view(0).look.length,1);
  assert.throws(()=>tables.message(back,{op:'action',round:0,phase:'bid',action:'bid',value:1000}));
  for(let i=0;i<40&&r.game.phase!=='end';i++)timeout(r.game);
  tables.sync(r);tables.sync(r);
  assert.equal(tables.accounts.leaderboard.all(1).length,0);
  const rows=tables.accounts.leaderboard.all(0);
  assert.equal(rows.length,2);assert.ok(rows.every(p=>p.games===1));
});
