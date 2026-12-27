'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const E=require('../release/public/museum/engine.js');
test('三份手写案卷兼容旧案，分别验证校时、借卡、钥匙往返',()=>{
  const old=E.create();
  assert.deepEqual(E.restore({version:1,ids:[],report:null}),old);
  assert.deepEqual(E.files.map(x=>x.id),['silver','badge','spare','night']);
  for(const id of ['badge','spare','night']){
    const s=E.create(id,391),v=E.view(s);
    assert.equal(v.travel.length,6);
    assert.deepEqual(v.span,[0,14]);
    assert.equal(v.items.length,24);
    assert.equal(v.points,v.budget);
    assert.equal(E.solve(s,[]).length,180);
    assert.deepEqual(E.solve(s,s.items.map(i=>i.id)),[s.truth]);
    assert.doesNotMatch(JSON.stringify(v),/"(?:seed|truth|facts|solution|paths|events|routes|offset|when)"/);
    const saved=E.save(s);
    assert.deepEqual(E.restore(saved),s);
    assert.ok(s.items.every(i=>i.text&&i.facts&&i.label));
  }
  assert.throws(()=>E.create('unknown'));
  assert.throws(()=>E.restore({version:2,id:'night',seed:'123',ids:[],report:null}));
});
test('借卡必须把通行编号和交接双方联系起来，钥匙必须考虑寄存点的往返',()=>{
  for(const [id,missing] of [['badge',['A2','B1']],['badge',['C3','C4']],['spare',['A2','B4']]]){
    const s=E.create(id);
    const all=s.items.map(i=>i.id).filter(k=>!missing.includes(k));
    assert.ok(E.solve(s,all).length>1,id);
    for(const k of missing)assert.deepEqual(E.solve(s,[...all,k]),[s.truth]);
  }
});
test('按最小证明成本配给预算，含追问前置，线索只在主动索取时出现',()=>{
  for(const id of E.files.map(f=>f.id)){
    const s=E.create(id,744);
    const paths=E.routes(s);
    assert.ok(paths.length>=2);
    assert.ok(paths.every(p=>p.cost>=paths[0].cost));
    if(id!=='silver')assert.equal(s.points,paths[0].cost+4);
    assert.equal(E.remaining(s).cost,paths[0].cost);
    assert.ok(!E.view(s).hint);
    for(const p of paths.filter(p=>p.cost<=s.points).slice(0,8)){
      const copy=E.create(id,744);
      p.ids.forEach(k=>E.inspect(copy,k,0));
      assert.equal(copy.points,s.points-p.cost);
      assert.equal(E.remaining(copy).cost,0);
      const result=E.close(copy,{...s.truth,cite:p.ids});
      assert.equal(result.score,100);
      assert.deepEqual(E.restore(E.save(copy)).result,result);
    }
  }
});
test('对照玩家可读文本独立核算，最严预算仍有两条无重复材料的路线',()=>{
  const {check,sweep,oracle}=require('../scripts/check-museum.cjs');
  for(const id of ['badge','spare'])check(E.create(id));
  const stats=sweep(128);
  assert.equal(stats.accepted,128,JSON.stringify(stats.rejected));
  assert.equal(Object.keys(stats.byStructure).length,3);
  const s=E.create('badge');
  const partial=s.items.filter(i=>['B3','C1','B2','D3'].includes(i.id));
  assert.deepEqual(oracle(E.view(s),partial).out,E.solve(s,partial.map(i=>i.id)));
  s.items.find(i=>i.id==='A1').text='角标 20:01';
  assert.throws(()=>check(s),/原始证据/);
});
test('随机案三档预算不改案情，提示、超额、存档重放不引入新证据',()=>{
  for(const mode of ['relaxed','normal','expert']){
    const s=E.create('night',87,mode);
    const p=E.routes(s)[0];
    assert.equal(s.points,p.cost+({relaxed:6,normal:4,expert:2})[mode]);
    assert.equal(E.hint(s,3).includes('行动力')||E.hint(s,3).includes('点'),true);
    assert.equal(s.log.length,0);
    assert.deepEqual(s.truth,E.create('night',87).truth);
    for(const i of s.items)E.inspect(s,i.id,Math.max(0,i.cost-Math.max(0,s.points)));
    assert.equal(E.remaining(s).cost,0);
    assert.equal(E.restore(E.save(s)).points,s.points);
    assert.equal(E.close(s,{...s.truth,cite:p.ids}).score,Math.max(0,100+5*s.points));
  }
});

