'use strict';
const {roomFace}=require('./online-utils.cjs');
const {randomInt,randomUUID}=require('node:crypto');
const Game=require('./puffer-game.cjs');
const bots=['红钳','泡泡','老船长','阿虾','海胆','浪花','墨鱼丸','海星','大帆','小鲨'];
function nickname(name){
  const clean=typeof name==='string'?name.normalize('NFKC').replace(/[\p{Cc}\p{Cf}<>]/gu,'').trim():'';
  return Array.from(clean).slice(0,10).join('');
}
class PufferRooms{
  constructor(){
    this.rooms=new Map();
    this.tickets=new Map();
    this.busy=code=>this.rooms.has(code);
    this.onActivity=()=>{};
  }
  code(){
    const start=randomInt(9000);
    for(let i=0;i<9000;i++){
      const code=String(1000+(i+start)%9000);
      if(!this.busy(code))return code;
    }
    throw Error('房间已满');
  }
  message(ws,m){
    if(!m||typeof m.op!=='string')return;
    let r=ws.puffer;
    const op=m.op;
    if(op==='leave'){this.remove(ws);return}
    if(op==='resume'&&!r){
      const old=this.tickets.get(m.ticket);
      if(!old)return ws.send(JSON.stringify({type:'expired'}));
      r=old.puffer;
      clearTimeout(old.releaseSeat);
      Object.assign(ws,{puffer:r,nick:old.nick,face:old.face,seat:old.seat,chatTimes:old.chatTimes,ticket:old.ticket});
      r.clients[r.clients.indexOf(old)]=ws;
      if(r.solo){this.rooms.delete(r.code);r.code=ws;this.rooms.set(ws,r)}
      old.puffer=null;
      if(old.readyState===1){
        this.tickets.delete(old.ticket);
        ws.ticket=randomUUID();
        old.send(JSON.stringify({type:'expired'}));
      }
      this.tickets.set(ws.ticket,ws);
      this.broadcast(r);
      this.onActivity();
      return;
    }
    // Chat must never advance the board revision or restart a turn timer.
    if(op==='chat'){
      if(r&&!r.solo)this.chat(r,ws,m.text);
      return;
    }
    if(!r){
      if(!['create','solo','join'].includes(op))return;
      const name=nickname(m.name)||(op==='solo'?'小河豚':'');
      if(!name)throw Error('先填一个昵称');
      if(op==='join'){
        r=this.rooms.get(String(m.code));
        if(!r||r.solo)throw Error('没找到这个房间');
        if(r.game)throw Error('对局已开始，请等房主回到房间');
        if(r.clients.length>=10)throw Error('已经坐满 10 人');
        if(r.clients.some(c=>c.nick===name))throw Error('昵称重复了，换一个试试');
      }else{
        const solo=op==='solo';
        const size=Number.isInteger(m.size)&&m.size>=2&&m.size<=10?m.size:4;
        r={code:solo?ws:this.code(),solo,clients:[],game:null,recent:[],advanced:m.advanced===true,
          rounds:Game.roundCount(m.rounds),
          size:solo?size:0,rev:0};
        this.rooms.set(r.code,r);
      }
      ws.ticket=randomUUID();this.tickets.set(ws.ticket,ws);
      ws.puffer=r;ws.nick=name;ws.face=roomFace(m.face,r.clients.length);r.clients.push(ws);
      if(r.solo)this.start(r);
      this.update(r);
      return;
    }
    const host=r.clients[0]===ws;
    const g=r.game;
    if(!g){
      if(!host)throw Error('由房主设置');
      if(op==='start'){
        if(r.clients.length<2)throw Error('至少需要两名玩家');
        if(r.clients.some(c=>c.readyState!==1))throw Error('请等待玩家重新连接');
        this.start(r);
      }else if(op==='settings'){
        if(m.rounds!==undefined)r.rounds=Game.roundCount(m.rounds);
        if(Number.isInteger(m.size)&&m.size>=0&&m.size<=10&&m.size!==1)r.size=m.size;
        if(typeof m.advanced==='boolean')r.advanced=m.advanced;
      }else return;
    }else{
      if(m.rev!==r.rev)return;
      if(g.phase==='end'&&op==='again'&&host){
        r.recent.push(g.history.map(h=>h.question));
        if(r.recent.length>5)r.recent.shift();
        if(r.solo)this.start(r);
        else r.game=null;
      }else if(g.phase==='reveal'&&op==='next'){
        if(!host)throw Error('请等房主继续');
        Game.advance(g);
      }else Game.act(g,ws.seat,op,m.value);
    }
    this.update(r);
  }
  chat(r,ws,text){
    if(typeof text!=='string')throw Error('请发送文字消息');
    text=text.replace(/[\p{Cc}\p{Zl}\p{Zp}]+/gu,' ').replace(/[\u061c\u200b\u200e\u200f\u202a-\u202e\u2066-\u2069]/gu,'').trim();
    if(!/[^\s\p{Cf}\p{M}]/u.test(text))throw Error('消息不能为空');
    if(Array.from(text).length>120)throw Error('每条消息最多 120 个字');
    const now=Date.now();
    ws.chatTimes=(ws.chatTimes||[]).filter(t=>now-t<5000);
    if(ws.chatTimes.length>=5)throw Error('发得太快啦，稍等一下再发');
    ws.chatTimes.push(now);
    const message={type:'chat',code:r.code,name:ws.nick,text,time:now};
    for(const client of r.clients){
      if(client.readyState===1)client.send(JSON.stringify({...message,mine:client===ws}));
    }
  }
  start(r){
    const names=r.clients.map((c,i)=>{c.seat=i;return c.nick});
    for(const name of bots){
      if(names.length>=r.size)break;
      if(!names.includes(name))names.push(name);
    }
    r.game=Game.create(names,r.advanced,r.recent.flat(),r.rounds);
  }
  update(r){
    const g=r.game;
    clearTimeout(r.timer);
    r.rev++;
    const bot=g&&!r.clients.some(c=>c.seat===g.turn);
    const delay=!g||g.phase==='end'?0:g.phase==='reveal'?(r.solo?0:9000):bot?1650:r.solo?0:35000;
    r.due=delay?Date.now()+delay:0;
    if(delay){
      r.timer=setTimeout(()=>{
        if(g.phase==='reveal')Game.advance(g);
        else if(bot)Game.act(g,g.turn,...Game.automatic(g));
        else {
          // A human timeout must not use the computer's hidden estimate.
          const fallback={pick:['pick',0],bid:g.mustRaise?['bid',g.bids.at(-1).value+1]:g.bids.length?['challenge']:['bid',1],decide:['insist'],defend:['open']};
          Game.act(g,g.turn,...fallback[g.phase]);
        }
        this.update(r);
      },delay);
      r.timer.unref();
    }
    this.broadcast(r);
    this.record?.();
    const status=[r.clients.length,g?.phase==='end'?'end':g?'active':'lobby'].join('.');
    if(r.status!==status){r.status=status;this.onActivity()}
  }
  broadcast(r){
    const g=r.game;
    const seats=r.clients.map((c,i)=>g?c.seat:i);
    const snapshot={type:'table',code:r.solo?'':r.code,rev:r.rev,solo:r.solo,advanced:r.advanced,
      names:r.clients.map(c=>c.nick),faces:r.clients.map(c=>c.face),online:r.clients.map(c=>c.readyState===1),
      size:r.size,rounds:r.rounds,seats,game:g?Game.view(g):null,
      remaining:Math.max(0,r.due-Date.now())};
    r.clients.forEach((c,i)=>{
      if(c.readyState===1)c.send(JSON.stringify({...snapshot,ticket:c.ticket,host:i===0,me:seats[i]}));
    });
  }
  logout(ws){
    if(!ws.puffer)return;
    if(ws.readyState!==3)return this.remove(ws);
    ws.releaseSeat=setTimeout(()=>this.remove(ws),90000);
    ws.releaseSeat.unref();
    if(!ws.puffer.game)this.broadcast(ws.puffer);
  }
  remove(ws){
    const r=ws.puffer;
    if(!r)return;
    clearTimeout(ws.releaseSeat);
    this.tickets.delete(ws.ticket);
    ws.puffer=null;
    r.clients.splice(r.clients.indexOf(ws),1);
    if(!r.clients.length){
      clearTimeout(r.timer);
      this.rooms.delete(r.code);
    }else if(!r.game||r.game.turn===ws.seat)this.update(r);
    else this.broadcast(r);
    this.onActivity();
  }
  close(){
    for(const r of this.rooms.values())clearTimeout(r.timer);
    for(const ws of this.tickets.values())clearTimeout(ws.releaseSeat);
    this.tickets.clear();
    this.rooms.clear();
  }
}
module.exports={PufferRooms};
