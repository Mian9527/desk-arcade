'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const folder=path.join(__dirname,'../release/public/sail');
const read=file=>fs.readFileSync(path.join(folder,file),'utf8');
const S=require('../release/public/sail/engine.js');
const {create,command,preview,save,restore}=S;
const stop=[[0,0,0],[0,0,0]];
const demo=[[1,2,0],[1,1,0]];
function openSea(){
  const r=create(),b=r.b;
  b.land=[];b.reef=[];b.enemy=structuredClone(stop);
  b.ships.forEach((s,i)=>Object.assign(s,{x:[320,900,320,320][i],y:[320,507,161,486][i],h:0}));
  return r;
}

test('短局示范集火，两轮可胜，预览不可改变状态，重开重置',()=>{
  const r=create(),origin=structuredClone(r);
  const p=preview(r,demo);
  assert.deepEqual(r,origin);
  assert.deepEqual(p.ships.map(s=>s.damage),[0,0,7,0]);
  assert.equal(p.shots.length,2);
  assert.deepEqual(command(r,demo),p);
  for(const s of p.ships){
    const resolved=r.b.ships[s.id];
    assert.equal(resolved.hp,Math.max(0,s.hp-s.damage));
    assert.equal(resolved.x,s.path.at(-1).x);assert.equal(resolved.y,s.path.at(-1).y);
  }
  command(r,[[1,2,1],[1,1,0]]);
  assert.equal(r.phase,'won');assert.equal(r.kills,2);
  assert.throws(()=>command(r,stop));
  assert.deepEqual(create(...r.init),origin);
});

test('侧舷分别瞄准最近目标，岛屿挡炮，舰首无炮',()=>{
  const r=openSea(),b=r.b;
  const targets=()=>preview(r,stop).shots.filter(a=>a.from===0).map(a=>a.to);
  assert.deepEqual(targets(),[2,3]);
  b.land=[{x:320,y:220,r:40}];assert.deepEqual(targets(),[3]);
  b.land=[];b.ships[2].y=411;assert.deepEqual(targets(),[2]);
  b.ships[0].h=2;assert.deepEqual(targets(),[]);
});
test('同时开火与旗舰沉没优先于歼敌',()=>{
  const r=openSea();
  r.b.ships[0].hp=r.b.ships[2].hp=1;
  r.b.ships[3].hp=0;
  command(r,stop);
  assert.equal(r.kills,1);assert.equal(r.phase,'lost');assert.match(r.reason,/旗舰/);
});
test('风向与航迹曲线，巡防舰、战列舰和快帆舰的满帆惯性',()=>{
  const r=openSea(),b=r.b;
  b.wind=0;const fast=preview(r,[[0,2,0],stop[1]]).ships[0];
  b.wind=4;const slow=preview(r,[[0,2,0],stop[1]]).ships[0];
  assert.ok(fast.x-slow.x>70);
  const s=command(r,[[1,2,0],[1,2,0]]).ships[0];
  assert.ok((s.path[1].y-s.path[0].y)<(s.path[12].y-s.path[11].y));
  assert.equal(S.legal(r,b.ships[0],[-1,1,0]),false);
  assert.equal(S.legal(r,b.ships[1],[-1,1,0]),true);
  b.ships[0].hull=2;
  assert.equal(S.legal(r,b.ships[0],[1,0,0]),false);
  r.mods.push(0);assert.equal(S.legal(r,b.ships[0],[-1,1,0]),true);
});
test('浅滩、领航员和冲撞，满帆受阻停在岛外',()=>{
  const r=openSea(),b=r.b;
  b.ships[2].hp=b.ships[3].hp=0;
  b.reef=[{x:355,y:320,r:31}];b.wind=0;
  const order=[[0,2,0],stop[1]],p=preview(r,order).ships[0];
  assert.equal(p.slow,true);
  b.ships[0].crew=0;
  const q=preview(r,order).ships[0];
  assert.ok(p.x<q.x);assert.equal(q.damage+1,p.damage);
  b.land=[{x:420,y:320,r:30}];
  const blocked=preview(r,order).ships[0];
  assert.ok(blocked.block&&blocked.x<375);
  Object.assign(b.ships[1],{x:330,y:320});
  assert.ok(preview(r,stop).ships[0].reasons.includes('碰撞'));
});
test('猛击、冷却、架盾停火与非法下令原子性',()=>{
  const r=openSea();
  const guard=preview(r,[[0,0,2],stop[1]]);
  assert.equal(guard.ships[0].damage,2);
  assert.ok(guard.shots.every(s=>s.from!==0));
  const boost=[[0,0,1],stop[1]];
  assert.equal(command(r,boost).shots[0].power,5);
  assert.equal(r.b.ships[0].cd,2);
  const snap=structuredClone(r);
  assert.throws(()=>command(r,boost));assert.deepEqual(r,snap);
});
test('灯塔有敌不计，累计独占三轮。突围只认旗舰',()=>{
  const r=create(true,0,undefined,2),b=r.b;
  Object.assign(b.ships[0],{x:480,y:320});
  Object.assign(b.ships[2],{x:561,y:320});
  b.enemy=stop;command(r,stop);assert.equal(b.hold,0);
  Object.assign(b.ships[2],{x:894,y:155});
  for(let i=0;i<3;i++){b.enemy=stop;command(r,stop);}
  assert.equal(r.phase,'won');assert.match(r.reason,/灯塔/);
  const g=create(true,0,undefined,1);
  Object.assign(g.b.ships[1],{x:850,y:300});command(g,stop);assert.equal(g.phase,'battle');
  Object.assign(g.b.ships[0],{x:800,y:270});command(g,stop);assert.match(g.reason,/封锁/);
});
test('臼炮锁定旗舰原位，架盾或驶离可避险，击沉首领获胜',()=>{
  const r=create(true,0,undefined,7);
  const p=preview(r,stop),q=preview(r,[[0,0,2],stop[1]]);
  assert.equal(p.ships[0].damage-q.ships[0].damage,2);
  assert.ok(p.ships[0].reasons.includes('臼炮'));
  const dash=[[1,2,1],[0,2,0]];
  assert.ok(!preview(r,dash).ships[0].reasons.includes('臼炮'));
  for(const o of [dash,[[1,2,0],[1,2,1]],[[0,1,0],[0,0,0]],[[0,0,0],[1,2,0]]])command(r,o);
  assert.equal(r.phase,'won');assert.ok(r.b.ships.some(s=>s.ai&&s.hp));
});
test('未达目标受潮汐时限约束',()=>{
  const r=openSea();r.b.turn=r.b.limit;
  command(r,stop);assert.equal(r.phase,'lost');assert.match(r.reason,/潮汐/);
});
test('存档拒绝异常结构、非法舰令、越界配置、超长历史和跳关',()=>{
  const r=create(false,4);
  assert.deepEqual(restore(save(r)),r);
  for(const raw of ['',null,'{','[]','null','1'.repeat(7000),JSON.stringify([1,r.init,[7]]),
    JSON.stringify([1,r.init,[3,[[1,0,-1],[0,0,0]]]]),
    JSON.stringify([1,r.init,Array(101).fill(0)]),
    JSON.stringify([1,[true,-1,[[0,0,0],[0,0,0]],0],[]]),
    JSON.stringify([1,[true,1,[[0,3,0],[0,0,0]],0],[]])])assert.equal(restore(raw),null);
  assert.throws(()=>command(r,7));assert.equal(r.log.length,0);
});

