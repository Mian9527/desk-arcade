'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const E=require('../release/public/angler/engine.js');

function until(s,phase,max=100,dt=.1,held=()=>false){
  for(let i=0;i<max&&s.phase===phase;i++)E.tick(s,dt,held(s));
  assert.notEqual(s.phase,phase);
}
function aim(s,zone=0,meters=E.spots[zone]){
  assert.equal(s.phase,'ready');
  const id=E.groups(s)[zone];
  for(const [key,val] of Object.entries({zone,bait:E.fish[id].bait,depth:E.fish[id].depth}))assert.ok(E.change(s,key,val));
  E.action(s);
  for(let i=0;E.distance(s)<meters&&i<200;i++)E.tick(s,.015);
  E.action(s);
  assert.equal(s.phase,'wait');
  return id;
}
function hook(s,zone=0){
  const id=aim(s,zone);
  assert.equal(s.id,id);
  assert.equal(s.quality,2);
  assert.equal(s.match,2);
  until(s,'wait');assert.equal(s.phase,'bite');
  E.tick(s,.21);E.action(s);
  assert.equal(s.phase,'fight');
}
function land(s){
  until(s,'fight',250,.16,x=>x.tension<52);
  assert.equal(s.reason,6,E.fish[s.id].name);
  assert.ok(s.elapsed<36);
}
function roundtrip(s){
  const p=E.blank();p.season=s;
  const t=E.load(JSON.stringify(p)).season;
  assert.deepEqual(t,s);
  return t;
}
test('三竿：默认近岸能胜，连续空竿落败，重新开始清空本局',()=>{
  for(const success of [true,false]){
    const s=E.start('short',17),p=E.blank();
    assert.equal(E.limit(s),3);
    assert.equal(E.change(s,'site',1),false);
    assert.equal(E.change(s,'job',1),false);
    for(let i=0;i<3;i++){
      if(success){hook(s);land(s)}
      else {aim(s);E.action(s);assert.equal(s.reason,1)}
      E.register(p,s);E.action(s);
    }
    assert.equal(s.phase,'over');
    assert.equal(E.grade(s),success?'挑战成功':'挑战未达标');
    assert.equal(p.best[0],s.score);
    assert.equal(s.count,success?3:0);
    assert.equal(E.action(s),false);
    const fresh=E.start('short',17);
    assert.equal(fresh.round,0);assert.equal(fresh.score,0);assert.equal(fresh.log.length,0);
  }
});
test('抛竿往返、偏离换鱼、普通鱼一项适配、珍稀鱼须两项适配',()=>{
  const s=E.start('short',2);E.action(s);
  for(let i=0;i<21;i++)E.tick(s,.1);
  assert.equal(E.distance(s),78);
  for(let i=0;i<21;i++)E.tick(s,.1);
  assert.equal(E.distance(s),6);
  E.action(s);
  assert.equal(s.quality,1);
  const miss=E.start('short',2);aim(miss,0,66);
  assert.equal(miss.id,2);assert.equal(miss.quality,0);assert.equal(miss.match,1);
  until(miss,'wait');assert.equal(miss.phase,'bite');
  for(const rare of [true,false]){
    const x=E.start('season',1);
    if(rare)x.forecast[0]=2;
    E.change(x,'zone',1);E.change(x,'bait',2);E.change(x,'depth',rare?1:0);
    E.action(x);for(let i=0;i<5;i++)E.tick(x,.21);E.action(x);
    assert.equal(x.id,rare?3:1);
    until(x,'wait');assert.equal(x.reason,0);
  }
});
test('错过咬口、持续收线、持续放线和超时均会输掉这一竿',()=>{
  const s=E.start();aim(s);until(s,'wait');until(s,'bite');assert.equal(s.reason,2);
  for(const held of [true,false]){
    const x=E.start();hook(x);
    until(x,'fight',250,.18,()=>held);
    assert.equal(x.reason,held?3:4);assert.equal(x.score,0);
  }
  const x=E.start();hook(x);until(x,'fight',250,.16,y=>y.tension<11);
  assert.equal(x.reason,5);
});
test('十五种自然鱼群与三尾受邀溪王都可用初始钓具以 160ms 反应间隔钓起',()=>{
  const p=E.blank();
  for(const seed of [5,19,82]){
    E.fish.forEach((f,id)=>{
      const s=E.start('season',seed);
      const day=3*f.time+f.sky;
      s.forecast[0]=day;
      E.change(s,'site',f.site);
      if(f.king){
        assert.ok(!E.groups(s).includes(id));assert.equal(E.invite(s),false);
        s.coins=2;s.marks[f.site]=7;assert.ok(E.invite(s));
      }
      assert.ok(E.groups(s).includes(id));
      if(f.rare&&!f.king)for(let d=0;d<9;d++){
        s.forecast[0]=d;assert.equal(E.groups(s).includes(id),day===d);
      }
      s.forecast[0]=day;
      hook(s,f.depth);land(s);
      const prior=p.records[id];
      E.register(p,s);
      assert.equal(p.records[id],Math.max(s.length,prior));
      assert.ok(s.length>=f.min&&s.length<=f.max);
    });
  }
  assert.ok(p.records.every(Boolean));assert.deepEqual(E.load(JSON.stringify(p)),p);
});
test('赛季开站可选委托，随竿转场三地，奖励一次，钓具花费与上限',()=>{
  const s=E.start('season',93);
  assert.equal(E.buy(s,0),false);
  for(let i=0;i<6;i++){
    if(i%3===0)assert.ok(E.change(s,'job',1));
    else assert.equal(E.change(s,'job',0),false);
    E.change(s,'site',i%3);
    hook(s);assert.equal(E.buy(s,1),false);land(s);
    assert.equal(s.bonus,[0,65,0,0,0,105][i]);
    E.action(s);
  }
  assert.ok(s.coins>=13);
  assert.ok(E.buy(s,0));assert.ok(E.buy(s,0));assert.equal(E.buy(s,0),false);
  assert.ok(E.buy(s,1));assert.ok(E.buy(s,2));assert.equal(E.radius(s),7);
  assert.equal(s.paid,false);assert.equal(s.mask,0);
});
test('十二竿赛季：天气轮转、选场追稀有鱼、逐阶段存读档、金牌与失败',()=>{
  for(const win of [true,false]){
    let s=E.start('season',111);
    assert.equal(new Set(s.forecast.slice(0,9)).size,9);
    while(s.phase!=='over'){
      s=roundtrip(s);
      if(s.round%3===0)E.change(s,'job',s.round===3?0:1);
      if(s.coins>=2)E.buy(s,0);
      const best=E.sites.map((_,i)=>E.groups(s,i).map((id,j)=>[E.fish[id].tier,i,j])).flat().sort((a,b)=>b[0]-a[0])[0];
      E.change(s,'site',best[1]);
      const z=best[2],f=E.fish[E.groups(s)[z]];
      E.change(s,'zone',z);E.change(s,'bait',f.bait);E.change(s,'depth',f.depth);
      E.action(s);E.tick(s,.2);s=roundtrip(s);
      while(E.distance(s)<E.spots[z])E.tick(s,.02);
      E.action(s);s=roundtrip(s);
      if(win){
        until(s,'wait');s=roundtrip(s);E.action(s);
        E.tick(s,.15,true);s=roundtrip(s);land(s);
      }else E.action(s);
      s=roundtrip(s);E.action(s);
    }
    assert.equal(s.log.length,12);
    assert.equal(E.grade(s),win?'金牌':'溪畔新手');
  }
});
test('存档损坏、非法输入和非有限的时间值安全处理',()=>{
  const p=E.blank();p.season=E.start('season',6);p.records[0]=25;
  for(const bad of ['{','[]','null','42','{"v":4}'])assert.deepEqual(E.load(bad),E.blank());
  for(const fields of [{site:3},{id:-1},{gear:[1,1,9]},{log:null},{forecast:[]},{job:8},{phase:'x'},{timer:'3'},{step:.2},{score:10}]){
    const t=E.load(JSON.stringify({...p,season:{...p.season,...fields}}));
    assert.equal(t.season,null);assert.equal(t.records[0],25);
  }
  const s=p.season;
  for(const input of [NaN,Infinity,-1,3,'1',.2,null]){
    assert.equal(E.change(s,'site',input),false);
    assert.equal(E.buy(s,input),false);
  }
  assert.equal(E.change(s,'__proto__',0),false);
  E.action(s);for(const dt of [NaN,Infinity,-1])E.tick(s,dt);
  assert.equal(s.timer,0);
});
test('入口资源、共享脚本顺序和独立封面',()=>{
  const base=path.join(__dirname,'../release/public/angler');
  const read=file=>fs.readFileSync(path.join(base,file),'utf8');
  const html=read('index.html');
  assert.match(html,/<title>溪钓物语<\/title>/);
  assert.match(html,/<a href="\/"/);
  assert.match(html,/<script defer src="\/chat.js" data-chat="public" data-collapse="all"><\/script>\s*<script defer src="\/solo.js"><\/script>/);
  assert.doesNotMatch(html,/<script(?! defer src=)|\son\w+=|https?:/i);
  for(const [,file] of html.matchAll(/(?:src|href)="([^"/]+)"/g))assert.ok(read(file).length);
  for(const file of fs.readdirSync(base))assert.match(file,/^[a-z]+\.(?:svg|js|css|html)$/);
  const svg=read('cover.svg');
  assert.match(svg,/viewBox="0 0 1200 900"/);assert.doesNotMatch(svg,/<text|<script/);
});
test('赛季线组有实际权衡，不能在咬钩后切换',()=>{
  assert.equal(E.change(E.start(),'rig',1),false);
  const outcomes=E.rigs.map((_,r)=>{
    const s=E.start('season',73);
    assert.ok(E.change(s,'rig',r));
    hook(s,2);
    assert.equal(E.change(s,'rig',0),false);
    const info=E.fightInfo(s);
    land(s);roundtrip(s);
    return {low:info.low,time:s.window,len:s.length,score:s.score};
  });
  const [normal,safe,risk]=outcomes;
  assert.ok(safe.low<normal.low&&risk.low>normal.low);
  assert.ok(safe.time>normal.time&&risk.time<normal.time);
  assert.ok(risk.len>=normal.len&&safe.len===normal.len);
  assert.ok(risk.score>=normal.score+20&&safe.score===normal.score-15);
});

