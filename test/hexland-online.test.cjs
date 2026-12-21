'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const H = require('../release/public/hexland/engine.js');
const spec = require('../release/online-games.cjs').hexland;
const {OnlineRooms} = require('../release/online-room.cjs');

test('拓荒房间校验座位、过期操作、非法落点和私人信息',t=>{
  const svc=new OnlineRooms('hexland',spec);
  t.after(()=>svc.close());
  const users=['甲','乙'].map(name=>({name,readyState:1,send(raw){this.state=JSON.parse(raw)}}));
  svc.message(users[0],{op:'create',name:'甲',opts:{fill:4,target:12}});
  const room=users[0].cabinet;
  svc.message(users[1],{op:'join',code:room.code,name:'乙'});
  svc.message(users[0],{op:'start'});
  const answer=(i,data,rev=room.rev)=>svc.message(users[i],{op:'answer',data,rev});
  const rev=room.rev;
  assert.throws(()=>answer(1,['place',0]));
  assert.throws(()=>answer(0,['place',-1]));
  assert.throws(()=>answer(0,['step']));
  answer(0,['place',0]);
  assert.throws(()=>answer(0,['link',0],rev));
  const a=users[0].state.game.island, b=users[1].state.game.island;
  const resumed={readyState:1,send(raw){this.state=JSON.parse(raw)}};
  svc.message(resumed,{op:'resume',ticket:room.users[1].ticket});
  assert.equal(resumed.cabinet,room);
  assert.deepEqual(resumed.state.game.island,b);
  assert.notEqual(users[1].cabinet,room);
  assert.equal(a.n,4);
  assert.equal(a.target,12);
  assert.deepEqual(a.builds,b.builds);
  assert.equal(b.hands[0].length,1);
  assert.equal(b.hands[1].length,5);
  assert.deepEqual(Object.keys(a.deck),['length']);
  for(const key of ['seed','rng','moves','queue'])assert.ok(!(key in a));
});

test('多名真人轮流弃牌，之后仍由掷骰人移动盗匪',()=>{
  const s=H.start({n:3,seed:23});
  s.humans=3;
  s.turn=2;
  do {
    s.phase='roll';
    s.hands=[[8,0,0,0,0],[0,10,0,0,0],[0,0,0,0,0]];
    H.roll(s);
  } while(s.dice!==7);
  assert.equal(H.discard(s,[1,1,1,1]),false);
  assert.ok(H.discard(s,[0,0,0,0]));
  assert.equal(s.queue[0].seat,1);
  assert.equal(s.discard,5);
  assert.ok(H.step(s));
  assert.equal(s.turn,2);
  assert.equal(s.phase,'robber');
});

for(const n of [2,3,4])test(n+' 人托管可完成整局，日志不泄露星图及弃牌',()=>{
  const game=spec.create({target:8},n,n);
  for(let i=0;i<4000;i++){
    const f=game.frame();
    if(f.finish){assert.ok(f.scores[f.winner]>=8);return}
    const s=f.view(f.turn).island;
    assert.ok(s.log.every(e=>!('card' in e)&&!('picks' in e)&&(e.type!=='rob'||!('res' in e))));
    f.auto();
  }
  assert.fail('托管未结算');
});
