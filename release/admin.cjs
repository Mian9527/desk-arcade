'use strict';
const {randomBytes,scrypt,timingSafeEqual}=require('node:crypto');
const derive=require('node:util').promisify(scrypt);
const fs=require('node:fs'),path=require('node:path');
const random=()=>randomBytes(32).toString('hex');
const {games:puzzleGames}=require('./public/tatham/frames.js');
const titles=Object.fromEntries(require('./cabinets.cjs').map(g=>[g.id,g.title]));
Object.assign(titles,{arena:'碰碰擂台',auction:'开仓大吉',banner:'王旗战纪',cart:'疯狂矿车',dungeon:'小小地下城',
  echo:'时间分身',gdy:'干瞪眼',island:'摸鱼小岛',mahjong:'四川麻将',office:'工位躲猫猫',parcel:'怪物快递',
  puffer:'河豚吹牛局',tanks:'坦克大战',relay:'零点回线',fog:'雾港来信'});

function outcome(game,d,local){
  const seat=i=>(i+1)+' 号位';
  const scores=a=>a.map(n=>n??'—').join(' / ');
  if(local){
    if(game==='bridges'||puzzleGames.includes(game))return ({won:'独立完成',assisted:'已查看答案',abandoned:'中途结束'})[d.status]||'';
    if((game==='fog'||game==='relay')&&d.chapter==='end')return '已通关';
    const result=d.result;
    const status=d.status||d.phase;
    const win=d.won===true||result?.win===true||result?.won===true||status==='won';
    const loss=result?.win===false||result?.won===false||status==='lost';
    const done=win||loss||d.over===true||d.done===true||d.end===true||
      ['over','end','finished'].includes(status)||Number.isInteger(result?.winner);
    if(!done)return '';
    if(['echo','parcel'].includes(game)&&Number.isInteger(d.winner))return d.winner<0?'平局':seat(d.winner)+' 获胜';
    if(game==='cart'&&Array.isArray(d.players)){
      const first=d.players.findIndex(p=>p?.rank===1);
      if(first>=0)return seat(first)+' 第 1 名';
    }
    if(game==='pingpong'&&Number.isFinite(d.points)&&Number.isFinite(d.sets))return '比分 '+d.points+' ∶ '+d.sets;
    if(game==='reversi'&&Array.isArray(d.board)){
      const count=n=>d.board.filter(v=>v===n).length;
      return '黑 '+count(1)+' ∶ '+count(2)+' 白';
    }
    if(game==='fourline'&&[0,1,2].includes(d.winner))return ['平局','红方获胜','黄方获胜'][d.winner];
    if(game==='zhajinhua'&&d.winner>=0)return seat(d.winner)+' 获胜';
    if(game==='douniu'&&Number.isFinite(d.points))return '本家盈亏 '+d.points;
    const label=win?'胜利':loss?'失败':game==='gomoku'&&[0,1,2].includes(result?.winner)?
      ['平局','黑方获胜','白方获胜'][result.winner]:Number.isInteger(result?.winner)?'胜方编号 '+result.winner:'已结束';
    return label+(Number.isFinite(d.score)?' · 得分 '+d.score:'');
  }
  if(d.delta)return '分差 '+scores(d.delta);
  if(d.finish)return d.finish+(d.finish.includes('认输')&&d.winner>=0?' · '+seat(d.winner)+' 获胜':'')+
    (d.scores?.length?' · '+scores(d.scores):'');
  if(game==='office')return ({chief:'主管获胜',staff:'员工获胜'})[d.winner]||'已结束';
  if(game==='puffer'&&d.scores?.length){
    const best=Math.min(...d.scores);
    return d.scores.flatMap((v,i)=>v===best?[seat(i)]:[]).join('、')+' 获胜 · 净罚分 '+scores(d.scores);
  }
  const first=d.ranked?.filter(p=>p.place===1).map(p=>seat(p.i))||
    d.players?.flatMap((p,i)=>(p.place??p.rank)===1?[seat(i)]:[]);
  if(first?.length)return first.join('、')+' 第 1 名';
  if(Number.isInteger(d.winner)&&d.winner>=0)
    return (['banner','tanks'].includes(game)?'阵营 '+(d.winner+1):seat(d.winner))+' 获胜';
  if(d.winner===-1&&['gdy','echo','parcel','tanks','banner'].includes(game))return '平局';
  return Number.isFinite(d.score)?'得分 '+d.score:'已结算';
}

