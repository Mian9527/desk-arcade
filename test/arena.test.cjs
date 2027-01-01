'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {Match,simulate,cells,locate,collide,MAX}=require('../release/game.cjs');
const {Tables}=require('../release/table.cjs');
const pilots=Array.from({length:4},(_,i)=>({face:i,name:'车手'+i}));
const map={tiles:cells.map(c=>c.id),danger:[],items:[],posts:[]};
const id=locate(0,0).id;
const puck=(i,x,y,extra={})=>({i,x,y,hp:2,loot:0,kos:0,...extra});
const aimed=(x=0,y=0)=>({x,y});
const random=seed=>()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
test('37 tiles have distinct centers, aimed vectors stay private until replay, fresh round has fewer tiles',()=>{
  assert.equal(cells.length,37);
  for(const c of cells)assert.equal(locate(c.x,c.y).id,c.id);
  const g=new Match(pilots,false,random(1));
  assert.equal(g.map.danger.length,5);
  assert.equal(g.map.items.find(v=>v.id===id).x,0);
  for(const n of [0,-3,Infinity,NaN,1.25])assert.throws(()=>g.act(0,'shoot',aimed(n)));
  g.act(0,'shoot',aimed(.2,.34));
  assert.throws(()=>g.act(0,'brace'));
  assert.deepEqual(g.view(0).own,aimed(.2,.34));
  assert.equal(g.view(2).own,null);
  assert.equal(g.view(2).replay,null);
  for(const i of [1,2,3])g.act(i,'brace');
  assert.equal(g.phase,'fly');
  assert.deepEqual(g.view(2).replay.aims[0],aimed(.2,.34));
  const danger=g.map.danger;
  g.advance();
  assert.equal(g.map.tiles.length,32);
  for(const c of danger)assert.ok(!g.map.tiles.includes(c));
});
test('two bodies separate and transfer momentum. Defending pilots move less',()=>{
  const launch=mass=>{
    const a={x:0,y:0,mass:1,vx:200,vy:0},b={x:65,y:0,mass,vx:0,vy:0};
    assert.ok(collide(a,b)>0);
    assert.ok(b.x-a.x>=68);
    assert.ok(Math.abs(a.vx+mass*b.vx-200)<1e-5);
    assert.equal(b.vy,0);return b.vx;
  };
  assert.ok(launch(2.7)<launch(1));
});
test('shield saves one boundary crossing but does not prevent a floor collapse',()=>{
  const left=simulate([puck(0,324,0)],[aimed(1)],map,1);
  assert.equal(left.bodies[0].hp,1);
  assert.equal(left.events[0].why,'edge');
  const saved=simulate([puck(0,324,0,{shield:true})],[aimed(1)],map,1);
  assert.equal(saved.bodies[0].hp,2);
  assert.equal(saved.bodies[0].shield,false);
  assert.equal(saved.events[0].k,'save');
  const broken=simulate([puck(0,0,0,{shield:true})],[aimed()],{...map,danger:[id]},1);
  assert.equal(broken.bodies[0].hp,1);
  assert.equal(broken.events[0].why,'collapse');
});
test('heavy expires after the next turn, pulse pushes a nearby rival, bumpers rebound',()=>{
  function pickup(kind){return simulate([puck(0,0,0),puck(1,128,0)],[aimed(),aimed()],{...map,items:[{id,x:0,y:0,kind}]},1);}
  const b=pickup('heavy').bodies[0];
  assert.ok(b.heavy);assert.equal(b.loot,1);
  assert.equal(simulate([b],[aimed()],map,2).bodies[0].heavy,false);
  assert.ok(pickup('pulse').bodies[1].x>155);
  const bounce=simulate([puck(0,0,0)],[aimed(.65)],{...map,posts:[{x:120,y:0,r:21}]},1);
  assert.ok(bounce.events.some(e=>e.k==='bounce'));
  assert.ok(bounce.bodies[0].x<0);
});
test('timeout gives living pilots defense, forfeits cannot stall later rounds or rank',()=>{
  const g=new Match(pilots,false,random(7));
  g.act(0,'brace');g.advance();
  assert.deepEqual(g.replay.aims,Array.from({length:4},()=>aimed()));
  g.quit(2);g.advance();
  assert.equal(g.players[2].hp,0);
  g.quit(1);g.quit(3);
  assert.equal(g.phase,'end');
  assert.deepEqual(g.ranked(),[{i:0,place:1}]);
});
test('deterministic games never go past turn ten, solo play waits, lives only decrease',()=>{
  for(let j=1;j<=160;j++){
    const rng=random(344*j);
    const g=new Match(pilots.slice(0,1),true,rng);
    while(g.phase!=='end'){
      const hp=g.players.map(p=>p.hp);
      assert.ok(g.round<=MAX);assert.equal(g.until,0);
      assert.equal(g.phase,'aim');
      assert.equal(new Set(g.players.map(p=>p.face)).size,4);
      const a=rng()*Math.PI*2;
      if(j%3)g.act(0,'shoot',aimed(.82*Math.cos(a),.82*Math.sin(a)));
      else g.act(0,'brace');
      assert.equal(g.phase,'fly');
      assert.ok(g.replay.frames.every(f=>f.length===12&&f.every(Number.isFinite)));
      g.advance();
      for(const p of g.players){
        assert.ok(p.hp>=0&&p.hp<=hp[p.i]&&p.hp>=hp[p.i]-1);
        if(p.hp&&g.phase==='aim')assert.ok(g.map.tiles.includes(locate(p.x,p.y)?.id));
      }
    }
    assert.equal(g.ranked()[0].place,1);
  }
});
test('solo guest can reconnect, resume, leave and release the room. The ranking remains private to bound accounts',t=>{
 const tables=new Tables(':memory:');t.after(()=>tables.close());
 const peer=()=>({readyState:1,send(){},close(){}});
 const a=peer();tables.hello(a);const key=a.user.key;
 tables.open(a.user,true);const code=a.user.room.code;
 tables.logout(a);const b=peer();tables.hello(b,key);
 assert.equal(b.user.room.code,code);
 const g=b.user.room.game;
 while(g.phase!=='end'){g.act(0,'brace');g.advance();}
 tables.sync(b.user.room);
 assert.equal(tables.accounts.leaderboard.all(1).length,0);
 tables.leave(b.user);assert.equal(tables.rooms.size,0);
});
test('turn control state survives an overlay, inputs only unlock when it closes',()=>{
 const vm=require('node:vm');
 const notes={hidden:false},state={phase:'aim',you:0,players:[{hp:2,locked:false}]},guard={disabled:true};
 const sandbox={Image:class{},window:{addEventListener(){}},online:true,pending:false,modal:{hidden:true},
  getGame:()=>state,main:{className:'battle'},$:s=>s==='#notes'?notes:s==='.guard'?guard:{}};
 vm.createContext(sandbox);
 vm.runInContext(require('node:fs').readFileSync(require('node:path').join(__dirname,'../release/public/arena/field.js'),'utf8'),sandbox);
 vm.runInContext('canvas={classList:{toggle(){}}};cards=()=>"";updateHUD=()=>{};',sandbox);
 sandbox.showBoard({game:state},{phase:'fly'});
 assert.equal(guard.disabled,false);
 assert.equal(sandbox.canAct(),false);
 notes.hidden=true;
 assert.equal(sandbox.canAct(),true);
 state.players[0].locked=true;
 sandbox.showBoard({game:state},state);
 assert.equal(sandbox.canAct(),false);
 assert.equal(guard.disabled,true);
});
test('arena persistent identity cannot replace a tab or occupy a second seat',t=>{
 const tables=new Tables(':memory:');t.after(()=>tables.close());
 const connect=credentials=>{
   const ws={readyState:1,close(){this.closed=true},send(raw){
     const m=JSON.parse(raw);if(m.type==='user')this.profile=m;
   }};
   tables.message(ws,{op:'hello',...credentials});return ws;
 };
 const a=connect();tables.bind(a.user,'甲',0);tables.open(a.user,false);
 const {key,link}=a.profile,room=a.user.room;
 assert.ok(key&&link&&key!==link);
 const other=connect({key,link:key});
 assert.equal(other.user.id,a.user.id);assert.equal(other.user.room,null);
 assert.ok(!a.closed);assert.ok(other.profile.link!==link);
 assert.throws(()=>tables.join(other.user,room.code),/已在/);
 const back=connect({link});
 assert.ok(a.closed);assert.equal(back.user.room,room);assert.equal(room.host,back.user);
 assert.throws(()=>tables.message(a,{op:'leave'}),/重新连接/);
 tables.logout(back);const fresh=connect({key});
 assert.equal(fresh.user.room,null);assert.equal(connect({link}).user.room,room);
});
