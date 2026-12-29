'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const H=require('../release/public/hexland/engine.js');
const storage=require('../release/public/hexland/store.js');
const {BUILD,DEV}=H;
const sum=a=>a.reduce((x,y)=>x+y,0);
const other=(edge,v)=>edge.a===v?edge.b:edge.a;

// 沿着顶点一路走出一条互不重复的边链。
function chain(s,from,count) {
  const edges=[],used=new Set();
  let v=from;
  while (edges.length<count) {
    const next=s.verts[v].adj.find(x=>!used.has(x.e));
    if (!next) break;
    used.add(next.e);
    edges.push(next.e);
    v=next.v;
  }
  return edges;
}
// 反复掷骰直到出现想要的点数；每次先把局面恢复成给定状态。
function rollUntil(s,want,reset) {
  for (let i=0;i<400;i++) {
    reset();
    s.phase='roll';
    assert.ok(H.roll(s));
    if (s.dice===want) return;
  }
  throw new Error('掷不出 '+want);
}
// 弃牌时按现有牌面挑够张数。
function dropCards(s,need) {
  const picks=[];
  for (let r=0;r<H.RES&&picks.length<need;r++)
    for (let k=0;k<s.hands[0][r]&&picks.length<need;k++) picks.push(r);
  return picks;
}
function auto(s) {
  if (s.phase==='discard') return H.discard(s,dropCards(s,s.discard));
  if (s.turn) return H.step(s);
  if (s.phase==='setup') {
    if (s.setup.need==='camp') {
      for (let v=0;v<s.verts.length;v++) if (H.freeVertex(s,v)) return H.place(s,v);
      return false;
    }
    for (let e=0;e<s.edges.length;e++) {
      const {a,b}=s.edges[e];
      if ((a===s.lastCamp||b===s.lastCamp)&&s.roads[e]===-1) return H.link(s,e);
    }
    return false;
  }
  if (s.phase==='roll') return H.roll(s);
  if (s.phase==='robber') {
    for (let h=0;h<s.hexes.length;h++) if (h!==s.robber) {
      const t=H.victimsAt(s,h,0);
      return H.rob(s,h,t[0]??-1);
    }
    return false;
  }
  if (sum(s.hands[0])>=sum(H.COST.card)&&H.build(s,BUILD.card)) return true;
  return H.end(s);
}

test('版图为 19 块地块、54 个顶点、72 条边，资源与点数分布正确',()=>{
  for (const seed of [0,1,7,4242,0xffffffff]) {
    const s=H.start({n:3,seed});
    assert.equal(s.hexes.length,19);
    assert.equal(s.verts.length,54);
    assert.equal(s.edges.length,72);
    const res={},nums={};
    for (const h of s.hexes) {
      res[h.res]=(res[h.res]||0)+1;
      nums[h.num]=(nums[h.num]||0)+1;
    }
    assert.deepEqual(res,{'0':3,'1':4,'2':4,'3':4,'4':3,'-1':1});
    assert.deepEqual(nums,{0:1,2:1,3:2,4:2,5:2,6:2,8:2,9:2,10:2,11:2,12:1});
    assert.equal(s.hexes[s.robber].res,-1);
    assert.equal(s.hexes[s.robber].num,0);
    s.verts.forEach((v,vi)=>{
      assert.ok(v.hexes.length>=1&&v.hexes.length<=3);
      assert.ok(v.adj.length===3||(v.hexes.length===1&&v.adj.length===2));
      for (const {v:to,e} of v.adj) {
        const edge=s.edges[e];
        assert.ok((edge.a===vi&&edge.b===to)||(edge.b===vi&&edge.a===to));
        assert.ok(s.verts[to].adj.some(x=>x.e===e&&x.v===vi));
      }
    });
    assert.equal(new Set(s.edges.map(e=>e.a+'-'+e.b)).size,72);
    assert.equal(s.edges.filter(e=>e.a>=e.b).length,0);
  }
});

