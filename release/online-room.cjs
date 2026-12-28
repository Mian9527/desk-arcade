'use strict';
// One service per cabinet. Local runs are keyed by socket, network rooms by
// their four-digit code. They share presence but never share a save or a seat.
const {randomBytes,randomInt}=require('node:crypto');
const {sendRoom}=require('./transport.cjs');
const send=(ws,msg)=>{if(ws?.readyState===1)ws.send(JSON.stringify(msg))};
const {target:chooseTarget}=require('./online-host.cjs');
const owner=r=>r.users.find(u=>u.ws);
const nickname=s=>typeof s==='string'?Array.from(s.normalize('NFKC')
  .replace(/[\p{Cc}\p{Cf}<>]/gu,'').trim()).slice(0,10).join(''):'';
const playable=r=>r.game?.phase==='play';
const present=r=>r.users.every(u=>u.ws);
const available=r=>r.users.length>=2&&present(r)&&(!r.game||r.humans===r.users.length);
// These tables display the completed result under the original seat names,
// including games with a custom reveal or no public hands at all.
const namedResults=new Set([
  'xiangqi','weiqi','chess','shogi','draughts','gomoku','morris','oware','tavli','ur',
  'anqi','feiqi','tiaoqi','douqi','junqi','reversi','fourline',
  'domino','holdem','sihuse','tianjiu','dazi','zipai','paohuzi','twentyfour',
  'shisanzhang','zhajinhua','douniu','rainbow','accord','pawpark','yacht'
]);