function follow(s,dt=.2){
  let h=false;
  until(s,'fight',Math.ceil(37/dt),dt,x=>{
    const i=E.fightInfo(x);
    h=x.tension<35?true:x.tension>66?false:i.cue?i.need:h;
    return h;
  });
  assert.equal(s.reason,6);
}
function toRound(n,seed=45){
  const s=E.start('season',seed);
  for(let i=0;i<n;i++){aim(s);E.action(s);E.action(s)}
  assert.equal(s.round,n);
  return s;
}
test('收放有惯性，30、60、144 帧相同按压时间得到相同的鱼力和余线',()=>{
  const base=E.start('season',217);hook(base,1);
  const byRate=[30,60,144].map(hz=>{
    const s=structuredClone(base);
    // 1/6 s spans whole frames at all three rates and 20 simulation steps.
    for(let i=0;i<hz/6;i++)E.tick(s,1/hz,true);
    assert.ok(s.spool>0&&s.spool<1);
    for(let i=hz/6;i<hz*4;i++)E.tick(s,1/hz,Math.floor(i*2/hz)%2===0);
    assert.equal(s.phase,'fight');assert.ok(s.line<100);
    return [s.elapsed,s.tension,s.energy,s.line,s.parries,s.swim,s.step];
  });
  assert.deepEqual(byRate[0],byRate[1]);assert.deepEqual(byRate[1],byRate[2]);
});
test('临界张力可卸力，回头时也能补线，放任失控仍会跑鱼',()=>{
  for(const id of [3,4,6,13]){
    const f=E.fish[id],s=E.start('season',91);
    s.forecast[0]=f.time*3+f.sky;E.change(s,'site',f.site);hook(s,f.depth);
    for(const tight of [true,false]){
      const x=structuredClone(s);
      x.step=f.cycle.indexOf(tight?'1':'2');x.tension=tight?98:2;x.spool=tight?1:0;x.beat=.4;
      const fail=structuredClone(x);
      for(let i=0;i<4;i++){E.tick(x,.15,!tight);E.tick(fail,.15,tight)}
      assert.equal(x.phase,'fight');assert.ok(tight?x.tension<93:x.tension>7);
      assert.equal(fail.phase,'result');assert.equal(fail.reason,tight?3:4);
    }
  }
});
test('金色顺势窗口要在绿区连续做对动作，读档不重复结算',()=>{
  const s=E.start('season',321);hook(s);
  s.beat=1.27;s.tension=57;
  const info=E.fightInfo(s);assert.ok(info.cue);assert.equal(info.need,false);
  const off=structuredClone(s);off.tension=92;E.tick(off,.2,false);assert.equal(off.parries,0);
  E.tick(s,.10,false);assert.equal(s.parries,0);
  E.tick(s,.05,true);assert.equal(s.parryHold,0);
  E.tick(s,.11,false);
  const t=roundtrip(s);
  E.tick(t,.08,false);assert.equal(t.parries,1);assert.ok(t.flash>0);
  assert.ok(t.line<=95&&t.energy<94);
  const u=roundtrip(t);E.tick(u,.25,false);assert.equal(u.parries,1);
  assert.equal(E.stylePoints(u),3);
});
test('零印开季可逐层放流，三地各邀一次并拿金牌，溪印与纪录跨季保存',()=>{
  const p=E.blank();let s=E.start('season',707,p);
  for(let n=0;n<12;n++){
    const site=Math.floor(n/4),layer=n%4;
    assert.ok(E.change(s,'site',site));
    if(layer===3){
      assert.ok(E.readyKing(s));assert.ok(E.invite(s));s=roundtrip(s);
      if(!site)assert.equal(E.buy(s,0),false);
      const money=s.coins;
      hook(s,s.zone);assert.equal(s.id,E.regular+site);assert.equal(s.coins,money-2);
      s=roundtrip(s);assert.equal(E.invite(s),false);
    }else hook(s,layer);
    follow(s);E.register(p,s);
    if(layer!==3){
      const before=[s.score,s.done,s.coins,s.paid];
      assert.ok(E.releaseFish(s));assert.equal(E.releaseFish(s),false);
      assert.deepEqual([s.score,s.done,s.coins,s.paid],[before[0],before[1],before[2]-E.shells(E.fish[s.id]),before[3]]);
      E.register(p,s);assert.ok(p.marks[site]&(1<<layer));
    }else{
      assert.equal(E.releaseFish(s),false);
      assert.equal(s.surge,1);assert.ok(s.bestChain>=2);
    }
    s=roundtrip(s);E.action(s);
    if(layer===3)assert.equal(E.invite(s,site),false);
  }
  assert.equal(s.phase,'over');assert.equal(E.grade(s),'金牌');assert.equal(s.hunted,7);
  assert.equal(s.log.filter(x=>x.released).length,9);
  const profile=E.load(JSON.stringify(p)),fresh=E.start('season',708,profile);
  assert.ok(profile.records.slice(E.regular).every(Boolean));
  assert.deepEqual(fresh.marks,[7,7,7]);assert.equal(fresh.hunted,0);assert.equal(fresh.coins,0);
  assert.equal(E.readyKing(fresh),false);assert.equal(E.invite(E.start()),false);
});
test('邀约可在抛竿前取消，未连中溪王会反扑一次',()=>{
  const s=E.start('season',83);s.coins=2;s.marks[0]=7;
  assert.ok(E.invite(s,0));assert.ok(E.change(s,'zone',2));assert.equal(s.invited,false);
  assert.equal(s.coins,2);assert.equal(s.hunted,0);
  assert.ok(E.invite(s,0));hook(s,s.zone);
  s.energy=40;s.line=50;E.tick(s,.02,true);
  assert.equal(s.surge,2);assert.ok(s.energy>63&&s.line>64);
  const t=roundtrip(s);t.energy=40;t.line=50;E.tick(t,.1,true);
  assert.equal(t.surge,2);assert.ok(t.energy<40&&t.line<50);
  follow(t);
});
test('护线结只救一次，快收轮有额外收线和得分，首竿后不能改技艺',()=>{
  const s=toRound(3);assert.equal(E.learn(s,2),false);
  assert.ok(E.learn(s,0));const faster=structuredClone(s);
  assert.ok(E.learn(faster,1));
  hook(s);hook(faster);assert.equal(E.learn(s,1),false);
  const risk=structuredClone(s);
  risk.tension=100;risk.danger=.29;risk.line=45;risk.spool=1;
  E.tick(risk,.04,true);assert.ok(risk.rescued);assert.ok(risk.line>55);
  const saved=roundtrip(risk);until(saved,'fight',70,.1,()=>true);assert.equal(saved.reason,3);
  for(const a of [s,faster]){a.beat=1.28;a.tension=55;E.tick(a,.2,false)}
  assert.ok(faster.line<s.line);assert.equal(E.stylePoints(faster)-E.stylePoints(s),2);
});
test('观云每站只对调一次并保留天气总量，采风只奖后半程新鱼种',()=>{
  const s=toRound(6),other=structuredClone(s);
  assert.ok(E.learn(s,2));assert.ok(E.learn(other,3));
  const old=s.forecast.slice();
  assert.equal(E.exchange(s,2),false);assert.equal(E.exchange(s,12),false);
  assert.ok(E.exchange(s,7));assert.equal(s.forecast[6],old[7]);assert.equal(s.forecast[7],old[6]);
  assert.deepEqual(s.forecast.toSorted(),old.toSorted());assert.equal(E.exchange(s,8),false);
  assert.equal(E.learn(s,3),false);roundtrip(s);
  for(let i=0;i<3;i++){aim(s);E.action(s);E.action(s)}
  assert.equal(s.swapped,false);assert.ok(E.learned(s,2));
  hook(other);land(other);assert.equal(other.extra,12);assert.equal(other.coins,2);
  E.action(other);hook(other);land(other);assert.equal(other.extra,0);assert.equal(other.coins,3);
});
test('决胜站回竿退还溪王邀约且不能刷取，追光钩依沉漂时机生效',()=>{
  const s=toRound(9);s.coins=2;s.marks[2]=7;
  const quick=structuredClone(s);
  assert.ok(E.learn(s,4));assert.ok(E.invite(s,2));
  aim(s,s.zone);E.action(s);assert.equal(s.coins,0);assert.ok(E.canRetry(s));
  assert.ok(E.retry(s));assert.equal(s.coins,2);assert.equal(s.hunted,0);
  assert.equal(s.log.length,9);assert.equal(E.learn(s,5),false);roundtrip(s);
  assert.ok(E.invite(s));aim(s,s.zone);E.action(s);assert.equal(E.retry(s),false);
  assert.ok(E.learn(quick,5));hook(quick);assert.equal(quick.energy,82);
  land(quick);assert.equal(quick.extra,22);E.action(quick);
  aim(quick);until(quick,'wait');for(let i=0;i<3;i++)E.tick(quick,.22);
  E.action(quick);assert.equal(quick.energy,100);assert.equal(quick.quick,false);
});
test('没有自然珍稀鱼的站点提供顺势委托，完成后只发一次',()=>{
  const s=toRound(9);s.forecast.splice(9,3,1,5,6);
  assert.ok(E.change(s,'job',1));assert.equal(E.jobId(s),6);
  hook(s,1);follow(s);assert.ok(s.parries>=2);assert.equal(s.bonus,105);
  E.action(s);hook(s,1);follow(s);assert.equal(s.bonus,0);
});
test('兼容原十五种鱼的赛季中途存档，损坏的新字段不会连带清空纪录',()=>{
  const s=E.start('season',99);hook(s);land(s);E.action(s);hook(s,1);
  E.tick(s,.136,true);
  const keys='mode seed phase round site zone bait depth score count coins gear job done mask paid log forecast timer landing id quality match delay window length tension energy line elapsed beat step danger reason gain bonus record rig'.split(' ');
  const legacy=Object.fromEntries(keys.map(k=>[k,s[k]]));
  legacy.log=legacy.log.map(({id,length,reason,gain})=>({id,length,reason,gain}));
  const raw={v:1,sound:false,records:[25,...Array(14).fill(0)],best:[190,1610],season:legacy};
  const p=E.load(JSON.stringify(raw));
  assert.equal(p.records.length,18);assert.equal(p.records[0],25);assert.equal(p.records[17],0);
  assert.equal(p.sound,false);assert.equal(p.season.phase,'fight');
  assert.equal(p.season.line,s.line);assert.equal(p.season.score,s.score);land(p.season);
  roundtrip(p.season);
  for(const bad of [{spool:2},{carry:1},{parries:-1},{chain:3},{swim:1e6},{lessons:[1,1,1]},{marks:[8,0,1]},{invited:true}]){
    const profile=E.load(JSON.stringify({...p,season:{...s,...bad}}));
    assert.equal(profile.season,null);assert.equal(profile.records[0],25);
  }
});

