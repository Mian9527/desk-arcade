'use strict';
const host=require('./online-host.cjs');
const {randomInt}=require('node:crypto');

const {seat}=require('./online-seats.cjs');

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
    if(Number.isInteger(m.portrait)&&m.portrait>=0&&m.portrait<135)event.portrait=m.portrait;
    for(const client of this.clients){
      if(!client.arcadeChat||client.readyState!==1)continue;
      if(isRoom&&(client.service!==ws.service||seat(client,this.services).room!==c.room))continue;
      send(client,{...event,mine:client===ws});
    }
  }
}
module.exports={ChatHub};
