'use strict';
const {randomInt,randomBytes}=require('node:crypto');
const Game=require('./gdy-game.cjs');
const Rules=require('./public/gdy/rules.js');
const names=['橘掌柜','熊师傅','小白桃','胡阿七','猫头鹰','柴队长','二哈','蛙老板','小栗子'];
const nickname=value=>typeof value==='string'?Array.from(value.normalize('NFKC')
  .replace(/[\p{Cc}\p{Cf}<>]/gu,'').trim()).slice(0,10).join(''):'';
const token=()=>randomBytes(20).toString('hex');
const send=(ws,data)=>{if(ws?.readyState===1)ws.send(JSON.stringify(data))};
const online=r=>r.users.filter(u=>u.ws);
const host=r=>r.users.find(u=>u.ws);
const playing=r=>r.game?.phase==='play';
function settings(raw){
  const size=n=>Number.isInteger(n)&&n>=2&&n<=6;
  return {...Rules.rules(raw),size:size(raw.size)?raw.size:4,fill:size(raw.fill)?raw.fill:0,
    seconds:[15,25,45,0].includes(raw.seconds)?raw.seconds:25};
}
class GdyRooms{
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
    const {op}=m,r=ws.gdy;
    if(!r){
      if(op==='resume')return this.resume(ws,m.ticket);
      if(['create','solo','join'].includes(op))this.enter(ws,m);
      return;
    }
    const u=r.users.find(v=>v.ws===ws);
    if(!u)return;
    if(op==='leave')return this.remove(r,u);
    if(op==='chat')return this.chat(r,u,m.text);
    if(op==='speed'&&r.solo){
      r.fast=m.fast===true;this.sync(r);return;
    }
    if(op==='auto'&&playing(r)){
      u.auto=m.on===true;u.missed=0;
      this.schedule(r);this.sync(r);return;
    }
    if(op==='play'||op==='pass'){
      if(!playing(r))throw Error('本局已结束');
      if(m.rev!==r.rev)throw Error('桌面已变动，请重新选牌');
      if(u.auto)throw Error('请先取消托管');
      Game.act(r.game,u.seat,m);
      u.missed=0;
      return this.advance(r);
    }
    if(host(r)!==u)throw Error('请由房主操作');
    if(op==='lobby'&&!r.solo&&r.game?.phase==='end'){
      r.game=null;r.handNo=0;
      return this.advance(r);
    }
    if(!r.game&&op==='settings'&&!r.solo){
      r.opts=settings({...r.opts,...m});
      if(r.opts.fill&&r.opts.fill<r.users.length)r.opts.fill=0;
      return this.advance(r);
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
      if(r.users.length>=6)throw Error('牌桌已满');
      if(r.users.some(u=>u.name===name))throw Error('昵称重复了，换一个试试');
      if(r.opts.fill&&r.opts.fill<=r.users.length)r.opts.fill=0;
    }else{
      r={code:solo?'solo-'+token():this.code(),solo,users:[],rev:0,game:null,handNo:0,
         fast:solo&&m.fast===true,opts:settings(m),due:0};
      this.rooms.set(r.code,r);
    }
    let face=Number.isInteger(m.face)&&m.face>=0&&m.face<9?m.face:0;
    if(m.autoFace===true&&r.users.some(v=>v.face===face))face=names.findIndex((_,i)=>r.users.every(v=>v.face!==i));
    const u={name,face,seat:r.users.length,ws,ticket:token(),sent:[],auto:false,missed:0};
    r.users.push(u);ws.gdy=r;
    if(solo)this.start(r);
    else this.advance(r);
  }
  start(r){
    const prev=r.game;
    const players=r.users.map((u,i)=>{
      u.seat=i;u.auto=false;u.missed=0;
      return {name:u.name,face:u.face};
    });
    r.humans=players.length;
    const n=r.solo?r.opts.size:Math.max(players.length,r.opts.fill);
    for(let i=1;i<=names.length&&players.length<n;i++){
      const face=i%names.length;
      if(players.some(p=>p.face===face))continue;
      let name=names[face];
      while(players.some(p=>p.name===name))name+='·';
      players.push({name,face});
    }
    if(prev)players.forEach((p,i)=>{
      p.total=prev.players[i].total;p.wins=prev.players[i].wins;
    });
    const dealer=prev?.winner>=0?prev.winner:r.solo?0:randomInt(n);
    r.game=Game.create(players,r.opts,dealer);
    r.handNo++;
    this.advance(r);
  }
  // The play revision, the timer and the next player change only on actual
  // game transitions. Chat and presence updates do not renew a turn.
  advance(r){
    r.rev++;
    r.due=0;r.noMove=false;r.autoAt=0;
    if(playing(r)){
      const g=r.game;
      r.noMove=!Rules.hasMove(g.players[g.turn].hand,g.top,g.rules);
      if(!r.solo&&r.opts.seconds)r.due=Date.now()+r.opts.seconds*1000;
      const wait=r.noMove?690:g.log.at(-1)?.draw?1200:970;
      r.autoAt=Date.now()+(r.fast?Math.round(wait*.37):wait);
    }
    this.schedule(r);
    this.sync(r);this.onActivity();
  }
  schedule(r){
    clearTimeout(r.timer);
    if(!playing(r)||!online(r).length)return;
    const g=r.game,u=r.users.find(v=>v.seat===g.turn);
    let at=r.due,reason='timeout';
    if(!u||u.auto||r.noMove){
      reason='bot';at=r.autoAt;
    }else if(!u.ws){
      reason='away';
      at=Math.min(r.due||Infinity,Date.now()+2800);
    }else if(!at)return;
    const rev=r.rev;
    r.timer=setTimeout(()=>{
      if(rev!==r.rev||!playing(r))return;
      let cmd;
      if(reason==='timeout'){
        if(++u.missed>=2)u.auto=true;
        if(g.top&&!g.rules.forced)cmd={op:'pass'};
      }
      Game.act(g,g.turn,cmd||Game.auto(g));
      this.advance(r);
    },Math.max(1,at-Date.now()));
    r.timer.unref();
  }
  sync(r){
    const owner=host(r);
    const users=r.users.map((u,i)=>({name:u.name,face:u.face,online:!!u.ws,host:u===owner,seat:r.game?u.seat:i,auto:u.auto}));
    const common={type:'room',rev:r.rev,solo:r.solo,code:r.solo?'':r.code,opts:r.opts,
      handNo:r.handNo,users,fast:r.fast,remaining:r.due?Math.max(1,r.due-Date.now()):0,
      canAgain:r.game?.phase==='end'&&online(r).length===r.humans};
    r.users.forEach((u,i)=>{
      if(!u.ws)return;
      send(u.ws,{...common,me:users[i].seat,host:u===owner,ticket:u.ticket,
        game:r.game?Game.view(r.game,u.seat):null});
    });
  }
  chat(r,u,text){
    if(r.solo||typeof text!=='string')return;
    text=text.replace(/[\p{Cc}\p{Zl}\p{Zp}]+/gu,' ').replace(/[\u061c\u200b\u200e\u200f\u202a-\u202e\u2066-\u2069]/gu,'').trim();
    if(!/[^\s\p{Cf}\p{M}]/u.test(text))throw Error('消息不能为空');
    if(Array.from(text).length>120)throw Error('每条消息最多 120 字');
    const time=Date.now();
    u.sent=u.sent.filter(t=>time-t<5000);
    if(u.sent.length>=5)throw Error('消息太快了，稍等一下');
    u.sent.push(time);
    const msg={type:'chat',code:r.code,name:u.name,face:u.face,text,time,
      seat:r.game?u.seat:r.users.indexOf(u)};
    for(const v of online(r))send(v.ws,{...msg,mine:v===u});
  }
  resume(ws,ticket){
    for(const r of this.rooms.values()){
      const u=r.users.find(v=>v.ticket===ticket);
      if(!u)continue;
      if(u.ws){
        u.ws.gdy=null;
        send(u.ws,{type:'gone',reason:'座位已在另一个页面恢复'});
      }
      clearTimeout(u.expire);u.ws=ws;ws.gdy=r;
      u.auto=false;u.missed=0;
      this.schedule(r);this.sync(r);this.onActivity();
      return;
    }
    send(ws,{type:'gone',reason:'原房间已经关闭'});
  }
  logout(ws){
    const r=ws.gdy;
    if(!r)return;
    const u=r.users.find(v=>v.ws===ws);
    if(!u)return;
    ws.gdy=u.ws=null;
    u.expire=setTimeout(()=>this.remove(r,u),r.solo?120000:30000);
    u.expire.unref();
    this.schedule(r);this.sync(r);this.onActivity();
  }
  remove(r,u){
    clearTimeout(u.expire);
    if(u.ws)u.ws.gdy=null;
    r.users.splice(r.users.indexOf(u),1);
    if(!r.users.length){
      clearTimeout(r.timer);this.rooms.delete(r.code);
    }else if(!r.game)return this.advance(r);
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
module.exports={GdyRooms};