test('开局参数受限，同种子可复现，蛇形顺序与初始状态正确',()=>{
  const s=H.start({n:4,seed:5,target:12});
  assert.deepEqual(s,H.start({n:4,seed:5,target:12}));
  assert.equal(s.phase,'setup');
  assert.equal(s.turn,0);
  assert.deepEqual(s.order,[0,1,2,3,3,2,1,0]);
  assert.equal(s.deck.length,25);
  assert.equal(s.deck.filter(c=>c===DEV.knight).length,14);
  assert.equal(s.deck.filter(c=>c===DEV.vp).length,5);
  assert.equal(s.longest,-1);
  assert.equal(s.largest,-1);
  assert.ok(s.hands.every(h=>sum(h)===0));
  assert.ok(s.builds.every(b=>b.owner===-1&&b.level===0));
  assert.ok(s.roads.every(r=>r===-1));
  for (const opts of [{n:1},{n:5},{style:1.1},{seed:-1},{target:9}])
    assert.throws(()=>H.start(opts),RangeError);
  const other=H.start({n:4,seed:6,target:12});
  assert.notDeepEqual(other.hexes.map(h=>h.res),s.hexes.map(h=>h.res));
});

test('开局营地遵守间距规则，栈道必须接在刚放的营地旁，第二轮营地才发资源',()=>{
  const s=H.start({n:2,seed:3});
  assert.deepEqual(s.order,[0,1,1,0]);
  const v=s.verts.findIndex((_,i)=>H.freeVertex(s,i));
  assert.ok(H.place(s,v));
  assert.equal(s.setup.need,'road');
  assert.equal(H.place(s,0),false);
  const wrong=s.edges.findIndex((e,i)=>e.a!==v&&e.b!==v&&s.roads[i]===-1);
  assert.equal(H.link(s,wrong),false);
  assert.equal(H.link(s,-1),false);
  assert.ok(H.link(s,s.verts[v].adj[0].e));
  assert.equal(s.turn,1);
  assert.equal(s.setup.need,'camp');
  const near=s.verts[v].adj[0].v;
  assert.equal(H.freeVertex(s,near),false);
  assert.equal(H.place(s,near),false);
  assert.equal(H.place(s,v),false);
  assert.equal(H.roll(s),false);
  assert.equal(H.end(s),false);
  const v2=s.verts.findIndex((_,i)=>H.freeVertex(s,i));
  assert.ok(H.place(s,v2));
  assert.deepEqual(s.hands[1],[0,0,0,0,0]);
  assert.ok(H.link(s,s.verts[v2].adj[0].e));
  assert.equal(s.turn,1);
  const v3=s.verts.findIndex((_,i)=>H.freeVertex(s,i));
  assert.ok(H.place(s,v3));
  const expect=[0,0,0,0,0];
  for (const h of s.verts[v3].hexes) if (s.hexes[h].res>=0) expect[s.hexes[h].res]++;
  assert.deepEqual(s.hands[1],expect);
  assert.ok(H.link(s,s.verts[v3].adj[0].e));
  assert.equal(s.turn,0);
  const v4=s.verts.findIndex((_,i)=>H.freeVertex(s,i));
  assert.ok(H.place(s,v4));
  assert.ok(H.link(s,s.verts[v4].adj[0].e));
  assert.equal(s.phase,'roll');
  assert.equal(s.turn,0);
  assert.equal(s.round,1);
  assert.equal(s.setup,null);
  assert.equal(H.place(s,0),false);
  assert.equal(H.link(s,0),false);
});

test('掷骰按建筑等级产出，盗匪所在地块不产出',()=>{
  const s=H.start({n:3,seed:11});
  s.hexes.forEach((h,i)=>{ h.num=i===0?6:0; });
  const hex=s.hexes[0];
  const on=s.verts.flatMap((v,i)=>v.hexes.includes(0)?[i]:[]);
  s.builds[on[0]]={owner:0,level:1};
  s.builds[on[1]]={owner:1,level:2};
  s.turn=0;
  const barren=s.hexes.findIndex(h=>h.res<0);
  const reset=()=>{ s.hands=[[0,0,0,0,0],[0,0,0,0,0],[0,0,0,0,0]]; s.robber=barren; };
  rollUntil(s,6,reset);
  assert.equal(s.phase,'main');
  assert.equal(s.hands[0][hex.res],1);
  assert.equal(s.hands[1][hex.res],2);
  assert.equal(sum(s.hands[2]),0);
  rollUntil(s,6,()=>{ reset(); s.robber=0; });
  assert.equal(sum(s.hands[0]),0);
  assert.equal(sum(s.hands[1]),0);
});

