'use strict';
const {roomFace}=require('./online-utils.cjs');
const {randomInt,randomBytes}=require('node:crypto');
const {performance}=require('node:perf_hooks');
const Game=require('./tank-game.cjs'),W=require('./public/tanks/world.js');
const check=(x,msg)=>{if(!x)throw Error(msg)};
const send=(socket,body)=>{
  if(socket?.readyState===1&&socket.bufferedAmount<256000)socket.send(JSON.stringify(body),{compress:body.type!=='user'&&body.type!=='pong'});
};
function nickname(name){
  check(typeof name==='string'&&name.length<50,'请输入昵称');
  name=name.trim().normalize('NFKC').replace(/ +/g,' ');
  check(/^[\p{L}\p{N}][\p{L}\p{N}\p{M} _·-]{0,11}$/u.test(name),'昵称用 1 到 12 个字，以文字或数字开头');
  return name;
}
function options(m){
  const {map=0,mode='free',difficulty=1}=m;
  check(Number.isInteger(map)&&W.maps[map]&&Object.hasOwn(W.modes,mode)&&typeof mode==='string'&&Number.isInteger(difficulty)&&W.levels[difficulty],'对战设置无效');
  return {map,mode,difficulty};
}
class TankRooms{
  constructor(){
    this.rooms=new Map();this.users=new Map();this.onActivity=()=>{};this.busy=()=>false;
    this.previous=performance.now();this.bank=0;this.lastSweep=0;
    this.timer=setInterval(()=>this.advance(),13);this.timer.unref();
  }
  sendHome(u){send(u.ws,{type:'home'})}
  hello(ws,key){
    check(!ws.user,'已经连接');
    let u=typeof key==='string'&&this.users.get(key);
    if(!u){
      u={key:randomBytes(24).toString('base64url'),name:'',room:null,move:Game.input()};
      this.users.set(u.key,u);
    }
    if(u.ws&&u.ws!==ws){
      const old=u.ws;old.user=null;old.close(4001,'moved');
    }
    u.ws=ws;ws.user=u;u.move=Game.input();u.last=0;u.away=0;
    send(ws,{type:'user',key:u.key,name:u.name});
    if(!u.room)return this.sendHome(u);
    const r=u.room,i=r.members.indexOf(u);
    if(r.game)r.game.players[i].offline=false;
    this.sync(r);
  }
  create(u,solo,m){
    check(!u.room,'请先离开当前房间');check(this.rooms.size<128,'房间已满');
    const opts=options(m);u.name=nickname(m.name);u.face=roomFace(m.face);
    let code;
    do{code=String(randomInt(1000,10000))}while(this.rooms.has(code)||this.busy(code));
    const room={code,host:u,members:[u,null,null,null],solo,opts,game:null,match:0,updated:Date.now()};
    this.rooms.set(code,room);u.room=room;
    if(solo)return this.start(u);
    this.sync(room);
  }
  join(u,m){
    check(!u.room,'请先离开当前房间');
    const r=this.rooms.get(m.code);
    check(r&&!r.solo,'没有找到这个房间');check(!r.game,'这一局已开始，请等房主返回房间');
    const i=r.members.indexOf(null);check(i>=0,'房间已满');
    const name=nickname(m.name);
    check(!r.members.some(v=>v&&v.name.toLowerCase()===name.toLowerCase()),'房间里已有同名车手，请换一个昵称');
    u.name=name;u.face=roomFace(m.face,i);r.members[i]=u;u.room=r;this.sync(r);
  }
  start(u){
    const r=u.room;
    check(r&&r.host===u&&!r.game,'只有房主可以开局');
    check(r.solo||r.members.filter(Boolean).length>=2,'等待另一名玩家加入');
    check(!r.members.some(x=>x&&!x.ws),'有人正在重连，请稍候');
    r.match++;r.game=Game.create(r.opts,r.members);
    for(const member of r.members)if(member)member.move=Game.input();
    this.sync(r);
  }
  sync(r){
    r.updated=Date.now();
    const members=r.members.map((m,i)=>({name:m?.name||r.game?.players[i].name||W.bots[i],human:!!m,face:m?.face,online:!!m?.ws,host:m===r.host}));
    for(const [i,u] of r.members.entries()){
      if(!u?.ws)continue;
      send(u.ws,{type:'room',you:i,host:r.host===u,solo:r.solo,code:r.solo?'':r.code,opts:r.opts,members,match:r.match,playing:!!r.game});
      if(r.game)send(u.ws,Game.frame(r.game,i));
    }
    this.onActivity();
  }
  leave(u){
    const r=u.room;if(!r)return this.sendHome(u);
    const i=r.members.indexOf(u);r.members[i]=null;
    u.room=null;u.move=Game.input();this.sendHome(u);
    if(r.game){const p=r.game.players[i];p.bot=true;p.offline=false}
    if(!r.members.some(Boolean))this.rooms.delete(r.code);
    else{
      if(r.host===u)r.host=r.members.find(a=>a?.ws)||r.members.find(Boolean);
      this.sync(r);
    }
    this.onActivity();
  }
  message(ws,m){
    check(m&&typeof m.op==='string','操作无效');
    if(m.op==='hello')return this.hello(ws,m.key);
    const u=ws.user;check(u&&u.ws===ws,'请重新连接');
    const r=u.room;
    switch(m.op){
      case 'create':case 'solo':return this.create(u,m.op==='solo',m);
      case 'join':return this.join(u,m);
      case 'leave':return this.leave(u);
      case 'start':return this.start(u);
      case 'options':
        check(r&&r.host===u&&!r.game,'只有房主可以设置');r.opts=options(m);return this.sync(r);
      case 'seat':{
        check(r&&!r.game&&Number.isInteger(m.i)&&m.i>=0&&m.i<4&&!r.members[m.i],'请选择空位');
        r.members[r.members.indexOf(u)]=null;r.members[m.i]=u;return this.sync(r);
      }
      case 'again':{
        check(r?.game?.phase==='end'&&r.host===u,'请等房主操作');r.game=null;
        if(r.solo||m.instant)return this.start(u);
        return this.sync(r);
      }
      case 'pause':
        check(r?.solo&&r.game&&r.game.phase!=='end','联机游戏不能暂停');
        r.game.paused=!!m.paused;u.move=Game.input();return this.sync(r);
      case 'input':
        if(!r?.game||r.game.phase==='end'||r.game.paused||r.match!==m.match)return;
        if(![m.x,m.y,m.a].every(Number.isFinite))return;
        u.move={x:W.clamp(m.x,-1,1),y:W.clamp(m.y,-1,1),a:m.a%(2*Math.PI),
          auto:m.auto===true,shoot:m.shoot===true,dash:u.move.dash||m.dash===true};
        u.last=performance.now();return;
      case 'ping':return send(ws,{type:'pong',stamp:Number(m.stamp)||0});
      default:throw Error('未知操作');
    }
  }
  logout(ws){
    const u=ws.user;if(!u||u.ws!==ws)return;
    u.ws=null;u.away=Date.now();u.move=Game.input();
    const r=u.room;
    if(r){
      if(r.game){
        r.game.players[r.members.indexOf(u)].offline=true;
        if(r.solo&&r.game.phase!=='end')r.game.paused=true;
      }
      this.sync(r);
    }
  }
  advance(){
    const now=performance.now();
    this.bank+=Math.min((now-this.previous)/1000,.18);this.previous=now;
    const n=Math.floor(this.bank/Game.DT);
    this.bank-=n*Game.DT;
    if(now-this.lastSweep>1000){
      this.lastSweep=now;
      for(const [key,u] of this.users){
        if(u.ws)continue;
        if(u.room&&Date.now()-u.away>(u.room.solo?300000:u.room.game?60000:16000))this.leave(u);
        if(!u.room&&Date.now()-u.away>65000)this.users.delete(key);
      }
    }
    if(!n)return;
    for(const r of this.rooms.values()){
      const g=r.game;if(!g||g.phase==='end'||g.paused)continue;
      const prev=g.tick,controls=r.members.map(u=>u?.ws&&now-u.last<420?u.move:null);
      for(let i=0;i<n;i++){
        Game.step(g,controls);for(const ctl of controls)if(ctl)ctl.dash=false;
      }
      if((prev>>1)!==(g.tick>>1)||g.phase==='end'){
        if(g.phase==='end')this.sync(r);
        else for(const [i,u] of r.members.entries())if(u?.ws)send(u.ws,Game.frame(g,i));
        g.events=[];
      }
    }
  }
  close(){clearInterval(this.timer)}
}
module.exports={TankRooms};