test('三溪六尾：每场只选两种，重复、替换只记净增，委托另计，成绩独立',()=>{
  assert.equal(E.change(E.start(),'rule',1),false);
  const p=E.blank();let s=E.start('season',707);
  assert.ok(E.change(s,'rule',1));assert.equal(E.target(s),700);
  const route=[[0,0],[0,0],[0,1],[0,2],[1,2],[2,2],[0,0],[1,1],[2,1],[1,2],[2,2],[2,0]];
  let jobs=0;
  for(const [site,layer] of route){
    if(s.round)assert.equal(E.change(s,'rule',0),false);
    if(s.round%3===0)E.change(s,'job',[1,1,0,0][s.round/3]);
    if(s.round===3)E.learn(s,1);
    if(s.round===6)E.learn(s,3);
    if(s.round===9)E.learn(s,5);
    E.change(s,'site',site);
    const previous=E.cutoff(s,E.groups(s)[layer]);
    hook(s,layer);follow(s);E.register(p,s);
    assert.equal(s.credit,Math.max(0,s.gain-previous));
    jobs+=s.bonus;
    if(s.round===1){assert.equal(s.credit,0);assert.equal(s.bonus,65)}
    if(s.round===3)assert.ok(s.credit<s.gain&&s.credit>0);
    const selected=E.standings(s);
    for(const pair of selected){
      assert.ok(pair.length<=2);assert.equal(new Set(pair.map(x=>x.id)).size,pair.length);
    }
    assert.equal(s.score,selected.flat().reduce((a,x)=>a+x.value,jobs));
    if(s.round===5){assert.ok(s.score>=700);assert.equal(E.grade(s),'未集齐六尾')}
    s=roundtrip(s);E.action(s);
  }
  assert.ok(E.qualified(s));assert.equal(E.grade(s),'银牌');
  assert.equal(p.best[2],s.score);assert.equal(p.best[1],0);
  assert.deepEqual(E.load(JSON.stringify(p)).best,p.best);
});

