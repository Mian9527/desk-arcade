'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const E=require('../release/public/feiqi/engine.js');
const fresh=(preset='race',opts={})=>E.create({
  count:2,humans:1,size:2,rounds:1,preset,...E.presets[preset],...opts
});
const copy=g=>E.restore(JSON.stringify(g));

test('起飞权限，六点续掷，非法操作不改变局面',()=>{
  for(const [name,allowed] of Object.entries({race:[2,4,6],family:[2,4,6],fleet:[6],easy:[5,6]})){
    for(let d=1;d<=6;d++){
      const g=fresh(name);
      assert.equal(E.roll(g,7),null);
      E.roll(g,d);
      if(allowed.includes(d)){
        assert.equal(E.moves(g).length,2);
        assert.equal(E.roll(g,2),null);
        assert.equal(E.play(g,3),null);
        assert.equal(E.play(g,1).to,0);
      } else assert.equal(g.die,0);
      assert.equal(g.turn,d===6?0:1);
      assert.deepEqual(copy(g),g);
    }
  }
  assert.throws(()=>fresh('race',{count:5}));
  assert.throws(()=>fresh('race',{humans:3}));
});
test('航路重合，跳飞顺序与虚线下截击',()=>{
  assert.equal(new Set([0,1,2,3].flatMap(c=>Array.from({length:50},(_,j)=>E.ring(c,j+1)))).size,52);
  assert.deepEqual(E.path(E.presets.race,12,2).stops,[14,18,30]);
  assert.deepEqual(E.path(E.presets.race,16,2).stops,[18,30]);
  assert.deepEqual(E.path(E.presets.family,16,2).stops,[18,30,34]);
  assert.equal(E.path({air:'jump'},16,2).to,22);
  assert.equal(E.path({air:'off'},16,2).to,18);
  const g=fresh('family',{size:4});
  g.teams[0].pos[0]=16;
  g.teams[1].pos=[44,4,54,8];
  E.roll(g,2);
  const m=E.play(g,0);
  assert.equal(m.victims.length,4);
  assert.deepEqual(g.teams[1].pos,[-1,-1,-1,-1]);
  assert.equal(g.teams[0].flights,1);
});
test('叠机分走和齐飞，路过不撞，落点全撞',()=>{
  for(const name of ['race','fleet']){
    const g=fresh(name,{size:4});
    g.teams[0].pos=[1,1,-1,-1];
    g.teams[1].pos=[28,29,29,-1];
    E.roll(g,2);
    const m=E.play(g,0);
    assert.equal(m.victims.length,2);
    assert.equal(g.teams[0].pos[1],name==='race'?1:3);
    assert.deepEqual(g.teams[1].pos,[28,-1,-1,-1]);
  }
});
test('三连六按桌规处罚，已归航状态和领先并列',()=>{
  for(const [name,expected] of [['race',[56,-1,20,0]],['family',[-1,-1,-1,-1]],['fleet',[56,20,20,0]],['pass',[56,20,20,0]]]){
    const g=name==='pass'?fresh('race',{size:4,preset:'custom',three:'pass'}):fresh(name,{size:4});
    g.teams[0].pos=[56,20,20,0];
    g.streak=g.rolls=2;
    E.roll(g,6);
    assert.deepEqual(g.teams[0].pos,expected);
    assert.equal(g.turn,name==='fleet'?0:1);
    assert.equal(g.teams[0].penalties,g.turn);
    assert.deepEqual(copy(g),g);
  }
});
test('入口、反弹、超点禁行和归航封局',()=>{
  assert.equal(E.path(E.presets.race,45,1).to,50);
  assert.equal(E.path(E.presets.race,49,1).to,50);
  assert.deepEqual(E.path(E.presets.race,54,5).steps,[55,56,55,54,53]);
  const g=fresh('race',{size:1,preset:'custom',exact:true});
  g.teams[0].pos=[55];
  assert.ok(E.roll(g,6).pass);
  assert.equal(g.turn,0);
  E.roll(g,1);E.play(g,0);
  assert.equal(g.winner,0);
  assert.equal(E.roll(g,3),null);
  assert.equal(E.play(g,0),null);
  assert.equal(E.next(g),null);
  assert.deepEqual(copy(g),g);
});
test('三局积分、轮换先手、重开仅清本局',()=>{
  let g=fresh('fleet',{rounds:3,count:3,humans:3,size:1});
  for(let i=0;i<3;i++){
    assert.equal(g.turn,i);
    Object.assign(g.teams[i],{hits:7,flights:4,pos:[50]});
    g.rolls=10;
    E.roll(g,6);E.play(g,0);
    assert.equal(E.score(g,i).total,30);
    if(i!==2){
      g=E.next(copy(g));
      E.roll(g,6);
      g=E.restart(g);
      assert.equal(g.rolls,0);
      assert.equal(g.history.length,i+1);
    }
  }
  assert.deepEqual(E.totals(g),[30,30,30]);
});
test('损坏存档与冲突格拒绝恢复，已掷未走可续',()=>{
  for(const s of ['','{','null','[]']) assert.equal(E.restore(s),null);
  const g=fresh();E.roll(g,2);
  assert.deepEqual(copy(g),g);
  for(const data of [{turn:8},{die:5},{winner:1},{v:9},{history:[[]]},{c:{...g.c,launch:'6'}}]){
    assert.equal(copy({...g,...data}),null);
  }
  g.teams[0].pos=[3,57];assert.equal(copy(g),null);
  g.teams[0].pos=[3,1];g.teams[1].pos=[29,-1];assert.equal(copy(g),null);
});
test('固定种子随机合法走子与电脑建议均能完赛，提示不改局',t=>{
  let seed=129,max=0,n=0;
  const random=limit=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return Math.floor(seed/4294967296*limit)};
  for(const key of Object.keys(E.presets)) for(const count of [2,3,4]) for(const bot of [false,true]){
    const g=fresh(key,{count,size:count===4?4:2});
    while(g.winner<0 && g.rolls<5000){
      E.roll(g,1+random(6));
      if(!g.die) continue;
      const options=E.moves(g);
      const before=JSON.stringify(g);
      const choice=bot?E.advice(g):options[random(options.length)];
      assert.equal(JSON.stringify(g),before);
      assert.ok(E.play(g,choice.id));
    }
    assert.ok(g.winner>=0);
    assert.deepEqual(copy(g),g);
    max=Math.max(max,g.rolls);n++;
  }
  t.diagnostic(`${n} 局完成，最多 ${max} 掷`);
});
