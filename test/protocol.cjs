'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {once}=require('node:events');
const WS=require('../release/vendor/ws');
const origin=require('./test-origin.cjs');

async function peer(t,id){
  const ws=new WS(origin.replace('http:','ws:')+'/'+id+'/play','arcade.v3',{origin});
  t.after(()=>ws.terminate());
  const inbox=[];
  ws.on('message',(data,binary)=>{if(!binary)inbox.push(JSON.parse(data))});
  await once(ws,'open');
  const send=(op,p={})=>ws.send(JSON.stringify({...p,op}));
  async function next(type,match=()=>true){
    const until=Date.now()+3000;
    do{
      const i=inbox.findIndex(m=>m.type===type&&match(m));
      if(i>=0)return inbox.splice(i,1)[0];
      const err=inbox.find(m=>m.type==='error');
      if(err)throw Error(err.message);
      await new Promise(r=>setTimeout(r,8));
    }while(Date.now()<until);
    assert.fail(id+' expected '+type+', got '+inbox.map(m=>m.type).join(','));
  }
  return {send,next,ws,queued:type=>inbox.filter(m=>m.type===type).length};
}

test('矿车按统一房间协议建房、调整地图并同步玩家座位',async t=>{
  const a=await peer(t,'cart'),b=await peer(t,'cart');
  a.send('create',{name:'甲',opts:{map:1}});
  const room=await a.next('room');
  assert.equal(room.phase,'lobby');
  assert.equal(room.opts.map,1);
  assert.equal(room.me,0);
  assert.equal(room.host,true);
  b.send('join',{code:room.code,name:'乙'});
  const joined=await b.next('room');
  assert.equal(joined.host,false);
  assert.equal(joined.me,1);
  assert.deepEqual(joined.users.map(p=>p.name),['甲','乙']);
  b.send('settings',{opts:{map:0}});
  await b.next('error');
  a.send('settings',{opts:{map:0}});
  await b.next('room',m=>m.opts.map===0);
  b.send('leave');a.send('leave');
  await Promise.all([a.next('gone'),b.next('gone')]);
});

const games=['gdy','mahjong','banner','bigtwo','puffer','office','cart','echo','parcel','tanks','arena','auction','island','yacht'];
const run=Date.now().toString(36).slice(-6);
async function player(t,id,suffix){
  const p=await peer(t,id),name='联'+run+suffix;
  let profile;
  if(['arena','auction','tanks'].includes(id)){
    p.send('hello');profile=await p.next('user');await p.next('gone');
    if(id!=='tanks'){
      p.send('bind',{name,face:0});profile=await p.next('user',m=>m.bound);
    }
  }
  if(id==='island'){
    p.send('bind',{name,rulesVersion:2,playVersion:3});profile=await p.next('account');
  }
  return {...p,name,profile};
}
for(const id of games)test(id+' 同一条房间指令完成建房、加入、拒绝越权、移出和回收',async t=>{
  const [a,b]=await Promise.all(['甲','乙'].map(n=>player(t,id,n)));
  a.send('create',{name:a.name,opts:{site:1,duration:90}});
  const first=await a.next('room');
  assert.equal(first.phase,'lobby');
  assert.match(first.code,/^\d{4}$/);
  assert.equal(first.host,true);
  const code=first.code;
  b.send('join',{name:b.name,code});
  const joined=await b.next('room');
  assert.equal(joined.host,false);
  const host=await a.next('room',m=>m.users.length===2);
  const guest=host.users.find(u=>u.name===b.name);
  assert.equal(guest.seat,joined.me);
  assert.equal(guest.online,true);
  b.send('start');await b.next('error');
  const req={seat:guest.seat,name:b.name,code,rev:host.rev};
  b.send('kick',req);await b.next('error');
  a.send('kick',req);const gone=await b.next('gone');
  await a.next('room',m=>m.users.length===1);
  a.send('leave');
  await a.next('gone');
  b.send('join',{name:b.name,code});await b.next('error');
  assert.equal(b.queued('gone'),0);
  assert.match(gone.reason,/房主/);
});

