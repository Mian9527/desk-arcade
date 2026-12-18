'use strict';
const {DatabaseSync}=require('node:sqlite');
const {randomBytes,createHash,timingSafeEqual}=require('node:crypto');
const {crc32}=require('node:zlib');
const digest=key=>createHash('sha256').update(key,'utf8').digest();
const secret=()=>randomBytes(32).toString('base64url');
const nameKey=name=>name.normalize('NFKC').trim().toLowerCase();
function validSave(text){
  if(typeof text!=='string'||text.length>390000)return false;
  const b=Buffer.from(text,'base64');
  return b.length>=528&&b.length<=528+10040*28&&(b.length-528)%28===0&&b.readUInt32LE(0)===0x3344594d&&b.readUInt32LE(4)===1&&
    b.readUInt32LE(8)===b.length-16&&crc32(b.subarray(16))===b.readUInt32LE(12);
}
class Profiles{
  constructor(file){
    this.db=new DatabaseSync(file);
    this.db.exec(`PRAGMA journal_mode=WAL;
      PRAGMA busy_timeout=4000;
      PRAGMA foreign_keys=ON;
      CREATE TABLE IF NOT EXISTS players (
        id INTEGER PRIMARY KEY, name TEXT NOT NULL, canon TEXT UNIQUE NOT NULL,
        auth BLOB NOT NULL, joined INTEGER NOT NULL, rev INTEGER NOT NULL DEFAULT 0,
        saved TEXT, previous TEXT
      );
      CREATE TABLE IF NOT EXISTS scores (
        id INTEGER PRIMARY KEY, match_id TEXT NOT NULL, player INTEGER NOT NULL REFERENCES players(id),
        time INTEGER NOT NULL, site INTEGER NOT NULL, duration INTEGER NOT NULL,
        points INTEGER NOT NULL, fish INTEGER NOT NULL, biggest INTEGER NOT NULL,
        place INTEGER NOT NULL, won INTEGER NOT NULL, UNIQUE(match_id,player)
      );
      CREATE TABLE IF NOT EXISTS score_details (
        score_id INTEGER PRIMARY KEY REFERENCES scores(id) ON DELETE CASCADE,
        rules INTEGER NOT NULL, total_grams INTEGER NOT NULL, weight_points INTEGER NOT NULL,
        zone_points INTEGER NOT NULL, rarity_points INTEGER NOT NULL, perfect_points INTEGER NOT NULL,
        finds INTEGER NOT NULL DEFAULT 0, treasure_points INTEGER NOT NULL DEFAULT 0
      );
      CREATE INDEX IF NOT EXISTS by_player ON scores(player,time);
      CREATE INDEX IF NOT EXISTS by_category ON scores(duration,site,points);`);
    const columns=this.db.prepare('PRAGMA table_info(score_details)').all().map(row=>row.name);
    for(const column of ['finds','treasure_points'])if(!columns.includes(column))
      this.db.exec('ALTER TABLE score_details ADD COLUMN '+column+' INTEGER NOT NULL DEFAULT 0');
    this.lookup=this.db.prepare('SELECT * FROM players WHERE canon=?');
    this.make=this.db.prepare('INSERT INTO players (name,canon,auth,joined) VALUES(?,?,?,?)');
    // Old results keep their original wins and history. They only contain
    // the heaviest fish, so they cannot be fairly rescored under weight rules.
    this.stats=this.db.prepare(`SELECT count(*) AS games,coalesce(sum(s.won),0) AS wins,
      coalesce(max(CASE WHEN d.rules=2 THEN s.points END),0) AS best FROM scores s
      LEFT JOIN score_details d ON d.score_id=s.id WHERE s.player=? AND s.place>0`);
    this.write=this.db.prepare(`UPDATE players SET previous=CASE WHEN ? THEN previous ELSE coalesce(saved,?) END,
      saved=?, rev=rev+1 WHERE id=? AND rev=? RETURNING rev`);
    this.score=this.db.prepare('INSERT OR IGNORE INTO scores(match_id,player,time,site,duration,points,fish,biggest,place,won) VALUES (?,?,?,?,?,?,?,?,?,?)');
    this.details=this.db.prepare(`INSERT INTO score_details
      (score_id,rules,total_grams,weight_points,zone_points,rarity_points,perfect_points,finds,treasure_points)
      VALUES(?,?,?,?,?,?,?,?,?)`);
    this.leaders=this.db.prepare(`SELECT p.name,s.player AS id,max(s.points) AS best,count(*) AS games,sum(s.won) AS wins
      FROM scores s JOIN players p ON p.id=s.player
      JOIN score_details d ON d.score_id=s.id AND d.rules=2
      WHERE s.duration=? AND s.site=? AND s.place>0 AND s.points>0
      GROUP BY s.player ORDER BY best DESC,wins DESC,p.name LIMIT 12`);
    this.history=this.db.prepare(`SELECT s.time,s.site,s.duration,s.points,s.fish,s.biggest,s.place,s.won,
      coalesce(d.rules,1) AS rules,d.total_grams AS grams,d.weight_points AS weight,d.finds,d.treasure_points AS treasure
      FROM scores s LEFT JOIN score_details d ON d.score_id=s.id WHERE s.player=? ORDER BY s.id DESC LIMIT 6`);
  }
  bind(name,key){
    name=typeof name==='string'?name.normalize('NFKC').trim().replace(/ +/g,' '):'';
    if(!/^[\p{L}\p{N}][\p{L}\p{N}\p{M} _·-]{0,11}$/u.test(name))
      return {error:'昵称用 1 到 12 个字，首字用文字或数字'};
    const canon=nameKey(name);
    let record=this.lookup.get(canon);
    if(!record){
      if(key)return {error:'服务器上没有这个昵称，请重新绑定'};
      key=secret();this.make.run(name,canon,digest(key),Date.now());
      record=this.lookup.get(canon);
    }
    if(typeof key!=='string'||key.length>64||!timingSafeEqual(digest(key),record.auth))
      return {error:'这个昵称已绑定其他设备，请换一个昵称'};
    const {id,saved,previous,rev}=record;
    return {id,name:record.name,key,saved,previous,rev,stats:this.stats.get(id)};
  }
  save(id,text,rev,recover){
    if(!Number.isSafeInteger(rev)||rev<0||!validSave(text))return null;
    return this.write.get(recover?1:0,text,text,id,rev)?.rev||null;
  }
  rank(room,entries){
    this.db.exec('BEGIN IMMEDIATE');
    try{
      for(const p of entries){
        const result=this.score.run(room.match,p.id,room.ends,room.site,room.duration,p.score,p.catches,p.best,
          p.place,Number(p.place===1&&p.score>0));
        if(result.changes)this.details.run(result.lastInsertRowid,room.rulesVersion,p.grams,p.weight,p.zone,p.rare,p.perfect,p.finds,p.treasure);
      }
      this.db.exec('COMMIT');
    }catch(err){this.db.exec('ROLLBACK');throw err;}
  }
  close(){this.db.close();}
}
module.exports={Profiles,validSave};