test('掷出 7 触发弃牌与移动盗匪，弃牌数量与牌面都受校验',()=>{
  const s=H.start({n:3,seed:13});
  s.turn=0;
  const barren=s.hexes.findIndex(h=>h.res<0);
  const reset=()=>{
    s.hands=[[3,3,2,0,0],[8,0,0,0,0],[0,0,0,0,0]];
    s.discard=0;
    s.robber=barren;
  };
  rollUntil(s,7,reset);
  assert.equal(s.phase,'discard');
  assert.equal(s.discard,4);
  assert.equal(H.step(s),false);
  assert.equal(H.roll(s),false);
  assert.equal(H.end(s),false);
  assert.equal(H.discard(s,[0,0]),false);
  assert.equal(H.discard(s,[0,0,0,3]),false);
  assert.equal(H.discard(s,[0,0,0,0,0]),false);
  assert.equal(H.discard(s,[0,0,0,9]),false);
  assert.equal(H.discard(s,'x'),false);
  assert.deepEqual(s.hands[0],[3,3,2,0,0]);
  assert.ok(H.discard(s,[0,0,1,2]));
  assert.deepEqual(s.hands[0],[1,2,1,0,0]);
  assert.equal(s.phase,'robber');
  assert.equal(H.discard(s,[0]),false);
  assert.equal(H.rob(s,barren,-1),false);
  assert.equal(H.rob(s,19,-1),false);
  assert.equal(H.rob(s,-1,-1),false);
  assert.equal(H.rob(s,0,1),false);
  assert.ok(H.rob(s,0,-1));
  assert.equal(s.robber,0);
  assert.equal(s.phase,'main');
  const few=H.start({n:3,seed:13});
  few.turn=0;
  rollUntil(few,7,()=>{ few.hands=[[1,1,0,0,0],[1,0,0,0,0],[0,0,0,0,0]]; few.discard=0; });
  assert.equal(few.phase,'robber');
  assert.equal(few.discard,0);
});

test('移动盗匪可从相邻对手处随机夺取一张资源',()=>{
  const s=H.start({n:3,seed:17});
  s.phase='robber';
  s.turn=0;
  const v=s.verts.findIndex(x=>x.hexes.length===3);
  const hex=s.verts[v].hexes[0];
  const elsewhere=s.hexes.findIndex((h,i)=>i!==hex);
  s.builds[v]={owner:1,level:1};
  s.hands[0]=[0,0,0,0,0];
  s.hands[1]=[0,0,0,2,0];
  s.hands[2]=[0,0,0,0,0];
  s.robber=elsewhere;
  assert.deepEqual(H.victimsAt(s,hex,0),[1]);
  assert.equal(H.rob(s,hex,2),false);
  assert.ok(H.rob(s,hex,1));
  assert.equal(s.hands[1][3],1);
  assert.equal(s.hands[0][3],1);
  assert.equal(s.phase,'main');
  const empty=H.start({n:3,seed:17});
  empty.phase='robber';
  empty.turn=0;
  empty.hands[0]=[0,0,0,0,0];
  empty.hands[1]=[0,0,0,0,0];
  empty.builds[v]={owner:1,level:1};
  empty.robber=elsewhere;
  assert.deepEqual(H.victimsAt(empty,hex,0),[]);
  assert.equal(H.rob(empty,hex,1),false);
  assert.ok(H.rob(empty,hex,-1));
  assert.equal(sum(empty.hands[0]),0);
});

