'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const R=require('../release/public/rummikub/engine.js');
test('联机独立座位、暗牌、断线暂停、过期拒绝与回收',ctx=>{
 ctx.mock.timers.enable({apis:['setTimeout']});
 const {OnlineRooms}=require('../release/online-room.cjs');
 const rooms=new OnlineRooms('rummikub',require('../release/online-rummikub.cjs'));
 ctx.after(()=>rooms.close());
 const socket=()=>({readyState:1,send(raw){this.last=JSON.parse(raw)}});
 const [a,b,c,d,x]=Array.from({length:5},socket);
 const send=(ws,op,data={})=>rooms.message(ws,{op,rev:ws.last?.rev,...data});
 send(a,'create',{name:'A'});const code=a.last.code;
 for(const [i,ws] of [b,c,d].entries())send(ws,'join',{code,name:'P'+i});
 assert.throws(()=>send(x,'join',{code,name:'X'}));
 assert.throws(()=>send(b,'start'));send(a,'start');
 const rack=a.last.game.tiles;
 assert.equal(rack.length,14);assert.ok(b.last.game.tiles.every(id=>!rack.includes(id)));
 for(const k of ['hands','pool','seed'])assert.equal(a.last.game[k],undefined);
 const draw={data:{type:'draw'}},rev=a.last.rev;
 assert.throws(()=>send(b,'answer',draw));
 assert.throws(()=>send(a,'answer',{data:{type:'play',groups:[b.last.game.tiles]}}));
 assert.throws(()=>send(a,'answer',{data:{type:'draw',password:'invalid'}}));
 send(a,'answer',draw);assert.throws(()=>send(b,'answer',{...draw,rev}));
 assert.equal(a.last.game.freshTile,a.last.game.tiles.at(-1));
 assert.equal(b.last.game.freshTile,null);
 const ticket=a.last.ticket;rooms.logout(a);assert.ok(b.last.host);
 assert.throws(()=>send(b,'answer',draw));
 send(x,'resume',{ticket});assert.equal(x.last.game.tiles.length,15);assert.equal(x.last.game.freshTile,x.last.game.tiles.at(-1));
 rooms.logout(x);ctx.mock.timers.tick(30001);assert.equal(b.last.game.phase,'end');
 send(a,'resume',{ticket});assert.equal(a.last.type,'gone');
 for(const ws of [b,c,d])send(ws,'leave');assert.equal(rooms.rooms.size,0);
});
const t=(c,n,copy=0)=>c*26+(n-1)*2+copy;
const run=(c,...ns)=>ns.map(n=>t(c,n));
function fixture(hand,groups=[],opened=true,other=[t(3,13)]){
 const s=R.create(12,{players:2},'fixture');
 s.hands=[hand,other];s.groups=groups;s.opened=[opened,true];
 const used=new Set([...hand,...other,...groups.flat()]);s.pool=Array.from({length:106},(_,i)=>i).filter(i=>!used.has(i));
 return s;
}
test('拉密开局106张守恒、14张发牌、确定性洗牌与新局隔离',()=>{
 const a=R.create(17,{players:4},'a'),b=R.create(17,{players:4},'b');
 assert.deepEqual(a.hands,b.hands);assert.equal(a.pool.length,50);
 assert.ok(a.hands.every(h=>h.length===14));assert.equal(new Set([...a.hands.flat(),...a.pool]).size,106);
 assert.notEqual(a.id,b.id);assert.deepEqual(a.opened,[false,false,false,false]);
 assert.throws(()=>R.create(1,{players:5}),/人数/);
});
test('星桥隔一相连，禁止混色和跳过多格',()=>{
 assert.equal(R.meld(run(1,3,5,7)).kind,'bridge');
 assert.equal(R.meld([t(0,3),t(1,5),t(0,7)]),null);
 assert.equal(R.meld(run(1,3,5,9)),null);
 assert.equal(R.meld([t(1,3),104,t(1,7)]),null);
});
test('顺子同色连续且不环绕，刻组同数异色，重复实牌拒绝',()=>{
 assert.equal(R.meld(run(0,9,7,8)).kind,'run');
 assert.equal(R.meld([t(0,8),t(1,8),t(3,8)]).kind,'set');
 for(const g of [run(0,1,2),run(0,1,2,13),[t(0,8),t(0,8,1),t(1,8)],run(0,7,7,8),[106,104,105]])assert.equal(R.meld(g),null);
});
test('百搭填补顺子与异色组，1至13边界正确，余牌百搭罚30',()=>{
 assert.equal(R.meld([t(0,12),104,t(0,13)]).points,36);
 assert.equal(R.meld([t(0,1),104,t(0,2)]).points,6);
 assert.equal(R.meld([104,t(1,10),t(3,10)]).points,30);
 assert.equal(R.penalty([104,105,t(2,7)]),67);
 assert.equal(R.meld([t(0,1),t(0,13),104]),null);
});
test('首次只能用手牌新成组且至少30，非法动作不可变更状态',()=>{
 const hand=[...run(0,8,9,10),...run(1,10,11,12),t(2,1)];const s=fixture(hand,[],false),before=structuredClone(s);
 assert.throws(()=>R.apply(s,{type:'play',groups:[run(0,8,9,10)]}),/30/);
 assert.deepEqual(s,before);
 const next=R.apply(s,{type:'play',groups:[run(1,10,11,12)]});
 assert.equal(next.opened[0],true);assert.equal(next.turn,1);assert.equal(next.hands[0].length,4);
});
test('开门回合不能接旧牌，不能借桌面牌凑30',()=>{
 const g=run(1,10,11,12);const s=fixture([t(1,13),...run(0,11,12,13)], [g],false);
 assert.throws(()=>R.apply(s,{type:'play',groups:[[...g,t(1,13)],run(0,11,12,13)]}),/首次/);
 assert.equal(R.apply(s,{type:'play',groups:[g,run(0,11,12,13)]}).opened[0],true);
});
test('开门后可拆分顺子并接牌，但桌面牌不能消失、重复或被偷取',()=>{
 const g=run(0,1,2,3,4,5,6),hand=[t(0,7),t(2,1)];const s=fixture(hand,[g]);
 const groups=[run(0,1,2,3),run(0,4,5,6,7)];
 const n=R.apply(s,{type:'play',groups});assert.equal(n.hands[0].length,1);
 for(const bad of [[run(0,4,5,6,7)], [...groups,run(0,1,2,3)], [g,run(2,7,8,9)]])assert.throws(()=>R.apply(s,{type:'play',groups:bad}));
 assert.throws(()=>R.apply(s,{type:'play',groups:[g]}),/手牌/);
});
test('自由重排百搭必须当回合留在合法牌组，不能拿回手里',()=>{
 const s=fixture([t(0,9),t(1,6),t(2,6),t(3,1)],[[t(0,7),t(0,8),104]]);
 const n=R.apply(s,{type:'play',groups:[run(0,7,8,9),[t(1,6),t(2,6),104]]});
 assert.equal(n.hands[0].length,1);
 assert.throws(()=>R.apply(s,{type:'play',groups:[run(0,7,8,9)]}),/公共/);
});
test('摸一张立即结束回合，清空手牌结算零和',()=>{
 const s=fixture(run(0,10,11,12));s.hands[1]=[t(2,7),104];
 s.pool=s.pool.filter(id=>!s.hands[1].includes(id));
 const d=R.apply(s,{type:'draw'});assert.equal(d.hands[0].length,4);assert.equal(d.turn,1);
 const n=R.apply(s,{type:'play',groups:[run(0,10,11,12)]});
 assert.equal(n.phase,'end');assert.deepEqual(n.result.winners,[0]);assert.deepEqual(n.result.scores,[37,-37]);
 assert.throws(()=>R.apply(n,{type:'draw'}),/结束/);
});
test('空库整轮无出牌，最低罚分者获胜；并列赢家分摊罚分差',()=>{
 const s=fixture([t(0,1)],[],true,[t(1,3)]);s.pool=[];
 let n=R.apply(s,{type:'draw'});assert.equal(n.phase,'play');n=R.apply(n,{type:'draw'});
 assert.equal(n.phase,'end');assert.deepEqual(n.result.winners,[0]);assert.deepEqual(n.result.scores,[2,-2]);
 const b=R.create(3,{players:3},'tie');b.hands=[[t(0,1)],[t(1,1)],[t(2,4)]];b.pool=[];
 let z=b;for(let i=0;i<3;i++)z=R.apply(z,{type:'draw'});
 assert.deepEqual(z.result.winners,[0,1]);assert.deepEqual(z.result.scores,[1.5,1.5,-3]);
});
test('输入守卫拒绝坏牌号、超大表格和不合法牌组',()=>{
 const s=R.create(3,{players:2},'invalid');
 for(const a of [null,{}, {type:'fly'},{type:'play',groups:[[NaN,1,2]]},{type:'play',groups:Array(108).fill([0])}])assert.throws(()=>R.apply(s,a));
});
test('电脑知道开门30点、用百搭和接牌，不读取对手暗牌和牌库顺序',()=>{
 const s=fixture([...run(0,10,11,12),t(1,1)],[],false);
 const a=R.plan(s);assert.equal(a.type,'play');assert.equal(R.apply(s,a).hands[0].length,1);
 const hidden=structuredClone(s);hidden.hands[1]=[];hidden.pool.reverse();
 assert.deepEqual(R.plan(hidden),a);
 const extension=fixture([t(0,4),t(2,13)], [run(0,1,2,3)]);
 assert.equal(R.apply(extension,R.plan(extension)).hands[0].length,1);
 const joker=fixture([t(1,10),t(2,10),104,t(3,1)],[],false);
 assert.equal(R.plan(joker).type,'play');
});
test('电脑可拆出长组中的一张与手牌另组，不破坏原有牌组',()=>{
 const s=fixture([t(1,4),t(2,4)], [run(0,1,2,3,4)]);
 const n=R.apply(s,R.plan(s));assert.equal(n.phase,'end');assert.equal(n.groups.length,2);
});
test('多种随机种子电脑全局合法、守恒并能结束',()=>{
 for(let seed=1;seed<=18;seed++){
  let s=R.create(seed,{players:2+seed%3},'sim'+seed);
  for(let i=0;i<700&&s.phase==='play';i++){
   s=R.apply(s,R.plan(s));
   const all=[...s.pool,...s.hands.flat(),...s.groups.flat()];
   assert.equal(all.length,106);assert.equal(new Set(all).size,106);assert.ok(s.groups.every(g=>R.meld(g)));
  }
  assert.equal(s.phase,'end','seed '+seed);assert.equal(s.result.scores.reduce((a,b)=>a+b,0),0);
 }
});
test('日志逐步重建整局，记录电脑实际动作且不重跑决策',()=>{
 const J=require('../release/public/rummikub/journal.js');
 let s=R.create(36,{players:3},'replay');let log=J.start(s,1000);
 const expected=[structuredClone(s)];
 while(s.phase==='play'){
  const action=R.plan(s);s=R.apply(s,action);log=J.append(log,action,s,null,1000+log.count);expected.push(structuredClone(s));
 }
 const saved=JSON.parse(JSON.stringify(log)),recovered=J.restore(saved);
 assert.equal(recovered.complete,true);assert.deepEqual(recovered.states,expected);
 assert.deepEqual(recovered.state.result,s.result);
 const missing=structuredClone(saved);missing.frames.splice(2,1);assert.throws(()=>J.restore(missing),/记录/);
 const altered=structuredClone(saved);altered.frames[1].state.pool.reverse();assert.throws(()=>J.restore(altered),/记录/);
 const version=structuredClone(saved);version.version=9;assert.throws(()=>J.restore(version),/版本/);
});
test('草稿/撤销日志与刷新恢复、坏草稿拒绝、再开隔离',()=>{
 const J=require('../release/public/rummikub/journal.js');const s=R.create(44,{players:2},'draft');
 let log=J.start(s,2000);const draft=[[s.hands[0][0],s.hands[0][1]]];
 log=J.append(log,{type:'edit',label:'新建牌组'},s,draft,2001);
 assert.deepEqual(J.restore(log).draft,draft);assert.equal(J.restore(log).complete,false);
 log=J.append(log,{type:'edit',label:'撤销一步'},s,[],2002);assert.deepEqual(J.restore(log).draft,[]);
 const bad=structuredClone(log);bad.frames[1].draft=[[s.pool[0]]];assert.throws(()=>J.restore(bad),/记录/);
 const next=J.start(R.create(44,{players:2},'new'),3000);assert.notEqual(next.id,log.id);assert.equal(log.count,3);
});

