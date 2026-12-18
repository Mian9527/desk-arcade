'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {Match,locate,cells}=require('../release/game.cjs');
const {Tables}=require('../release/table.cjs');
const members=Array.from({length:4},(_,face)=>({face,name:'角色'+face}));
const rng=(seed)=>()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
const sites=g=>g.players.map(p=>locate(p.x,p.y).id);
const gap=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
test('random opening pads cover the middle ring, leave a clear approach and synchronize across seats',()=>{
  const next=rng(24783),formations=new Set(),hist=members.map(()=>new Map());
  for(let t=0;t<5700;t++){
    const g=new Match(members,false,next),ids=sites(g);
    assert.equal(new Set(ids).size,4);
    formations.add(ids.slice().sort((a,b)=>a-b).join(','));
    assert.equal(g.map.danger.length,5);assert.equal(g.map.posts.length,2);
    assert.equal(g.map.items.length,3);
    assert.ok(g.map.items.some(q=>q.x===0&&q.y===0));
    for(const p of g.players){
      const h=hist[p.i],id=ids[p.i];h.set(id,1+(h.get(id)||0));
      assert.equal(cells[id].ring,2);
      for(const other of g.players)if(p!==other)assert.ok(gap(other,p)>190);
      for(const k of g.map.danger)assert.ok(gap(cells[k],p)>111);
      for(const c of [...g.map.items,...g.map.posts])assert.ok(gap(c,p)>109);
      for(const b of g.map.posts)assert.ok(locate(b.x,b.y).ring>=2);
      if(t<60)assert.deepEqual(g.view(p.i).players.map(q=>locate(q.x,q.y).id),ids);
    }
  }
  assert.equal(formations.size,57);
  for(const h of hist){assert.equal(h.size,12);for(const n of h.values())assert.ok(n>375&&n<575,n)}
});
test('every legal formation has a fresh set of four pads available for rematches',()=>{
  const seen=new Set();
  for(let i=0;i<57;i++){
    const first=new Match(members,false,()=>(i+.5)/57);
    seen.add(sites(first).sort((a,b)=>a-b).join(','));
    const again=new Match(members,false,rng(i+1),first.openingIds);
    assert.ok(sites(again).every(id=>!first.openingIds.includes(id)));
  }
  assert.equal(seen.size,57);
});
test('solo rematch, multiplayer re-open and reconnect use the right starting positions',t=>{
  const room=new Tables(':memory:');t.after(()=>room.close());
  const connect=key=>{const ws={readyState:1,send(){},close(){}};room.hello(ws,key);return ws};
  for(const solo of [false,true]){
    const a=connect(),user=a.user;
    if(!solo)room.bind(user,'玩家甲',1);
    room.open(user,solo);const r=user.room;
    if(!solo){
      const b=connect();room.bind(b.user,'玩家乙',2);room.join(b.user,r.code);room.start(user);
    }
    const old=sites(r.game);
    room.logout(a);const back=connect(user.key);
    assert.deepEqual(sites(back.user.room.game),old);
    r.game.finish();
    for(const u of [...r.members])room.reset(u);
    if(!solo)room.start(back.user);
    assert.ok(sites(r.game).every(id=>!old.includes(id)));
  }
});