// A deterministic voyage generated with a one-turn lookahead policy, no state edits.
const voyage=[
  3,[[1,2,1],[-1,2,2]],[[0,0,0],[0,1,1]],[[-1,2,2],[0,1,0]],'chart',
  1,[[1,2,1],[0,2,0]],[[0,1,0],[1,0,0]],[[-1,2,2],[0,2,0]],[[-1,2,2],[0,0,0]],[[0,2,2],[0,0,0]],[[1,2,1],[0,0,0]],[[0,2,2],[0,0,0]],[[-1,1,0],[0,0,0]],'repair','rest',
  6,[[0,2,0],[-1,2,0]],[[1,1,1],[1,1,1]],[[1,1,0],[-1,2,0]],[[-1,2,0],[1,1,0]],[[0,1,0],[1,1,0]],'rest',
  0,[[1,1,1],[0,2,0]],[[1,2,0],[1,2,1]],[[0,0,0],[-1,1,0]],[[-1,2,0],[-1,1,0]],'rest',
  7,[[1,2,1],[0,2,0]],[[1,2,0],[1,2,1]],[[0,1,0],[0,0,0]],[[0,0,0],[1,2,0]]
];
test('完整五战，残图解锁暗道，整修扣费，存档续玩并击败烬冠',()=>{
  let r=create(false,4);
  for(const [i,a] of voyage.entries()){
    if(r.phase==='route'){
      assert.ok(S.routes(r).every(k=>!r.visited.includes(k)));
      if(a===6)assert.ok(r.charts>=2);
    }
    const stock=r.stock;
    command(r,a);
    if(a==='repair')assert.equal(r.stock,stock-2);
    if(i===4||i===9||r.phase==='route'){
      const copy=restore(save(r));assert.deepEqual(copy,r);r=copy;
    }
  }
  assert.equal(r.secret,true);assert.equal(r.fleet[0].max,18);
  assert.equal(r.phase,'won');assert.equal(r.wins,5);assert.equal(r.turns,24);
  assert.deepEqual(restore(save(r)),r);
});
test('改装与探图互斥，局内未提交指令不会写入存档',()=>{
  const r=create(false,4);
  voyage.slice(0,4).forEach(a=>command(r,a));
  const old=save(r),k=S.offers(r)[0];
  command(r,k);assert.deepEqual(r.mods,[k]);assert.ok(!S.offers(r).includes(k));
  const other=restore(old),hp=other.fleet[1].hp;
  command(other,'chart');assert.equal(other.fleet[1].hp,hp-2);assert.equal(other.mods.length,0);
  command(other,S.routes(other)[0]);const raw=save(other);preview(other,demo);assert.equal(raw,save(other));
});
test('页面脚本顺序、静态资源、独立命名和封面',()=>{
  const html=read('index.html');
  assert.ok(html.includes('<title>群岛舰队</title>'));
  assert.ok(html.includes('<script defer src="/chat.js" data-chat="public" data-collapse="all"></script><script defer src="/solo.js"></script>'));
  assert.ok(html.includes('href="/"'));
  assert.doesNotMatch(html,/\son\w+=|<script[^>]*>[^<]+|<style|\sstyle=/i);
  assert.deepEqual([...html.matchAll(/<script defer src="([^"]+)"/g)].map(m=>m[1]),['/chat.js','/solo.js','engine.js','chart.js','sail.js']);
  for(const name of fs.readdirSync(folder)){
    assert.match(name,/^[a-z]+\.(?:html|css|svg|js)$/);
    assert.doesNotMatch(read(name),/fetch\(|XMLHttpRequest|WebSocket|https?:\/\/(?!www\.w3\.org)/);
  }
  assert.match(read('cover.svg'),/viewBox="0 0 1200 900"/);assert.doesNotMatch(read('cover.svg'),/<text/);
});


// Exercise the page controller without opening a browser or making network calls.
function harness(denied=false){
  const events={},nodes={},storage=new Map(),noop=()=>{};
  const ctx=new Proxy({measureText:()=>({width:48}),createLinearGradient:()=>({addColorStop:noop}),createRadialGradient:()=>({addColorStop:noop})},{get:(t,k)=>t[k]??noop});
  const on=(key,callback)=>{events[key]=callback;};
  const get=k=>nodes[k]??={innerHTML:'',hidden:false,addEventListener:on,focus:noop,querySelectorAll:()=>[],querySelector:()=>get('btn'),contains:()=>true,
    getContext:()=>ctx,getBoundingClientRect:()=>({left:0,top:0,width:960,height:640})};
  get('canvas').addEventListener=(key,f)=>{events.canvas=f;};
  const world={
    document:{body:{},getElementById:get,querySelector:q=>q==='canvas'?get('canvas'):null,createElement:()=>get('background'),addEventListener:on},
    window:{addEventListener:on,ArcadeSolo:{active:v=>{events.active=v;}},scrollTo:noop,matchMedia:()=>({matches:false})},
    requestAnimationFrame:f=>{events.frame=f;},
    localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>{if(denied)throw Error('禁写');storage.set(k,v);}}
  };
  vm.createContext(world);
  for(const file of ['engine.js','chart.js','sail.js'])vm.runInContext(read(file),world,{filename:file});
  const click=key=>events.click({target:{closest:()=>({dataset:{do:key},closest:()=>null})}});
  const key=code=>events.keydown({code,target:{closest:()=>null},preventDefault:noop});
  let time=0;
  const frames=n=>{for(let i=0;i<n;i++)events.frame(time+=90);};
  return {events,get,storage,click,key,frames,world};
}
test('控制器模拟：首轮示范、暂停冻结、键盘命令、结算和重开',()=>{
  const {events,get,click,key,frames,storage}=harness();
  assert.equal(events.active,false);click('quick');frames(1);
  assert.equal(events.active,true);assert.match(get('rail').innerHTML,/示范集火/);
  events.canvas({clientX:450,clientY:215});frames(1);
  assert.match(get('rail').innerHTML,/贴身抢攻/);
  click('demo');assert.match(get('rail').innerHTML,/赤鲨 −7 沉没/);
  click('go');frames(3);events['arcade-pause']();frames(22);
  assert.equal(events.active,false);assert.match(get('rail').innerHTML,/第 1 /);
  click('close');frames(21);assert.match(get('rail').innerHTML,/第 2 /);
  for(const code of ['KeyE','KeyD','Digit2','KeyF','KeyE','KeyS','Space'])key(code);
  frames(22);assert.equal(events.active,false);assert.match(get('view').innerHTML,/演习告捷/);
  assert.equal(storage.get('sail.best'),'2');
  click('again');frames(1);assert.match(get('rail').innerHTML,/第 1 /);
  events.blur();assert.equal(events.active,false);
});
test('控制器模拟：远征选航、保存、演习隔离、禁写降级和随手记保留键',()=>{
  for(const denied of [false,true]){
    const {events,get,click,key,frames,storage,world}=harness(denied);
    click('build');click('load-1-0-2');click('sail');
    assert.equal(events.active,true);
    const first=get('view').innerHTML.match(/data-do="(route-\d)"/)[1];
    click(first);frames(1);
    key('KeyB');assert.equal(events.active,true);
    click('order-0--1');assert.match(get('rail').innerHTML,/左半/);
    click('go');frames(22);
    const raw=storage.get('sail.voyage');
    if(denied)assert.match(get('notice').textContent,/存储不可用/);
    else assert.equal(restore(raw).b.turn,2);
    world.document.hidden=true;events.visibilitychange();assert.equal(events.active,false);
    world.document.hidden=false;click('home');click('quick');frames(1);click('pause');click('home');
    assert.match(get('view').innerHTML,/继续远征/);
    click('resume');frames(1);assert.match(get('rail').innerHTML,/第 2 /);
    assert.equal(storage.get('sail.voyage'),raw);
  }
});
