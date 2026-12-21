'use strict';
const {DatabaseSync}=require('node:sqlite');
const {join}=require('node:path');
const Game=require('./mahjong-game.cjs');
const R=require('./public/mahjong/rules.js');
const assert=require('node:assert/strict');
function replay(rows,print=()=>{}){
  if(rows[0]?.event!=='start')throw Error('缺少开局，可能已超过保留上限');
  const start=rows[0].detail;
  const pack=start.wall.slice(),hands=start.hands.map(h=>h.slice());
  for(let n=52;n>=0;n--)pack.push(hands[(start.dealer+n)%4].pop());
  const g=Game.create(start.totals.map((total,face)=>({total,face,name:String(face)})),start,start.dealer,pack,start.direction);
  const tiles=ids=>ids.map(id=>R.name(R.face(id))).join(' ');
  const verbs={exchange:'换出',lack:'定缺',discard:'打',peng:'碰',kong:'杠',pass:'过',hu:'胡'};
  print(R.modes[g.mode],g.red?'红中癞子':'普通','庄家',g.dealer,'换牌',R.directions[g.direction]);
  for(const [i,p] of g.players.entries())print(i,tiles(p.hand));
  for(const row of rows.slice(1)){
    const d=row.detail;
    if(row.event==='result'){assert.deepEqual(g.players.map(p=>p.delta),d.delta);print(d.reason,d.delta);continue}
    if(row.event!=='move')continue;
    const {cmd,seat}=d,p=g.players[seat],before=g.wall.length,log=g.log.length;
    const arg=cmd.ids?tiles(cmd.ids):cmd.suit!=null?R.suits[cmd.suit]:cmd.id!=null?tiles([cmd.id]):cmd.tile!=null?R.name(cmd.tile):g.offer?tiles([g.offer.id]):'';
    print(new Date(row.at).toISOString(),seat,seat>=start.humans?'机器人':d.auto?'托管':'玩家',verbs[cmd.op],arg);
    Game.act(g,seat,cmd);
    assert.deepEqual([g.wall.length,g.turn,g.phase,g.players[g.turn]?.drawn,g.log.slice(log)],[d.left,d.turn,d.phase,d.drawn,d.settled]);
    if(before>g.wall.length)print('摸牌',g.turn,tiles([d.drawn]),'剩余',d.left);
    if(cmd.op==='exchange'&&g.phase==='lack')g.players.forEach((q,i)=>print(i,'换入',tiles(q.received)));
    for(const ev of d.settled)print(ev.kind,ev.seat,ev.labels||[],ev.delta);
  }
  print(g.phase==='end'?'终局校验通过':'仅验证到最后一条动作，未记录完整终局');
  return g;
}
if(require.main===module){
  const [dir='data',game='*',id,option]=process.argv.slice(2);
  const file=join(dir,'history.sqlite');
  const db=new DatabaseSync(file,{readOnly:true});
  try{
    if(!id){
      const rows=db.prepare("SELECT seq,at,session,game,version,event FROM events WHERE (?='*' OR game=?) ORDER BY seq DESC LIMIT 10000").all(game,game);
      const seen=new Set();
      for(const r of rows)if(!seen.has(r.session)){
        console.log(new Date(r.at).toISOString(),r.game,r.session,r.version,r.event);
        seen.add(r.session);if(seen.size>=30)break;
      }
    }else{
      const query=db.prepare('SELECT at,event,detail FROM events WHERE game=? AND session=? ORDER BY seq');
      if(option==='--replay'&&game==='mahjong')replay(query.all(game,id).map(r=>({...r,detail:JSON.parse(r.detail)})),console.log);
      else for(const r of query.iterate(game,id))console.log(new Date(r.at).toISOString(),r.event,r.detail);
    }
  }finally{db.close()}
}
module.exports={replay};