for(const id of games)test(id+' 开局后禁止新玩家补位，原座位能恢复',async t=>{
  const [a,b,c]=await Promise.all(['丙','丁','戊'].map(n=>player(t,id,n)));
  a.send('create',{name:a.name,opts:{site:1,duration:90}});
  const {code}=await a.next('room');
  b.send('join',{name:b.name,code});
  const {me,ticket}=await b.next('room');
  await a.next('room',m=>m.users.length===2);
  a.send('start');
  const state=await b.next('room',m=>m.phase==='play');
  assert.equal(state.me,me);
  c.send('join',{name:c.name,code});await c.next('error');
  if(!['tanks','arena','auction','island'].includes(id)){
    const token=state.ticket||ticket;
    assert.ok(token);
    b.ws.terminate();
    const d=await peer(t,id);
    d.send('resume',{code,ticket:token});
    const back=await d.next('room',m=>m.phase==='play');
    assert.equal(back.me,me);
    assert.equal(back.host,false);
    d.send('leave');await d.next('gone');
  }else{
    b.ws.terminate();
    const d=await peer(t,id);
    d.send('resume',{code,name:b.name,ticket:b.profile.link||b.profile.key,rulesVersion:2,playVersion:3});
    const back=await d.next('room',m=>m.phase==='play');
    assert.equal(back.me,me);
    assert.equal(back.code,code);
    assert.equal(back.host,false);
    d.send('leave');await d.next('gone');
  }
  a.send('leave');await a.next('gone');
});

test('河豚通过 act 提交选牌，旧回合请求无效',async t=>{
  const a=await peer(t,'puffer'),b=await peer(t,'puffer');
  a.send('create',{name:'甲'});
  const {code}=await a.next('room');
  b.send('join',{name:'乙',code});
  await b.next('room');
  a.send('start');
  const state=await a.next('room',m=>m.phase==='play');
  const who=state.game.turn===state.me?a:b;
  who.send('act',{action:'pick',rev:state.rev,data:{value:0}});
  await a.next('room',m=>m.rev>state.rev);
  who.send('act',{action:'bid',rev:state.rev,data:{value:1}});
  who.send('act',{action:'leave',rev:state.rev});
  assert.match((await who.next('error')).message,/无效的游戏动作/);
  a.send('leave');b.send('leave');
  await Promise.all([a.next('gone'),b.next('gone')]);
});

test('通过网页入口使用同一版客户端，保留坦克空位和换座',async t=>{
  const res=await fetch(origin+'/tanks/');
  assert.ok((await res.text()).includes('/room-protocol.js'));
  const {command,view}=require('../release/public/room-protocol.js');
  const a=await player(t,'tanks','己');
  const send=m=>{const c=command('tanks',m);a.send(c.op,c)};
  send({op:'create',name:a.name,map:1});
  const state=view('tanks',await a.next('room'));
  assert.equal(state.members.length,4);
  assert.equal(state.you,0);
  assert.equal(state.opts.map,1);
  send({op:'seat',i:2});
  assert.equal(view('tanks',await a.next('room')).you,2);
  send({op:'leave'});await a.next('gone');
});

for(const id of ['arena','auction','tanks'])test(id+' 历史回放保留原座位',()=>{
  const {view}=require('../release/public/room-protocol.js');
  const packet={type:'room',you:1,host:false,members:[{name:'甲'},{name:'乙'}],game:{}};
  assert.equal(view(id,packet).you,1);
});

for(const id of ['cart','office','parcel','echo'])test(id+' 局中断线与回座后房主看到最新座位',async t=>{
  const a=await peer(t,id),b=await peer(t,id);
  a.send('create',{name:'甲'});
  const {code}=await a.next('room');
  b.send('join',{name:'乙',code});
  const joined=await b.next('room');
  await a.next('room',m=>m.users.length===2);
  a.send('start');
  const state=await b.next('room',m=>m.phase==='play');
  await a.next('room',m=>m.phase==='play');
  b.ws.terminate();
  const away=await a.next('room',m=>m.users.some(u=>!u.online));
  const c=await peer(t,id);
  c.send('resume',{code,ticket:state.ticket||joined.ticket});
  await c.next('room',m=>m.phase==='play');
  const back=await a.next('room',m=>m.users.every(u=>u.online));
  assert.equal(back.phase,'play');
  const target={code,name:'乙',seat:joined.me};
  a.send('kick',{...target,rev:away.rev});await a.next('error');
  a.send('kick',{...target,rev:back.rev});await c.next('gone');
  a.send('leave');await a.next('gone');
});