test('建设受费用、连通、间距与对手建筑阻挡约束',()=>{
  const s=H.start({n:3,seed:19});
  s.phase='main';
  s.turn=0;
  s.hands[0]=[9,9,9,9,9];
  const base=s.verts.findIndex((_,i)=>H.freeVertex(s,i));
  const far=s.edges.findIndex((e,i)=>e.a!==base&&e.b!==base&&s.roads[i]===-1);
  assert.equal(H.canRoad(s,0,far),false);
  assert.equal(H.build(s,BUILD.road,far),false);
  assert.equal(H.canCamp(s,0,base),false);
  assert.equal(H.build(s,BUILD.camp,base),false);
  assert.equal(H.build(s,99,0),false);
  assert.equal(H.build(s,BUILD.road,999),false);
  // 开局结束后已有一处营地与一条栈道。
  s.builds[base]={owner:0,level:1};
  const e1=s.verts[base].adj[0].e;
  assert.ok(H.build(s,BUILD.road,e1));
  assert.deepEqual(s.hands[0],[9,8,9,9,8]);
  const mid=other(s.edges[e1],base);
  const e2=s.verts[mid].adj.find(x=>x.e!==e1&&s.roads[x.e]===-1).e;
  assert.ok(H.build(s,BUILD.road,e2));
  assert.deepEqual(s.hands[0],[9,7,9,9,7]);
  const tip=other(s.edges[e2],mid);
  assert.equal(H.freeVertex(s,tip),true);
  assert.ok(H.canCamp(s,0,tip));
  assert.ok(H.build(s,BUILD.camp,tip));
  assert.deepEqual(s.hands[0],[9,6,8,8,6]);
  assert.equal(H.vp(s,0),2);
  for (const {v} of s.verts[tip].adj) assert.equal(H.freeVertex(s,v),false);
  assert.equal(H.canPort(s,0,base),true);
  assert.ok(H.build(s,BUILD.port,base));
  assert.deepEqual(s.hands[0],[6,6,6,8,6]);
  assert.equal(H.vp(s,0),3);
  assert.equal(H.canPort(s,0,base),false);
  assert.equal(H.canPort(s,0,tip),true);
  assert.equal(H.canPort(s,0,-1),false);
  assert.equal(H.canPort(s,0,999),false);
  const poor=H.start({n:3,seed:19});
  poor.phase='main';
  poor.turn=0;
  poor.hands[0]=[0,0,0,0,0];
  assert.equal(H.build(poor,BUILD.card),false);
  assert.equal(H.trade(poor,0,1),false);
  const guard=H.start({n:3,seed:23});
  guard.phase='main';
  guard.turn=0;
  guard.hands[0]=[9,9,9,9,9];
  const gv=guard.verts.findIndex((_,i)=>H.freeVertex(guard,i));
  guard.builds[gv]={owner:1,level:1};
  const ge=guard.verts[gv].adj[0].e;
  assert.equal(H.canRoad(guard,0,ge),false);
  assert.equal(H.build(guard,BUILD.road,ge),false);
  const setup=H.start({n:3,seed:19});
  assert.equal(H.build(setup,BUILD.road,0),false);
});

