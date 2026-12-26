'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const E=require('../release/public/museum/engine.js');

test('银潮开局仅公开案情、口供和调查目录，隐去结果与原始记录',()=>{
  const s=E.create(), v=E.view(s);
  assert.equal(v.title,'消失的银潮');
  assert.equal(v.points,12);
  assert.equal(v.people.length,4);
  assert.equal(v.items.length,24);
  assert.deepEqual(v.log,[]);
  assert.equal(v.result,null);
  assert.equal(v.items.find(i=>i.id==='E1').locked,true);
  assert.ok(!JSON.stringify(v).match(/钟慢|20:09|truth|answer|seed|计数为|proof|replay/));
});

const inspect=(s,id,extra=0)=>E.inspect(s,id,extra);
test('先解锁再扣费，校验追加费用及重复操作，公开记录不夹带机器推断',()=>{
  const s=E.create(0);
  for(const id of ['E1','toString','',4,['A2']])assert.throws(()=>inspect(s,id));
  assert.equal(s.points,12);
  inspect(s,'B4');inspect(s,'E1');inspect(s,'C1');
  assert.equal(s.points,8);
  assert.throws(()=>inspect(s,'C1'));
  assert.deepEqual(Object.keys(E.view(s).log[0]).sort(),['id','stamps','text']);
  assert.match(E.view(s).log[0].text,/19:56/);
  for(const id of ['A1','A2','A3','A4','A5','A6','B1'])inspect(s,id);
  assert.throws(()=>inspect(s,'C3'));
  assert.equal(s.points,1);
  inspect(s,'C3',1);
  assert.equal(s.points,-1);
  assert.throws(()=>inspect(s,'B2',2));
  inspect(s,'B2',1);
  assert.equal(s.points,-2);
});

const silver=['A1','A6','A3','A4','A5','C1'];
test('只从提交的材料枚举，不借真相排除候选。校时、去程和返程都参与证明',()=>{
  const s=E.create();
  assert.equal(E.solve(s,[]).length,4*24*3);
  const answer=[{who:0,when:12,how:1}];
  assert.deepEqual(E.solve(s,silver),answer);
  for(const k of silver)assert.ok(E.solve(s,silver.filter(id=>id!==k)).length>1,k);
  for(const time of [['B5','B3'],['A2'],['E4']])
    assert.deepEqual(E.solve(s,[...time,'C5','D3','D4','B2','C2']),answer);
  assert.ok(E.solve(s,['B1','B4','C3','C4','A2','D3','D4','C1']).length>1);
  s.truth={who:3,when:4,how:2};
  assert.deepEqual(E.solve(s,silver),answer);
});

const report=(s,cite=s.log.map(i=>i.id))=>({...s.truth,cite});
test('指认锁定，错人强制 D，猜中需举证，追加扣分，复盘完整',()=>{
  const close=(ids,change={},cite=ids)=>{
    const s=E.create();
    for(const id of ids)inspect(s,id,Math.max(0,s.items.find(x=>x.id===id).cost-Math.max(0,s.points)));
    E.close(s,{...report(s,cite),...change});
    const r=E.view(s).result;
    assert.equal(r.all.length,24);
    assert.equal(r.events.length,8);
    assert.throws(()=>inspect(s,'E4'));
    assert.throws(()=>E.close(s,report(s)));
    return [r.score,r.rank];
  };
  assert.throws(()=>close([],{cite:['A1']}));
  assert.throws(()=>close(['B1'],{cite:['B1','B1']}));
  assert.throws(()=>close(silver,{who:'0'}));
  assert.throws(()=>close(silver,{when:4.5}));
  assert.deepEqual(close(silver),[100,'S']);
  assert.deepEqual(close(silver,{},['C1']),[70,'C']);
  assert.deepEqual(close(silver,{who:1}),[40,'D']);
  assert.deepEqual(close([...silver,'B1','B2','B3','B4','B5']),[95,'A']);
});

test('同一案卷有多条互相独立且预算充足的验证路径，取证顺序不会改变真相',()=>{
  const s=E.create();
  assert.equal(new Set(s.items.map(x=>x.id)).size,24);
  assert.ok(s.items.every(x=>x.text&&x.stamps&&x.facts));
  assert.deepEqual(E.solve(s,s.items.map(i=>i.id)),[s.truth]);
  for(const path of [silver,['B3','B5','C5','D3','D4','B2','C2'],['A2','D3','C5','C1','D4']]){
    const v=E.create();
    path.forEach(k=>inspect(v,k));
    assert.ok(v.points>=2);
    assert.equal(E.close(v,report(v)).rank,'S');
  }
  assert.ok(s.events.every(([n,r,t],i)=>t&&E.rooms[r]&&(!i||s.events[i-1][0]<=n)));
});

