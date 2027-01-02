'use strict';
const PuzzleFrames=require('./public/tatham/frames.js');
// Private, bounded event journal. Never serialize sockets, profiles or complete client messages.
const {DatabaseSync}=require('node:sqlite');
const {randomUUID}=require('node:crypto');
const {history,outcome}=require('./admin.cjs');
const {openReplay,readReplay,observe}=require('./seat-replay.cjs');
const Steps=require('./public/match-steps.js');
const fields=new Set((
  'phase mode status level stage index round turn actor winner won over score points step result done end '+
  'ply moves history log check captures passes side player pieces moves steps mistakes hints lives solved matched pairs errors attempts grid cells '+
  'sets goals runs shots pins strokes speed distance lap wins holes inning balls rolls throws wave day hp energy gold food money cash deck hand enemies towers resources '+
  'population orders losses combo streak hits misses kills coins rings jumps time hands cards trick tricks pot chips bid bet dealer stock piles trump multiplier '+
  'wall discards river banker wind fan hu melds tiles players total win move from to a b x y piece tile card suit rank seat action pass captured board path tick progress remaining ms '+
  'chapter beat tries journal elapsed floor area map loop income s finish').split(' '));
function clean(input,depth=0){
  if(typeof input==='boolean'||Number.isFinite(input))return input;
  if(typeof input==='string'&&/^[a-zA-Z0-9_+-]{1,24}$/.test(input))return input;
  if(!input||typeof input!=='object'||depth>2)return;
  if(Array.isArray(input))return input.slice(0,128).map(v=>clean(v,depth+1));
  const data={};
  for(const key of Object.keys(input))if(fields.has(key)){
    const value=clean(input[key],depth+1);
    if(value!==undefined)data[key]=value;
  }
  return data;
}
function snapshot(name,r){
  if(name==='island')return {phase:r.state,duration:r.duration,players:[...r.players.values()].map(p=>({
    score:p.score,catches:p.catches,place:p.place,grams:p.grams,rare:p.rare,perfect:p.perfect,left:!!p.left
  }))};
  const g=r.game, row={phase:g.phase,round:g.round,turn:g.turn,winner:Number.isInteger(g.winner)?g.winner:undefined};
  if(g.phase==='end'){
    if(typeof g.frame?.finish==='string')row.finish=g.frame.finish.slice(0,200);
    if(Array.isArray(g.frame?.scores))row.scores=g.frame.scores.slice(0,16).map(v=>
      Number.isFinite(v)?v:typeof v==='string'?v.slice(0,40):null);
    if(name==='arena'||name==='auction')row.ranked=g.ranked().map(({i,place})=>({i,place}));
    if(name==='tanks')row.scores=g.teamPoints;
    if(name==='puffer')row.scores=g.players.map(p=>Math.max(0,p.points-p.shells));
  }
  for(const k of ['stage','level','score','wave','loop','map','seed','day','bid','pot','step','tick','time','target','price','index'])
    if(Number.isFinite(g[k]))row[k]=Math.round(g[k]*100)/100;
  if(name==='office')Object.assign(row,{phase:g.round,caught:g.caught,missed:g.missed,left:Math.ceil(g.left),winner:g.winner});
  if(name==='puffer'){
    row.bid=g.bids?.at(-1)?.value;
    if(g.result)row.reveal={loser:g.result.loser,penalty:g.result.penalty,answer:g.result.answer};
  }
  if(name==='auction'&&g.result){
    const {who,bid,total,sold,bonus}=g.result;
    row.sale={who,bid,total,sold,bonus};
  }
  if(name==='bigtwo'){
    row.play=g.history.at(-1);
    row.remaining=g.hands.map(h=>h.length);
    if(g.bill)row.penalties=g.bill.map(b=>b.points);
  }
  if(name==='gdy'){
    const ev=g.log.at(-1);
    row.trick=g.trick;row.left=g.deck.length;
    if(ev)row.play={seat:ev.seat,pass:ev.pass,cards:ev.move?.cards};
  }
  const players=g.cars||g.players;
  if(Array.isArray(players))row.players=players.map(p=>{
    const out={};
    for(const k of ['score','points','hp','kos','loot','shells','gold','valor','captures','cores','falls','won','lenses','kills','cash','income','lap','s','finish','finishTime','time','rank','place','progress','money','total','delta','bid','wins','alive','bot','stars','coins','damage','x','y'])
      if(Number.isFinite(p?.[k])||typeof p?.[k]==='boolean')out[k]=typeof p[k]==='boolean'?p[k]:Math.round(p[k]*100)/100;
    for(const k of ['cards','hand','towers','enemies'])if(Array.isArray(p?.[k]))out[k]=p[k].filter(x=>x!=null).length;
    return out;
  });
  return row;
}
function openJournal(file,version){
  let db,insert,archive,queue=[],lastError=0;
  const sessions=new Map();
  function warn(e){
    if(Date.now()-lastError>60000){lastError=Date.now();console.error('对局记录写入异常',e.code||'journal')}
  }
  function protect(fn){return (...args)=>{try{return fn(...args)}catch(e){warn(e)}}}
  function prune(){
    db.prepare('DELETE FROM events WHERE at < ? OR seq <= (SELECT max(seq)-200000 FROM events)').run(Date.now()-14*86400000);
    archive.prune();
  }
  function flush(){
    try{archive.flush()}catch(e){warn(e)}
    if(!queue.length)return;
    try{
      db.exec('BEGIN');
      for(const row of queue)insert.run(...row);
      db.exec('COMMIT');queue=[];
    }catch(e){if(db.isTransaction)db.exec('ROLLBACK');warn(e)}
  }
  try{
    db=new DatabaseSync(file);
    db.exec(`PRAGMA journal_mode=WAL; PRAGMA synchronous=NORMAL;
      CREATE TABLE IF NOT EXISTS events(seq INTEGER PRIMARY KEY AUTOINCREMENT,at INTEGER,game TEXT,session TEXT,version TEXT,event TEXT,detail TEXT);
      CREATE INDEX IF NOT EXISTS by_session ON events(session,seq);
      CREATE INDEX IF NOT EXISTS by_game ON events(game,seq);
      CREATE INDEX IF NOT EXISTS by_boundary ON events(seq) WHERE event IN ('start','result');
      CREATE INDEX IF NOT EXISTS by_time ON events(at);`);
    insert=db.prepare('INSERT INTO events(at,game,session,version,event,detail) VALUES(?,?,?,?,?,?)');
    archive=openReplay(db);
    prune();
  }catch(e){warn(e);db?.close();return}
  function write(s,event,detail){
    const body=JSON.stringify(detail);
    if(body.length>8192||queue.length>=2048){warn({code:'limit'});return}
    queue.push([Date.now(),s.name,s.id,version,event,body]);
  }
  function begin(name,r,game,detail){
    const s={name,id:randomUUID(),game};
    sessions.set(r,s);write(s,'start',detail);return s;
  }
  function end(r,s,event){
    archive.finish(s);
    if(s.pending)write(s,"client",s.pending);
    if(!s.ended)write(s,event,{});
    sessions.delete(r);
  }
  function session(name,r,game,local=false,key=r.code??r.id){
    let s=sessions.get(r);
    if(s&&s.game!==game){end(r,s,'replaced');s=null}
    if(!s)s=begin(name,r,game,{source:local?'client':'server',solo:!!r.solo,
      room:!local&&!r.solo&&/^\d{4}$/.test(key)?String(key):undefined});
    return s;
  }
  function scan(name,service){
    const live=new Set();
    let persist=false;
    for(const [key,r] of service.rooms){
      const local=typeof key==='object',island=name==='island';
      const game=island?r.starts:r.game;
      if(!game)continue;
      live.add(r);
      const s=session(name,r,game,local,key);
      if(local||s.ended||name==='mahjong')continue;
      if(s.record&&s.pendingStep){persist=true;s.pendingStep=false}
      const row=snapshot(name,r),done=['end','over'].includes(row.phase);
      const data=JSON.stringify(row);
      if(data!==s.last&&(done||s.phase!==row.phase||s.round!==row.round||s.turn!==row.turn||row.play||row.bid!==s.bid||Date.now()-s.time>=2000||!s.last)){
        write(s,done?'result':'state',row);
        Object.assign(s,{last:data,phase:row.phase,round:row.round,turn:row.turn,bid:row.bid,time:Date.now(),ended:done});
        if(done)archive.finish(s);
      }
    }
    for(const [r,s] of sessions)if(s.name===name&&!live.has(r))end(r,s,'left');
    if(persist)flush();
  }
  const timer=setInterval(flush,500);timer.unref();
  const retention=setInterval(protect(prune),60000);retention.unref();
  return {
    observe(ws,service){
      if(ws.service==='captain')service.recordBot=protect((r,packet)=>{
        const s=session('captain',r,r.game);
        if(!s.ended&&!s.film?.sealed)archive.append(s,packet.me,packet,service);
      });
      if(Steps.ids.includes(ws.service)){
        const name=ws.service;
        service.recordSteps=protect((r,users,views)=>{
          const g=r.game,s=session(name,r,g);
          if(s.ended||s.film?.sealed)return;
          const before=s.participants;
          const changed=users.find(u=>{
            const old=before?.find(p=>p.seat===u.seat);
            return old?.online!==u.online||old?.auto!==u.auto;
          });
          const left=before?.find(p=>!users.some(u=>u.seat===p.seat));
          const action=!before?{type:'start'}:g.lastAction??(left?{type:'leave',seat:left.seat}:
            changed?{type:changed.online===before.find(p=>p.seat===changed.seat)?.online?'autoChange':
              changed.online?'resume':'disconnect',seat:changed.seat}:{type:'sync'});
          s.participants=users;
          s.pendingStep=true;
          s.record??=Steps.writer(name,'online',archive.step,s.id,version);
          const f=g.frame;
          s.record(action,{users,opts:r.opts,phase:g.phase,round:g.round,turn:g.turn,
            step:g.step,winner:g.winner,scores:f.scores,deadline:f.expiresAt,
            answer:g.driver.archiveAnswer?.(),views:views()},f.finish);
          if(before)write(s,'move',{step:g.step,seat:action.seat,action:action.type});
        });
      }
      observe(ws,service,session,archive,warn);
    },
    replay(query){flush();return readReplay(db,query)},
    history(params){
      flush();
      const active=new Set([...sessions.values()].filter(s=>!s.ended).map(s=>s.id));
      return history(db,params,active);
    },
    scan:protect(scan),
    heartbeat:protect((ws,service,ms)=>{
      const room=service.rooms.get(ws)||ws.cabinet||ws[ws.service]||ws.user?.room||service.seat?.get(ws.player?.id);
      const s=sessions.get(room);
      if(!s||s.ended||!Number.isFinite(ms))return;
      const seat=room.users?.find(u=>u.ws===ws)?.seat??room.clients?.indexOf(ws)??room.members?.indexOf(ws.user);
      write(s,'heartbeat',{seat,rttMs:Math.round(ms*10)/10,buffered:ws.bufferedAmount});
    }),
    banner:protect((r,ev)=>{
      const s=sessions.get(r);
      if(!s||!ev)return;
      const {kind,id,side,to,target,path,type}=ev;
      write(s,'order',{kind,id,side,to,target,path,type});
    }),
    bridgeSteps:protect((room,frames)=>{
      let s=sessions.get(room);
      const projected=PuzzleFrames.games.includes(s?.name);
      if(!room?.solo||(!projected&&s?.name!=='bridges')||!Array.isArray(frames)||frames.length>6)return;
      for(const f of frames){
        if(!f||!Number.isInteger(f.seq)||f.seq<0||f.seq>50000||
          !['easy','normal','hard'].includes(f.level)||!['playing','won','assisted','abandoned'].includes(f.status)||
          !['start','pointer','key','undo','redo','solve','abandon'].includes(f.action)||
          !Number.isSafeInteger(f.elapsed)||f.elapsed<0)return;
        if(projected?!PuzzleFrames.valid(s.name,f):typeof f.grid!=='string'||
          f.grid.length!==(f.level==='hard'?400:196)||!/^(?:[0-8][01][0-3]{2})+$/.test(f.grid))return;
        if(!f.seq){
          if(f.action!=='start'||f.status!=='playing'||f.elapsed!==0)return;
          if(s.nextFrame){
            end(room,s,'replaced');
            s=begin(s.name,room,room.game,{source:'client',solo:true});
          }
          s.nextFrame=0;s.level=f.level;
        }
        if(s.ended||f.seq!==s.nextFrame||f.level!==s.level||f.elapsed<(s.elapsed||0)||f.seq&&f.action==='start')return;
        const {seq,level,grid,status,action,elapsed}=f;
        if(projected){
          const board=PuzzleFrames.advance(s.board,f);
          if(!board)return;
          const cost=JSON.stringify(board).length;
          if((s.boardBytes||0)+cost>8*1024*1024)return;
          s.boardBytes=(s.boardBytes||0)+cost;s.board=board;
          archive.append(s,0,{type:'table',seq,level,status,action,elapsed,...board},{});
        }else archive.append(s,0,{type:'table',seq,level,grid,status,action,elapsed},{});
        s.nextFrame++;s.elapsed=elapsed;
        const done=status!=='playing';
        write(s,'client',{level,moves:seq,status,action});
        if(done){write(s,'result',{status,moves:seq});s.ended=true;archive.finish(s)}
      }
    }),
    sample:protect((room,msg)=>{
      let s=sessions.get(room);
      if(!s||!room.solo||s.nextFrame)return;
      const detail=clean(msg),body=JSON.stringify(detail);
      if(!detail||typeof detail!=='object'||Array.isArray(detail)||body==='{}'||body===s.sample)return;
      const finished=!!outcome(s.name,detail,true);
      if(s.finished&&!finished){
        end(room,s,'replaced');
        s=begin(s.name,room,room.game,{source:'client',solo:true});
      }
      s.finished=finished;
      s.sample=body;
      if(Date.now()-s.sampleAt<100){s.pending=detail;return}
      s.pending=null;s.sampleAt=Date.now();write(s,'client',detail);
    }),
    mahjong:protect((r,seat,m,auto)=>{
      const g=r.game;
      if(!m){
        const old=sessions.get(r);if(old)end(r,old,'replaced');
        begin('mahjong',r,g,{source:'server',room:/^\d{4}$/.test(r.code)?r.code:undefined,solo:!!r.solo,handNo:r.handNo,humans:r.humans,fast:r.fast,mode:g.mode,red:g.red,
          dealer:g.dealer,direction:g.direction,wall:g.wall,hands:g.players.map(p=>p.hand),totals:g.players.map(p=>p.total)});
        return;
      }
      const s=sessions.get(r);if(!s)return;
      const cmd={op:m.op};
      const field={exchange:'ids',lack:'suit',discard:'id',kong:'tile'}[m.op];
      if(field&&(Number.isInteger(m[field])||field==='ids'))cmd[field]=m[field];
      write(s,'move',{seat,auto,fast:r.fast,cmd,left:g.wall.length,turn:g.turn,phase:g.phase,drawn:g.players[g.turn]?.drawn,
        settled:g.log.slice(s.logSize||0)});
      s.logSize=g.log.length;
      if(g.phase==='end'){write(s,'result',{reason:g.reason,delta:g.players.map(p=>p.delta)});s.ended=true}
    }),
    close:protect(()=>{clearInterval(timer);clearInterval(retention);for(const [r,s] of sessions)end(r,s,'shutdown');flush();db.close()})
  };
}
module.exports={openJournal,clean,snapshot};