test('银行 4:1 兑换与发展卡四种效果',()=>{
  const s=H.start({n:3,seed:29});
  s.phase='main';
  s.turn=0;
  s.hands[0]=[4,0,0,0,0];
  s.hands[1]=[0,0,0,3,0];
  s.hands[2]=[0,0,0,2,0];
  assert.equal(H.trade(s,0,0),false);
  assert.equal(H.trade(s,1,0),false);
  assert.equal(H.trade(s,0,5),false);
  assert.equal(H.trade(s,0,-1),false);
  assert.ok(H.trade(s,0,2));
  assert.deepEqual(s.hands[0],[0,0,1,0,0]);
  assert.equal(H.trade(s,0,2),false);
  s.dev[0].hand=[1,1,1,1,1];
  s.robber=s.hexes.findIndex(h=>h.res<0);
  const hex=s.hexes.findIndex((h,i)=>i!==s.robber);
  assert.equal(H.play(s,DEV.knight,hex,1),false);
  assert.equal(H.play(s,DEV.vp),false);
  assert.equal(H.play(s,DEV.knight,s.robber,-1),false);
  assert.ok(H.play(s,DEV.knight,hex,-1));
  assert.equal(s.dev[0].knights,1);
  assert.equal(s.robber,hex);
  assert.equal(H.play(s,DEV.road),false);
  s.played=false;
  assert.ok(H.play(s,DEV.road));
  assert.equal(s.freeRoads,2);
  s.played=false;
  assert.ok(H.play(s,DEV.plenty,1,4));
  assert.deepEqual(s.hands[0],[0,1,1,0,1]);
  s.played=false;
  assert.equal(H.play(s,DEV.monopoly,9),false);
  assert.ok(H.play(s,DEV.monopoly,3));
  assert.deepEqual(s.hands[0],[0,1,1,5,1]);
  assert.deepEqual(s.hands[1],[0,0,0,0,0]);
  assert.deepEqual(s.hands[2],[0,0,0,0,0]);
  assert.deepEqual(s.dev[0].hand,[0,0,0,0,1]);
  const bought=H.start({n:3,seed:31});
  bought.phase='main';
  bought.turn=0;
  bought.hands[0]=[1,0,1,1,0];
  bought.deck=[DEV.knight];
  assert.ok(H.build(bought,BUILD.card));
  assert.equal(bought.dev[0].hand[DEV.knight],1);
  const free=bought.hexes.findIndex((h,i)=>i!==bought.robber);
  assert.equal(H.play(bought,DEV.knight,free,-1),false);
  assert.ok(H.end(bought));
  bought.turn=0;
  bought.phase='main';
  assert.ok(H.play(bought,DEV.knight,free,-1));
  const none=H.start({n:3,seed:33});
  none.phase='main';
  none.turn=0;
  none.dev[0].hand=[0,0,0,0,0];
  assert.equal(H.play(none,DEV.knight,none.hexes.findIndex((h,i)=>i!==none.robber),-1),false);
  const wait=H.start({n:3,seed:35});
  wait.phase='setup';
  wait.dev[0].hand=[1,0,0,0,0];
  assert.equal(H.play(wait,DEV.knight,0,-1),false);
});

test('最长栈道与最强巡卫只在超过现有纪录时易主',()=>{
  const s=H.start({n:3,seed:37});
  s.phase='main';
  s.turn=0;
  s.hands[0]=[9,9,9,9,9];
  const path=chain(s,0,6);
  assert.equal(path.length,6);
  for (const e of path.slice(0,4)) s.roads[e]=0;
  assert.equal(H.roadLen(s,0),4);
  assert.ok(H.build(s,BUILD.road,path[4]));
  assert.equal(H.roadLen(s,0),5);
  assert.equal(s.longest,0);
  assert.equal(H.vp(s,0),2);
  // 对手接上同一条链但只有 5 条，不夺纪录；再修一条到 6 条才易主。
  for (const e of path.slice(0,5)) s.roads[e]=1;
  assert.equal(H.roadLen(s,1),5);
  s.turn=1;
  s.hands[1]=[9,9,9,9,9];
  assert.ok(H.build(s,BUILD.road,path[5]));
  assert.equal(H.roadLen(s,1),6);
  assert.equal(s.longest,1);
  const guard=H.start({n:3,seed:41});
  const mine=chain(guard,0,3);
  const cut=other(guard.edges[mine[1]],guard.edges[mine[0]].a===0?guard.edges[mine[0]].b:guard.edges[mine[0]].a);
  guard.builds[cut]={owner:2,level:1};
  for (const e of mine) guard.roads[e]=0;
  assert.equal(H.roadLen(guard,0),2);
  const army=H.start({n:3,seed:43});
  army.phase='roll';
  army.turn=0;
  army.dev[0].hand=[3,0,0,0,0];
  army.dev[1].hand=[4,0,0,0,0];
  const spot=()=>army.hexes.findIndex((h,i)=>i!==army.robber);
  assert.ok(H.play(army,DEV.knight,spot(),-1));
  assert.equal(army.largest,-1);
  assert.equal(army.phase,'roll');
  army.played=false;
  assert.ok(H.play(army,DEV.knight,spot(),-1));
  assert.equal(army.largest,-1);
  army.played=false;
  assert.ok(H.play(army,DEV.knight,spot(),-1));
  assert.equal(army.largest,0);
  army.turn=1;
  army.played=false;
  assert.ok(H.play(army,DEV.knight,spot(),-1));
  assert.equal(army.largest,0);
  army.played=false;
  assert.ok(H.play(army,DEV.knight,spot(),-1));
  assert.equal(army.largest,0);
  army.played=false;
  assert.ok(H.play(army,DEV.knight,spot(),-1));
  assert.equal(army.largest,0);
  army.played=false;
  assert.ok(H.play(army,DEV.knight,spot(),-1));
  assert.equal(army.largest,1);
});

