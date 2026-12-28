'use strict';
const host=require('./online-host.cjs');
const {randomInt}=require('node:crypto');

// A room is an object held by the game, never a number supplied by a chat client.
function seat(ws,services){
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
  if(room?.solo)room=null;
  return {room,native:!!room&&native,name:name||'',code:String(room?.code??room?.id??'')};
}

function clean(text){
  if(typeof text!=='string')return '';
  return text.replace(/[\p{Cc}\p{Zl}\p{Zp}]+/gu,' ')
    .replace(/[\u061c\u200b\u200e\u200f\u202a-\u202e\u2066-\u2069]/gu,'').trim();
}
function send(ws,event){
  if(ws.readyState===1&&ws.bufferedAmount<256000)
    ws.send(JSON.stringify({type:'arcadeChat',...event}));
}
class ChatHub{
  constructor(services,clients){
    this.services=services;
    this.clients=clients;
    this.counter=randomInt(1000,10000);
  }
  sync(ws){
    const c=ws.arcadeChat;
    if(!c)return;
    const next=seat(ws,this.services);
    if(c.manage)host.refresh(ws,next,this.services[ws.service],send);
    if(c.room===next.room&&c.name===next.name&&c.native===next.native)return;
    Object.assign(c,next);
    send(ws,{event:'state',room:c.code,native:c.native,name:c.name,guest:c.guest});
  }
  message(ws,m){
    if(m.op==='chat:watch'){
      if(!ws.arcadeChat){
        ws.arcadeChat={guest:'游客'+this.counter,times:[],manage:m.manage===true};
        this.counter=this.counter===9999?1000:this.counter+1;
        this.sync(ws);
      }
      return;
    }
    const c=ws.arcadeChat;
    if(!c)return;
    this.sync(ws);
    const error=message=>send(ws,{event:'error',message});
    if(m.op==='kick'){
      if(!host.kick(ws,m,this.services[ws.service]))return error('房主或座位已变化，请重新选择');
      for(const peer of this.clients)if(peer.service===ws.service)this.sync(peer);
      return;
    }
    const isRoom=m.channel==='room';
    if(!isRoom&&m.channel!=='public')return error('请先选择聊天频道');
    if(isRoom&&(!c.room||m.room!==c.code||c.native))return error('房间已变化，请重新确认发送对象');
    const text=clean(m.text);
    if(!/[^\s\p{Cf}\p{M}]/u.test(text))return error('消息不能为空');
    if(Array.from(text).length>120)return error('每条消息最多 120 个字');
    const now=Date.now();
    c.times=c.times.filter(t=>now-t<5000);
    if(c.times.length>=5)return error('发得太快，请稍候再试');
    c.times.push(now);
    const alias=clean(m.name).normalize('NFKC').replace(/[<>\p{Cf}]/gu,'').trim();
    const name=c.name||Array.from(alias).slice(0,12).join('')||c.guest;
    const event={event:'message',channel:m.channel,room:isRoom?c.code:'',name,text,time:now,game:ws.service};
    for(const client of this.clients){
      if(!client.arcadeChat||client.readyState!==1)continue;
      if(isRoom&&(client.service!==ws.service||seat(client,this.services).room!==c.room))continue;
      send(client,{...event,mine:client===ws});
    }
  }
}
module.exports={ChatHub};
