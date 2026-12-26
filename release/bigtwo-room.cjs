'use strict';
const {randomBytes,randomInt}=require('node:crypto');
const {sendRoom}=require('./transport.cjs');
const E=require('./public/chudi/engine.js');
const host=r=>r.users.find(u=>u.ws);
const send=(ws,m)=>{if(ws?.readyState===1)ws.send(JSON.stringify(m))};
const playing=r=>r.game?.phase==='play';
class BigTwoRooms{
  rooms=new Map();
  busy=code=>this.rooms.has(code);
  onActivity=()=>{};
  code(){
    const start=randomInt(9000);
    for(let n=0;n<9000;n++){
      const code=String(1000+(start+n)%9000);
      if(!this.busy(code))return code;
    }
    throw Error('暂无空房');
  }
  message(ws,m){
    if(!m||typeof m.op!=='string')return;
    const {op}=m,r=ws.bigtwo;
    if(!r){
      if(op==='resume')return this.resume(ws,m.ticket);
      if(['join','create','solo'].includes(op))this.enter(ws,m);
      return;
    }
    const u=r.users.find(v=>v.ws===ws);
    if(!u)return;
    if(op==='leave')return this.remove(r,u);
    if(op==='play'){
      if(!playing(r)||m.rev!==r.rev||u.seat!==r.game.turn)throw Error('还没轮到你，或牌桌已变动');
      if(!Array.isArray(m.cards)||m.cards.length>5)throw Error('请选择有效手牌');
      E.play(r.game,m.cards);
      return this.advance(r);
    }
    if(host(r)!==u)throw Error('请由房主操作');
    if(playing(r))return;
    if(op==='lobby'&&!r.solo){
      r.game=null;
      return this.advance(r);
    }
    if(op==='start')this.start(r);
  }
  enter(ws,m){
    const solo=m.op==='solo';
    const name=Array.from(String(m.name||'').normalize('NFKC').replace(/[\p{Cc}\p{Cf}<>&]/gu,'').trim()).slice(0,10).join('')||'牌友';
    let r;
    if(m.op==='join'){
      r=this.rooms.get(String(m.code));
      if(!r||r.solo)throw Error('请核对四位房号');
      if(r.game)throw Error('请等房主返回房间');
      if(r.users.length>=4)throw Error('四席已满');
    }else{
      r={code:this.code(),solo,users:[],game:null,rev:0};
      this.rooms.set(r.code,r);
    }
    let nick=name;
    while(r.users.some(u=>u.name===nick))nick+='·';
    const face=Number.isInteger(m.face)&&m.face>=0&&m.face<9?m.face:0;
    r.users.push({name:nick,face,ws,ticket:randomBytes(20).toString('hex')});
    ws.bigtwo=r;
    if(solo)this.start(r);
    else this.advance(r);
  }
  start(r){
    if(!r.solo&&r.users.length<2)throw Error('请等至少一位牌友加入');
    if(r.users.some(u=>!u.ws))throw Error('等待牌友重连');
    r.users.forEach((u,i)=>u.seat=i);
    r.names=Array.from({length:4},(_,i)=>r.users[i]?.name||['','阿乐','小满','九叔'][i]);
    const free=Array.from({length:9},(_,i)=>i).filter(i=>!r.users.some(u=>u.face===i));
    r.faces=r.names.map((_,i)=>r.users[i]?.face??free.shift());
    r.takeoverAt=Array(4).fill(null);
    r.game=E.start({id:'hk',humans:r.users.length});
    this.advance(r);
  }
  advance(r){
    r.rev++;
    if(r.game)r.game.phase=r.game.winner===null?'play':'end';
    this.sync(r);
  }
  sync(r){
    clearTimeout(r.timer);
    const g=r.game,owner=host(r);
    const users=r.users.map((u,i)=>({name:u.name,face:u.face,seat:g?u.seat:i,online:!!u.ws,host:u===owner}));
    r.users.forEach((u,i)=>{
      if(!u.ws)return;
      const me=users[i].seat;
      sendRoom(u.ws,{type:'room',ticket:u.ticket,rev:r.rev,solo:r.solo,code:r.solo?'':r.code,
        host:u===owner,me,users,game:g?{names:r.names,takeoverAt:r.takeoverAt,faces:r.faces,hand:g.hands[me],counts:g.hands.map(h=>h.length),
          turn:g.turn,must:g.must,owner:g.owner,top:g.top,winner:g.winner,dragon:g.dragon,
          bill:g.bill,history:g.history,
          reveal:g.winner===null?undefined:g.hands.map((hand,i)=>i!==g.winner?hand:
            g.dragon?g.initial.slice(i*13,i*13+13):g.history.at(-1).cards)}:null});
    });
    this.onActivity();
    if(playing(r)&&owner&&!r.users.some(u=>u.seat===g.turn)){
      r.timer=setTimeout(()=>{
        E.play(g,E.choose(E.view(g)));
        this.advance(r);
      },1250);
      r.timer.unref();
    }
  }
  resume(ws,ticket){
    for(const r of this.rooms.values()){
      const u=r.users.find(v=>v.ticket===ticket);
      if(!u)continue;
      if(u.ws){
        u.ws.bigtwo=null;
        send(u.ws,{type:'gone',reason:'座位已在其他页面恢复'});
      }
      clearTimeout(u.expire);
      u.ws=ws;ws.bigtwo=r;
      return this.sync(r);
    }
    send(ws,{type:'gone',reason:'房间已关闭或留座已过期'});
  }
  logout(ws){
    const r=ws.bigtwo,u=r?.users.find(v=>v.ws===ws);
    if(!u)return;
    u.ws=ws.bigtwo=null;
    u.expire=setTimeout(()=>this.remove(r,u),30000);
    u.expire.unref();
    this.sync(r);
  }
  remove(r,u){
    clearTimeout(u.expire);
    if(u.ws)u.ws.bigtwo=null;
    if(playing(r)){
      // Only leave or seat expiry transfers control, never a temporary disconnect.
      r.takeoverAt[u.seat]=r.game.history.length;
      r.faces[u.seat]=Array.from({length:9},(_,i)=>i).find(i=>!r.faces.includes(i));
    }
    r.users.splice(r.users.indexOf(u),1);
    if(!r.users.length)this.rooms.delete(r.code);
    this.sync(r);
  }
  close(){
    for(const r of this.rooms.values()){
      clearTimeout(r.timer);
      for(const u of r.users)clearTimeout(u.expire);
    }
    this.rooms.clear();
  }
}
module.exports={BigTwoRooms};
