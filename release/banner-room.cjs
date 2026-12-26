'use strict';
const {roomFace}=require('./online-utils.cjs');
const {sendRoom}=require('./transport.cjs');
const {randomInt,randomBytes}=require('node:crypto');
const R=require('./public/banner/rules.js'),AI=require('./banner-ai.cjs');
const send=(ws,data)=>{if(ws?.readyState===1)ws.send(JSON.stringify(data))};
const username=name=>typeof name==='string'?Array.from(name.normalize('NFKC').replace(/[\p{Cc}\p{Cf}<>]/gu,'').trim()).slice(0,10).join(''):'';
const token=()=>randomBytes(20).toString('hex');
const seats={duel:2,tri:3,free:4,teams:4};
function settings(m={}){
  return {map:R.validMap(m.map)?m.map:0,mode:typeof m.mode==='string'&&Object.hasOwn(seats,m.mode)?m.mode:'duel',
    gold:[300,500,800,1200].includes(m.gold)?m.gold:500,seconds:[0,90,180,300].includes(m.seconds)?m.seconds:180};
}
function seat(r,i){return r.opts.mode==='teams'?[0,2,1,3][i]:i}
const online=r=>r.users.filter(u=>u.ws);
const playing=r=>r.game?.phase==='play';
class BannerRooms{
  constructor(){
    this.rooms=new Map();
    this.busy=k=>this.rooms.has(k);
    this.onActivity=()=>{};
  }
  code(){
    const n=randomInt(9000);
    for(let i=0;i<9000;i++){
      const key=String(1000+(i+n)%9000);
      if(!this.busy(key))return key;
    }
    throw Error('房间已满');
  }
  message(ws,m){
    if(!m||typeof m.op!=='string')return;
    const {op}=m;
    const r=ws.banner;
    if(!r){
      if(op==='resume')return this.resume(ws,m.ticket);
      if(['create','join','solo'].includes(op))this.enter(ws,m);
      return;
    }
    const u=r.users.find(v=>v.ws===ws);
    if(!u)return;
    if(op==='leave'){this.remove(r,u);return}
    if(op==='chat'){
      if(r.solo||typeof m.text!=='string')return;
      const text=m.text.replace(/[\p{Cc}\p{Zl}\p{Zp}]+/gu,' ').replace(/[\u061c\u200b\u200e\u200f\u202a-\u202e\u2066-\u2069]/gu,'').trim();
      if(!/[^\s\p{Cf}\p{M}]/u.test(text))return;
      if(Array.from(text).length>120)throw Error('每条最多 120 字');
      const time=Date.now();
      u.sent=u.sent.filter(t=>time-t<5000);
      if(u.sent.length>=5)throw Error('发得太快了，请稍等');
      u.sent.push(time);
      for(const v of online(r))send(v.ws,{type:'chat',name:u.name,text,seat:r.game?u.seat:seat(r,r.users.indexOf(u)),mine:v===u,time});
      return;
    }
    if(op==='cmd'){
      if(!playing(r))throw Error('当前没有战斗');
      if(m.rev!==r.rev)throw Error('战场已更新，请重新选择');
      const ev=R.play(r.game,u.seat,m.cmd);
      u.missed=0;
      this.advance(r,ev);
      return;
    }
    if(op==='back'&&u.auto){
      u.auto=false;u.missed=0;
      this.schedule(r);this.sync(r);return;
    }
    if(online(r)[0]!==u)throw Error('请由房主操作');
    if(op==='again'&&r.game?.phase==='end'){
      r.game=null;
      if(r.solo)this.start(r);
      else this.advance(r);
      return;
    }
    if(r.game)return;
    if(op==='settings'){
      const opts=settings(m);
      if(seats[opts.mode]<r.users.length)throw Error('当前玩家人数超过所选模式');
      r.opts=opts;this.advance(r);
    }
    if(op==='start'){
      if(online(r).length<2)throw Error('等待另一名玩家加入');
      if(online(r).length!==r.users.length)throw Error('请等待玩家重新连接');
      this.start(r);
    }
  }
  enter(ws,m){
    const solo=m.op==='solo',name=username(m.name)||(solo?'领主':'');
    if(!name)throw Error('请输入昵称');
    let r;
    if(m.op==='join'){
      r=this.rooms.get(String(m.code));
      if(!r||r.solo)throw Error('未找到房间');
      if(r.game)throw Error('房间已开战，请等待下一局');
      if(r.users.length>=4)throw Error('房间已满');
      if(r.users.some(u=>u.name===name))throw Error('昵称重复，换一个试试');
      if(r.users.length>=seats[r.opts.mode])r.opts.mode=r.users.length===2?'tri':'free';
    }else{
      r={code:solo?'solo-'+token():this.code(),users:[],opts:solo&&m.campaign==='bridge'?{...settings({gold:300}),campaign:'bridge'}:settings(m),solo,game:null,rev:0,due:0};
      this.rooms.set(r.code,r);
    }
    const u={name,ws,face:roomFace(m.face,r.users.length),seat:null,ticket:token(),sent:[],missed:0,auto:false};
    ws.banner=r;r.users.push(u);
    if(solo)this.start(r);
    else this.advance(r);
  }
  start(r){
    const n=seats[r.opts.mode];
    const names=R.colors.slice(0,n).map(c=>c+'军团');
    r.users.forEach((u,i)=>{
      u.seat=seat(r,i);names[u.seat]=u.name;u.auto=false;u.missed=0;
    });
    const first=r.solo?0:randomInt(n);
    r.game=r.solo&&r.opts.campaign==='bridge'?R.bridgeBattle(names[0]):R.create(names,{...r.opts,teams:r.opts.mode==='teams',first});
    r.ply=0;this.advance(r);
  }
  advance(r,ev=null){
    this.record?.(r,ev);
    r.rev++;
    if(playing(r)&&r.game.ply!==r.ply){
      r.ply=r.game.ply;
      r.due=!r.solo&&r.opts.seconds?Date.now()+r.opts.seconds*1000:0;
    }
    if(!playing(r))r.due=0;
    r.showUntil=ev?.kind==='attack'?Date.now()+(ev.back?1730:900):0;
    this.schedule(r);
    this.sync(r,ev);
    const status=r.users.length+':'+(r.game?.phase||'lobby');
    if(status!==r.status){r.status=status;this.onActivity()}
  }
  schedule(r){
    clearTimeout(r.timer);
    if(!playing(r)||!online(r).length)return;
    const g=r.game,u=r.users.find(c=>c.seat===g.turn);
    if(u&&!u.ws&&!u.auto)return; // A reconnect grace period is already scheduled.
    const bot=!u||u.auto;
    if(!bot&&!r.due)return;
    const delay=bot?Math.max(r.solo?580:780,(r.showUntil||0)-Date.now()):Math.max(1,r.due-Date.now());
    r.timer=setTimeout(()=>{
      if(!bot){
        if(++u.missed>=2)u.auto=true;
        this.advance(r,R.play(g,g.turn,{kind:'end'}));
        return;
      }
      try{
        const cmd=AI.choose(g);
        this.advance(r,R.play(g,g.turn,cmd));
      }catch(e){
        console.error('banner AI',e.message);
        if(g.phase==='play')this.advance(r,R.play(g,g.turn,{kind:'end'}));
      }
    },delay);
    r.timer.unref();
  }
  sync(r,ev=null){
    const host=online(r)[0];
    const users=r.users.map((u,i)=>({seat:r.game?u.seat:seat(r,i),name:u.name,face:u.face,online:!!u.ws,host:u===host,auto:u.auto}));
    const base={type:'room',rev:r.rev,code:r.solo?'':r.code,solo:r.solo,opts:r.opts,users,
      game:r.game,ev,remaining:r.due?Math.max(1,r.due-Date.now()):0};
    r.users.forEach((u,i)=>sendRoom(u.ws,{...base,me:users[i].seat,ticket:u.ticket,host:u===host}));
  }
  resume(ws,ticket){
    for(const r of this.rooms.values()){
      const u=r.users.find(v=>v.ticket===ticket);
      if(!u)continue;
      if(u.ws){
        u.ws.banner=null;
        send(u.ws,{type:'gone',reason:'该座位已在其他页面恢复'});
      }
      clearTimeout(u.expire);
      ws.banner=r;u.ws=ws;u.auto=false;u.missed=0;
      this.schedule(r);this.sync(r);this.onActivity();return;
    }
    send(ws,{type:'gone',reason:'原房间已关闭'});
  }
  logout(ws){
    const r=ws.banner;
    if(!r)return;
    const u=r.users.find(v=>v.ws===ws);
    if(!u)return;
    u.ws=ws.banner=null;
    // Keep the seat through a page reload. If the player does not return,
    // the computer inherits the army and the first live peer takes ownership.
    u.expire=setTimeout(()=>this.remove(r,u),r.solo?120000:30000);
    u.expire.unref();
    this.schedule(r);this.sync(r);this.onActivity();
  }
  remove(r,u){
    clearTimeout(u.expire);
    if(u.ws)u.ws.banner=null;
    r.users.splice(r.users.indexOf(u),1);
    if(r.users.length===0){
      clearTimeout(r.timer);this.rooms.delete(r.code);this.onActivity();
    }else if(!r.game)this.advance(r);
    else {this.schedule(r);this.sync(r);this.onActivity()}
  }
  close(){
    for(const r of this.rooms.values()){
      clearTimeout(r.timer);
      for(const u of r.users)clearTimeout(u.expire);
    }
    this.rooms.clear();
  }
}
module.exports={BannerRooms};