test('同分钟的回放合并成一个停靠点，夜班案不能靠库房签收或证词模板认人',()=>{
  const keyLocations=new Set(),signatures=new Set(),voices=new Set();
  for(let seed=1;seed<=150;seed++){
    const s=E.create('night',seed),a=s.truth.who;
    assert.ok(s.events.every(([m],i)=>!i||m>s.events[i-1][0]),'回放按钮不能跳过同分钟的其他行动');
    if(s.items.some(i=>i.facts.some(f=>f.key))){
      keyLocations.add(s.items.find(i=>i.id==='D'+(a+1)).facts[0].at[1]);
      signatures.add(s.items.find(i=>i.id==='C5').facts[0].at[0]===a);
    }
    voices.add(s.people[a].say.split('，')[0].replace(/(典藏库|北大厅|西摄影棚|东修复室|地下设备室)/g,'某处'));
  }
  assert.ok(keyLocations.size>=2);
  assert.equal(signatures.size,2);
  assert.ok(voices.size>=3);
});
test('夜班钥匙线索既可能是关键也可能另有原因，独立来源能记录不同时刻',()=>{
  const types=new Set(),distinct=new Set();
  for(let seed=1;seed<=160;seed++){
    const s=E.create('night',seed);
    const stamps=s.items.filter(i=>/^D/.test(i.id)).map(i=>i.facts[0].at);
    for(const [who,room,m] of stamps){
      const source=s.items.find(i=>/^(A|C)/.test(i.id)&&i.facts.some(f=>f.at?.[0]===who));
      if(source.facts[0].at[2]!==m)distinct.add(who);
    }
    const [take,back]=s.items.find(i=>i.id==='A2').facts[0]?.key||[];
    if(take===undefined)continue;
    types.add(s.truth.how);
    assert.equal(s.keyKeeper===s.truth.who,s.truth.how===1);
    for(const minute of [take,back])assert.equal(E.position(s.paths[s.keyKeeper],minute).room,5);
    assert.equal(E.view(s).keyKeeper,undefined);
  }
  assert.deepEqual([...types].sort(),[0,1,2]);
  assert.equal(distinct.size,4);
});
test('对不完整的证据组合也按原文判分，生成时拦截仅有重叠路线的案卷',()=>{
  const {oracle}=require('../scripts/check-museum.cjs');
  let x=123;
  const choose=()=>((x=Math.imul(x,1664525)+1013904223>>>0)>>>31)>0;
  for(let seed=1;seed<=32;seed++){
    const s=E.create('night',seed,'expert');
    assert.ok(E.hasIndependentRoutes(E.routes(s),s.budget));
    for(let j=0;j<16;j++){
      const records=s.items.filter(choose);
      assert.deepEqual(oracle(E.view(s),records).out,E.solve(s,records.map(i=>i.id)));
    }
  }
  const overlap=[{ids:['A1','C1'],cost:3},{ids:['A1','C2'],cost:2},{ids:['B3','C2'],cost:4}];
  assert.equal(E.hasIndependentRoutes(overlap,3),false);
  assert.equal(E.hasIndependentRoutes(overlap,4),true);
});
test('证据复核仅在结案后出现，区分猜中、证据不足和已有原件未引用',()=>{
  for(const id of E.files.map(x=>x.id)){
    const s=E.create(id,630),route=E.routes(s)[0];
    for(const key of route.ids)E.inspect(s,key,0);
    assert.doesNotMatch(JSON.stringify(E.view(s)),/"audit"|"counterexample"/);
    const cite=route.ids.slice(1),options=E.solve(s,cite);
    const r=E.close(s,{...s.truth,cite});
    assert.ok(options.length>1);
    assert.equal(r.parts[3],0);
    assert.equal(r.audit.count,options.length);
    assert.equal(r.audit.extra,0);
    assert.notDeepEqual(r.audit.counterexample,s.truth);
    assert.ok(options.some(x=>JSON.stringify(x)===JSON.stringify(r.audit.counterexample)));
    assert.deepEqual(E.solve(s,r.audit.example),[s.truth]);
    assert.ok(r.audit.example.every(key=>route.ids.includes(key)));
    const complete=E.restore({...E.save(s),report:{...s.truth,cite:route.ids}});
    assert.equal(complete.result.audit.count,1);
    assert.equal(complete.result.audit.counterexample,null);
    const blank=E.create(id,630);
    const answer=E.close(blank,{...s.truth,cite:[]});
    assert.equal(answer.audit.extra,route.cost);
  }
});
test('同组持卡人的公开口供和询问句式不能固定对应任一方',()=>{
  const styles=[new Set(),new Set()],interviews=[new Set(),new Set()];
  for(let seed=1;seed<=280;seed++){
    const s=E.create('night',seed);
    const card=s.items.find(i=>i.id==='A2').facts[0]?.pass;
    if(!card)continue;
    const pair=s.items.find(i=>i.id==='C3').facts[0].custody[card];
    for(const p of pair){
      const role=Number(p===s.truth.who);
      styles[role].add(s.people[p].say.replace(/(典藏库|北大厅|西摄影棚|东修复室|地下设备室)/g,'岗位'));
      interviews[role].add(s.items.find(i=>i.id==='D'+(1+p)).text.split('”')[0]);
    }
  }
  for(const pair of [styles,interviews]){
    assert.ok(pair[1].size>=4);
    assert.deepEqual(pair[0],pair[1]);
  }
});
