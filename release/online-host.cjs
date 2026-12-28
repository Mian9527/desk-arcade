'use strict';
const {randomUUID}=require('node:crypto');

// Only keep identities on the server. A seat number by itself can be recycled.
function target(m,code,rev,players,host){
  if(!Number.isInteger(m.seat)||m.code!==code||m.rev!==rev)return;
  const p=players.find(p=>p.seat===m.seat);
  if(p&&p!==host&&p.name===m.name)return p;
}

// Adapt the original seat stores without exposing account IDs or resume tokens.
function members(ws,r,svc){
  if(!r||r.solo||ws.cabinet||r.game?.phase==='end'||r.state==='over')return [];
  const list=[];
  function add(user,socket,name){
    if(socket!==ws)list.push({user,socket,name,online:socket?.readyState===1,seat:list.length});
  }
  if(r.users){
    if(r.users.find(u=>u.ws)?.ws===ws)for(const u of r.users)add(u,u.ws,u.name);
  }else if(r.members){
    if(r.host===ws.user&&r.host?.ws===ws)
      for(const u of r.members)if(u?.room===r)add(u,u.ws,u.name);
  }else if(ws.service==='island'){
    if(r.host===ws.player.id)for(const p of r.players.values())
      if(!p.left&&!p.departed)add(p,svc.users.get(p.id),p.name);
  }else if(r.clients?.[0]===ws){
    for(const u of r.clients)add(u,u,u.nick);
  }
  return list;
}
function refresh(ws,next,svc,send){
  const c=ws.arcadeChat,prev=c.roster,r=next.room;
  const entries=members(ws,r,svc),phase=r?.state??r?.game?.phase;
  if(!entries.length&&!prev)return;
  if(prev&&prev.room===r&&prev.game===r?.game&&prev.phase===phase&&prev.entries.length===entries.length&&
    entries.every(({user,socket,online,name},i)=>{
      const p=prev.entries[i];
      return user===p.user&&socket===p.socket&&online===p.online&&name===p.name;
    }))return;
  const version=randomUUID();
  send(ws,{event:'roster',version,code:next.code,players:entries.map(({name,online,seat})=>({name,online,seat}))});
  c.roster=entries.length?{room:r,game:r.game,phase,version,entries}:null;
}
function kick(ws,m,svc){
  const {roster,code}=ws.arcadeChat;
  const entry=roster&&target(m,code,roster.version,roster.entries);
  if(!entry)return false;
  const {user,socket}=entry,r=roster.room,key=ws.service;
  const reason='房主已将你移出房间';
  let type='removed';
  if(r.users){svc.remove(r,user);type='gone'}
  else if(r.members)svc.leave(user);
  else if(key==='island')svc.leave(user.id);
  else if(key==='puffer'){svc.remove(user);type='expired'}
  else if(key==='cart'||key==='office'){
    clearTimeout(user.expiry);svc.logout(user,true);
  }else{
    clearTimeout(user.expiry??user.hold);
    user[key]=null;svc.remove(r,user);
  }
  if(socket?.readyState===1)socket.send(JSON.stringify({type,reason,message:reason}));
  return true;
}
module.exports={target,refresh,kick};
