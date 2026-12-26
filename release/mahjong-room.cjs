'use strict';
const {sendRoom}=require('./transport.cjs');
const {randomInt,randomBytes}=require('node:crypto');
const Game=require('./mahjong-game.cjs');
const names=['橘掌柜','熊师傅','小白桃','胡阿七','猫头鹰','柴队长','二哈','蛙老板','小栗子'];
const nickname=value=>typeof value==='string'?Array.from(value.normalize('NFKC')
  .replace(/[\p{Cc}\p{Cf}<>]/gu,'').trim()).slice(0,10).join(''):'';
const token=()=>randomBytes(20).toString('hex');
const send=(ws,data)=>{if(ws?.readyState===1)ws.send(JSON.stringify(data))};
const online=r=>r.users.filter(u=>u.ws);
const host=r=>r.users.find(u=>u.ws);
const active=r=>r.game&&r.game.phase!=='end';
const settings=m=>({mode:m.mode==='flow'?'flow':'battle',red:m.red===true});
const moves=new Set(['exchange','lack','discard','hu','kong','peng','pass']);
class MahjongRooms{
  constructor(){
    this.rooms=new Map();
    this.busy=code=>this.rooms.has(code);
    this.onActivity=()=>{};
  }
  code(){
    const start=randomInt(9000);
    for(let i=0;i<9000;i++){
      const code=String(1000+(start+i)%9000);
      if(!this.busy(code))return code;
    }
    throw Error('房间已满');
  }
  message(ws,m){
    if(!m||typeof m.op!=='string')return;
    const {op}=m,r=ws.mahjong;
    if(!r){
      if(op==='resume')return this.resume(ws,m.ticket);
      if(['create','solo','join'].includes(op))this.enter(ws,m);
      return;
    }
    const u=r.users.find(v=>v.ws===ws);
    if(!u)return;
    if(op==='leave')return this.remove(r,u);
    if(op==='speed'&&r.solo){
      r.fast=m.fast===true;this.schedule(r);this.sync(r);return;
    }
    if(op==='auto'&&active(r)){
      u.auto=m.on===true;
      this.schedule(r);this.sync(r);return;
    }
    if(moves.has(op)){
      if(!active(r))throw Error('本局已结束');
      // Concurrent exchange, lack and response choices belong to one step.
      // An update from another seat must not invalidate a pending choice.
      if(!Number.isInteger(m.rev)||m.rev<r.stepRev||m.rev>r.rev)throw Error('牌桌已更新，请重新选择');
      if(u.auto)throw Error('请先取消托管');
      this.move(r,u.seat,m);
      return;
    }
    if(host(r)!==u)throw Error('请由房主操作');
    if(op==='lobby'&&!r.solo&&r.game?.phase==='end'){
      r.game=null;r.seatStates=null;r.handNo=0;
      return this.update(r);
    }
    if(!r.game&&op==='settings'&&!r.solo){
      r.opts=settings({...r.opts,...m});
      return this.update(r);
    }
    if((!r.game&&op==='start')||(op==='again'&&r.game?.phase==='end')){
      if(!r.solo&&online(r).length<2)throw Error('至少两位玩家才能开局');
      if(online(r).length!==r.users.length)throw Error('请等待其他玩家重新连接');
      if(r.game&&r.users.length!==r.humans)throw Error('玩家已离开，请先返回房间');
      this.start(r);
    }
  }
  enter(ws,m){
    const solo=m.op==='solo',name=nickname(m.name)||(solo?'我':'');
    if(!name)throw Error('请先输入昵称');
    let r;
    if(m.op==='join'){
      if(!/^\d{4}$/.test(String(m.code)))throw Error('请输入四位房号');
      r=this.rooms.get(String(m.code));
      if(!r||r.solo)throw Error('没有找到这个房间');
      if(r.game)throw Error('已经开局，请等房主返回房间');
      if(r.users.length>=4)throw Error('牌桌已满');
      if(r.users.some(u=>u.name===name))throw Error('昵称重复了，换一个试试');
    }else{
      r={code:solo?'solo-'+token():this.code(),solo,users:[],rev:0,game:null,handNo:0,
        fast:solo&&m.fast===true,opts:settings(m)};
      this.rooms.set(r.code,r);
    }
    let face=Number.isInteger(m.face)&&m.face>=0&&m.face<9?m.face:0;
    if(r.users.some(v=>v.face===face))face=names.findIndex((_,i)=>r.users.every(v=>v.face!==i));
    const u={name,face,seat:r.users.length,ws,ticket:token(),auto:false};
    r.users.push(u);ws.mahjong=r;
    if(solo)this.start(r);
    else this.update(r);
  }
  start(r){
    const prev=r.game;
    const players=r.users.map((u,i)=>{
      u.seat=i;u.auto=false;
      return {name:u.name,face:u.face};
    });
    r.humans=players.length;
    for(const [face,nick] of names.entries()){
      if(players.length===4)break;
      if(players.some(p=>p.face===face))continue;
      let name=nick;
      while(players.some(p=>p.name===name))name+='·';
      players.push({name,face});
    }
    if(prev)players.forEach((p,i)=>{p.total=prev.players[i].total});
    const dealer=prev?.first??(prev?(prev.dealer+1)%4:r.solo?0:randomInt(4));
    r.game=Game.create(players,r.opts,dealer);
    // Seats remain fixed for the hand even when the live user list shrinks.
    r.seatStates=players.map((_,i)=>i<r.humans?'player':'bot');
    r.handNo++;
    this.record?.(r);
    this.update(r);
  }
  move(r,seat,m){
    const step=r.game.step;
    Game.act(r.game,seat,m);
    this.record?.(r,seat,m,seat>=r.humans||!!r.users[seat]?.auto);
    this.update(r,step!==r.game.step);
  }
  update(r,boundary=true){
    r.rev++;
    if(boundary)r.stepRev=r.rev;
    this.schedule(r);
    this.sync(r);this.onActivity();
  }
  automated(r){
    return Game.pending(r.game).filter(i=>{
      const owner=r.users.find(u=>u.seat===i);
      return !owner||owner.auto;
    });
  }
  schedule(r){
    clearTimeout(r.timer);
    if(!active(r)||!online(r).length||!this.automated(r).length)return;
    const g=r.game;
    const ms={exchange:225,lack:250,react:440,play:770}[g.phase];
    r.timer=setTimeout(()=>{
      if(g!==r.game||!active(r))return;
      const seat=this.automated(r)[0];
      if(seat!==undefined)this.move(r,seat,Game.auto(g,seat));
    },r.fast?Math.round(ms*.26):ms);
    r.timer.unref();
  }
  sync(r){
    const owner=host(r);
    const users=r.users.map((u,i)=>({name:u.name,face:u.face,online:!!u.ws,host:u===owner,seat:r.game?u.seat:i,auto:u.auto}));
    const common={type:'room',rev:r.rev,solo:r.solo,code:r.solo?'':r.code,opts:r.opts,
      handNo:r.handNo,users,fast:r.fast,
      canAgain:r.game?.phase==='end'&&online(r).length===r.humans};
    if(r.game){
      common.seatStates=r.seatStates.slice();
      for(const u of users){
        if(!u.online)common.seatStates[u.seat]=u.auto&&active(r)?'offlineAuto':'offline';
        else if(u.auto&&active(r))common.seatStates[u.seat]='auto';
      }
    }
    r.users.forEach((u,i)=>{
      if(!u.ws)return;
      sendRoom(u.ws,{...common,me:users[i].seat,host:u===owner,ticket:u.ticket,
        game:r.game?Game.view(r.game,u.seat):null});
    });
  }
  resume(ws,ticket){
    for(const r of this.rooms.values()){
      const u=r.users.find(v=>v.ticket===ticket);
      if(!u)continue;
      if(u.ws){
        u.ws.mahjong=null;
        send(u.ws,{type:'gone',reason:'座位已在另一个页面恢复'});
      }
      clearTimeout(u.expire);u.ws=ws;ws.mahjong=r;
      u.auto=false;
      this.schedule(r);this.sync(r);this.onActivity();
      return;
    }
    send(ws,{type:'gone',reason:'原房间已经关闭'});
  }
  logout(ws){
    const r=ws.mahjong;
    if(!r)return;
    const u=r.users.find(v=>v.ws===ws);
    if(!u)return;
    ws.mahjong=u.ws=null;
    u.expire=setTimeout(()=>this.remove(r,u),r.solo?120000:30000);
    u.expire.unref();
    this.schedule(r);this.sync(r);this.onActivity();
  }
  remove(r,u){
    clearTimeout(u.expire);
    if(r.game)r.seatStates[u.seat]=!active(r)?'left':u.ws?'takenOver':'expired';
    if(u.ws)u.ws.mahjong=null;
    r.users.splice(r.users.indexOf(u),1);
    if(!r.users.length){
      clearTimeout(r.timer);this.rooms.delete(r.code);
    }else if(!r.game)return this.update(r);
    else{this.schedule(r);this.sync(r)}
    this.onActivity();
  }
  close(){
    for(const r of this.rooms.values()){
      clearTimeout(r.timer);
      for(const u of r.users)clearTimeout(u.expire);
    }
    this.rooms.clear();
  }
}
module.exports={MahjongRooms};
