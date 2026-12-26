'use strict';
const {DatabaseSync}=require('node:sqlite');
const {createHash,randomBytes,randomInt,randomUUID}=require('node:crypto');
const {Match}=require('./game.cjs');
const secret=()=>randomBytes(24).toString('base64url');
const hash=k=>createHash('sha256').update(k).digest('hex');
const send=(s,ev)=>{if(s?.readyState===1)s.send(JSON.stringify(ev),{compress:ev.type!=='user'});};
const check=(valid,msg)=>{if(!valid)throw Error(msg);};
class Accounts{
  constructor(file){
    const db=this.db=new DatabaseSync(file);
    db.exec(`PRAGMA journal_mode=WAL;PRAGMA foreign_keys=ON;PRAGMA busy_timeout=4000;
      CREATE TABLE IF NOT EXISTS pilots(id INTEGER PRIMARY KEY, name TEXT NOT NULL, canon TEXT UNIQUE NOT NULL, ticket TEXT UNIQUE NOT NULL, face INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS results(game TEXT NOT NULL, id INTEGER NOT NULL REFERENCES pilots(id), clock INTEGER NOT NULL, solo INTEGER NOT NULL, score INTEGER NOT NULL, place INTEGER NOT NULL, knockouts INTEGER NOT NULL, PRIMARY KEY(game,id));
      CREATE INDEX IF NOT EXISTS scores ON results(solo,score DESC);`);
    db.exec('CREATE TABLE IF NOT EXISTS pilots_portraits(id INTEGER PRIMARY KEY REFERENCES pilots(id), portrait INTEGER NOT NULL)');
    this.savePortrait=db.prepare('INSERT OR REPLACE INTO pilots_portraits VALUES(?,?)');
    this.account=db.prepare('SELECT id,name,face,portrait FROM pilots LEFT JOIN pilots_portraits USING(id) WHERE ticket=?');
    this.busy=db.prepare('SELECT 1 FROM pilots WHERE canon=?');
    this.add=db.prepare('INSERT INTO pilots (name,canon,ticket,face) VALUES(?,?,?,?)');
    this.record=db.prepare('INSERT OR IGNORE INTO results VALUES(?,?,?,?,?,?,?)');
    this.leaderboard=db.prepare(`SELECT m.name,m.face,p.portrait,MAX(r.score) AS best,COUNT(*) AS games,SUM(r.place=1) AS wins
      FROM pilots m LEFT JOIN pilots_portraits p ON p.id=m.id JOIN results r ON m.id=r.id WHERE r.solo=?
      GROUP BY m.id ORDER BY best DESC, wins DESC, m.id LIMIT 15`);
  }
  create(name,face){
    check(typeof name==='string'&&name.length<=48,'昵称用 1 到 12 个字');
    name=name.normalize('NFKC').trim().replace(/ +/g,' ');
    check(/^[\p{L}\p{N}][\p{L}\p{N}\p{M} _·-]{0,11}$/u.test(name),'昵称用 1 到 12 个字，以文字或数字开头');
    const canon=name.toLowerCase();
    check(!this.busy.get(canon),'这个昵称已被绑定，换一个试试');
    const key=secret(),ticket=hash(key);
    this.add.run(name,canon,ticket,face);
    return {...this.account.get(ticket),key};
  }
  finish(room){
    this.db.exec('BEGIN IMMEDIATE');
    try{
      for(const {i,place} of room.game.ranked()){
        const member=room.members[i],p=room.game.players[i];
        if(!member?.id||member.room!==room||p.bot)continue;
        this.record.run(room.match,member.id,Date.now(),Number(room.solo),p.kos*120+p.loot*20+p.hp*50+[0,300,140,60,0][place],place,p.kos);
      }
      this.db.exec('COMMIT');
    }catch(err){this.db.exec('ROLLBACK');throw err;}
  }
  close(){this.db.close();}
}
class Tables{
  constructor(file){
    this.accounts=new Accounts(file);this.rooms=new Map();this.users=new Map();
    this.timer=setInterval(()=>this.tick(),60);this.timer.unref();
  }
  hello(ws,key){
    check(!ws.user,'已经连接');
    let person=null;
    if(typeof key==='string'&&/^[\w-]{32}$/.test(key)){
      person=this.users.get(key);
      if(!person){
        const record=this.accounts.account.get(hash(key));
        if(record)person={...record,key,room:null};
      }
    }
    if(!person)person={key:secret(),name:'游客',face:0,id:null,room:null};
    if(person.ws&&person.ws!==ws){
      this.cancelPull(person);
      const old=person.ws;old.user=null;old.close(4001,'another tab');
    }
    this.users.set(person.key,person);person.ws=ws;person.offline=0;ws.user=person;
    send(ws,{type:'user',name:person.name,face:person.face,portrait:person.portrait,bound:!!person.id,key:person.key});
    if(person.room)this.sync(person.room);else send(ws,{type:'home'});
    this.onActivity?.();
  }
  bind(user,name,face){
    check(!user.room&&!user.id,'请先返回大厅');
    check(Number.isInteger(face)&&face>=0&&face<4,'请选择机甲');
    const account=this.accounts.create(name,face);
    if(user.portrait!=null){
      this.accounts.savePortrait.run(account.id,user.portrait);
      account.portrait=user.portrait;
    }
    this.users.delete(user.key);Object.assign(user,account);this.users.set(user.key,user);
    send(user.ws,{type:'user',name:user.name,face:user.face,portrait:user.portrait,bound:true,key:user.key});
  }
  open(user,solo){
    check(!user.room,'你已在房间里');
    check(user.id||solo,'先绑定昵称');
    check(this.rooms.size<160,'房间已满，请稍后再来');
    let code;
    do{code=String(randomInt(1000,10000));}while(this.codeTaken?.(code)??this.rooms.has(code));
    const room={code,solo,host:user,members:[user],updated:Date.now(),game:null};
    user.room=room;user.left=false;this.rooms.set(code,room);
    if(solo)this.start(user);else this.sync(room);
  }
  join(user,code){
    check(user.id&&!user.room,'先绑定昵称并返回大厅');
    const room=this.rooms.get(code);
    check(room&&!room.solo,'没有找到这个房间');
    check(!room.game,'对局已开始');
    check(room.members.length<4,'房间已满');
    user.room=room;user.left=false;room.members.push(user);this.sync(room);
  }
  start(user){
    const r=user.room;
    check(r&&r.host===user&&!r.game,'仅房主可以开局');
    check(r.solo||r.members.length>=2,'至少需要两位玩家');
    check(r.members.every(p=>p.ws),'有人正在重连');
    r.match=randomUUID();r.game=new Match(r.members,r.solo,undefined,r.openingIds);r.openingIds=r.game.openingIds;r.saved=false;
    this.sync(r);
  }
  reset(user){
    const r=user.room;
    check(r?.game?.phase==='end','对局还未结束');
    if(r.solo){r.game=null;return this.start(user);}
    user.again=true;
    if(r.members.every(p=>p.room!==r||p.again))this.reopen(r);
    this.sync(r);
  }
  reopen(r){
    r.members=r.members.filter(p=>p.room===r);
    r.members.forEach(p=>p.again=false);
    r.game=null;
    if(!r.members.includes(r.host))r.host=r.members[0];
  }
  leave(user){
    const r=user.room;if(!r)return;
    const i=r.members.indexOf(user);
    user.room=null;user.again=false;user.left=true;
    send(user.ws,{type:'home'});
    if(!r.game)r.members.splice(i,1);
    else r.game.quit(i);
    const rest=r.members.filter(p=>p.room===r);
    if(!rest.length)this.rooms.delete(r.code);
    else{
      if(r.host===user)r.host=rest.find(p=>p.ws)||rest[0];
      if(r.game?.phase==='end'&&rest.every(p=>p.again))this.reopen(r);
      this.sync(r);
    }
    this.onActivity?.();
  }
  sync(room,only=null){
    room.updated=Date.now();
    if(room.game?.phase==='end'&&!room.saved){
      this.accounts.finish(room);room.saved=true;
    }
    for(const [i,u] of room.members.entries()){
      if(u.room!==room||!u.ws||(only&&only!==u))continue;
      const packet={type:'room',host:u===room.host,code:room.solo?'':room.code,time:Date.now(),
        members:room.members.map(p=>({name:p.name,face:p.face,portrait:p.portrait,online:p.room===room&&!!p.ws,again:p.room===room&&!!p.again,host:p===room.host})),
        you:i,game:room.game?.view(i)||null};
      send(u.ws,packet);
    }
    this.onActivity?.();
  }
  message(ws,m){
    check(m&&typeof m.op==='string','操作无效');
    if(m.op==='hello')return this.hello(ws,m.key);
    const u=ws.user;
    check(u&&u.ws===ws,'请重新连接');
    const r=u.room;
    if(m.op==='face'){
      check(!r&&Number.isInteger(m.face)&&m.face>=0&&m.face<4,'开局前才能更换机甲');
      u.face=m.face;
      if(u.id)this.accounts.db.prepare('UPDATE pilots SET face=? WHERE id=?').run(u.face,u.id);
      return send(ws,{type:'user',name:u.name,face:u.face,portrait:u.portrait,bound:!!u.id,key:u.key});
    }
    if(m.op==='portrait'){
      check(!r&&Number.isInteger(m.portrait)&&m.portrait>=0&&m.portrait<135,'请在开局前选择头像');
      if(u.id)this.accounts.savePortrait.run(u.id,m.portrait);
      u.portrait=m.portrait;
      return send(ws,{type:'user',name:u.name,face:u.face,portrait:u.portrait,bound:!!u.id,key:u.key});
    }
    if(m.op==='bind')return this.bind(u,m.name,m.face);
    if(m.op==='board')return send(ws,{type:'board',solo:!!m.solo,rows:this.accounts.leaderboard.all(Number(!!m.solo))});
    if(m.op==='solo'||m.op==='create')return this.open(u,m.op==='solo');
    if(m.op==='join')return this.join(u,m.code);
    if(m.op==='leave')return this.leave(u);
    if(m.op==='start')return this.start(u);
    if(m.op==='again')return this.reset(u);
    if(m.op==='action'||m.op==='pull'){
      const g=r?.game,i=r?.members.indexOf(u);
      if(g?.expire(Date.now()))this.sync(r);
      // A release may cross the server's auto-lock on the wire.
      if((m.op==='pull'||m.pulled)&&(!g||g.round!==m.round||g.phase!=='aim'||g.aims[i]))return;
      check(g&&g.phase===m.phase&&g.round===m.round,'阶段已变化，请重新操作');
      if(m.op==='pull')return g.pull(i,m.value,Date.now());
      g.act(i,m.action,m.value);
      return this.sync(r);
    }
    throw Error('未知操作');
  }
  cancelPull(u){
    const r=u.room;
    if(r?.game?.phase==='aim')r.game.pulls[r.members.indexOf(u)]=null;
  }
  logout(ws){
    const u=ws.user;
    if(!u||u.ws!==ws)return;
    this.cancelPull(u);
    u.ws=null;u.offline=Date.now();
    if(u.room)this.sync(u.room);
    this.onActivity?.();
  }
  tick(){
    const now=Date.now();
    for(const r of this.rooms.values()){
      const g=r.game;
      if(g?.expire(now))this.sync(r);
    }
    for(const [key,u] of this.users){
      if(u.ws)continue;
      if(now-u.offline>(u.room?.solo?1800000:u.room?.game&&u.room.game.phase!=='end'?60000:25000)){
        if(u.room)this.leave(u);
        this.users.delete(key);
      }
    }
  }
  close(){clearInterval(this.timer);this.accounts.close();}
}
module.exports={Tables};