test('交叉核对 64 组取证路线，逐个撤去必要材料应有其他可能',()=>{
  const timeRoutes=[['A2'],['A1','A6'],['B3','B5'],['B3','E4']];
  const alternatives=[timeRoutes,[['A3'],['C5']],[['A4'],['D3']],[['A5'],['D4']],[['C1'],['B2','C2']]];
  const routes=alternatives.reduce((paths,options)=>paths.flatMap(p=>options.map(k=>p.concat(k))),[[]]);
  assert.equal(routes.length,64);
  for(const route of routes){
    const s=E.create();
    route.forEach(id=>inspect(s,id));
    assert.ok(s.points>=4&&s.points<=6,route.join(','));
    // A complete set of sightings already narrows the alarm window to a single minute.
    const redundant=route.includes('E4')?'B3':['A3','A4','A5','B3'].every(k=>route.includes(k))?'B5':null;
    const citations=route.filter(id=>id!==redundant);
    assert.deepEqual(E.solve(s,citations),[s.truth]);
    for(const id of citations){
      const subset=citations.filter(k=>k!==id);
      assert.ok(E.solve(s,subset).length>1,route.join(',')+' without '+id);
    }
    assert.equal(E.close(s,report(s,citations)).rank,'S');
  }
});

test('监控和队列原件只列读数，按报时或传输延迟可推算标准时刻',()=>{
  const s=E.create();
  for(const id of ['A2','B3','E4'])inspect(s,id);
  const [screen,,receipt]=E.view(s).log;
  assert.equal(screen.text.includes(E.time(s.truth.when)),false);
  assert.deepEqual(screen.stamps,[5]);
  assert.deepEqual(receipt.stamps,[13]);
  for(const id of ['A2','E4']){
    const remaining=E.solve(s,[id]);
    assert.equal(remaining.length,12);
    assert.ok(remaining.every(x=>x.when===5+2*5-3&&x.when===13-1));
  }
});

test('单人续查只存已执行操作，扣点和结案由规则重放；重开不串档',()=>{
  const s=E.create();
  for(const k of silver)inspect(s,k);
  const saved=E.save(s);
  assert.deepEqual(saved,{version:1,ids:silver,report:null});
  assert.deepEqual(E.restore({...saved,points:55,truth:{who:3}}),s);
  assert.throws(()=>E.restore({...saved,ids:['E1']}));
  assert.throws(()=>E.restore({...saved,ids:['B3','B3']}));
  E.close(s,report(s));
  assert.deepEqual(E.restore(E.save(s)).result,s.result);
  assert.equal(E.create().points,12);
});

test('回放逐分钟符合已核实的人员位置与银厅计数，路径在结案前不可见',()=>{
  const s=E.create();
  assert.equal(E.view(s).paths,undefined);
  silver.forEach(k=>inspect(s,k));
  const {paths}=E.close(s,report(s));
  assert.equal(paths.length,4);
  for(const path of paths)for(let i=1;i<path.length;i++){
    const [a,from]=path[i-1], [b,to]=path[i];
    assert.ok(b>a);
    if(from!==to){
      assert.ok(!from||!to);
      assert.equal(b-a,E.distances[from]+E.distances[to]);
    }
  }
  for(const {at} of s.items.flatMap(i=>i.facts).filter(f=>f.at)){
    const [who,r,first,last]=at;
    for(let t=first;t<=last;t++)assert.equal(E.position(paths[who],t).room,r);
  }
  for(let t=10;t<=14;t++){
    const present=paths.map(p=>E.position(p,t).room).filter(x=>x===0);
    assert.equal(present.length,Number(t===12));
  }
});

test('离线副本各自续查，大厅内的不同访问写法共享单人案卷',()=>{
  const vm=require('node:vm'), fs=require('node:fs');
  const code=fs.readFileSync(require.resolve('../release/public/museum/game.js'),'utf8');
  const storage=new Map();
  function visit(url){
    const elements=new Map();
    const document={
      getElementById(id){
        if(!elements.has(id))elements.set(id,{id,close(){},addEventListener(){},replaceChildren(){},setAttribute(){},classList:{toggle(){}}});
        return elements.get(id);
      },
      addEventListener(){},querySelector(){return null}
    };
    const win={MuseumEngine:E,scrollTo(){},addEventListener(){}};
    const localStorage={getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)};
    vm.runInNewContext(code,{window:win,location:new URL(url),document,localStorage,
      clearInterval(){},ArcadeKit:{store:()=>({get:()=>false}),beep(){}},ArcadeSolo:{track(){},active(){}}});
    return {start:elements.get('start').onclick,resume:!elements.get('resume').hidden};
  }
  const offline='file:///assets/solo.html';
  assert.equal(visit(offline).resume,false);
  visit(offline).start();
  assert.equal(visit(offline).resume,true);
  assert.equal(visit('file:///assets/trial.html').resume,false);
  assert.equal(visit('http://localhost/museum/').resume,false);
  visit('http://localhost/museum/').start();
  assert.equal(visit('http://localhost/museum/index.html').resume,true);
});