test('新摸标记跨过电脑回合、摆牌、刷新与回看，在本人下一次正式行动后更新',()=>{
 const J=require('../release/public/rummikub/journal.js');
 let s=R.create(88,{players:2},'fresh'),l=J.start(s);
 const draw=()=>{const a={type:'draw'};s=R.apply(s,a);l=J.append(l,a,s)};
 assert.equal(J.freshTile(l,0),null);
 const first=s.pool[0];draw();draw();
 l=J.append(l,{type:'edit',label:'新建牌组'},s,[[first]]);
 const saved=JSON.parse(JSON.stringify(l));J.restore(saved);
 assert.equal(J.freshTile(saved,3),first);
 const second=s.pool[0];draw();assert.equal(J.freshTile(l,4),second);
 assert.equal(J.freshTile(l,1),first);
 s=fixture([...run(0,10,11,12),t(2,1)]);l=J.start(s);
 draw();draw();
 const a={type:'play',groups:[run(0,10,11,12)]};
 l=J.append(l,a,R.apply(s,a));assert.equal(J.freshTile(l,3),null);
 s.pool=[];l=J.start(s);draw();assert.equal(J.freshTile(l,1),null);
});
test('继续本局只选择未完成存档，优先最近操作的一局',()=>{
 const J=require('../release/public/rummikub/journal.js'),data=new Map();
 const store={get length(){return data.size},key:i=>[...data.keys()][i],
  setItem:(k,v)=>data.set(k,v),getItem:k=>data.get(k)??null};
 assert.equal(J.pending(store),undefined);
 const first=J.start(R.create(36,{players:2},'first'),1000);
 const second=J.start(R.create(37,{players:2},'second'),2000);
 J.save(store,first);J.save(store,second);
 assert.equal(J.pending(store).id,'second');
 J.save(store,first);
 assert.equal(J.pending(store).id,'first');
 const done=structuredClone(first);
 done.frames[0].state.phase='end';
 J.save(store,done);
 assert.equal(J.pending(store).id,'second');
});