function settings(spec,input={},base={}){
  const opts={};
  for(const [key,[,choices]] of Object.entries(spec.options||{})){
    const value=input?.[key]??base[key]??choices[0][0];
    if(!choices.some(([v])=>v===value))throw Error('请重新选择房间设置');
    opts[key]=value;
  }
  return opts;
}
// Only the completed deal may expose the other hands. Never serialize the engine, seed or action closures.
function view(g,me){
  const f=g.frame,acting=g.phase==='play'&&(f.turn===me||f.turn===-1);
  const actions=acting?(f.actions||[]).map(({label,from,to,path,cards,kind})=>
    ({label,from,to,path,cards,kind})):[];
  return {phase:g.phase,turn:f.privateTurn&&!acting?null:f.turn,step:g.step,round:f.round,status:f.status,
    showdown:g.phase==='end'?f.showdown:undefined,scores:f.scores,details:f.details,front:f.front,table:f.table,board:f.board,finish:f.finish,
    ...f.view?.(me),acting,actions,hint:acting?f.hint:undefined,
    select:acting?f.select:undefined,fields:acting?f.fields:undefined,prompt:acting?f.prompt:undefined};
}
function frame(g){
  const f=g.driver.frame();
  // Only a naturally completed deal may publish every hand. Disconnects
  // and concessions end the room without producing a new engine frame.
  if(f.finish&&f.reveal)f.showdown=f.reveal();
  if(f.finish)g.finishedByEngine=true;
  g.frame=f;g.phase=f.finish?'end':'play';g.turn=f.turn;g.round=f.round;
  g.winner=f.winner;
}
function act(g,seat,m){
  if(g.phase!=='play')throw Error('本局已结束');
  const f=g.frame;
  if(f.turn!==seat&&f.turn!==-1)throw Error('还没轮到你');
  if(m.op==='answer'&&f.answer){
    f.answer(m.data,seat);
  }else if(m.op==='select'&&f.submit){
    const a=m.cards;
    if(!Array.isArray(a)||a.length>128||!a.every(i=>Number.isInteger(i)&&i>=0&&i<128)||new Set(a).size!==a.length)
      throw Error('请重新选择');
    f.submit(a,seat);
  }else if(m.op==='act'&&Number.isInteger(m.index)&&f.actions?.[m.index]){
    const values={};
    for(const [key,,min,max,initial,step] of f.fields||[]){
      const n=m.values?.[key]??initial;
      if(!Number.isFinite(n)||n<min||n>max||step===1&&!Number.isInteger(n))throw Error('参数超出范围');
      values[key]=n;
    }
    f.actions[m.index].run(seat,values);
  }else throw Error('请重新选择可用操作');
  g.step++;frame(g);
}
class OnlineRooms{
  constructor(id,spec){
    this.id=id;this.spec=spec;
    this.rooms=new Map();
    this.busy=code=>this.rooms.has(code);
    this.onActivity=()=>{};
  }
  code(){
    const first=randomInt(9000);
    for(let i=0;i<9000;i++){
      const code=String(1000+(first+i)%9000);
      if(!this.busy(code))return code;
    }
    throw Error('房间已满');
  }
  message(ws,m){
    if(!m||typeof m.op!=='string')return;
    const {op}=m,spec=this.spec,r=ws.cabinet;
    if(op==='info'){
      const {max,help,options,kind,realtime,cooperative}=spec;
      return send(ws,{type:'info',max,min:spec.min,help,options,modeSeats:spec.modeSeats,kind,realtime:!!realtime,cooperative:!!cooperative});
    }
    if(!r){
      if(op==='local'&&spec.localGame){
        if(m.action==='start')ws.localMatch=spec.localGame(settings(spec,m.opts),m.count);
        else if(!ws.localMatch)throw Error('请重新开始');
        else if(m.action==='again')ws.localMatch.again();
        else ws.localMatch.guess(m.balls,m.revision);
        return send(ws,{type:'local',game:ws.localMatch.state()});
      }
      if(op==='state'&&typeof m.active==='boolean'&&this.rooms.has(ws)!==m.active){
        if(m.active)this.rooms.set(ws,{solo:true,game:{phase:'play'}});
        else this.rooms.delete(ws);
        this.onActivity();
      }
      if(op==='resume')return this.resume(ws,m.ticket);
      if(op==='create'||op==='join')return this.enter(ws,m);
      return;
    }
    const u=r.users.find(v=>v.ws===ws);
    if(!u)return;
    if(op==='leave')return this.remove(r,u);
    if(op==='state')return;
    if(r.game?.driver.pulse&&(op==='input'||op==='finish')){
      if(!playable(r)||m.rev!==r.rev||!present(r))return;
      if(op==='input')return r.game.driver.input(u.seat,m.events);
      if(u!==owner(r))throw Error('请由房主操作');
      r.game.driver.finish();frame(r.game);return this.advance(r);
    }
    if(op==='control'){
      if(playable(r)&&r.game.driver.tick&&present(r)&&m.rev===r.rev&&Number.isInteger(m.keys)&&m.keys>=0&&m.keys<4096){
        if(r.game.driver.control){
          r.game.driver.control(u.seat,m.keys,m.serial);
          return;
        }
        u.pressed|=m.keys&~u.keys;
        u.keys=m.keys;
      }
      return;
    }
    if(op==='mark'&&spec.kind==='planes'&&playable(r)){
      if(m.rev!==r.rev||m.id!==r.game.frame.view(u.seat).board.id)throw Error('对局已变化');
      r.game.driver.mark(u.seat,m.index,m.color);
      r.game.lastAction={type:'mark',seat:u.seat,input:[m.index,m.color]};
      this.sync(r,u.seat);
      return this.onActivity();
    }
    if(op==='auto'&&spec.kind!=='turnGuess'&&playable(r)&&r.game.frame.turn!==-1){
      u.auto=m.on===true;
      this.schedule(r);this.sync(r);if(this.recordSteps)this.onActivity();return;
    }
    if(op==='act'||op==='select'||op==='answer'){
      if(!playable(r))throw Error('当前没有进行中的对局');
      if(spec.kind==='turnGuess'&&!present(r))throw Error('等待重连');
      if(m.rev!==(r.game.seatRevs?.[u.seat]??r.rev))throw Error('局面已变化，请重新选择');
      if(u.auto)throw Error('请先取消托管');
      const privateMove=r.game.frame.independent;
      const round=r.game.round;
      act(r.game,u.seat,m);
      if(this.recordSteps){
        // All five adapters accept primitive values, arrays or a small fixed object.
        const data=m.data;
        const input=spec.kind==='turnGuess'?data.balls:spec.kind==='yacht'?
          {roll:data.roll,hold:data.hold,pick:data.pick}:data;
        r.game.lastAction={type:op,seat:u.seat,input};
      }
      if(['captain','spy'].includes(spec.kind)&&playable(r)&&round===r.game.round)return this.sync(r);
      // A private edit must not invalidate another seat's in-flight action.
      // Stage changes and the winning submission still advance the whole room.
      if(privateMove&&playable(r)&&r.game.frame.independent===privateMove){
        const revisions=r.game.seatRevs??=Array(r.count).fill(r.rev);
        revisions[u.seat]=++r.rev;
        this.sync(r,r.game.frame.notifyPeers?undefined:u.seat);
        if(this.recordSteps)this.onActivity();
        return;
      }
      return this.advance(r);
    }
    if(op==='resign'&&spec.kind!=='turnGuess'&&playable(r)&&r.count===2&&!spec.cooperative){
      this.end(r,u.seat,'认输');return;
    }
    if(u!==owner(r))throw Error('请由房主操作');
    if(op==='kick'){
      const revision=r.game?.seatRevs?.[u.seat]??r.rev;
      const target=chooseTarget(m,r.code,revision,r.users,u);
      if(!target)
        throw Error('座位已变化，请重新选择');
      if(r.game&&!playable(r))throw Error('请先返回房间');
      return this.remove(r,target,true);
    }
    if(op==='settings'&&!r.game){
      const next=settings(spec,m.opts,r.opts);
      if(spec.modeSeats&&r.users.length>spec.modeSeats[next.mode])throw Error('当前人数超过所选桌规上限');
      r.opts=next;
      return this.advance(r);
    }
    if(op==='lobby'&&r.game?.phase==='end'){
      r.game=null;
      r.users.forEach((v,i)=>{v.seat=i;v.auto=false;v.keys=v.pressed=0});
      return this.advance(r);
    }
    if((!r.game&&op==='start')||(op==='again'&&r.game?.phase==='end')){
      if(r.users.length<2)throw Error('至少两位玩家才能开局');
      if(!present(r))throw Error('请等待其他玩家重新连接');
      if(r.game&&r.users.length!==r.humans)throw Error('有人离开了，请先返回房间');
      if(m.rev!==undefined&&m.rev!==r.rev)throw Error('房间已变化，请确认后再开局');
      const n=r.users.length,count=spec.seats?spec.seats(r.opts,n):spec.max;
      if(!Number.isInteger(count)||count<n||count>spec.max)throw Error('请检查参赛人数');
      const driver=op==='again'&&r.game.driver.nextRound?r.game.driver.nextRound():spec.create(r.opts,count,n);
      const game={driver,step:0};
      frame(game);
      r.game=game;r.humans=n;r.count=count;
      r.users.forEach((v,i)=>{v.seat=i;v.auto=false;v.keys=v.pressed=0});
      return this.advance(r);
    }
    throw Error('当前不能进行此操作');
  }
  enter(ws,m){
    const name=nickname(m.name);
    if(!name)throw Error('请先输入昵称');
    let r;
    if(m.op==='join'){
      if(!/^\d{4}$/.test(String(m.code)))throw Error('请输入四位房号');
      r=this.rooms.get(String(m.code));
      if(!r)throw Error('没有找到这个房间，请核对游戏和房号');
      if(r.game)throw Error('已经开局，请等房主返回房间');
      // Dynamic tables can grow as players join. Only explicitly fixed
      // modes (such as Shangyou's three-player table) limit the lobby.
      if(r.users.length>=(this.spec.modeSeats?.[r.opts.mode]??this.spec.max))throw Error('房间已满');
      if(r.users.some(u=>u.name===name))throw Error('昵称重复，请换一个');
    }else{
      r={code:this.code(),game:null,users:[],rev:0,opts:settings(this.spec,m.opts)};
      this.rooms.set(r.code,r);
    }
    this.rooms.delete(ws);
    ws.cabinet=r;
    const face=Number.isInteger(m.face)&&m.face>=0&&m.face<9?m.face:r.users.length%9;
    r.users.push({ws,seat:r.users.length,name,face,auto:false,ticket:randomBytes(20).toString('hex')});
    this.advance(r);
  }
  end(r,seat,why){
    const f=r.game.frame;
    f.finish=`${seat+1} 号位${why}，本局结束`;
    r.game.phase='end';
    if(this.recordSteps)r.game.lastAction={type:'end',seat,reason:why};
    if(r.count===2&&!this.spec.cooperative&&this.spec.kind!=='turnGuess')r.game.winner=f.winner=1-seat;
    this.advance(r);
  }
  advance(r){
    if(r.game?.seatRevs)delete r.game.seatRevs;
    r.rev++;
    r.autoAt=Date.now()+(r.game?.frame.delay??850);
    this.schedule(r);this.sync(r);this.onActivity();
  }
  schedule(r){
    clearTimeout(r.timer);
    if(!playable(r)||!owner(r))return;
    const g=r.game,u=r.users.find(v=>v.seat===g.turn);
    if(g.driver.nextBot){
      const seat=g.driver.nextBot(r.users);
      if(seat>=0)r.timer=setTimeout(()=>{
        const round=g.round;
        g.frame.bot(seat);
        g.step++;
        frame(g);
        if(playable(r)&&g.round===round){
          this.sync(r);this.schedule(r);this.onActivity();
        }else this.advance(r);
      },200).unref();
      return;
    }
    if(g.driver.pulse){
      if(present(r))r.timer=setInterval(()=>{
        const batch=g.driver.pulse();
        frame(g);
        if(g.phase==='end')return this.advance(r);
        for(const v of r.users)send(v.ws,{type:'pulse',rev:r.rev,batch});
      },1000/30).unref();
      return;
    }
    if(g.driver.tick){
      if(present(r))this.run(r);
      return;
    }
    // An optional server deadline survives reconnects and presence updates.
    const timed=g.frame.onTimeout && u && !u.auto;
    if(g.turn<0||!timed&&u&&(!u.auto||!u.ws))return;
    const rev=r.rev;
    r.timer=setTimeout(()=>{
      if(!playable(r)||r.rev!==rev||!owner(r))return;
      try{
        const f=g.frame;
        if(this.recordSteps)g.lastAction={type:timed?'timeout':'auto',seat:g.turn};
        if(timed){f.onTimeout();g.step++;frame(g)}
        else if(f.auto){f.auto();g.step++;frame(g)}
        else act(g,g.turn,{op:'act',index:f.hint??0});
      }catch(e){
        console.error(this.id,'电脑操作未完成',e.message);
        g.phase='end';g.frame.finish='电脑操作未完成，请回房间重新开始';
      }
      this.advance(r);
    },Math.max(1,(timed?g.frame.expiresAt:r.autoAt)-Date.now())).unref();
  }
  run(r){
    const g=r.game;
    let at=performance.now(),debt=0;
    // Fixed simulation steps, bounded catch-up after a busy tick. Remember
    // short presses between frames. A disconnect stops the whole simulation.
    r.timer=setInterval(()=>{
      const now=performance.now();
      debt+=Math.min(100,now-at);at=now;
      const count=Math.floor(debt*60/1000);
      if(!count)return;
      debt-=count*1000/60;
      try{
        for(let j=0;j<count;j++){
          const inputs=r.users.map(u=>{const bits=u.keys|u.pressed;u.pressed=0;return bits});
          if(g.driver.tick(inputs))break;
        }
        frame(g);
      }catch(e){
        console.error(this.id,'实时对局中断',e.message);
        g.phase='end';g.frame.finish='对局中断，请返回房间';
      }
      if(g.phase==='end')return this.advance(r);
      for(const u of r.users){
        if(u.ws?.bufferedAmount>150000)continue;
        send(u.ws,{type:'live',rev:r.rev,game:view(g,u.seat)});
      }
    },1000/30).unref();
  }
  sync(r,changedSeat){
    const host=owner(r),users=r.users.map(u=>({name:u.name,face:u.face,seat:u.seat,online:!!u.ws,auto:u.auto,host:u===host}));
    // A forced finish never passes through frame(). Preserve public names
    // separately from the current occupants without publishing more cards.
    const g=r.game;
    if(g?.finishedByEngine&&(g.frame.keepSeatNames&&g.frame.showdown||namedResults.has(this.id)))
      g.finalNames??=Array.from({length:r.count},(_,i)=>users.find(u=>u.seat===i)?.name??null);
    if(r.game?.driver.nextBot&&this.recordBot){
      for(let i=0;i<r.count;i++)if(!users.some(u=>u.seat===i))
        this.recordBot(r,{type:'room',code:r.code,rev:r.rev,me:i,users,opts:r.opts,count:r.count,game:view(r.game,i)});
    }
    if(r.game&&this.recordSteps){
      const g=r.game;
      this.recordSteps(r,users,()=>Array.from({length:r.count},(_,i)=>view(g,i)));
      g.lastAction=null;
    }
    for(const u of r.users)if(u.ws){
      if(changedSeat!==undefined&&u.seat!==changedSeat&&u.seat!==r.game.frame.observer)continue;
      sendRoom(u.ws,{type:'room',code:r.code,rev:r.game?.seatRevs?.[u.seat]??r.rev,me:u.seat,ticket:u.ticket,host:u===host,
        users,finalNames:g?.finalNames,opts:r.opts,ready:available(r)&&r.users.length>=(this.spec.min??2),count:r.game?r.count:this.spec.seats?.(r.opts,users.length)??this.spec.max,
        game:r.game?view(r.game,u.seat):null});
      if(playable(r)&&r.game.driver.replay&&u.ws.sharedGame!==r.game.frame.board.seed){
        u.ws.sharedGame=r.game.frame.board.seed;
        send(u.ws,{type:'replay',rev:r.rev,...r.game.driver.replay()});
      }
    }
  }
  resume(ws,ticket){
    if(typeof ticket==='string'&&ticket.length===40)for(const r of this.rooms.values()){
      const u=r.users?.find(v=>v.ticket===ticket);
      if(!u)continue;
      if(u.ws){
        u.ws.cabinet=null;
        send(u.ws,{type:'gone',reason:'座位已在另一页面恢复'});
      }
      this.rooms.delete(ws);
      clearTimeout(u.expire);
      u.ws=ws;ws.cabinet=r;u.auto=false;u.keys=u.pressed=0;
      this.schedule(r);this.sync(r);this.onActivity();return;
    }
    send(ws,{type:'gone',reason:'原座位已过期或房间已关闭'});
  }
  logout(ws){
    this.rooms.delete(ws);
    const r=ws.cabinet,u=r?.users.find(v=>v.ws===ws);
    if(!u)return;
    ws.cabinet=u.ws=null;
    r.game?.driver.release?.();
    if(r.game?.driver.tick)for(const v of r.users)v.keys=v.pressed=0;
    u.expire=setTimeout(()=>this.remove(r,u),30000).unref();
    this.schedule(r);this.sync(r);this.onActivity();
  }
  remove(r,u,kicked=false){
    clearTimeout(u.expire);
    if(u.ws){u.ws.cabinet=null;send(u.ws,{type:'gone',reason:kicked?'房主已将你移出房间':''})}
    r.users.splice(r.users.indexOf(u),1);
    if(!r.users.length){
      clearTimeout(r.timer);this.rooms.delete(r.code);this.onActivity();
    }else if(!r.game){
      r.users.forEach((v,i)=>v.seat=i);
      this.advance(r);
    }else if(kicked&&this.id==='yacht'){
      // Keep the original seat numbers and reconnect tickets for the survivors.
      r.humans=r.users.length;
      r.game.driver.drop(u.seat);
      r.game.step++;
      if(this.recordSteps)r.game.lastAction={type:'kick',seat:u.seat};
      frame(r.game);
      this.advance(r);
    }else if(playable(r)&&!r.game.driver.nextBot&&(r.game.turn===-1||this.spec.kind==='turnGuess'))this.end(r,u.seat,kicked?'已被房主移出':'已离开');
    else{this.schedule(r);this.sync(r);this.onActivity()}
  }
  close(){
    for(const r of this.rooms.values()){
      clearTimeout(r.timer);
      for(const u of r.users||[])clearTimeout(u.expire);
    }
    this.rooms.clear();
  }
}
module.exports={OnlineRooms,settings,view,act,frame};
