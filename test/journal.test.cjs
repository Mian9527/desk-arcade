'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {DatabaseSync}=require('node:sqlite');
const {openJournal}=require('../release/journal.cjs');
const {replay}=require('../release/journal-read.cjs');
const {MahjongRooms}=require('../release/mahjong-room.cjs');
const Game=require('../release/mahjong-game.cjs');
function fixture(t){
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'arcade-journal-')),file=path.join(dir,'history.sqlite');
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  const j=openJournal(file,'test');
  return {j,read(){
    j.close();const db=new DatabaseSync(file,{readOnly:true});
    try{return db.prepare('SELECT * FROM events ORDER BY seq').all().map(r=>({...r,detail:JSON.parse(r.detail)}))}
    finally{db.close()}
  }};
}
test('private journal round trips actual room commands and robot draws',t=>{
  const {j,read}=fixture(t),svc=new MahjongRooms();
  svc.record=j.mahjong;svc.onActivity=()=>j.scan('mahjong',svc);
  for(const red of [false,true])for(const mode of ['battle','flow']){
    const ws={readyState:1,send(){}};
    svc.message(ws,{op:'solo',name:'HiddenName',red,mode});
    const r=ws.mahjong;
    for(let i=0;r.game.phase!=='end';i++){
      assert.ok(i<500);
      const seat=Game.pending(r.game)[0];
      svc.move(r,seat,{...Game.auto(r.game,seat),ticket:'HiddenTicket'});
    }
    svc.close();
  }
  const rows=read();
  assert.doesNotMatch(JSON.stringify(rows),/Hidden/);
  const groups=Object.values(Object.groupBy(rows,x=>x.session));
  assert.equal(groups.length,4);
  for(const hand of groups){
    assert.equal(hand.at(-1).event,'result');
    assert.equal(replay(hand).phase,'end');
  }
});
test('separate solo sessions, remove private fields and ignore duplicate samples',t=>{
  const {j,read}=fixture(t),rooms=new Map(),ws={};
  for(const name of ['chess','orbit']){
    const r={solo:true,game:{phase:'play'}};
    rooms.set(ws,r);j.scan(name,{rooms});
    const data={turn:2,move:{a:0,b:8},players:[{score:4,name:'secret'}],ticket:'secret',text:'secret'};
    j.sample(r,data);j.sample(r,data);j.heartbeat(ws,{rooms},4.52);rooms.clear();j.scan(name,{rooms});
  }
  const rows=read();
  assert.equal(rows.length,8);assert.equal(rows[2].detail.rttMs,4.5);assert.doesNotMatch(JSON.stringify(rows),/secret/);
  assert.deepEqual(rows[1].detail.move,{a:0,b:8});
  assert.notEqual(rows[0].session,rows[4].session);
});
test('bigtwo records public actions without private hands',t=>{
  const {j,read}=fixture(t),svc=new (require('../release/bigtwo-room.cjs').BigTwoRooms)();
  t.after(()=>svc.close());
  svc.onActivity=()=>j.scan('bigtwo',svc);
  const ws={readyState:1,send(){}};
  svc.message(ws,{op:'solo'});
  const r=ws.bigtwo;
  if(!r.game.dragon){
    require('../release/public/chudi/engine.js').play(r.game,[0]);
    svc.advance(r);
  }
  const row=read().findLast(e=>['state','result'].includes(e.event)).detail;
  if(!r.game.dragon)assert.deepEqual(row.play.cards,[0]);
  assert.equal(row.remaining.length,4);
  assert.equal(row.hands,undefined);
});
test('every solo cabinet registers a gameplay reader',()=>{
  for(const {id} of require('../release/cabinets.cjs').filter(g=>g.id!=='bigtwo')){
    const dir=path.join(__dirname,'../release/public',id);
    assert.ok(fs.readdirSync(dir).some(f=>f.endsWith('.js')&&fs.readFileSync(path.join(dir,f),'utf8').match(/\bArcadeSolo(?:\?\.|\.)track(?:\?\.)?\s*\(/)),id);
  }
});
test('solo client emits distinct move, sport, puzzle and card samples and ends before leaving',()=>{
  const source=fs.readFileSync(path.join(__dirname,'../release/public/solo.js'),'utf8');
  for(const [kind,state,key,expected] of [
    ['board',{moves:[3,8]},'move',8],
    ['sport',{speed:12,lap:2},'lap',2],
    ['puzzle',{mistakes:2,history:[1,2]},'mistakes',2],
    ['tiles',{players:[{hand:[1,2],name:'hidden'}]},'players',[{hand:2}]]
  ]){
    const events=[],window={addEventListener(){}};
    class Socket{
      static OPEN=1;
      readyState=1;
      addEventListener(type,fn){if(type==='open')fn()}
      send(raw){events.push(JSON.parse(raw))}
    }
    const el={append(){},setAttribute(){},addEventListener(){},style:{},attachShadow(){return this},querySelector(){return this}};
    const document={...el,head:el,body:el,createElement(){return {...el}}};
    require('node:vm').runInNewContext(source,{location:{pathname:'/test/',protocol:'http:'},window,document,WebSocket:Socket,setInterval:()=>1,clearInterval(){}});
    window.ArcadeSolo.track(kind,()=>state);
    window.ArcadeSolo.active(true);state.step=6;window.ArcadeSolo.active(false);
    assert.equal(events.at(-1).active,false);
    assert.equal(events.at(-2).data.step,6);
    assert.deepEqual(events.find(x=>x.op==='journal').data[key],expected);
    assert.doesNotMatch(JSON.stringify(events),/hidden/);
  }
});
