'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const T=require('../release/tank-game.cjs'),U=require('../release/public/tanks/world.js');
const {TankRooms}=require('../release/tank-room.cjs');
const play=(map=0,mode='free')=>{
  const g=T.create({mode,map,difficulty:1},[0,1,2,3].map(i=>({name:'测试'+i})),32177);
  g.phase='fight';g.tiles.fill('.');g.drops=[];
  for(const p of g.players)p.iframe=0;
  return g;
};
function advance(g,n,cmd=[]){for(let i=0;i<n;i++)T.step(g,cmd)}
const fire={...T.input(),shoot:true};
test('three distinct, symmetric boards leave all seats accessible',()=>{
  const all=new Set();
  for(let id=0;id<U.maps.length;id++){
    const tiles=U.layout(id);all.add(tiles.join(''));
    assert.equal(tiles.length,U.N*U.M);
    for(let i=0;i<tiles.length;i++){
      assert.ok('.Xb~g>'.includes(tiles[i]));assert.equal(tiles[i],tiles[tiles.length-1-i]);
    }
    for(let j=0;j<4;j++){
      const p=U.spawn(j);assert.equal(U.obstacle(tiles,p.x,p.y,U.R),-1);
      assert.ok(T.route({tiles},p,U.spawn((j+1)%4)).length>0);
    }
  }assert.equal(all.size,3);
});
test('water blocks vehicles but lets paint through, blocks stop both and crates break',()=>{
  for(const kind of ['~','X','b']){
    const g=play(),cell=U.idx(174,72);
    g.tiles[cell]=kind;Object.assign(g.players[1],{x:276,y:72});
    advance(g,26,[{...fire,x:1}]);
    if(kind==='X')assert.equal(g.players[1].hp,100);
    if(kind==='~')assert.ok(g.players[1].hp<100);
    if(kind==='b'){assert.equal(g.tiles[cell],'.');assert.equal(g.revision,1)}
    else assert.ok(g.players[0].x<=144-U.R);
  }
});
test('2v2 has no friendly damage, one point per knockout, respawn and shield',()=>{
  const g=play(0,'duo');
  Object.assign(g.players[2],{x:160,y:72});Object.assign(g.players[1],{x:255,y:72});
  advance(g,55,[fire]);assert.equal(g.players[2].hp,100);assert.equal(g.players[1].hp,0);
  assert.equal(g.players[0].kills,1);assert.equal(g.teamPoints[0],1);
  advance(g,100);assert.equal(g.players[1].hp,100);assert.ok(g.players[1].iframe>0);
});
test('hiding in a hedge obscures coordinates for enemies, firing reveals them',()=>{
  const g=play(0,'duo');g.tiles[U.idx(72,72)]='g';T.step(g);
  assert.equal(T.frame(g,1).players[0].x,-1);assert.equal(T.frame(g,2).players[0].x,72);
  T.step(g,[fire]);assert.equal(T.frame(g,1).players[0].x,72);
});
test('buffs, speed, temporary protection and cooldowns expire during play only',()=>{
  const g=play(),p=g.players[0];p.hp=35;
  for(const k of [0,1,2,3,4]){
    g.drops=[{kind:k,x:p.x,y:p.y,life:1,id:5}];T.step(g);
    if(k===0)assert.equal(p.hp,80);if(k===1)assert.equal(p.shell,2);if(k>=2)assert.equal(p.power,k);
  }
  g.tiles[U.idx(p.x,p.y)]='>';T.step(g,[{...fire,x:1,dash:true}]);assert.ok(p.swift>0&&p.cd>0);
  const before=JSON.stringify(g);g.paused=true;advance(g,30);delete g.paused;assert.equal(JSON.stringify(g),before);
  advance(g,370);assert.equal(p.shell+p.cd+p.buff+p.power+p.swift,0);
});
test('team tie enters overtime, lead wins, time cap can give a draw',()=>{
  const g=play(1,'duo');g.time=.001;T.step(g);assert.ok(g.overtime&&g.time===15);
  g.teamPoints[1]++;T.step(g);assert.equal(g.phase,'end');assert.equal(g.winner,1);
  const tied=play();tied.time=.01;advance(tied,680);assert.equal(tied.phase,'end');assert.equal(tied.winner,-1);
});
test('robots pursue and score in each mode and map without leaving the board',()=>{
  for(let map=0;map<3;map++)for(const mode of ['duo','free']){
    const g=T.create({map,mode,difficulty:1},[],1058);
    for(let n=0;n<4900&&g.phase!=='end';n++){
      T.step(g);g.events.length=0;
      if(n%25===0)for(const p of g.players)assert.equal(U.obstacle(g.tiles,p.x,p.y,U.R),-1);
    }
    assert.equal(g.phase,'end');assert.ok(g.teamPoints.reduce((a,b)=>a+b)>=5);
    assert.equal(g.rank.length,4);
  }
});
test('room settings belong to the host and controls are scoped to the sender and match',()=>{
  const rooms=new TankRooms();
  try{
    const add=()=>{const ws={send(){},readyState:1,bufferedAmount:0};rooms.message(ws,{op:'hello'});return ws};
    const a=add(),b=add();
    rooms.message(a,{op:'create',name:'队长'});const room=a.user.room;
    rooms.message(b,{op:'join',name:'队友',code:room.code});
    assert.throws(()=>rooms.message(b,{op:'options',map:1}));assert.throws(()=>rooms.message(b,{op:'start'}));
    rooms.message(b,{op:'seat',i:2});assert.equal(room.members[2],b.user);
    rooms.message(a,{op:'start'});
    rooms.message(b,{op:'input',match:0,x:4,y:2,a:1});assert.equal(b.user.move.x,0);
    rooms.message(b,{op:'input',match:1,x:4,y:2,a:1});assert.equal(b.user.move.x,1);assert.equal(a.user.move.x,0);
    rooms.message(a,{op:'leave'});assert.equal(room.host,b.user);assert.ok(room.game.players[0].bot);
    rooms.message(b,{op:'leave'});assert.equal(rooms.rooms.size,0);
  }finally{rooms.close()}
});
