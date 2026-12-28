'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {openJournal}=require('../release/journal.cjs');
const {OnlineRooms}=require('../release/online-room.cjs');
const specs=require('../release/online-games.cjs');
const {DatabaseSync}=require('node:sqlite');
const {readReplay}=require('../release/seat-replay.cjs');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
function fixture(t){
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'seat-replay-')),file=path.join(dir,'history.sqlite');
  const j=openJournal(file,'test');
  t.after(()=>{j.close();fs.rmSync(dir,{recursive:true,force:true})});
  return {j,file};
}
function unpack(rows){
  return rows.flatMap(block=>JSON.parse(require('node:zlib').inflateSync(Buffer.from(block.data,'base64'))));
}
test('expired sessions leave no orphan blocks while active recordings remain private',()=>{
  const db=new DatabaseSync(':memory:'),{openReplay}=require('../release/seat-replay.cjs');
  try{
    db.exec('CREATE TABLE events(session TEXT,event TEXT)');
    const archive=openReplay(db);
    for(const id of ['expired','active']){
      const s={name:'gomoku',id};
      archive.append(s,0,{type:'room',me:0,game:{step:1}},{});
      if(id==='expired')archive.finish(s);
      archive.flush();
    }
    archive.prune();
    assert.deepEqual(db.prepare('SELECT session FROM replay_blocks').all().map(r=>r.session),['active']);
    assert.equal(db.prepare('SELECT count(*) n FROM replay_tracks').get().n,0);
    assert.equal(readReplay(db,{id:'active'}),null);
  }finally{db.close()}
});
test('ordinary seat recordings survive interruption as fragments without private actions',()=>{
  const db=new DatabaseSync(':memory:'),{openReplay}=require('../release/seat-replay.cjs');
  try{
    const archive=openReplay(db),s={name:'gomoku',id:'fragment'};
    archive.append(s,0,{type:'room',me:0,game:{step:1}},{});
    archive.step({id:s.id,seq:1,at:0,secret:'private'});
    archive.flush();
    assert.equal(readReplay(db,{id:s.id}),null);
    openReplay(db);
    assert.equal(readReplay(db,{id:s.id}).complete,false);
    assert.deepEqual(readReplay(db,{id:s.id}).seats,[0]);
    assert.equal(readReplay(db,{id:s.id,seat:-1}),null);
    assert.equal(unpack(readReplay(db,{id:s.id,seat:0}).blocks)[0][1].game.step,1);
  }finally{db.close()}
});
test('pawpark keeps public action keys while removing socket credentials',t=>{
  const {j}=fixture(t),svc=new OnlineRooms('pawpark',specs.pawpark);
  svc.onActivity=()=>j.scan('pawpark',svc);
  const peer=()=>{const ws={service:'pawpark',readyState:1,send(){}};j.observe(ws,svc);return ws};
  const a=peer(),b=peer();
  svc.message(a,{op:'create',name:'甲'});
  svc.message(b,{op:'join',name:'乙',code:a.cabinet.code});
  svc.message(a,{op:'start'});
  const {id}=j.history(new URLSearchParams()).rows[0];
  const tiles=a.cabinet.game.frame.view(0).park.tiles.map(t=>t.key);
  a.send(JSON.stringify({type:'room',me:0,key:'private',game:{park:{event:{key:'walk'},key:'private'}}}));
  svc.close();j.scan('pawpark',svc);
  const rows=unpack(j.replay({id,seat:0}).blocks);
  assert.deepEqual(rows[0][1].game.park.tiles.map(t=>t.key),tiles);
  assert.equal(rows[1][1].game.park.event.key,'walk');
  assert.doesNotMatch(JSON.stringify(rows),/private|ticket/);
});
test('private hands stay seat-specific, disconnect and resume preserve one timeline',t=>{
  const {j}=fixture(t),svc=new (require('../release/gdy-room.cjs').GdyRooms)();
  const G=require('../release/gdy-game.cjs');
  svc.onActivity=()=>j.scan('gdy',svc);
  const peer=()=>{const ws={service:'gdy',readyState:1,send(){}};j.observe(ws,svc);return ws};
  const a=peer(),b=peer(),resumed=peer();
  svc.message(a,{op:'create',name:'甲',seconds:0});
  const r=a.gdy;
  svc.message(b,{op:'join',name:'乙',code:r.code});
  svc.message(a,{op:'start'});
  const ticket=r.users[1].ticket;
  const hands=r.game.players.map(p=>p.hand.slice());
  svc.logout(b);svc.message(resumed,{op:'resume',ticket});
  assert.equal(r.users[1].ws,resumed);
  const {id}=j.history(new URLSearchParams()).rows[0];
  assert.equal(j.replay({id,seat:0}),null);
  let moves=0;
  while(r.game.phase!=='end'){
    assert.ok(moves++<1000);
    G.act(r.game,r.game.turn,G.auto(r.game));svc.advance(r);
  }
  for(const seat of [0,1]){
    const rows=unpack(j.replay({id,seat}).blocks);
    assert.ok(rows.length>moves);
    assert.deepEqual(rows[0][1].game.players[seat].hand,hands[seat]);
    for(const [,m] of rows.slice(0,-1))assert.equal(m.game.players[1-seat].hand,undefined);
    assert.equal(rows.at(-1)[1].game.phase,'end');
    assert.ok(!JSON.stringify(rows).includes(ticket));
  }
  svc.close();
});
test('compact racing frames become independently readable across block boundaries',t=>{
  const {j,file}=fixture(t),svc=new (require('../release/cart-room.cjs').CartRooms)();
  svc.onActivity=()=>j.scan('cart',svc);
  const peer=()=>{const ws={service:'cart',protocol:'arcade.v2',bufferedAmount:0,readyState:1,send(){}};j.observe(ws,svc);return ws};
  const a=peer(),b=peer();
  svc.message(a,{op:'create',name:'甲'});const r=a.cart;
  svc.message(b,{op:'join',name:'乙',code:r.code});svc.message(a,{op:'start'});
  const E=require('../release/public/cart/engine.js');
  for(let i=0;i<155;i++){E.step(r.game);svc.frame(r)}
  const {id}=j.history(new URLSearchParams()).rows[0];
  assert.equal(j.replay({id}),null);
  svc.close();j.scan('cart',svc);
  assert.equal(j.replay({id}).complete,false);
  const {index}=j.replay({id,seat:1,index:true});
  assert.ok(index.length>1);
  const rows=unpack(j.replay({id,seat:1}).blocks);
  assert.equal(rows.length,156);
  assert.deepEqual(rows.at(-1)[1].view,JSON.parse(JSON.stringify(E.view(r.game))));
  assert.equal(rows[130][1].me,1);
  assert.ok(rows[130][1].view.cars.length>=2);
  const db=new DatabaseSync(file);
  try{
    db.prepare('DELETE FROM replay_blocks WHERE session=? AND seat=1 AND part=?').run(id,index.at(-1).part);
    assert.deepEqual(j.replay({id,seat:1,index:true}),{index:[]});
    assert.ok(j.replay({id,seat:0,index:true}).index.length);
    assert.equal(j.replay({id,seat:'-1'}),null);
  }finally{db.close()}
});
test('two real seats, no live access, distinct private perspectives across rematches and restart',t=>{
  const {j,file}=fixture(t);
  const svc=new OnlineRooms('gomoku',specs.gomoku);
  svc.onActivity=()=>j.scan('gomoku',svc);
  const peer=()=>{const ws={service:'gomoku',readyState:1,send(){}};j.observe(ws,svc);return ws};
  const a=peer(),b=peer(),act=(w,op,args)=>svc.message(w,{op,...args});
  act(a,'create',{name:'甲'});act(b,'join',{code:a.cabinet.code,name:'乙'});
  act(a,'start');const r=a.cabinet;
  a.send(JSON.stringify({type:'chat',text:'private'}));
  const first=j.history(new URLSearchParams()).rows[0].id;
  assert.equal(j.replay({id:first}),null);
  act(a,'act',{rev:r.rev,index:0});act(b,'resign');
  act(a,'again');act(a,'resign');
  const rows=j.history(new URLSearchParams()).rows;
  assert.equal(rows.length,2);
  assert.deepEqual(j.replay({id:first}).seats,[0,1]);
  for(const seat of [0,1]){
    const frames=unpack(j.replay({id:first,seat}).blocks);
    assert.deepEqual(frames.map(([,m])=>m.game.step),[0,1,1]);
    assert.ok(frames.every(([,m])=>m.me===seat));
    assert.equal(frames.at(-1)[1].game.phase,'end');
    assert.doesNotMatch(JSON.stringify(frames),/ticket|private/);
    assert.equal(unpack(j.replay({id:rows[0].id,seat}).blocks).length,2);
  }
  assert.equal(j.replay({id:first,seat:5}),null);
  svc.close();
  const db=new DatabaseSync(file,{readOnly:true});
  try{assert.deepEqual(readReplay(db,{id:first}).seats,[0,1])}finally{db.close()}
});
