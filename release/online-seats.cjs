'use strict';
const {randomInt}=require('node:crypto');

function roomCode(service){
  const start=randomInt(9000);
  for(let i=0;i<9000;i++){
    const code=String(1000+(start+i)%9000);
    if(!service.rooms.has(code)&&!service.busy?.(code)&&!service.codeTaken?.(code))return code;
  }
  throw Error('房间已满');
}

// A room is an object held by the game, never a number supplied by a chat client.
function seat(ws,services,includeSolo=false){
  const key=ws.service;
  let name='',room=null,native=false;
  if(ws.cabinet){
    const r=ws.cabinet,u=r.users.find(user=>user.ws===ws);
    if(u&&services[key]?.rooms.get(r.code)===r){room=r;name=u.name}
  }else if(key==='island'){
    const id=ws.player?.id;
    if(id!=null&&services.island.users.get(id)===ws){
      name=ws.player.name;
      const r=services.island.seat.get(id),p=r?.players.get(id);
      if(p&&!p.left&&!p.departed)room=r;
    }
  }else if(key==='arena'||key==='auction'||key==='tanks'){
    const u=ws.user;
    if(u?.ws===ws){
      if(u.id||key==='tanks')name=u.name;
      if(u.room?.members.includes(u))room=u.room;
    }
  }else if(key==='bigtwo'||key==='banner'||key==='gdy'||key==='mahjong'){
    const r=ws[key],u=r?.users.find(user=>user.ws===ws);
    if(u){room=r;name=u.name;native=key!=='mahjong'&&key!=='bigtwo'}
  }else if(['cart','echo','office','parcel','puffer'].includes(key)){
    const r=ws[key];
    if(r?.clients.includes(ws)){name=ws.nick;room=r;native=key==='puffer'}
  }
  if(!includeSolo&&room?.solo)room=null;
  return {room,native:!!room&&native,name:name||'',code:String(room?.code??room?.id??'')};
}

function phase(r){
  if(r.players instanceof Map)return r.state==='waiting'?'lobby':r.state==='over'?'end':'play';
  if(!r.game)return 'lobby';
  return r.game.phase==='end'||r.game.round==='end'?'end':'play';
}

// Server-only identity and socket references. Never spread these into a packet.
function occupants(r,svc){
  const entries=[];
  function add(user,socket,seat,host,name=user.name){
    entries.push({user,socket,seat,host,name,face:user.face,online:socket?.readyState===1});
  }
  if(r.users){
    const owner=r.users.find(u=>u.ws);
    r.users.forEach((u,i)=>add(u,u.ws,r.game?u.seat:i,u===owner));
  }else if(r.clients){
    r.clients.forEach((u,i)=>add(u,u,r.game?u.seat:i,i===0,u.nick));
  }else if(r.members){
    r.members.forEach((u,i)=>{if(u?.room===r)add(u,u.ws,i,r.host===u)});
  }else if(r.players instanceof Map){
    [...r.players.values()].forEach((p,i)=>{
      if(!p.left&&!p.departed)add(p,svc.users.get(p.id),i,r.host===p.id);
    });
  }
  return entries;
}
module.exports={roomCode,seat,phase,occupants};
