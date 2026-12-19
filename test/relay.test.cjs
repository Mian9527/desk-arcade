'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const E=require('../release/public/relay/engine.js');
const B=E.book;
const solve={tune:[73,0,0,1],plan:[1],wire:[1,2],news:[100],film:[100,2],gate:[0],route:[0,1,3,5],amend:[100],mix:[0,1]};
const rejected={
  tune:[[18,0,0,1],[73],[73,1,1,1]],plan:[[],[0],[2]],wire:[[-1,2],[0,2],[1,0]],
  news:[[94]],film:[[34],[100],[100,0]],gate:[[],[1],[2]],route:[[0,1],[0,2,3,5],[0,2,4,5]],amend:[[66]],mix:[[],[0]]
};
function snapshot(r){
  const obj=E.save(r),copy=E.restore(JSON.parse(JSON.stringify(obj)));
  assert.ok(copy,r.id);
  assert.deepEqual(E.save(copy),obj);
  assert.deepEqual(copy.journal,r.journal);assert.deepEqual(copy.bag,r.bag);
  assert.deepEqual(E.view(copy),E.view(r));
  return copy;
}
function choose(r,index=0){
  const v=E.view(r);
  assert.ok(v.lines.length&&!v.desk);
  r.beat=v.lines.length-1;
  assert.ok(E.advance(r,v.options[index][0]));
}
function proceed(r){
  if(E.view(r).desk){
    assert.ok(E.update(r,solve[r.id]||[]));assert.ok(E.commit(r),r.id);
  }else choose(r);
}
function until(key){
  const r=E.begin();
  while(r.id!==key&&r.events.length<20)proceed(r);
  assert.equal(r.id,key);return r;
}
test('background, cast and current goal precede all calls, including after resume',()=>{
  const r=E.begin();
  assert.equal(B.roles.length,3);assert.equal(new Set(B.roles.map(p=>p.year)).size,3);
  for(const p of B.roles)assert.ok(p.job&&p.motive&&p.image);
  assert.ok(B.intro.length>=3&&B.rule);assert.deepEqual(r.bag,['incident','people']);
  for(const intro of ['brief','cast']){
    assert.equal(r.id,intro);assert.equal(E.view(r).lines.length,0);
    assert.ok(!E.switchTo(r,(r.focus+1)%3));assert.ok(!E.advance(r,'call'));
    assert.ok(!E.update(r,[0]));snapshot(r);proceed(r);
  }
  assert.equal(r.id,'call');assert.ok(!E.advance(r,E.view(r).options[0][0]));
  assert.ok(!E.advance(r,'end'));snapshot(r);
});
test('incomplete operations cannot skip an objective or spend in-game minutes',()=>{
  for(const key of Object.keys(rejected)){
    const r=until(key==='mix'?'record':key);
    if(key==='mix')for(const i of [1,2]){E.switchTo(r,i);choose(r)}
    const initial=E.view(r).minute;
    for(const draft of rejected[key]){
      assert.ok(E.update(r,draft),key);
      const before=E.save(r);
      assert.ok(E.reason(r));assert.ok(!E.commit(r));assert.ok(!E.advance(r,'end'));
      assert.deepEqual(E.save(r),before);
      assert.equal(E.view(r).minute,initial);snapshot(r);
    }
    proceed(r);snapshot(r);
  }
});
test('a single route fits the time window, all roads are reversible and labelled',()=>{
  const valid=[];
  function visit(d){
    if(d.at(-1)===5){if(!E.reason({...r,id:'route',draft:d}))valid.push(d);return}
    for(let n=0;n<E.routeNodes.length;n++)if(!d.includes(n)&&E.cost(d.at(-1),n))visit([...d,n]);
  }
  const r=until('route');
  for(const [a,b,c] of E.paths){
    assert.equal(E.cost(b,a),c);assert.ok(E.routeNodes[a]&&E.routeNodes[b]);
  }
  visit([0]);assert.deepEqual(valid,[solve.route]);
  for(const bad of [[0,5],[1],[0,1,0],[0,2,3,5,4],[0,1,6]])assert.ok(!E.update(r,bad));
});
test('a direct handoff is available only on the final line and indicates its speaker',()=>{
  assert.ok(E.book.mission);
  const local=until('ledger');local.beat=E.view(local).lines.length-1;
  assert.equal(E.handoff(local),-1);
  for(const k of ['askMap','blocked']){
    const r=until(k),v=E.view(r),next=E.book.nodes[v.options[0][0]];
    assert.notEqual(next.who,r.role);
    for(let i=0;i<v.lines.length;i++){
      r.beat=i;
      const row=E.view(r),p=E.book.roles.find(a=>a.name===row.lines[i].name);
      if(p)assert.ok(row.channel.includes(String(p.year)));
      const ready=i===v.lines.length-1;
      assert.equal(E.available(r,next.who),ready);
      assert.equal(E.handoff(r),ready?next.who:-1);
    }
    choose(r);assert.equal(r.role,next.who);assert.equal(r.beat,0);
  }
});

