'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {Readable}=require('node:stream');
const {createAdmin,history}=require('../release/admin.cjs');
const {openJournal}=require('../release/journal.cjs');
const {DatabaseSync}=require('node:sqlite');
function directory(t){
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'arcade-admin-'));
  t.after(()=>{t.cleanupDb?.();fs.rmSync(dir,{recursive:true,force:true})});
  return dir;
}
function client(dir,origin='http://127.0.0.1:8000'){
  const handle=createAdmin(dir,origin,'127.0.0.1');
  return async (body,headers={},addr='127.0.0.1')=>{
    const bytes=Buffer.from(JSON.stringify(body));
    const req=Object.assign(Readable.from([bytes]),{method:'POST',socket:{remoteAddress:addr},
      headers:{origin,'content-type':'application/json','content-length':bytes.length,'x-arcade-client':'test',...headers}});
    const res={writeHead(status){this.status=status},end(data){this.data=JSON.parse(data)}};
    await handle(req,res,{history(){return {rows:[]}}});
    return res;
  };
}
test('admin is independent of invite cookies, local bootstrap, single account and revocation',async t=>{
  const dir=directory(t),local=client(dir),login={action:'login',user:'admin',password:'admin'};
  const publicOrigin='https://example.test';
  assert.equal((await client(dir,publicOrigin)(login)).status,503);
  assert.equal((await local(login,{},'10.0.0.2')).status,403);
  assert.equal((await local(login,{origin:'https://bad.test'})).status,403);
  const token=(await local(login)).data.token;
  assert.ok(token);
  assert.equal((await local({action:'history',token})).status,401);
  const change={action:'change',token,user:'operator',password:'admin',next:'sample-password'};
  assert.equal((await local({...change,password:'incorrect'})).status,401);
  assert.equal((await local(change)).status,200);
  assert.doesNotMatch(fs.readFileSync(path.join(dir,'admin.json'),'utf8'),/sample-password/);
  assert.equal((await local({action:'history',token})).status,401);
  const cloud=client(dir,publicOrigin);
  assert.equal((await cloud(login)).status,401);
  const updated={action:'login',user:change.user,password:change.next};
  const session=(await cloud(updated)).data.token;
  assert.equal((await cloud({action:'history',token:session})).status,200);
  await cloud({action:'logout',token:session});
  assert.equal((await cloud({action:'history',token:session})).status,401);
  for(let i=0;i<6;i++)assert.equal((await cloud(login)).status,401);
  assert.equal((await cloud(updated)).status,429);
});
test('history separates restarts, results and interruptions and protects hidden fields',t=>{
  const file=path.join(directory(t),'history.sqlite'),j=openJournal(file,'dev');
  const ws={},r={solo:true,game:{}},rooms=new Map([[ws,r]]);
  j.scan('snake',{rooms});j.sample(r,{status:'over',score:19});j.sample(r,{status:'playing',score:0});
  rooms.clear();j.scan('snake',{rooms});
  const match={game:{phase:'play',frame:{}}};
  rooms.set('2345',match);j.scan('gomoku',{rooms});
  match.game={phase:'end',winner:0,frame:{finish:'黑方获胜',scores:[2,1],secret:'hidden'}};
  j.scan('gomoku',{rooms});j.close();
  const db=new DatabaseSync(file);t.cleanupDb=()=>db.close();
  const read=params=>history(db,new URLSearchParams(params),new Set());
  const rows=read().rows;
  assert.equal(rows.length,4);
  assert.equal(rows[0].result,'黑方获胜 · 2 / 1');
  assert.equal(rows[1].status,'已重开');
  assert.equal(rows[2].status,'已离开');
  assert.match(rows[3].result,/19/);
  assert.equal(read({room:'2345'}).rows.length,2);
  assert.equal(read({game:'snake'}).rows.length,2);
  assert.doesNotMatch(JSON.stringify(read({id:rows[0].id})),/hidden/);
  db.prepare("UPDATE events SET detail=? WHERE event='start'").run('{"wall":["hidden"],"hands":["hidden"]}');
  assert.doesNotMatch(JSON.stringify(read({id:rows[0].id})),/hidden/);
  db.exec("DELETE FROM events WHERE event='start'");
  assert.equal(read().rows[0].result,rows[0].result);
});
test('history paginates sessions and events without duplicates',t=>{
  const j=openJournal(path.join(directory(t),'history.sqlite'),'dev');
  t.cleanupDb=()=>j.close();
  const rooms=new Map();
  for(let i=0;i<30;i++){
    rooms.set('1234',{game:{phase:'play',turn:0}});j.scan('gomoku',{rooms});
  }
  for(let i=1;i<=60;i++){rooms.get('1234').game.turn=i;j.scan('gomoku',{rooms})}
  return new Promise(resolve=>setTimeout(resolve,650)).then(()=>{
    const read=p=>j.history(new URLSearchParams(p));
    const a=read(),b=read({before:a.rows.at(-1).seq});
    assert.ok(a.more&&!b.more);
    assert.equal(new Set([...a.rows,...b.rows].map(r=>r.id)).size,30);
    assert.equal(a.rows[0].status,'进行中');
    const id=a.rows[0].id,one=read({id}),two=read({id,before:one.events.at(-1).seq});
    assert.equal(one.events.length,50);assert.equal(two.events.length,12);
  });
});