for(const id of ['office','cart','parcel'])test(id+' 等待区离线标记和开局门槛一致',async t=>{
  const a=await peer(t,id),b=await peer(t,id);
  a.send('create',{name:'甲'});
  const {code}=await a.next('room');
  b.send('join',{name:'乙',code});
  const {ticket}=await b.next('room');
  await a.next('room',m=>m.users.length===2);
  b.ws.terminate();
  const away=await a.next('room',m=>m.users.some(u=>!u.online));
  assert.equal(away.phase,'lobby');
  a.send('start');await a.next('error');
  const c=await peer(t,id);
  c.send('resume',{code,ticket});
  await a.next('room',m=>m.users.length===2&&m.users.every(u=>u.online));
  c.send('leave');await c.next('gone');
  a.send('leave');await a.next('gone');
});

for(const id of ['arena','auction'])test(id+' 统一协议保留名片头像、角色选择和回座凭据',async t=>{
  const a=await peer(t,id);
  a.send('hello');const guest=await a.next('user');await a.next('gone');
  a.send('portrait',{portrait:134});
  assert.equal((await a.next('user')).portrait,134);
  const face=id==='auction'?8:2;
  if(id==='auction'){
    a.send('merchant',{face:9});await a.next('error');
    a.send('merchant',{face});
    const merchant=await a.next('user');
    assert.equal(merchant.face,face);
    assert.equal(merchant.portrait,null);
    a.send('portrait',{portrait:134});
    assert.equal((await a.next('user')).face,face);
  }
  a.send('bind',{name:'像'+run,face});
  const bound=await a.next('user',m=>m.bound);
  assert.equal(bound.portrait,134);
  assert.equal(bound.face,face);
  if(id==='arena')assert.ok(bound.key&&bound.link&&bound.key!==bound.link&&guest.link!==bound.link);
  a.send('portrait',{portrait:135});await a.next('error');
  a.send('portrait',{portrait:0});
  const changed=await a.next('user');
  assert.equal(changed.portrait,0);
  assert.ok(changed.key===bound.key&&changed.link===bound.link);
  a.send('create');
  const room=await a.next('room');
  assert.equal(room.members[room.me].portrait,0);
  assert.equal(room.members[room.me].face,face);
  a.send('portrait',{portrait:1});await a.next('error');
  if(id==='arena'){
    const profile=await peer(t,id);
    profile.send('hello',{key:bound.key});
    assert.equal((await profile.next('user')).portrait,0);
    await profile.next('gone');
    assert.equal(profile.queued('room'),0);
  }
  const b=await peer(t,id);
  b.send('resume',{ticket:bound.link||bound.key});
  assert.equal((await b.next('user')).portrait,0);
  assert.equal((await b.next('room')).code,room.code);
  b.send('leave');await b.next('gone');
});

test('王旗统一协议只在单人守桥战役使用固定设置',async t=>{
  const a=await peer(t,'banner');
  const {command}=require('../release/public/room-protocol.js');
  const opts={name:'领主',campaign:'bridge',gold:1200,mode:'teams'};
  const solo=command('banner',{op:'solo',...opts});
  a.send(solo.op,solo);
  const battle=await a.next('room');
  assert.equal(battle.phase,'play');
  assert.equal(battle.code,'');
  assert.ok(battle.game.bridge);
  assert.equal(battle.opts.gold,300);
  a.send('leave');await a.next('gone');
  const create=command('banner',{op:'create',...opts});
  a.send(create.op,create);
  const lobby=await a.next('room');
  assert.match(lobby.code,/^\d{4}$/);
  assert.equal(lobby.opts.gold,1200);
  assert.equal(lobby.opts.campaign,undefined);
  a.send('leave');await a.next('gone');
});
