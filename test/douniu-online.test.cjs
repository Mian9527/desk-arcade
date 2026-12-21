'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const spec=require('../release/online-douniu.cjs');
const {OnlineRooms}=require('../release/online-room.cjs');
const D=require('../release/public/douniu/engine.js');

function table(t,rounds=8) {
  const svc=new OnlineRooms('douniu',spec);
  t.after(()=>svc.close());
  const socket=()=>({readyState:1,send(s){this.state=JSON.parse(s)}});
  const users=Array.from({length:4},socket);
  const op=(i,op,data={})=>svc.message(users[i],{op,...data});
  op(0,'create',{name:'甲'});
  const r=users[0].cabinet;
  for(let i=1;i<4;i++)op(i,'join',{name:'座位'+i,code:r.code});
  assert.throws(()=>op(1,'settings',{opts:{rounds:16}}),/房主/);
  assert.throws(()=>op(0,'settings',{opts:{rounds:9}}));
  op(0,'settings',{opts:{rounds}});
  op(0,'start');
  const play=index=>op(r.game.turn,'act',{rev:r.rev,index});
  const view=i=>users[i].state.game.bull;
  return {users,op,r,play,view,socket};
}

test('四人暗抢与暗注、第五张保密、重连、手动亮牌与下一局',t=>{
  const {users,op,r,play,view,socket}=table(t);
  function privateHands(n) {
    for(let i=0;i<4;i++) {
      view(i).players.forEach((p,j)=>{
        assert.equal(p.cards.length,n);
        assert.equal(p.hand,null);
        if(i===j)assert.ok(p.cards.every(Boolean));
        else assert.ok(p.cards.every(c=>c===null));
      });
      assert.equal(users[i].state.game.table,'手牌　'+view(i).players[i].cards.map(D.cardText).join(' '));
      assert.equal(view(i).river,undefined);
    }
  }
  privateHands(4);
  play(2);
  assert.equal(view(1).players[0].bid,null);
  play(4);play(1);play(0);
  assert.equal(view(2).banker,1);
  assert.equal(view(0).rate,4);
  play(2);
  assert.equal(view(1).players[0].stake,0);
  play(0);
  privateHands(4);
  play(1);
  privateHands(5);
  const all=users.map((u,i)=>view(i).players[i].cards);
  assert.equal(new Set(all.flat().map(D.cardText)).size,20);
  const rev=r.rev;
  assert.throws(()=>op(0,'select',{rev,cards:[0,1,5]}));
  assert.throws(()=>op(1,'select',{rev,cards:[]}));
  assert.equal(rev,r.rev);
  for(let i=0;i<4;i++){
    if(i===2){
      const ticket=users[i].state.ticket;
      users[i]=socket();
      op(i,'resume',{ticket,code:r.code});
      assert.deepEqual(view(i).players[i].cards,all[i]);
      privateHands(5);
    }
    op(i,'select',{rev:r.rev,cards:D.evaluate(all[i]).triple||[]});
  }
  const result=view(0);
  assert.equal(result.phase,'reveal');
  assert.deepEqual(result.players.map(p=>p.cards),all);
  assert.equal(result.players.reduce((a,p)=>a+p.delta,0),0);
  for(let i=0;i<4;i++)assert.equal(view(i).history[0].delta,result.players[i].delta);
  play(0);
  privateHands(4);
  assert.equal(view(0).hand,2);
  assert.deepEqual(view(0).players.map(p=>p.chips),result.players.map(p=>p.delta));
});

for(const rounds of [8,16])test('电脑托管 '+rounds+' 局，平分并列和再来一场',t=>{
  const {op,r,view}=table(t,rounds);
  const {frame}=require('../release/online-room.cjs');
  for(let i=0;i<rounds*12&&r.game.phase==='play';i++){
    r.game.frame.auto();
    frame(r.game);
  }
  assert.equal(r.game.phase,'end');
  const final=r.game.frame;
  assert.equal(final.round,rounds);
  assert.equal(final.scores.reduce((a,b)=>a+b,0),0);
  final.scores.forEach((n,i)=>{
    const place=1+final.scores.filter(v=>v>n).length;
    assert.ok(final.details[i].startsWith('第 '+place+' 名'));
    assert.equal(final.view(i).bull.history.length,rounds);
  });
  op(0,'again');
  assert.equal(view(0).hand,1);
  assert.equal(view(0).rounds,rounds);
  assert.deepEqual(view(0).history,[]);
});