// In-memory adapters only. Run the real control wiring and Canvas calls without
// opening a page, accessing player storage, or relying on any DOM packages.
test('输入联调：触控、空格、暂停、赛季续玩、禁写时重开',()=>{
  const vm=require('node:vm'),root=path.join(__dirname,'../release/public/angler');
  const read=file=>fs.readFileSync(path.join(root,file),'utf8');
  const noop=()=>{},gradient={addColorStop:noop};
  const pen=new Proxy({createLinearGradient:()=>gradient},{get:(obj,k)=>obj[k]??noop});
  function target(){
    const events={};
    return {dataset:{},style:{},children:[],classList:{add:noop,remove:noop},
      addEventListener(k,fn){events[k]=fn},
      fire(k,e={}){events[k]?.({currentTarget:this,target:this,preventDefault:noop,...e})},
      querySelectorAll:()=>[],closest:()=>null,contains:()=>true,
      clientWidth:800,clientHeight:480,getContext:()=>pen,setPointerCapture:noop,
      showModal(){this.open=true;this.isModal=true},close(){this.open=false;this.isModal=false}};
  }
  const els=Object.fromEntries([...read('index.html').matchAll(/\bid="(\w+)"/g)].map(m=>[m[1],target()]));
  const doc=Object.assign(target(),{getElementById:id=>els[id],createElement:target,hidden:false});
  let saved=null,active=false,frame,time=0,locked=false;
  const box=Object.assign(target(),{
    document:doc,performance:{now:()=>time},devicePixelRatio:1,
    requestAnimationFrame(cb){frame=cb;return 1},cancelAnimationFrame(){frame=null},
    Path2D:class{},ArcadeSolo:{active(value){active=value}},
    localStorage:{getItem:()=>saved,setItem(k,v){if(locked)throw Error('blocked');saved=v}}
  });
  box.window=box;vm.createContext(box);
  for(const file of ['engine.js','lake.js','game.js'])vm.runInContext(read(file),box);
  const click=id=>doc.fire('click',{target:{closest:()=>({dataset:{do:id}})}});
  const key=code=>{box.fire('keydown',{code});box.fire('keyup',{code})};
  const tap=()=>{els.act.fire('pointerdown',{isPrimary:true,button:0,pointerId:1});els.act.fire('pointerup')};
  const step=()=>{time+=50;assert.ok(frame);frame(time)};
  click('season');assert.ok(active);
  click('site');click('site1');click('gear');click('rig1');click('job');click('job1');
  key('KeyZ');tap();
  for(let i=0;i<7;i++)step();
  key('Space');
  assert.equal(JSON.parse(saved).season.phase,'wait');
  box.fire('arcade-pause');assert.ok(!active&&!frame);
  assert.ok(els.panel.open&&!els.panel.isModal&&els.game.inert);
  click('home');assert.equal(els.seasonlabel.textContent,'续钓赛季');
  click('season');assert.ok(active&&!els.game.inert);
  for(let i=0;i<100&&JSON.parse(saved).season.phase==='wait';i++)step();
  assert.equal(JSON.parse(saved).season.phase,'bite');
  tap();assert.equal(JSON.parse(saved).season.phase,'fight');
  step();box.fire('blur');assert.ok(!active);click('back');assert.ok(active);
  doc.hidden=true;doc.fire('visibilitychange');assert.ok(!active);doc.hidden=false;
  click('back');box.fire('keydown',{code:'Space'});
  for(let i=0;i<100&&active;i++)step();
  assert.equal(JSON.parse(saved).season.reason,3);
  box.fire('keyup',{code:'Space'});click('next');
  click('pause');click('reset');click('confirm');
  assert.equal(JSON.parse(saved).season.round,0);
  locked=true;click('pause');click('home');click('short');
  assert.ok(active);assert.equal(els.warning.hidden,false);
  click('book');click('back');click('help');click('back');assert.ok(active);
});
