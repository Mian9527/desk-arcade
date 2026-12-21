'use strict';
const {randomInt,randomUUID}=require('node:crypto');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const {performance}=require('node:perf_hooks');
const {WASI}=require('node:wasi');
const CAPACITY=8;
const types=['瞄准','蓄力','抛竿','等鱼','咬钩','遛鱼','上岸','收获','跑鱼'];
function send(socket,payload){
  if(socket?.readyState!==1||socket.bufferedAmount>1048576)return;
  socket.send(Buffer.isBuffer(payload)?payload:JSON.stringify(payload),{compress:payload.type!=='account'});
}
function error(socket,message){send(socket,{type:'error',message});}
function calendar(t){
  const d=new Date(t*1000);
  return d.getFullYear()*10000+(d.getMonth()+1)*100+d.getDate();
}
function makeRod(core,seed,site,personal=0){
  const wasi=new WASI({version:'preview1',args:[],env:{},preopens:{},returnOnExit:true});
  const instance=new WebAssembly.Instance(core,{
    island:{clock:()=>Date.now()/1000,calendar},wasi_snapshot_preview1:wasi.wasiImport
  });
  wasi.initialize(instance);
  const sim=instance.exports;sim.start(seed,site,personal);return sim;
}
function listOf(room){return Array.from(room.players.values());}
function standing(a,b){return b.score-a.score||b.grams-a.grams||b.best-a.best||b.catches-a.catches;}
function compare(a,b){return Number(a.left)-Number(b.left)||standing(a,b)||a.id-b.id;}
function placements(sorted){
  let place=0;
  return sorted.map((p,i)=>{
    if(p.left)return 0;
    if(!i||standing(p,sorted[i-1])!==0)place=i+1;
    return place;
  });
}
function blank(){return {score:0,catches:0,finds:0,treasure:0,best:0,grams:0,weight:0,zone:0,rare:0,perfect:0,last:null,phase:0,place:0,hauling:false};}
class League{
  constructor(profiles){
    this.db=profiles;
    this.rules=new WebAssembly.Module(readFileSync(join(__dirname,'race.wasm')));
    const {scoringRule}=makeRod(this.rules,1234,0);
    this.scoring={version:scoringRule(0,0),zones:[0,1,2].map(z=>scoringRule(1,z)),
      rarity:scoringRule(2,0),perfect:scoringRule(3,0),
      weights:[1,3,7].map(kg=>[kg,scoringRule(4,kg*1000)])};
    this.users=new Map();this.rooms=new Map();this.seat=new Map();
    this.epoch=Date.now()-performance.now();
    this.ticker=setInterval(()=>this.update(),1000/30);
    this.ticker.unref();
  }
  now(){return Math.round(this.epoch+performance.now());}
  close(){clearInterval(this.ticker);}
  login(ws,msg){
    if(ws.player)return;
    const data=this.db.bind(msg.name,msg.key);
    if(data.error)return send(ws,{type:'denied',message:data.error});
    const other=this.users.get(data.id);
    if(other&&other!==ws&&other.readyState===1){
      if(!msg.force)return send(ws,{type:'busy',message:'该昵称正在另一页游玩'});
      other.player=null;
      send(other,{type:'switched'});other.close(4001,'switched');
    }
    ws.player={id:data.id,name:data.name};
    ws.rulesVersion=msg.rulesVersion;ws.playVersion=msg.playVersion;
    this.users.set(data.id,ws);
    send(ws,{type:'account',...data,server:this.now(),scoring:this.scoring,playVersion:3});
    const room=this.seat.get(data.id);
    if(room){
      const p=room.players.get(data.id);
      p.offline=0;
      if(p.sim)p.sim.input(17,0);
      this.broadcast(room);
    }
    this.lobby();
  }
  logout(ws){
    if(!ws.player||this.users.get(ws.player.id)!==ws)return;
    const id=ws.player.id;
    this.users.delete(id);ws.player=null;
    const r=this.seat.get(id);
    if(r){
      const p=r.players.get(id);p.offline=this.now();
      if(p.sim)p.sim.input(17,0);
      this.broadcast(r);
    }
    this.lobby();
  }
  lobby(){
    this.onActivity?.();
    const rooms=[];
    for(const r of this.rooms.values()){
      rooms.push({id:r.id,owner:r.players.get(r.host)?.name,site:r.site,duration:r.duration,
        state:r.state,size:listOf(r).filter(p=>!p.left&&!p.departed).length});
    }
    const m={type:'lobby',online:this.users.size,rooms};
    for(const peer of this.users.values())send(peer,m);
  }
  summary(r){
    const sorted=listOf(r).sort(compare);
    const live=r.state==='racing'?placements(sorted):null;
    const now=this.now();
    return {type:'room',server:now,id:r.id,host:r.host,state:r.state,site:r.site,
      duration:r.duration,starts:r.starts,ends:r.ends,
      players:sorted.map((p,k)=>({
        id:p.id,name:p.name,score:p.score,catches:p.catches,best:p.best,last:p.last,
        grams:p.grams,weight:p.weight,zone:p.zone,rare:p.rare,perfect:p.perfect,finds:p.finds,treasure:p.treasure,
        place:live?live[k]:p.place,offline:!!p.offline,left:p.left,phase:types[p.phase]||types[0],
        hauling:p.hauling
      }))};
  }
  broadcast(r){
    const state=this.summary(r);r.lastSent=state.server;
    for(const p of r.players.values())if(!p.left&&!p.departed)send(this.users.get(p.id),state);
  }
  create(ws,msg){
    if(this.seat.has(ws.player.id))return error(ws,'你已经加入了一场比赛');
    if(this.rooms.size>=60)return error(ws,'暂时没有空闲房间');
    let id;
    do{id=String(randomInt(1000,10000));}while(this.codeTaken?.(id)??this.rooms.has(id));
    const r={id,host:ws.player.id,site:[0,1,2].includes(msg.site)?msg.site:0,
      duration:[90,180].includes(msg.duration)?msg.duration:90,state:'waiting',
      rulesVersion:this.scoring.version,players:new Map(),created:this.now(),starts:0,ends:0,lastSent:0};
    this.rooms.set(id,r);this.join(ws,id);
  }
  join(ws,id){
    const r=this.rooms.get(id);
    if(!r)return error(ws,'该房间已关闭');
    if(this.seat.has(ws.player.id))return error(ws,'请先离开当前房间');
    if(r.state!=='waiting')return error(ws,'这场比赛已经开始');
    if(r.players.size>=CAPACITY)return error(ws,'房间已满');
    const p={...ws.player,...blank(),left:false,offline:0};
    r.players.set(p.id,p);this.seat.set(p.id,r);this.broadcast(r);this.lobby();
  }
  leave(id){
    const r=this.seat.get(id);if(!r)return;
    const p=r.players.get(id);this.seat.delete(id);
    send(this.users.get(id),{type:'left'});
    if(r.state==='racing'){
      p.left=true;p.sim=null;p.place=0;
    }else if(r.state==='over')p.departed=true;
    else r.players.delete(id);
    const active=listOf(r).filter(a=>!a.left&&!a.departed);
    if(!active.length)this.rooms.delete(r.id);
    else{
      if(r.host===id)r.host=active.find(a=>!a.offline)?.id||active[0].id;
      if(r.state==='countdown'&&active.length<2){
        r.state='waiting';r.starts=r.ends=0;
        for(const a of active)a.sim=null;
      }
      this.broadcast(r);
    }
    this.lobby();
  }
  start(ws,r){
    if(!r||r.host!==ws.player.id)return error(ws,'请等房主开始');
    if(r.state!=='waiting')return;
    const players=listOf(r);
    if(players.length<2||players.some(p=>p.offline))return error(ws,'至少需要 2 位在线玩家');
    const seed=randomInt(1,0x7fffffff);
    r.match=randomUUID();
    for(const p of players){
      p.sim=makeRod(this.rules,seed,r.site,randomInt(1,0x7fffffff));
      p.lastInput=0;
    }
    r.state='countdown';r.starts=this.now()+4000;r.ends=r.starts+r.duration*1000;
    for(const p of players)p.tick=r.starts;
    this.broadcast(r);this.lobby();
  }
  advance(p,now){
    if(!p.sim||now<=p.tick)return;
    const sim=p.sim;
    let delta=(now-p.tick)/1000;
    p.tick=now;
    while(delta>.000001){let dt=Math.min(.1,delta);sim.step(dt);delta-=dt;}
    p.phase=sim.stat(7);
    p.hauling=p.phase===5&&!!sim.stat(20);
    if(sim.stat(1)>p.catches||sim.stat(18)>p.finds){
      p.catches=sim.stat(1);p.score=sim.stat(0);p.best=sim.stat(2);
      p.finds=sim.stat(18);p.treasure=sim.stat(19);
      p.grams=sim.stat(11);p.weight=sim.stat(12);p.zone=sim.stat(13);p.rare=sim.stat(14);p.perfect=sim.stat(15);
      p.last={points:sim.stat(3),fish:sim.stat(4),grams:sim.stat(5),perfect:!!sim.stat(6),
        depth:sim.stat(16),weight:sim.stat(17),relic:sim.stat(20),bonus:sim.stat(21),time:now};
    }
  }
  finish(r){
    if(r.state!=='racing')return;
    r.state='over';
    const players=listOf(r).sort(compare),places=placements(players);
    for(let i=0;i<players.length;i++){
      const p=players[i];p.sim=null;
      p.place=places[i];
    }
    try{this.db.rank(r,players);}
    catch(e){console.error('无法记录赛果',e.message);}
    this.broadcast(r);
    for(const p of players)if(!p.left)send(this.users.get(p.id),{type:'stats',stats:this.db.stats.get(p.id)});
    this.lobby();
  }
  rematch(ws,r){
    if(!r||r.state!=='over'||r.host!==ws.player.id)return;
    for(const p of r.players.values()){
      if(p.left||p.departed)r.players.delete(p.id);
      else Object.assign(p,blank());
    }
    r.state='waiting';r.starts=r.ends=0;this.broadcast(r);this.lobby();
  }
  update(){
    const now=this.now();
    for(const r of this.rooms.values()){
      for(const p of listOf(r)){
        if(!p.left&&!p.departed&&p.offline&&r.state!=='racing'&&now-p.offline>20000)this.leave(p.id);
      }
      if(!this.rooms.has(r.id))continue;
      if(r.state==='over'&&now-r.ends>180000){
        for(const p of listOf(r))if(!p.left&&!p.departed)this.leave(p.id);
        continue;
      }
      if(r.state==='countdown'&&now>=r.starts){
        if(listOf(r).some(p=>p.offline)){
          r.state='waiting';r.starts=r.ends=0;
          for(const p of r.players.values())p.sim=null;
        }else r.state='racing';
        this.broadcast(r);this.lobby();
      }
      if(r.state!=='racing')continue;
      for(const p of r.players.values()){
        if(p.left)continue;
        this.advance(p,Math.min(now,r.ends));
        const sim=p.sim,ws=this.users.get(p.id);
        if(ws&&ws.bufferedAmount<16000)send(ws,Buffer.from(new Uint8Array(sim.memory.buffer,sim.frame(),sim.bytes())));
      }
      if(now>=r.ends)this.finish(r);
      else if(now-r.lastSent>250)this.broadcast(r);
    }
  }
  message(ws,msg){
    if(!msg||typeof msg!=='object')return;
    if(msg.op==='bind')return this.login(ws,msg);
    if(!ws.player)return;
    const {id}=ws.player;
    const r=this.seat.get(id);
    if((ws.rulesVersion!==this.scoring.version||ws.playVersion!==3)&&['create','join','settings','start','again','lobby'].includes(msg.op))
      return error(ws,'比赛已更新，请刷新页面后参赛');
    switch(msg.op){
      case 'save':{
        const rev=this.db.save(id,msg.save,msg.rev,!!msg.recover);
        if(!rev)return send(ws,{type:'conflict'});
        send(ws,{type:'saved',rev});break;
      }
      case 'create':this.create(ws,msg);break;
      case 'join':this.join(ws,String(msg.id));break;
      case 'leave':this.leave(id);break;
      case 'settings':
        if(!r||r.host!==id||r.state!=='waiting')return error(ws,'请由房主在等待时设置');
        if(![0,1,2].includes(msg.site)||![90,180].includes(msg.duration))return error(ws,'比赛设置无效');
        r.site=msg.site;r.duration=msg.duration;
        this.broadcast(r);this.lobby();break;
      case 'start':this.start(ws,r);break;
      case 'again':this.rematch(ws,r);break;
      case 'records':{
        const duration=msg.duration===180?180:90;
        const site=[0,1,2].includes(msg.site)?msg.site:0;
        send(ws,{type:'records',duration,site,top:this.db.leaders.all(duration,site),history:this.db.history.all(id)});
        break;
      }
      case 'input':{
        const now=this.now();
        if(!r||r.state!=='racing'||now>=r.ends||!Number.isInteger(msg.cmd)||!Number.isFinite(msg.value))return;
        const p=r.players.get(id);if(!p?.sim||p.left)return;
        this.advance(p,now);
        p.sim.input(msg.cmd,msg.value);break;
      }
      case 'lobby':this.lobby();break;
      case 'ping':send(ws,{type:'pong',server:this.now()});break;
    }
  }
}
module.exports={League,makeRod,standing};
