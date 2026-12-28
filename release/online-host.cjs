'use strict';
const {randomUUID}=require('node:crypto');

// Only keep identities on the server. A seat number by itself can be recycled.
function target(m,code,rev,players,host){
  if(!Number.isInteger(m.seat)||m.code!==code||m.rev!==rev)return;
  const p=players.find(p=>p.seat===m.seat);
  if(p&&p!==host&&p.name===m.name)return p;
}

const {occupants,phase:roomPhase}=require('./online-seats.cjs');
function members(ws,r,svc){
  if(!r||r.solo||ws.cabinet||roomPhase(r)==='end')return [];
  const list=occupants(r,svc);
  if(!list.some(p=>p.socket===ws&&p.host))return [];
  return list.filter(p=>p.socket!==ws).map((p,i)=>({...p,seat:i}));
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
  return remove(ws,svc,roster.room,entry);
}
function remove(ws,svc,r,entry){
  const {user,socket}=entry,key=ws.service;
  const reason='房主已将你移出房间';
  let type='removed';
  if(r.users){svc.remove(r,user);type='gone'}
  else if(r.members||key==='island'){
    // These engines already acknowledge departure. Only old clients need a second notice.
    svc.leave(key==='island'?user.id:user,reason);
    if(socket?.protocol==='arcade.v3')return true;
  }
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
module.exports={target,refresh,kick,remove};
