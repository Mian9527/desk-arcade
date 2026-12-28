'use strict';
const {seat,phase,occupants}=require('./online-seats.cjs');
const {actions}=require('./public/room-protocol.js');
const host=require('./online-host.cjs');

function snapshot(ws,svc,r,m){
  const entries=occupants(r,svc),self=entries.find(p=>p.socket===ws);
  if(!self)throw Error('座位已变化');
  const users=m.users??entries.map(({name,face,seat,online,host})=>({name,face,seat,online,host}));
  if(m.users)entries.forEach((entry,i)=>entry.seat=m.users[i].seat);
  const rev=m.rev??(ws.roomVersion=(ws.roomVersion||0)+1);
  ws.lastRoom={r,rev,entries,game:r.game,phase:phase(r)};
  const opts={...m.opts};
  for(const k of ['map','size','chief','rounds','advanced','site','duration'])
    if(m[k]!==undefined)opts[k]=m[k];
  const {type,names,faces,online,seats,you,id,...details}=m;
  if(ws.service==='island')details.owner=m.host;
  return {type:'room',...details,phase:phase(r),code:r.solo?'':String(r.code??r.id),
    rev,users,host:self.host,me:m.me??self.seat,opts,game:m.game??null};
}

// During a pause there may be no frames. A reconnect can replace a socket
// without changing the number of seats or the current round.
function changed(r,last){
  return last?.r!==r||last.game!==r.game||last.phase!==phase(r)||
    last.entries.length!==r.clients.length||last.entries.some((entry,i)=>
      entry.socket!==r.clients[i]||entry.online!==(entry.socket.readyState===1));
}

// Install before the journal so the private replay track keeps the renderer view.
function attach(ws,services){
  const send=ws.send;
  ws.send=function(body,...args){
    if(typeof body==='string'){
      const type=/^\{"type":"(\w+)"/.exec(body)?.[1];
      if(type==='frame'||type==='pause'||type==='waiting'){
        // Room membership is sent on transitions. High-rate frames keep their
        // original packed payload and per-peer event cursor.
        const r=ws[ws.service];
        if(r?.clients&&r.game&&changed(r,ws.lastRoom)){
          const state=snapshot(ws,services[ws.service],r,{ticket:ws.pendingTicket,map:r.map,size:r.size});
          ws.pendingTicket=null;
          send.call(ws,JSON.stringify(state),{compress:false});
        }
        if(type==='frame')body=body.replace('{"type":"frame"','{"type":"live"');
      }else if(type==='ticket'||type==='seat'){
        ws.pendingTicket=JSON.parse(body).ticket;
        return;
      }else if(type==='room'||type==='table'||type==='lobby'&&ws.service!=='island'){
        const {room}=seat(ws,services,true);
        if(room){
          const state=snapshot(ws,services[ws.service],room,JSON.parse(body));
          if(state.ticket)args[0]={compress:false};
          body=JSON.stringify(state);
        }
      }else if(['expired','removed','gone','home','left'].includes(type)){
        const {reason,message}=JSON.parse(body);
        ws.lastRoom=null;
        body=JSON.stringify({type:'gone',reason:reason||message||''});
      }
    }
    return send.call(this,body,...args);
  };
}
function dispatch(ws,services,m){
  if(!m||typeof m.op!=='string')throw Error('无效指令');
  const key=ws.service,svc=services[key],{room:r,code}=seat(ws,services,true);
  const {op,name,face,opts={}}=m;
  if(op==='act'&&!svc.spec){
    if(!r||!actions[key]?.includes(m.action))throw Error('无效的游戏动作');
    return svc.message(ws,{...m.data,op:m.action,rev:m.rev});
  }
  if(op==='resume'){
    if(r)throw Error('请先离开当前房间');
    if(key==='parcel')return svc.message(ws,{...m,op:'bind'});
    if(key==='island')return svc.message(ws,{...m,op:'bind',key:m.ticket});
    if(key==='arena')return svc.message(ws,{op:'hello',link:m.ticket,key:m.key});
    if(key==='auction'||key==='tanks')return svc.message(ws,{op:'hello',key:m.ticket});
    return svc.message(ws,m);
  }
  if(op==='join'){
    if(r)throw Error('请先离开当前房间');
    if(typeof m.code!=='string'||!/^\d{4}$/.test(m.code))throw Error('请输入四位房间号');
    const dest=svc.rooms.get(m.code);
    if(!dest||dest.solo)throw Error('没有找到这个房间');
    if(phase(dest)!=='lobby')throw Error(key==='banner'?'房间已开战，请等待下一局':'已经开局，请等房主返回房间');
    return svc.message(ws,{op,name,face,autoFace:m.autoFace,code:m.code,id:m.code,wire:m.wire});
  }
  if(op==='create'||op==='solo'){
    if(r)throw Error('请先离开当前房间');
    return svc.message(ws,svc.spec?m:{...opts,op,name,face,wire:m.wire});
  }
  if(['settings','start','kick'].includes(op)){
    const entries=r&&occupants(r,svc),self=entries?.find(p=>p.socket===ws);
    if(!self?.host)throw Error('请由房主操作');
    if(op==='kick'&&!ws.cabinet){
      if(ws.arcadeChat?.manage&&typeof m.rev==='string'){
        host.refresh(ws,{room:r,code},svc,(_,event)=>ws.send(JSON.stringify({type:'arcadeChat',...event})));
        if(!host.kick(ws,m,svc))throw Error('座位已变化，请重新选择');
        return;
      }
      const prev=ws.lastRoom;
      const selected=prev?.r===r&&host.target(m,code,prev.rev,prev.entries);
      const current=entries.find(p=>p.user===selected?.user);
      if(!selected||!current||current===self||current.user!==selected.user||
        current.socket!==selected.socket||phase(r)==='end'||r.solo)throw Error('座位已变化，请重新选择');
      return host.remove(ws,svc,r,current);
    }
    if(op==='settings'&&!svc.spec){
      if(phase(r)!=='lobby')throw Error('请在等待时设置');
      if(key==='office')return svc.message(ws,{op:'chief',index:opts.chief});
      if(['cart','parcel','echo'].includes(key)){
        for(const field of ['map','size'])if(Object.hasOwn(opts,field))svc.message(ws,{op:field,[field]:opts[field]});
        return;
      }
      return svc.message(ws,{...opts,op:key==='tanks'?'options':'settings'});
    }
  }
  if(op==='leave'&&r){
    svc.message(ws,{op});
    if(ws.lastRoom)ws.send(JSON.stringify({type:'gone'}));
    return;
  }
  if(op==='portrait'&&(key==='arena'||key==='auction'))return svc.message(ws,m);
  if(op==='merchant'&&key==='auction')return svc.message(ws,m);
  if(!svc.spec&&!['hello','bind','start','again','lobby','leave','chat','auto','control','input',
    'ping','save','records','board','face','state'].includes(op))throw Error('无效指令');
  return svc.message(ws,m);
}
module.exports={dispatch,attach};