test('达到目标分即封盘，之后任何行动都无效',()=>{
  const s=H.start({n:3,seed:47,target:8});
  s.phase='main';
  s.turn=0;
  s.hands[0]=[0,9,9,9,9];
  s.roads=s.edges.map(()=>0);
  let placed=0;
  for (let v=0;v<s.verts.length&&placed<8;v++) {
    if (!H.canCamp(s,0,v)) continue;
    assert.ok(H.build(s,BUILD.camp,v));
    placed++;
  }
  assert.equal(placed,8);
  assert.equal(s.result.winner,0);
  assert.equal(s.result.points[0],8);
  assert.equal(s.phase,'over');
  for (const f of [H.roll,H.end,H.step,x=>H.build(x,BUILD.road,0),x=>H.trade(x,0,1),
    x=>H.play(x,DEV.knight,0,-1),x=>H.rob(x,0,-1),x=>H.place(x,0),x=>H.link(x,0),
    x=>H.discard(x,[0])]) assert.equal(f(s),false);
});

test('坏档与违法牌谱被拒绝，存档可完整重放',()=>{
  const s=H.start({n:3,seed:0,target:10});
  for (const raw of [null,'','{}','[','[2,3,0,10,0,[]]','[1,3,0,10,0,[[9]]]','[1,3,0,10,0,[[0,999]]]',
    '[1,3,0,10,0,[[2],[2]]]','[1,3,0,9,0,[]]','[1,9,0,10,0,[]]','[1,3,0,10,0,[[5,99]]]',
    '[1,3,0,10,0,[[0,0],[1,0],[2,0]]]','[1,3,0,10,0,[null]]','[1,3,0,10,0,[[1]]]'])
    assert.equal(H.restore(raw),null);
  let guard=0;
  while (!s.result&&guard++<8000) assert.ok(auto(s),s.phase+' '+s.turn);
  assert.deepEqual(H.restore(H.encode(s)),s);
  assert.ok(s.result);
  const mid=H.start({n:4,seed:9,target:12});
  for (let i=0;i<70&&!mid.result;i++) assert.ok(auto(mid));
  assert.deepEqual(H.restore(H.encode(mid)),mid);
  const fresh=H.start({n:3,seed:0,target:10});
  assert.deepEqual(H.restore(H.encode(fresh)),fresh);
});

test('实战模拟：各人数与目标分都能分出胜负，途中存档一致',()=>{
  const winners=new Set();
  for (const n of [2,3,4]) for (const target of [8,10,12]) for (const seed of [0,1,2,3,11]) {
    const s=H.start({n,target,seed,style:seed%3});
    let guard=0;
    while (!s.result) {
      assert.ok(guard++<9000,'未在合理步数内结束');
      assert.ok(auto(s),s.phase+' '+s.turn+' '+(s.setup&&s.setup.need));
      for (let p=0;p<n;p++) assert.ok(s.hands[p].every(x=>x>=0));
      if (s.moves.length===40) assert.deepEqual(H.restore(H.encode(s)),s);
    }
    assert.deepEqual(H.restore(H.encode(s)),s);
    assert.ok(s.result.points[s.result.winner]>=target);
    assert.equal(s.phase,'over');
    winners.add(s.result.winner);
  }
  assert.ok(winners.size>1);
});