function history(db,q,active){
  const id=q.get('id'),before=Number(q.get('before'))||Number.MAX_SAFE_INTEGER;
  if(id){
    const rows=db.prepare(`SELECT seq,at,event,detail FROM events WHERE session=? AND seq<?
      AND event!='heartbeat' ORDER BY seq DESC LIMIT 51`).all(id,before);
    return {more:rows.length>50,events:rows.slice(0,50).map(r=>{
      const d=JSON.parse(r.detail);
      // A mahjong opening contains the entire wall and private hands.
      if(r.event==='start'){delete d.hands;delete d.wall}
      if(r.event==='move')delete d.drawn;
      return {...r,detail:d};
    })};
  }
  const game=q.get('game'),room=q.get('room');
  const args=[before],filters=[];
  if(game){filters.push('b.game=?');args.push(game)}
  if(room){filters.push("b.event='start' AND json_extract(b.detail,'$.room')=?");args.push(room)}
  // Keep results whose opening has already expired from the bounded journal.
  const rows=db.prepare(`SELECT b.seq,b.at,b.session,b.game,b.version,b.event,
      CASE WHEN b.event='start' THEN b.detail ELSE '{}' END AS opening
    FROM events b WHERE b.seq<? AND b.event IN ('start','result')
    AND (b.event='start' OR NOT EXISTS(SELECT 1 FROM events s WHERE s.session=b.session AND s.event='start'))
    ${filters.map(f=>' AND '+f).join('')} ORDER BY b.seq DESC LIMIT 26`).all(...args);
  const last=db.prepare("SELECT at,event,detail FROM events WHERE session=? AND event!='heartbeat' ORDER BY seq DESC LIMIT 1");
  const sample=db.prepare("SELECT detail FROM events WHERE session=? AND event='client' ORDER BY seq DESC LIMIT 1");
  const games=db.prepare('SELECT DISTINCT game FROM events ORDER BY game').all().map(({game})=>[game,titles[game]||game]);
  return {games,more:rows.length>25,rows:rows.slice(0,25).map(b=>{
    const start=JSON.parse(b.opening),e=last.get(b.session),local=start.source==='client';
    const d=JSON.parse(local?sample.get(b.session)?.detail||'{}':e.detail);
    const result=local||e.event==='result'?outcome(b.game,d,local):'';
    const status=result?'已结算':active.has(b.session)?'进行中':
      ({left:'已离开',shutdown:'服务停止',replaced:'已重开'})[e.event]||'无结算';
    const replay=db.prepare('SELECT complete FROM replay_index WHERE session=?').get(b.session);
    return {seq:b.seq,id:b.session,title:titles[b.game]||b.game,version:b.version,replay:replay?.complete,
      start:b.event==='start'?b.at:null,last:e.at,room:start.room,hand:start.handNo,
      mode:local?'本地上报':start.solo?'单人':b.event==='start'?'联机':'未知',status,result};
  })};
}

function createAdmin(data,origin,ip){
  const file=path.join(data,'admin.json'),sessions=new Map(),failures=new Map();
  const external=origin.startsWith('https:');
  let account=null;
  try{
    if(fs.existsSync(file))account=JSON.parse(fs.readFileSync(file,'utf8'));
  }catch{
    return (_req,res)=>{res.writeHead(503,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end('{"error":"管理配置读取失败"}')};
  }
  async function verify(password){
    if(!account)return password==='admin';
    return timingSafeEqual(await derive(password,account.salt,64),Buffer.from(account.hash,'hex'));
  }
  // A separate capability grants static renderer files only, never game sockets or admin queries.
  handle.canRender=req=>{
    const value=/(?:^|;\s*)__Host-arcade-view=([a-f0-9]{64})(?:;|$)/.exec(req.headers.cookie||'')?.[1];
    return !!value&&[...sessions.values()].some(s=>s.viewer===value&&s.until>Date.now());
  };
  return handle;
  async function handle(req,res,journal){
    function send(status,body={}){
      res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});
      res.end(JSON.stringify(body));
    }
    try{
      if(req.method!=='POST'||req.headers.origin!==origin||req.headers['content-type']!=='application/json')return send(403);
      if(!external&&req.socket.remoteAddress!==ip)return send(403);
      const addr=external?req.headers['x-arcade-client']:req.socket.remoteAddress;
      if(!addr)return send(403);
      const n=Number(req.headers['content-length']);
      if(!Number.isInteger(n)||n<2||n>4096)return send(400);
      const chunks=[];
      for await(const chunk of req)chunks.push(chunk);
      let body;
      try{body=JSON.parse(Buffer.concat(chunks).toString())}catch{return send(400)}
      if(!body||typeof body!=='object')return send(400);
      const {action,user,password,token}=body;
      const now=Date.now();
      for(const [key,s] of sessions)if(s.until<=now)sessions.delete(key);
      for(const [key,f] of failures)if(f.until<=now)failures.delete(key);
      const session=sessions.get(token);
      if(action==='logout'){sessions.delete(token);return send(200)}
      if(action==='change'||action==='login'){
        if(action==='change'&&!session)return send(401);
        if(!account&&external)return send(503,{error:'请先在服务器本机初始化管理账号'});
        if(typeof password!=='string'||password.length>256)return send(400);
        const limit=failures.get(addr)||{count:0,until:now+60000};
        if(limit.count>=6)return send(429);
        limit.count++;failures.set(addr,limit);
        const previous=account;
        const valid=await verify(password);
        if(!valid||previous!==account)return send(401);
        if(action==='change'){
          if(typeof user!=='string'||!user.trim()||user.length>40||typeof body.next!=='string'||
            body.next.length<8||body.next.length>256||!body.next.trim()||body.next===password)return send(400);
          const salt=random(),hash=(await derive(body.next,salt,64)).toString('hex');
          if(previous!==account||!sessions.has(token))return send(401);
          const updated={user:user.trim(),salt,hash};
          fs.writeFileSync(file+'.tmp',JSON.stringify(updated),{mode:0o600});
          fs.renameSync(file+'.tmp',file);
          account=updated;sessions.clear();failures.delete(addr);
          return send(200);
        }
        if(user!==(account?.user??'admin'))return send(401);
        failures.delete(addr);
        const key=random();
        if(sessions.size>=32)sessions.delete(sessions.keys().next().value);
        sessions.set(key,{until:now+1800000});
        return send(200,{token:key,initial:!account});
      }
      if(!session||!account)return send(401);
      if(!['history','replay'].includes(action))return send(400);
      if(!journal)return send(503);
      if(action==='replay'){
        const data=journal.replay(body);
        if(data&&external&&body.seat===undefined){
          session.viewer??=random();
          res.setHeader('Set-Cookie','__Host-arcade-view='+session.viewer+'; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=1800');
        }
        return data?send(200,data):send(404);
      }
      return send(200,journal.history(new URLSearchParams(body.query)));
    }catch{return send(500)}
  };
}
module.exports={createAdmin,history,outcome};
