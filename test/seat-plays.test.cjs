const test=require('node:test'),assert=require('node:assert/strict');
const games=require('../release/online-games.cjs');
const {view,frame}=require('../release/online-room.cjs');
test('斗地主按座位保留出牌，连续过牌后不抹掉上轮，重连仍可见',()=>{
  const g={driver:games.doudizhu.create({mode:'score'},3,1),step:0};
  frame(g);
  assert.ok(!g.frame.front?.some(Boolean));
  g.frame.actions.at(-1).run();frame(g);
  g.frame.actions[0].run();frame(g);const i=g.turn;
  g.frame.submit([0]);frame(g);
  const played=view(g,(i+1)%3).front;
  assert.equal(played[i].length,1);
  for(let j=1;j<3;j++){
    g.frame.actions.find(a=>a.label==='不出').run();frame(g);
    assert.deepEqual(view(g,i).front[(i+j)%3],[]);
    assert.deepEqual(view(g,i).front[i],played[i]);
  }
  assert.equal(g.turn,i);
  const before=structuredClone(view(g,i).front);
  assert.throws(()=>g.frame.submit([]));
  assert.deepEqual(view(g,i).front,before);
  g.frame.submit([0]);frame(g);
  assert.notDeepEqual(view(g,i).front[i],before[i]);
  assert.deepEqual(view(g,i).front[(i+1)%3],[]);
});


test('武汉麻将保留每席最后的明打，存档回放还原，开局没有亮牌',()=>{
  const W=require('../release/public/wuhan/rules.js');
  const s=W.start(0,1,0,114),expected=[[],[],[],[]];
  for(let step=0;step<12&&s.phase!=='end';step++){
    const i=s.turn,options=W.legal(s);
    const index=options.findIndex(a=>a.kind==='打'||a.kind==='过');
    const a=options[index<0?0:index];
    if(a.kind==='打')expected[i]=[a.t];
    W.play(s,index<0?0:index);
    assert.deepEqual(s.players.map(p=>p.lastOut||[]),expected);
  }
  assert.ok(expected.every(row=>row.length));
  assert.deepEqual(W.load(W.save(s)).players.map(p=>p.lastOut),expected);
});

test('正常打完才公开所有手牌，断局和进行中不得泄露',()=>{
  for(const id of ['doudizhu','hebei']){
    const spec=games[id],opts=require('../release/online-room.cjs').settings(spec);
    const n=spec.seats?.(opts,2)||spec.max;
    const g={driver:spec.create(opts,n,2),step:0};
    frame(g);
    for(let k=0;g.phase==='play'&&k<500;k++){
      assert.equal(view(g,0).showdown,undefined);
      assert.equal(view({...g,phase:'end'},0).showdown,undefined);
      const f=g.frame;
      if(f.auto)f.auto();else f.actions[f.hint??0].run();
      frame(g);
    }
    assert.equal(g.phase,'end');
    const rows=view(g,0).showdown;
    assert.equal(rows.length,n);
    for(let i=0;i<n;i++)assert.deepEqual(rows[i],view(g,i).hand);
  }
});

test('麻将摊牌完整还原吃碰杠，保留序号零以及原始顺序',()=>{
  const faces=require('../release/public/meld-faces.js');
  assert.deepEqual(faces([{k:'chi',t:0},{type:'碰',t:7},{kind:'hidden',t:22},{tiles:[4,2,3]}],String),
    [0,1,2,7,7,7,22,22,22,22,4,2,3].map(String));
});
