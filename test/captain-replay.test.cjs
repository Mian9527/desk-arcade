'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const C=require('../release/public/captain/engine.js');
const V=require('../release/public/captain/voyage.js');
function temp(t){
  const folder=fs.mkdtempSync(path.join(os.tmpdir(),'captain-'));
  t.after(()=>fs.rmSync(folder,{recursive:true,force:true}));
  return path.join(folder,'log');
}
for(const n of [2,3,4])test(n+' 艇人机局从磁盘逐步还原，含电脑决定和静默轮',t=>{
  const file=temp(t);
  const expected=[];
  {
    const s=C.start(n),v=V.begin(s,'solo');
    expected.push(structuredClone(s));
    while(!s.finish){
      for(let i=0;i<n;i++)if(s.hp[i]){
        V.accept(v,s,i,C.bot(C.view(s,i)));
        expected.push(structuredClone(s));
      }
    }
    fs.writeFileSync(file,JSON.stringify(v));
    assert.notEqual(V.begin(C.start(n),'solo').id,v.id);
  }
  const read=()=>JSON.parse(fs.readFileSync(file));
  assert.deepEqual(V.restore(read()),expected);
  const missing=read();missing.steps.splice(1,1);
  assert.throws(()=>V.restore(missing),/步骤/);
  const reversed=read();reversed.steps.reverse();
  assert.throws(()=>V.restore(reversed),/步骤/);
  const corrupt=read();corrupt.steps.at(-1).result.hp[0]+=1;
  assert.throws(()=>V.restore(corrupt),/步骤/);
  const bad=read();bad.rules=0;assert.throws(()=>V.restore(bad),/版本/);
  const short=read();short.steps.pop();assert.throws(()=>V.restore(short),/步骤/);
});

const {openJournal}=require('../release/journal.cjs');
const {OnlineRooms}=require('../release/online-room.cjs');
const spec=require('../release/online-captain.cjs');
test('四人旧局按原 7×7 海图还原，仍可瞄准 G7',()=>{
  const s={...C.start(4),size:7,pos:[0,6,42,48]};
  const v=V.begin(s,'solo');
  for(let i=0;i<4;i++)V.accept(v,s,i,{round:1,move:0,target:48,scan:true});
  assert.deepEqual(V.restore(v).at(-1),s);
  v.size=v.initial.size=8;
  assert.throws(()=>V.restore(v),/开局/);
});
for(const n of [2,3,4])test(n+' 人联机后台持久化，逐步核对私密视角、断线、重开',t=>{
  const file=temp(t),expected=[];
  let id;
  {
    const db=openJournal(file,'captain-test');
    const svc=new OnlineRooms('captain',spec);
    svc.onActivity=()=>db.scan('captain',svc);
    const socket=()=>{
      const ws={service:'captain',readyState:1,bufferedAmount:0,send(s){this.last=JSON.parse(s)}};
      db.observe(ws,svc);
      return ws;
    };
    const seats=Array.from({length:n},socket),host=seats[0];
    const op=(ws,op,data)=>svc.message(ws,{op,...data});
    seats.forEach((ws,i)=>op(ws,i?'join':'create',{name:'艇'+i,code:host.last?.code}));
    op(host,'start');
    const list=()=>db.history(new URLSearchParams('game=captain')).rows;
    id=list()[0].id;
    assert.equal(db.replay({id}),null);
    const save=()=>expected.push(seats.map(ws=>ws.last.game.sea));
    save();
    for(let round=1;round<=16;round++){
      const rev=host.last.rev;
      for(let i=n-1;i>=0;i--){
        op(seats[i],'answer',{rev,data:{round,scan:true,target:i,move:0,chat:'DO_NOT_LOG'}});
        if(i===n-1&&round===1){
          assert.equal(host.last.game.order,undefined);
          const ticket=seats[i].last.ticket;
          svc.logout(seats[i]);seats[i]=socket();op(seats[i],'resume',{ticket});
        }
        save();
      }
    }
    assert.equal(list()[0].status,'已结算');
    assert.ok(db.history(new URLSearchParams({id})).events.some(e=>e.event==='result'));
    op(host,'again');
    assert.notEqual(list()[0].id,id);
    svc.close();db.close();
  }
  const db=openJournal(file,'captain-test');
  let result;
  try{result=spec.restore(db,id)}finally{db.close()}
  assert.equal(result.reason,'耐久并列 · 平局');
  assert.equal(result.size,n===2?5:6);
  assert.ok(result.presence.some(e=>e.online===false));
  assert.ok(result.presence.some(e=>e.online===true));
  assert.equal(result.states.length,expected.length);
  result.states.forEach((s,i)=>assert.deepEqual(s.pos.map((_,j)=>C.view(s,j)),expected[i]));
  assert.doesNotMatch(JSON.stringify(result),/ticket|DO_NOT_LOG/);
});

test('中途退出保留最后有效步骤，异常截断不能伪装成完整局',()=>{
  const s=C.start(2),v=V.begin(s,'solo');
  V.accept(v,s,0,{round:1,move:0,target:1,scan:true,password:'DO_NOT_LOG'});
  assert.equal(v.status,'partial');
  assert.equal(v.count,1);
  assert.deepEqual(V.restore(JSON.parse(JSON.stringify(v))).at(-1),s);
  assert.doesNotMatch(JSON.stringify(v),/DO_NOT_LOG/);
  v.steps=[];
  assert.throws(()=>V.restore(v),/步骤/);
});
test('联机超时后电脑接手至正常结算，指令可还原且断步拒绝',t=>{
  t.mock.timers.enable({apis:['setTimeout']});
  const db=openJournal(':memory:','test'),svc=new OnlineRooms('captain',spec);
  t.after(()=>{svc.close();db.close()});
  svc.onActivity=()=>db.scan('captain',svc);
  const seats=[0,1].map(i=>{
    const ws={service:'captain',readyState:1,send(payload){this.last=JSON.parse(payload)}};
    db.observe(ws,svc);
    svc.message(ws,{op:i?'join':'create',name:'甲'+i,code:[...svc.rooms.keys()][0]});
    return ws;
  });
  const [a,b]=seats;
  svc.message(a,{op:'start'});
  svc.message(a,{op:'answer',rev:a.last.rev,data:{round:1,move:0,scan:true,target:4}});
  svc.logout(b);t.mock.timers.tick(30000);
  assert.equal(a.last.game.phase,'play');
  t.mock.timers.tick(1000);
  assert.equal(a.last.game.round,2);
  for(let round=2;round<=16&&a.last.game.phase==='play';round++){
    svc.message(a,{op:'answer',rev:a.last.rev,data:{round,move:0,scan:true,target:4}});
    t.mock.timers.tick(1000);
  }
  assert.equal(a.last.game.phase,'end');
  const id=db.history(new URLSearchParams('game=captain')).rows[0].id;
  const r=spec.restore(db,id);
  assert.equal(r.complete,true);
  assert.equal(r.steps.length,a.last.game.round*2);
  assert.equal(r.reason,a.last.game.finish);
  assert.equal(r.steps[1].bot,true);
  const {inflateSync,deflateSync}=require('node:zlib');
  const broken={replay(q){
    const data=db.replay(q);
    if(q.seat===0)for(const block of data.blocks){
      const rows=JSON.parse(inflateSync(Buffer.from(block.data,'base64')));
      for(const [,packet] of rows)delete packet.game.order;
      block.data=deflateSync(JSON.stringify(rows)).toString('base64');
    }
    return data;
  }};
  assert.throws(()=>spec.restore(broken,id),/缺少/);
});
