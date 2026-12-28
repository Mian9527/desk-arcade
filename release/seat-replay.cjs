'use strict';
const {deflateSync}=require('node:zlib');
const {unpack}=require('./public/shared-frame.js');
const Echo=require('./public/echo/net.js');

// Public tracks contain only seat projections. The private action track is offline-only.
const allowed=new Set(['room','table','live','frame','pulse','replay']);
const forbidden=new Set(['ticket','token','key','password','secret','cookie','profile','chat','messages']);
const strip=(key,value)=>forbidden.has(key)?undefined:value;
function encodePacket(name,packet){
  const park=name==='pawpark'&&packet.game?.park;
  if(!park)return JSON.stringify(packet,strip);
  // Only the public pawpark cards and action use "key" as a game identifier.
  const actions=new Set([...(park.tiles||[]),park.event]);
  return JSON.stringify(packet,function(key,value){
    return key==='key'&&actions.has(this)?value:strip(key,value);
  });
}
const limit=512*1024*1024;
function openReplay(db){
  db.exec(`CREATE TABLE IF NOT EXISTS replay_blocks(
    session TEXT, seat INTEGER, part INTEGER, size INTEGER, data BLOB, first INTEGER, last INTEGER, count INTEGER,
    PRIMARY KEY(session,seat,part));
    CREATE TABLE IF NOT EXISTS replay_index(
    session TEXT PRIMARY KEY, game TEXT, start INTEGER, last INTEGER, info TEXT, complete INTEGER);
    CREATE TABLE IF NOT EXISTS replay_tracks(
      session TEXT, seat INTEGER, parts INTEGER, frames INTEGER, PRIMARY KEY(session,seat));
    CREATE TABLE IF NOT EXISTS replay_pending(
      session TEXT PRIMARY KEY, game TEXT, start INTEGER, info TEXT);`);
  const insert=db.prepare('INSERT INTO replay_blocks VALUES(?,?,?,?,?,?,?,?)');
  const seal=db.prepare('INSERT INTO replay_index VALUES(?,?,?,?,?,?)');
  const trackSize=db.prepare('INSERT OR REPLACE INTO replay_tracks VALUES(?,?,?,?)');
  const pending=db.prepare('INSERT INTO replay_pending VALUES(?,?,?,?)');
  const clearPending=db.prepare('DELETE FROM replay_pending WHERE session=?');
  const dirty=new Set();
  function append(s,seat,packet,service){
    const now=Date.now();
    if(!s.film){
      const spec=service.spec;
      const info=spec?{type:'info',max:spec.max,min:spec.min,modeSeats:spec.modeSeats,options:spec.options,kind:spec.kind,
        help:spec.help,realtime:!!spec.realtime,cooperative:!!spec.cooperative}:null;
      s.film={start:now,last:now,info:JSON.stringify(info),tracks:new Map()};
      pending.run(s.id,s.name,now,s.film.info);
    }
    const f=s.film;
    if(f.sealed||f.failed)return;
    let track=f.tracks.get(seat);
    if(!track){track={part:0,count:0,frames:[],bytes:0};f.tracks.set(seat,track)}
    // Turn differential wire frames into independently seekable snapshots.
    if(packet.snap&&['cart','parcel','echo'].includes(s.name)){
      track.previous=s.name==='echo'?Echo.packet(packet,track.previous):unpack(packet.snap,track.previous);
      packet={type:'frame',turn:packet.turn,me:seat,host:packet.host,view:track.previous};
    }
    const text=encodePacket(s.name,packet);
    if(text.length>5000000){f.failed=true;return}
    f.last=Math.max(f.last,now);
    if(!track.frames.length)track.first=f.last-f.start;
    track.last=f.last-f.start;
    track.frames.push('['+(f.last-f.start)+','+text+']');
    track.bytes+=text.length;
    dirty.add(s);
    if(track.bytes>=262144||track.frames.length>=128)save(s,seat,track);
  }
  // Reserved private track. Never enumerate or return it via readReplay.
  function step(row){
    const data=deflateSync(JSON.stringify(row),{level:2});
    insert.run(row.id,-1,row.seq,data.length,data,row.at,row.at,1);
  }
  function save(s,seat,t){
    if(!t.frames.length)return;
    const data=deflateSync('['+t.frames.join(',')+']',{level:2});
    insert.run(s.id,seat,t.part,data.length,data,t.first,t.last,t.frames.length);
    t.part++;t.count+=t.frames.length;
    t.frames=[];t.bytes=0;
  }
  function finish(s){
    if(s.film&&!s.film.sealed){s.film.done=true;dirty.add(s)}
  }
  function flush(){
    for(const s of dirty){
      const f=s.film;
      for(const [seat,t] of f.tracks)save(s,seat,t);
      if(f.done||s.ended){
        if(!f.failed){
          for(const [seat,t] of f.tracks)trackSize.run(s.id,seat,t.part,t.count);
          seal.run(s.id,s.name,f.start,f.last,f.info,Number(!!s.ended));
        }
        clearPending.run(s.id);
        f.sealed=true;f.tracks.clear();
      }
      dirty.delete(s);
    }
  }
  function prune(){
    // Evict whole matches, not individual frames. Keep open recordings separate.
    db.exec(`DELETE FROM replay_index WHERE NOT EXISTS
      (SELECT 1 FROM events WHERE events.session=replay_index.session AND event='start');
      DELETE FROM replay_index WHERE session IN (
        SELECT session FROM (SELECT i.session,sum(sum(b.size)) OVER (ORDER BY i.last DESC,i.session) AS total
        FROM replay_index i JOIN replay_blocks b USING(session) GROUP BY i.session) WHERE total>${limit});
      DELETE FROM replay_tracks WHERE session NOT IN (SELECT session FROM replay_index);
      DELETE FROM replay_blocks WHERE session NOT IN (SELECT session FROM replay_index)
        AND session NOT IN (SELECT session FROM replay_pending)
        AND (session NOT IN (SELECT session FROM events WHERE event='start')
          OR session IN (SELECT session FROM events WHERE event IN ('result','shutdown','left','replaced')));`);
  }
  // Recover flushed tracks from a terminated process. Never expose a live
  // match: only this startup pass promotes pending sessions to the index.
  db.exec(`INSERT OR IGNORE INTO replay_index
    SELECT p.session,p.game,p.start,p.start+max(b.last),p.info,0
    FROM replay_pending p JOIN replay_blocks b ON b.session=p.session AND b.seat>=0
    GROUP BY p.session;
    DELETE FROM replay_pending;`);
  db.exec('DELETE FROM replay_blocks WHERE session NOT IN (SELECT session FROM replay_index)');
  return {append,flush,finish,prune,step};
}
function readReplay(db,{id,seat,part=0,index=false}){
  if(typeof id!=='string')return null;
  const film=db.prepare('SELECT * FROM replay_index WHERE session=?').get(id);
  if(!film)return null;
  if(seat===undefined){
    const seats=db.prepare('SELECT seat FROM replay_tracks WHERE session=? AND seat>=0 UNION SELECT seat FROM replay_blocks WHERE session=? AND seat>=0 ORDER BY seat').all(id,id).map(r=>r.seat);
    return {game:film.game,start:film.start,duration:film.last-film.start,
      complete:!!film.complete,info:JSON.parse(film.info),seats};
  }
  if(!Number.isSafeInteger(seat)||seat<0||!Number.isSafeInteger(part)||part<0)return null;
  if(index===true){
    const blocks=db.prepare('SELECT part,first,last,count FROM replay_blocks WHERE session=? AND seat=? ORDER BY part').all(id,seat);
    const expected=db.prepare('SELECT parts,frames FROM replay_tracks WHERE session=? AND seat=?').get(id,seat);
    if(expected&&(blocks.length!==expected.parts||blocks.reduce((n,b)=>n+b.count,0)!==expected.frames))return {index:[]};
    return blocks.length?{index:blocks}:null;
  }
  const blocks=[];
  let size=0,more=false;
  for(const row of db.prepare('SELECT part,data FROM replay_blocks WHERE session=? AND seat=? AND part>=? ORDER BY part').iterate(id,seat,part)){
    if(size>=524288||blocks.length>=128){more=true;break}
    size+=row.data.length;
    blocks.push({part:row.part,data:Buffer.from(row.data).toString('base64')});
  }
  return blocks.length?{blocks,more}:null;
}
function observe(ws,service,getSession,archive,warn){
  const send=ws.send;
  ws.send=function(payload,...rest){
    const result=send.call(this,payload,...rest);
    let s;
    try{
      const name=ws.service,island=name==='island';
      const room=ws.cabinet||ws[name]||ws.user?.room||service.seat?.get(ws.player?.id);
      const game=island?room?.starts:room?.game;
      if(!game)return result;
      const binary=island&&Buffer.isBuffer(payload);
      const m=binary?{type:'islandFrame',bytes:payload.toString('base64')}:JSON.parse(payload);
      if(!binary&&!allowed.has(m.type))return result;
      if(!island&&(m.type==='room'||m.type==='table')&&!m.game&&!m.playing)return result;
      const seat=island?[...room.players.keys()].indexOf(ws.player.id):
        m.me??m.you??ws.seat??room.users?.find(u=>u.ws===ws)?.seat;
      if(!Number.isInteger(seat)||seat<0)return result;
      s=getSession(name,room,game);
      if(!s||s.film?.sealed)return result;
      if(island&&!binary)m.viewer=ws.player.id;
      archive.append(s,seat,m,service);
    }catch(e){if(s?.film)s.film.failed=true;warn(e)}
    return result;
  };
}
module.exports={openReplay,readReplay,observe};