test('changing viewpoints retains the text position, pending work and independent choices',()=>{
  let r=until('call');
  r.beat=1;assert.ok(E.switchTo(r,1));assert.equal(r.id,'standby');
  assert.ok(!E.commit(r));assert.ok(!E.update(r,[]));r=snapshot(r);
  assert.ok(E.switchTo(r,0));assert.equal(r.beat,1);proceed(r);
  assert.ok(E.update(r,[70,0,0]));assert.ok(E.switchTo(r,2));
  r=snapshot(r);E.switchTo(r,0);assert.deepEqual(r.draft,[70,0,0]);
  assert.ok(!E.switchTo(r,3));assert.ok(!E.switchTo(r,'1'));
  r=until('record');assert.ok(!E.commit(r));
  for(const i of [1,2]){
    assert.ok(E.available(r,i));assert.ok(E.switchTo(r,i));r.beat=1;
  }
  r=snapshot(r);E.switchTo(r,1);assert.equal(r.beat,1);choose(r,1);
  assert.ok(!E.available(r,1));assert.ok(E.switchTo(r,1));assert.equal(r.id,'standby');
  r=snapshot(r);assert.ok(E.switchTo(r,2));assert.equal(r.beat,1);choose(r,0);
  assert.equal(r.id,'mix');snapshot(r);
});
test('all message pairs and playback orders retain the three original rescue outcomes and unlock the next call',()=>{
  const cases=new Set(),people=new Set(),art=new Set(),ids=new Set();
  for(const first of [1,2])for(const a of [0,1])for(const b of [0,1])for(const head of [0,1]){
    const r=E.begin();
    let clock=0,percent=0;
    while(r.id!=='end'){
      assert.ok(r.events.length<24);
      const v=E.view(r);
      assert.ok(v.goal&&v.name&&v.minute>=clock&&v.minute<=10,v.id);
      clock=v.minute;ids.add(v.id);
      assert.ok(r.bag.every(k=>E.records[k]?.body));assert.ok(E.status(r).percent>=percent);
      percent=E.status(r).percent;
      for(let i=0;i<Math.max(1,v.lines.length);i++){
        r.beat=i;
        const s=E.direction.setting(r,v);art.add(s.art);assert.ok(s.place);
        for(const p of s.people)people.add(p.src);
        if(!v.desk)assert.ok(v.lines[i].text&&!/undefined|NaN/.test(v.lines[i].text));
        if(a===0&&b===0&&first===1&&!head)snapshot(r);
      }
      if(v.id==='record'){
        assert.ok(!E.commit(r));
        assert.ok(E.switchTo(r,r.clips[first-1]===-1?first:3-first));
      }else if(r.id==='report'||r.id==='daughter')choose(r,r.id==='report'?a:b);
      else if(v.id==='mix'){
        E.update(r,[head,1-head]);assert.ok(E.commit(r));
      }else proceed(r);
    }
    assert.equal(E.view(r).minute,10);assert.equal(E.status(r).part,0);assert.equal(E.status(r).percent,6);
    assert.equal(r.events.length,23);assert.equal(r.journal.length,23);
    assert.deepEqual(r.clips,[a,b]);assert.equal(r.order,head);
    assert.equal(E.view(r).name,E.outcome(r).title);cases.add(E.outcome(r).kind);
    assert.equal(r.bag.length,Object.keys(E.records).filter(k=>!B.tasks[k]).length);
    assert.equal(new Set(r.bag).size,r.bag.length);
    assert.ok(!E.switchTo(r,1));
    r.elapsed=532341;snapshot(r);
    const cut=E.rewind(r);
    assert.equal(cut.id,'record');assert.equal(cut.events.length,19);
    assert.deepEqual(cut.clips,[-1,-1]);assert.equal(cut.order,-1);
    assert.equal(cut.elapsed,r.elapsed);assert.equal(r.events.length,23);snapshot(cut);
    assert.ok(E.commit(r));assert.equal(r.id,'c01s1');snapshot(r);
  }
  assert.equal(cases.size,3);assert.equal(people.size,5);assert.deepEqual(people,new Set(['seo','kang','baek','dispatcher','father']));assert.ok(art.size>=9);
  assert.deepEqual(ids,new Set(Object.keys(B.nodes).filter(k=>k!=='end'&&B.nodes[k].part===undefined)));
  const dir=path.join(__dirname,'../release/public/relay');
  for(const a of [...art,...people,...Object.keys(B.scenes),'cover','portrait']){
    assert.ok(fs.statSync(path.join(dir,a+'.webp')).size>10000,a);
  }
});
test('import replays legal actions only, with no cross-title or earlier demo saves',()=>{
  const r=until('plan'),obj=E.save(r);
  for(const p of [{v:1},{focus:3},{focus:null},{positions:[0,3,0]},{positions:['0',0,0]},{positions:[]},
    {draft:[-1]},{draft:[0,1]},{draft:null},{elapsed:NaN},{events:[null]},
    {events:[['__proto__',[]]]},{events:[['cast',[]]]},{events:[['brief',[]],['brief',[]]]},
    {events:[['brief',[]],['cast',[]],['call','end']]},{events:Array(100).fill(['brief',[]])},
    {events:obj.events.map(([id,v])=>[id,id==='tune'?[51,0,0,1]:v])}]){
    assert.equal(E.restore({...obj,...p}),null);
  }
  const fog=require('../release/public/fog/engine.js');
  assert.equal(fog.restore(obj),null);assert.equal(E.restore(fog.save(fog.begin())),null);
  assert.equal(E.rewind(r),null);assert.deepEqual(E.save(r),obj);
});