test('存档按目标分隔离，损坏、错槽、拒读及拒写均可恢复游玩',()=>{
  const data=new Map(),warnings=[];
  const warn=t=>warnings.push(t);
  const driver={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)};
  const open=()=>storage(H,()=>driver,warn);
  const ten=H.start({seed:3,target:10}),eight=H.start({seed:0,target:8});
  const a=open();
  a.save(ten);
  assert.ok(H.place(eight,eight.verts.findIndex((_,i)=>H.freeVertex(eight,i))));
  a.save(eight);
  a.write('sound','0');
  const b=open();
  assert.deepEqual(b.get(10),ten);
  assert.deepEqual(b.get(8),eight);
  assert.equal(b.read('last'),'8');
  assert.equal(b.read('sound'),'0');
  assert.ok([...data.keys()].every(k=>k.startsWith('hexland.')));
  assert.equal(warnings.length,0);
  data.set('hexland.target10','{');
  assert.ok(!open().has(10));
  data.set('hexland.target10',H.encode(eight));
  const c=open();
  assert.ok(!c.has(10));
  assert.deepEqual(c.get(8),eight);
  assert.equal(warnings.length,2);
  driver.setItem=()=>{ throw new Error('quota'); };
  c.save(ten);
  assert.ok(warnings.at(-1).includes('保存失败'));
  assert.equal(c.get(10),ten);
  const d=storage(H,()=>{ throw new Error('denied'); },warn);
  assert.ok(warnings.at(-1).includes('无法读取'));
  d.save(eight);
  assert.equal(d.get(8),eight);
});

test('买同类星图不锁定旧牌',()=>{
  const s=H.start({n:3,seed:31});
  s.phase='main';
  s.hands[0]=[1,0,1,1,0];
  s.deck=[DEV.plenty];
  s.dev[0].hand[DEV.plenty]=1;
  assert.ok(H.build(s,BUILD.card));
  assert.ok(H.play(s,DEV.plenty,0,1));
  assert.equal(s.dev[0].hand[DEV.plenty],1);
  assert.equal(H.play(s,DEV.plenty,0,1),false);
});

test('栈道长度支持达到指定阈值提前返回',()=>{
  const s=H.start({n:3,seed:37});
  for(const e of chain(s,0,6))s.roads[e]=0;
  assert.equal(H.roadLen(s,0),6);
  assert.equal(H.roadLen(s,0,5),5);
});

test('教学只接受当前目标，两轮靠真实产出修路建营，步骤可还原',()=>{
  const lesson=H.tutorial(),s=lesson.state;
  assert.equal(lesson.choose('vertex',1),false);
  assert.equal(s.moves.length,0);
  for(const [action,value] of [['vertex',0],['edge',0],['vertex',31],['edge',39]]){
    assert.equal(lesson.choose(action,value),true);
  }
  assert.equal(H.vp(s,0),2);
  assert.deepEqual(s.hands[0],[0,1,1,0,1]);
  assert.ok(lesson.choose('roll'));
  assert.equal(s.dice,6);
  assert.deepEqual(s.hands[0],[0,1,1,1,1]);
  assert.ok(lesson.choose('road'));
  assert.ok(lesson.choose('edge',1));
  assert.deepEqual(s.hands[0],[0,0,1,1,0]);
  assert.ok(lesson.choose('end'));
  assert.equal(s.dice,11);
  assert.deepEqual(s.hands[0],[0,1,1,1,0]);
  assert.ok(lesson.choose('roll'));
  assert.equal(s.dice,9);
  assert.ok(lesson.choose('camp'));
  assert.ok(lesson.choose('vertex',2));
  assert.equal(lesson.next,undefined);
  assert.equal(lesson.choose('roll'),false);
  assert.equal(H.vp(s,0),3);
  assert.equal(H.handTotal(s,0),0);
  assert.deepEqual(H.restore(H.encode(s)),s);
});
