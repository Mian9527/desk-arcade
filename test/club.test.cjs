'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const dir=path.join(__dirname,'../release/public/club');
const C=require(path.join(dir,'engine.js'));
const read=file=>fs.readFileSync(path.join(dir,file),'utf8');
const resume=g=>C.restore(JSON.stringify(g));
function match(seed=10,mode='league'){
  const g=C.create(mode,seed);assert.ok(C.start(g));return g
}
test('club · 同一种子实看、跳跃、快结一致，关键节点及中场可续玩',()=>{
  for(const mode of ['league','friendly']){
    const live=match(42,mode),fast=match(42,mode);
    let skip=match(42,mode);
    C.fast(fast);
    for(let i=0;i<30;i++)C.next(live);
    const stops=[];
    while(skip.phase==='play'){
      C.fast(skip,true);
      if(skip.phase==='play'){
        stops.push([skip.match.step,C.breakType(skip)]);
        if(mode==='league')skip=resume(skip);
        C.next(skip)
      }
    }
    assert.deepEqual(stops,[[5,'attack'],[12,'defend'],[15,'half'],[20,'attack'],[27,'defend']]);
    assert.deepEqual(fast,live);assert.deepEqual(skip,fast);
    assert.equal(C.next(fast),false);
    assert.equal(fast.match.pos.reduce((a,b)=>a+b),30)
  }
});
test('club · 友谊赛可胜平负，重开独立，不能越界经营或改写联赛',()=>{
  const outcomes=new Set();
  for(let i=0;i<24&&outcomes.size<3;i++){
    const g=match(i,'friendly');C.fast(g);
    outcomes.add(Math.sign(g.match.score[0]-g.match.score[1]));
    assert.equal(g.table[0].pts,0);
    assert.equal(C.advance(g),false);
    assert.equal(resume(g),null)
  }
  assert.equal(outcomes.size,3);
  const g=C.create('friendly',7);
  assert.equal(C.manage(g,'rest'),false);
  assert.equal(g.match,null);assert.equal(g.home[0].fit,100)
});
test('club · 阵型、客串、克制、长跑、三次换人和锁定离场球员',()=>{
  const g=C.create('league',9);
  const initial=C.shape(g);
  for(let t=0;t<3;t++){
    assert.equal(C.edge(C.counter(t),t),1);
    assert.equal(C.edge(t,C.counter(t)),-1)
  }
  assert.ok(C.strategy(g,3,C.counter(g.rival.plan)));
  C.auto(g);
  assert.ok(C.shape(g).h.atk>initial.h.atk);
  assert.equal(C.shape(g).e,1);
  assert.equal(C.power(g.home[1],2),g.home[1].skill-9);
  assert.equal(C.strategy(g,4,0),false);
  assert.ok(C.start(g));C.next(g);
  assert.ok(g.home.find(p=>p.id===6).fit>g.home[1].fit);
  assert.ok(!C.swap(g,0,7)&&!C.swap(g,1,11));
  assert.ok(C.swap(g,1,7));assert.equal(C.swap(g,1,7),false);
  assert.ok(C.swap(g,2,8));assert.ok(C.swap(g,3,9));
  assert.equal(C.swap(g,4,10),false);
  assert.ok(C.swap(g,1,2));assert.deepEqual(resume(g),g);
  C.fast(g);assert.equal(C.swap(g,1,2),false)
});
test('club · 主动路线决定射手区域，体力、中场与防守预判介入计算',()=>{
  const g=match();C.fast(g,true);
  const alt=resume(g);
  const shot=C.next(g,2),cross=C.next(alt,1);
  assert.equal(shot.route,2);assert.equal(cross.route,1);
  assert.equal(C.slots(g.form)[shot.shooter],2);
  assert.equal(C.slots(g.form)[cross.shooter],3);
  C.fast(g,true);
  let reduced=false;
  for(let seed=0;seed<32&&!reduced;seed++){
    g.seed=seed;
    const a=resume(g),b=resume(g),route=C.next(resume(g)).route;
    const correct=C.next(a,route),wrong=C.next(b,(route+1)%3);
    reduced=correct.result==='cut'&&wrong.result!=='cut'||correct.result!=='goal'&&wrong.result==='goal'
  }
  assert.ok(reduced);
  C.next(g);C.fast(g,true);
  const f=g.home[1].fit;
  assert.ok(C.halftime(g));assert.equal(g.home[1].fit,f+8);
  assert.equal(C.halftime(g),false)
});
test('club · 喊话改变六次攻防的节奏，效果过期不可重用',()=>{
  const low=match(),high=resume(low);
  assert.ok(C.shout(low,-1));assert.ok(C.shout(high,1));
  assert.equal(C.shout(high,-1),false);
  assert.deepEqual(resume(high),high);
  for(let i=0;i<6;i++){C.next(low);C.next(high)}
  assert.equal(high.match.until,6);
  assert.ok(low.home[1].fit-high.home[1].fit>5.99);
  assert.equal(C.shout(low,-1),false);
  assert.deepEqual(resume(low),low);
  const baseline=resume(high);
  baseline.match.order=0;baseline.match.until=0;
  assert.deepEqual(C.next(high),C.next(baseline));
  assert.deepEqual(high.home,baseline.home)
});
test('club · 每周一次训练或青训，转会限额、替换和事件约束',()=>{
  const g=C.create('league',17);
  assert.ok(C.manage(g,'youth',2));
  assert.equal(g.cash,16);assert.equal(C.manage(g,'rest'),false);
  assert.equal(C.manage(g,'train',1),false);
  assert.equal(C.manage(g,'sign',0,99),false);
  for(let i=0;i<2;i++){
    if(i){
      assert.equal(C.start(g),false);assert.ok(C.manage(g,'story',1));
      assert.equal(C.manage(g,'story',1),false);
      const x=g.home[1],n=x.skill;
      assert.ok(C.manage(g,'train',1));assert.equal(x.skill,n+3)
    }
    C.start(g);C.fast(g);C.advance(g);
  }
  const p=g.market[0],cash=g.cash;
  assert.equal(p.pos,2);assert.equal(p.cost,0);
  assert.equal(C.manage(g,'sign',0,0),false);
  assert.ok(C.manage(g,'sign',3,0));
  assert.equal(g.home[3],p);assert.equal(g.cash,cash);
  assert.equal(C.manage(g,'sign',3,0),false);
  g.cash=0;
  assert.equal(C.manage(g,'youth',2),false)
});
test('club · 参考经营路线可晋级并夺冠，完整赛程每队相遇一次',()=>{
  const g=C.create('league',11);
  for(let y=0;y<8&&!g.cups;y++){
    const pairs=new Set();
    for(let j=0;j<5;j++){
      if(g.story>=0)C.manage(g,'story',1);
      C.strategy(g,0,C.counter(g.rival.plan));
      for(let k=0;k<g.market.length;k++){
        const p=g.market[k];
        const idx=g.home.map((x,id)=>[x,id]).filter(([x])=>x.pos===p.pos).sort(([x],[z])=>x.skill-z.skill)[0][1];
        if(p.skill>g.home[idx].skill+2&&g.cash-p.cost>=12&&C.manage(g,'sign',idx,k))break
      }
      if(!g.nursery)C.manage(g,'youth',(y*5+j)%4);
      if(j%2===1)C.manage(g,'rest');
      C.manage(g,'train',6);C.auto(g);C.start(g);
      while(g.phase==='play'){
        if(C.breakType(g)==='half'){C.halftime(g);C.strategy(g,0,C.counter(g.rival.plan))}
        C.next(g,C.breakType(g)==='attack'?0:g.rival.route)
      }
      assert.deepEqual(resume(g),g);
      pairs.add('0-'+(j+1));
      for(const [a,b] of g.match.others)pairs.add([a,b].sort().join('-'));
      assert.ok(g.cash>=0);
      const level=g.level,rank=C.rank(g);
      assert.ok(C.advance(g));
      if(j===4)assert.equal(g.level,Math.max(0,Math.min(3,level+(rank<=2?1:rank>=5?-1:0))))
    }
    assert.equal(pairs.size,15)
  }
  assert.ok(g.cups>0);assert.equal(g.level,3);
  assert.equal(C.create('league',11).cups,0)
});
test('club · 损坏或不安全存档拒绝载入',()=>{
  for(const raw of [null,'','{','null','[]','a'.repeat(60001)])assert.equal(C.restore(raw),null);
  for(const edit of [g=>g.home[0].name='<img>',g=>g.seed=-1,g=>g.table.pop(),g=>g.home[2].id=g.home[1].id,
    g=>g.rival.plan=27,g=>g.match.step=30,g=>g.match.events[0].minute='x',g=>g.level=88,g=>g.match.score=[1,1]]){
    const g=match();C.next(g);edit(g);assert.equal(resume(g),null)
  }
  const finished=match();C.fast(finished);finished.match.rank='<img>';
  assert.equal(resume(finished),null)
});
test('club · 入口脚本顺序、同目录文件、无内联脚本与外部网络',()=>{
  const html=read('index.html');
  assert.match(html,/<title>草根球会<\/title>/);
  assert.ok(html.replaceAll('\r','').includes('<script defer src="/chat.js" data-chat="public" data-collapse="all"></script>\n  <script defer src="/solo.js"></script>'));
  assert.deepEqual([...html.matchAll(/<script defer src="([^"]+)"/g)].map(x=>x[1]),['/chat.js','/solo.js','motion.js','career.js','engine.js','pitch.js','game.js']);
  assert.match(html,/href="\/"/);
  assert.doesNotMatch(html,/\son\w+=|<script[^>]*>[^<]+|https?:/);
  for(const file of fs.readdirSync(dir)){
    assert.match(file,/^[a-z]+\.(js|css|svg|html)$/);
    if(file.endsWith('.js'))assert.doesNotMatch(read(file),/fetch\(|WebSocket|\.innerHTML\s*=\s*location/)
  }
});


// No browser or real storage. Drive the registered handlers and animation clock
// against lightweight element doubles; check canvas geometry for NaN.
function harness(blocked=false){
  const events={},store=new Map(),nodes={},frames=new Map();
  let active=false,now=0,count=0,lines=0;
  function coords(...args){
    if(args.some(x=>typeof x==='number'&&!Number.isFinite(x)))throw Error('invalid geometry');
    lines++
  }
  const ctx=new Proxy({createRadialGradient:()=>({addColorStop(){}}),createLinearGradient:()=>({addColorStop(){}})},
    {get:(t,k)=>t[k]??coords});
  function element(id){
    return nodes[id]??={open:false,innerHTML:'',textContent:'',contains:()=>true,classList:{add(){},remove(){}},
      addEventListener:(k,f)=>events[k]=f,getContext:()=>ctx,
      showModal(){this.open=true},close(){this.open=false}}
  }
  const realm=vm.createContext({
    document:{getElementById:id=>id==='ground'&&!nodes.app.innerHTML.includes('id="ground"')?null:element(id),
      createElement:element,addEventListener:(k,f)=>events[k]=f},
    window:{addEventListener:(k,f)=>events[k]=f,scrollTo(){},ArcadeSolo:{active(v){active=v}}},
    localStorage:{getItem:k=>store.get(k),setItem:(k,v)=>{if(blocked)throw Error('quota');store.set(k,v)}},
    performance:{now:()=>now},Date:{now:()=>1234567},Math,structuredClone,setTimeout(){},clearTimeout(){},
    requestAnimationFrame:f=>{frames.set(++count,f);return count},cancelAnimationFrame:id=>frames.delete(id)
  });
  for(const file of ['motion.js','career.js','engine.js','pitch.js','game.js'])vm.runInContext(read(file),realm,{filename:file});
  function click(...cmds){
    for(const cmd of cmds){
      const content=nodes.sheet.open?nodes.sheet.innerHTML:nodes.tools.innerHTML+nodes.app.innerHTML;
      assert.ok(content.includes('data-do="'+cmd+'"'),'missing button '+cmd);
      events.click({target:{closest:()=>({dataset:{do:cmd}})}})
    }
  }
  function step(n=1){
    while(n--){
      const entry=frames.entries().next().value;
      if(!entry)return;
      frames.delete(entry[0]);entry[1](now+=75)
    }
  }
  return {click,step,nodes,events,store,active:()=>active,running:()=>frames.size,lines:()=>lines}
}
test('club · Node 控制器演练，动画、失焦、随手记、临场决策与结算',()=>{
  const u=harness();
  assert.ok(!u.active());
  u.click('help','close','friendly','plan-2','form-2','auto','start');
  assert.ok(u.active());u.step(5);
  assert.ok(u.lines()>20000);
  u.events.blur();assert.ok(!u.active());assert.ok(!u.running());
  u.click('pause','speed','bench','pick-1','pick-7','risk','skip','decide-0');
  assert.doesNotMatch(u.nodes.app.innerHTML,/data-do="decide-0"/);
  u.events['arcade-pause']();assert.equal(u.running(),0);
  u.click('pause');u.step(34);
  u.click('skip','decide','skip','half','skip','decide-2','quick');
  assert.match(u.nodes.app.innerHTML,/终场战报/);
  assert.equal(u.active(),false);
  const button=u.nodes.app.innerHTML.match(/data-do="(watch-\d+)" class="replayBtn"/)[1];
  u.click(button,'watch-0','toggleclip','rateclip','traceclip','toggleclip');
  u.step(4);u.click('nextclip','prevclip');
  u.events.input({target:{value:574}});
  assert.equal(u.nodes.seekclip.value,574);assert.equal(u.running(),0);
  u.click('close');
  assert.equal(JSON.parse(u.store.get('club.record')).games,1);
  u.click('friendly','quick','menu');
  assert.equal(JSON.parse(u.store.get('club.record')).games,2);
  assert.equal(u.store.has('club.season'),false)
});
test('club · Node 控制器演练，联赛日程、续玩、重置与禁止写入',()=>{
  const u=harness();
  u.click('league','page-team','trainpick-1','train','page-rank','page-match','start');
  for(let i=0;i<120&&!C.restore(u.store.get('club.season')).match.step;i++)u.step();
  u.click('menu');
  assert.equal(C.restore(u.store.get('club.season')).match.step,1);
  u.click('continue');assert.equal(u.running(),0);
  u.click('pause','quick','advance','story-1','menu','reset','league');
  const g=C.restore(u.store.get('club.season'));
  assert.equal(g.round,0);assert.equal(g.phase,'prep');
  const b=harness(true);
  b.click('league','quick','menu','continue');
  assert.match(b.nodes.save.textContent,/存储受限/);
  assert.match(b.nodes.app.innerHTML,/终场战报/)
});
