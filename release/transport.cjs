'use strict';
const {pack}=require('./public/shared-frame.js');
const {gzipSync,brotliCompressSync,constants}=require('node:zlib');

// One stream per peer. Retain the server history so successive snapshots share a
// dictionary. Client messages are independent. Credentials never enter the stream.
const compression={
  clientNoContextTakeover:true,
  zlibDeflateOptions:{level:3,memLevel:6},
  concurrencyLimit:4
};

function sendRoom(ws,packet){
  if(ws?.readyState!==1)return;
  if((ws.protocol==='arcade.v2'||ws.protocol==='arcade.v3')&&ws.sentTicket===packet.ticket){
    // Reconnecting opens a new socket, so it receives the ticket again.
    const {ticket,...state}=packet;
    ws.send(JSON.stringify(state));
  }else{
    ws.send(JSON.stringify(packet),{compress:false});
    ws.sentTicket=packet.ticket;
  }
}

// Only Cart and Parcel expose a common view. Never cache or reuse private
// snapshots across seats. A skipped frame must not advance that peer's cursor.
function sendSharedFrame(room,view){
  const bodies=new Map();
  for(const ws of room.clients){
    if(ws.readyState!==1||ws.bufferedAmount>135000&&view.phase!=='end')continue;
    const compact=(ws.protocol==='arcade.v2'||ws.protocol==='arcade.v3');
    const last=compact?room.sentEvents.get(ws)||0:-1;
    if(!bodies.has(last)){
      const body=compact?'"snap":'+JSON.stringify(pack(view,last)):'"view":'+JSON.stringify(view);
      bodies.set(last,body);
    }
    ws.send(`{"type":"frame","host":${ws===room.clients[0]},"me":${ws.seat},"turn":${room.turn},${bodies.get(last)}}`);
    if(compact)room.sentEvents.set(ws,view.events.at(-1)?.id||0);
  }
}

function encode(buf){
  const gzip=gzipSync(buf,{level:8});
  const br=brotliCompressSync(buf,{params:{[constants.BROTLI_PARAM_QUALITY]:5}});
  return {gzip,br};
}
function selectEncoding(header=''){
  const quality=new Map();
  for(const part of header.toLowerCase().split(',')){
    const [name,...params]=part.trim().split(/\s*;\s*/);
    const q=params.find(p=>/^q\s*=/.test(p));
    quality.set(name,q?Number(q.split('=')[1]):1);
  }
  const score=name=>quality.get(name)??quality.get('*')??0;
  const br=score('br'),gzip=score('gzip');
  if(br>0&&br>=gzip)return 'br';
  return gzip>0?'gzip':'';
}
module.exports={compression,sendRoom,sendSharedFrame,encode,selectEncoding};
